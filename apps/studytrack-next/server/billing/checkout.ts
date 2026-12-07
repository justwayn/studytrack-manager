import "server-only";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { settings } from "@/server/config/runtime";
import { db, transaction } from "@/server/db/pool";
import type { BillingCurrency, BillingNotice, PaidPlan, Period } from "@/domain/billing/catalog";
import { billingAccount, BillingError, type BillingAccount } from "./access";
import { checkoutPrice, checkoutUrl, stripe, stripeId } from "./provider";
import { assertNoLegacyAssociation, billable, customerSubscriptions, reconcileLocked, revokeBillingProof } from "./synchronize";

type Choice = { plan: PaidPlan; period: Period; currency: BillingCurrency };
interface Attempt extends RowDataPacket, Choice {
  attempt_id: string;
  stripe_session_id: string | null;
  created_epoch: number;
  closed: number;
}
type Result = { url: string } | { notice: BillingNotice };

async function attemptFor(connection: PoolConnection, id: number) {
  const [rows] = await connection.execute<Attempt[]>(
    "SELECT attempt_id,plan,period,currency,stripe_session_id,created_epoch,closed FROM studytrack_billing_checkout WHERE user_id=?",
    [id],
  );
  return rows[0];
}

async function reserve(digest: Buffer, choice: Choice) {
  return transaction(async (connection) => {
    const account = await billingAccount(connection, digest, true);
    const existing = await attemptFor(connection, account.id);
    if (existing && !existing.closed) return existing.attempt_id;
    const id = randomUUID();
    await connection.execute(
      `INSERT INTO studytrack_billing_checkout (user_id,attempt_id,plan,period,currency,created_epoch)
       VALUES (?,?,?,?,?,UNIX_TIMESTAMP()) ON DUPLICATE KEY UPDATE
       attempt_id=?,plan=?,period=?,currency=?,created_epoch=UNIX_TIMESTAMP(),stripe_session_id=NULL,closed=0`,
      [account.id, id, choice.plan, choice.period, choice.currency, id, choice.plan, choice.period, choice.currency],
    );
    return id;
  });
}

function sameChoice(attempt: Attempt, choice: Choice) {
  return attempt.plan === choice.plan && attempt.period === choice.period && attempt.currency === choice.currency;
}

function checkSessionOwner(session: Stripe.Checkout.Session, account: BillingAccount) {
  return session.livemode === false && session.mode === "subscription" &&
    stripeId(session.customer) === account.stripe_customer_id && session.metadata?.user_id === String(account.id);
}

async function markClosed(connection: PoolConnection, id: number) {
  await connection.execute("UPDATE studytrack_billing_checkout SET closed=1 WHERE user_id=?", [id]);
}

export async function startCheckout(digest: Buffer, choice: Choice): Promise<Result> {
  const client = stripe;
  const base = settings.appUrl;
  if (!client || !base) throw new BillingError(503, "unavailable");
  const account = await billingAccount(db(), digest);
  if (account.stripe_customer_id && (await customerSubscriptions(client, account.stripe_customer_id)).some(billable)) {
    throw new BillingError(409, "active");
  }
  const price = await checkoutPrice(client, choice.plan, choice.period, choice.currency);
  if (!price) throw new BillingError(422, "catalog");
  const reservation = await reserve(digest, choice);

  return transaction(async (connection) => {
    const account = await billingAccount(connection, digest, true);
    const attempt = await attemptFor(connection, account.id);
    if (!attempt || attempt.closed || attempt.attempt_id !== reservation) throw new BillingError(409, "open");
    let customer = account.stripe_customer_id;
    const subscriptions = customer ? await customerSubscriptions(client, customer) : [];
    if (subscriptions.some(billable)) {
      if (!attempt.stripe_session_id) await markClosed(connection, account.id);
      return { notice: "active" };
    }
    if (attempt.stripe_session_id) {
      const session = await client.checkout.sessions.retrieve(attempt.stripe_session_id);
      if (!checkSessionOwner(session, account)) throw new BillingError(409, "conflict");
      if (session.status === "expired" ||
          (session.status === "complete" && subscriptions.some((sub) => sub.id === stripeId(session.subscription) && !billable(sub)))) {
        await markClosed(connection, account.id);
        return { notice: "expired" };
      }
      if (session.status !== "open") throw new BillingError(409, "finishing");
      if (!sameChoice(attempt, choice)) throw new BillingError(409, "open");
      const url = checkoutUrl(session.url);
      if (!url) throw new BillingError(503, "unavailable");
      return { url };
    }
    if (!sameChoice(attempt, choice)) throw new BillingError(409, "open");
    if (Date.now() / 1000 - Number(attempt.created_epoch) >= 23 * 3600) throw new BillingError(409, "conflict");
    if (!customer) {
      await assertNoLegacyAssociation(connection, account.id);
      const created = await client.customers.create({
        email: account.email, name: `${account.first_name} ${account.last_name}`.trim(),
        metadata: { user_id: String(account.id) },
      }, { idempotencyKey: `studytrack-customer-${attempt.attempt_id}` });
      if (created.livemode !== false || !created.id.startsWith("cus_")) throw new BillingError(409, "conflict");
      customer = created.id;
      await connection.execute("UPDATE users SET stripe_customer_id=? WHERE id=?", [customer, account.id]);
      if ((await customerSubscriptions(client, customer)).some(billable)) {
        await markClosed(connection, account.id);
        return { notice: "active" };
      }
    }
    // A legacy or partially interrupted checkout can still be payable.
    const open = await client.checkout.sessions.list({ customer, status: "open", limit: 10 });
    const recovered = open.data.find((session) =>
      session.metadata?.studytrack_attempt === attempt.attempt_id && checkSessionOwner(session, { ...account, stripe_customer_id: customer }));
    if (open.has_more || (open.data.length > 0 && (!recovered || open.data.length !== 1))) throw new BillingError(409, "open");

    const metadata = { user_id: String(account.id), plan: choice.plan, period: choice.period, studytrack_attempt: attempt.attempt_id };
    const session = recovered ?? await client.checkout.sessions.create({
      mode: "subscription", customer, currency: choice.currency,
      line_items: [{ price, quantity: 1 }], client_reference_id: String(account.id),
      metadata, subscription_data: { metadata },
      allow_promotion_codes: true,
      success_url: new URL("/billing/success", base).href + "?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: new URL("/billing/cancel", base).href,
    }, { idempotencyKey: `studytrack-checkout-${attempt.attempt_id}` });
    if (!checkSessionOwner(session, { ...account, stripe_customer_id: customer }) || !session.id.startsWith("cs_test_")) {
      throw new BillingError(409, "conflict");
    }
    const url = checkoutUrl(session.url);
    if (!url || session.status !== "open") throw new BillingError(409, "finishing");
    await connection.execute("UPDATE studytrack_billing_checkout SET stripe_session_id=? WHERE user_id=?", [session.id, account.id]);
    return { url };
  });
}

export async function closeCheckout(digest: Buffer): Promise<BillingNotice> {
  const client = stripe;
  if (!client) throw new BillingError(503, "unavailable");
  return transaction<BillingNotice>(async (connection) => {
    const account = await billingAccount(connection, digest, true);
    const attempt = await attemptFor(connection, account.id);
    if (!attempt || attempt.closed) return "closed";
    if (!attempt.stripe_session_id) throw new BillingError(409, "conflict");
    const session = await client.checkout.sessions.retrieve(attempt.stripe_session_id);
    if (!checkSessionOwner(session, account)) throw new BillingError(409, "conflict");
    if (session.status === "complete") throw new BillingError(409, "finishing");
    if (session.status === "open") {
      await client.checkout.sessions.expire(session.id, {}, { idempotencyKey: `studytrack-expire-${attempt.attempt_id}` });
    }
    await markClosed(connection, account.id);
    return "closed";
  });
}

export async function chooseFree(digest: Buffer): Promise<BillingNotice> {
  const client = stripe;
  if (!client) throw new BillingError(503, "unavailable");
  return transaction<BillingNotice>(async (connection) => {
    const account = await billingAccount(connection, digest, true);
    const attempt = await attemptFor(connection, account.id);
    const subscriptions = account.stripe_customer_id ? await customerSubscriptions(client, account.stripe_customer_id) : [];
    if (subscriptions.some(billable)) return "active";
    if (attempt && !attempt.closed) {
      if (!attempt.stripe_session_id) return "open";
      const session = await client.checkout.sessions.retrieve(attempt.stripe_session_id);
      if (!checkSessionOwner(session, account)) throw new BillingError(409, "conflict");
      if (session.status !== "expired" &&
          !(session.status === "complete" && subscriptions.some((item) => item.id === stripeId(session.subscription) && !billable(item)))) {
        return "open";
      }
      await markClosed(connection, account.id);
    }
    if (account.stripe_customer_id) {
      const open = await client.checkout.sessions.list({ customer: account.stripe_customer_id, status: "open", limit: 1 });
      if (open.data.length || open.has_more) return "open";
    }
    await reconcileLocked(connection, client, account);
    return "free";
  });
}

export async function refreshBilling(digest: Buffer): Promise<BillingNotice> {
  const client = stripe;
  if (!client) throw new BillingError(503, "unavailable");
  return transaction<BillingNotice>(async (connection) => {
    const account = await billingAccount(connection, digest, true);
    try {
      await reconcileLocked(connection, client, account);
      return "refreshed";
    } catch (error) {
      if (!(error instanceof BillingError) || error.notice !== "conflict") throw error;
      await revokeBillingProof(connection, account.id);
      return "conflict";
    }
  });
}

export async function checkoutStatus(digest: Buffer, id: string): Promise<"active" | "confirming" | "failed" | "pending" | null> {
  const account = await billingAccount(db(), digest);
  if (!stripe || !/^cs_test_[A-Za-z0-9_]+$/.test(id) || id.length > 255 || !account.stripe_customer_id) return null;
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(id, { expand: ["subscription"] });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "resource_missing") return null;
    throw error;
  }
  if (!checkSessionOwner(session, account)) return null;
  const subscription = session.subscription;
  if (session.status === "expired" || (subscription && typeof subscription !== "string" && !billable(subscription))) return "failed";
  if (session.status !== "complete" || (session.payment_status !== "paid" && session.payment_status !== "no_payment_required")) return "pending";
  const idOfSubscription = stripeId(subscription);
  if (!idOfSubscription) return "confirming";
  const [checks] = await db().execute<RowDataPacket[]>(
    `SELECT 1 FROM studytrack_billing_checks WHERE user_id=? AND customer_id=? AND subscription_id=?
     AND mode='test' AND eligible_until>UNIX_TIMESTAMP()`,
    [account.id, account.stripe_customer_id, idOfSubscription],
  );
  return checks.length ? "active" : "confirming";
}

export async function billingOptions(digest: Buffer) {
  const account = await billingAccount(db(), digest);
  if (!stripe) return { enabled: false, linked: false, open: false };
  const [rows] = await db().execute<(RowDataPacket & { stripe_session_id: string | null })[]>(
    "SELECT stripe_session_id FROM studytrack_billing_checkout WHERE user_id=? AND closed=0", [account.id],
  );
  return { enabled: true, linked: Boolean(account.stripe_customer_id), open: Boolean(rows[0]?.stripe_session_id) };
}
