import "server-only";
import type Stripe from "stripe";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { BillingError, effectivePlan, type BillingAccount } from "./access";
import { catalog, interval, stripeId } from "./provider";

export function billable(subscription: Stripe.Subscription) {
  return subscription.status !== "canceled" && subscription.status !== "incomplete_expired";
}

export async function customerSubscriptions(client: Stripe, customer: string) {
  const list = await client.subscriptions.list({ customer, status: "all", limit: 100, expand: ["data.latest_invoice"] });
  if (list.has_more || list.data.some((sub) => sub.livemode !== false || stripeId(sub.customer) !== customer)) {
    throw new BillingError(409, "conflict");
  }
  return list.data;
}

function verifiedItem(subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  const entry = catalog.find((price) => price.id === item?.price.id);
  if (!entry || subscription.items.has_more || subscription.items.data.length !== 1 || item.quantity !== 1 ||
      item.price.livemode !== false || item.price.recurring?.interval !== interval(entry.period) ||
      item.price.recurring.interval_count !== 1 || item.price.recurring.usage_type !== "licensed") return null;

  const invoice = subscription.latest_invoice;
  const end = item.current_period_end;
  const eligible = subscription.status === "active" && !subscription.pause_collection &&
    invoice && typeof invoice !== "string" && invoice.livemode === false &&
    stripeId(invoice.customer) === stripeId(subscription.customer) && invoice.status === "paid" &&
    invoice.parent?.type === "subscription_details" &&
    stripeId(invoice.parent.subscription_details?.subscription) === subscription.id &&
    Number.isInteger(end) && end > 0 && end <= 2147483647;
  return { ...entry, end: Number.isInteger(end) && end > 0 && end <= 2147483647 ? end : null, eligible: eligible ? end : null };
}

// Call only with the owning users row locked. Re-read Stripe after taking that lock.
export async function reconcileLocked(connection: PoolConnection, client: Stripe, account: BillingAccount) {
  const customer = account.stripe_customer_id;
  if (!customer) {
    await assertNoLegacyAssociation(connection, account.id);
    await connection.execute("UPDATE users SET plan='free' WHERE id=?", [account.id]);
    return "free";
  }
  const current = await customerSubscriptions(client, customer);
  for (const subscription of current) {
    const [owners] = await connection.execute<(RowDataPacket & { user_id: number; stripe_customer_id: string | null })[]>(
      "SELECT user_id,stripe_customer_id FROM subscriptions WHERE stripe_subscription_id=? FOR UPDATE", [subscription.id],
    );
    const stored = owners[0];
    if (stored && (stored.user_id !== account.id || (stored.stripe_customer_id && stored.stripe_customer_id !== customer))) {
      throw new BillingError(409, "conflict");
    }
  }

  await connection.execute("UPDATE studytrack_billing_checks SET eligible_until=NULL WHERE user_id=? AND mode='test'", [account.id]);
  for (const subscription of current) {
    const item = verifiedItem(subscription);
    if (!item) continue;
    await connection.execute(
      `INSERT INTO subscriptions (user_id,stripe_subscription_id,stripe_customer_id,plan,billing_period,status,current_period_end)
       VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE stripe_customer_id=?,plan=?,billing_period=?,status=?,current_period_end=?`,
      [account.id, subscription.id, customer, item.plan, item.period, subscription.status, item.end,
        customer, item.plan, item.period, subscription.status, item.end],
    );
    await connection.execute(
      `INSERT INTO studytrack_billing_checks (subscription_id,user_id,customer_id,mode,plan,eligible_until) VALUES (?,?,?,'test',?,?)
       ON DUPLICATE KEY UPDATE customer_id=?,plan=?,eligible_until=?`,
      [subscription.id, account.id, customer, item.plan, item.eligible, customer, item.plan, item.eligible],
    );
  }
  const plan = await effectivePlan(connection, account.id, customer);
  await connection.execute("UPDATE users SET plan=? WHERE id=?", [plan, account.id]);
  return plan;
}

export async function assertNoLegacyAssociation(connection: PoolConnection, userId: number) {
  const [rows] = await connection.execute<RowDataPacket[]>("SELECT 1 FROM subscriptions WHERE user_id=? LIMIT 1", [userId]);
  if (rows.length) throw new BillingError(409, "conflict");
}

export async function revokeBillingProof(connection: PoolConnection, userId: number) {
  await connection.execute("UPDATE studytrack_billing_checks SET eligible_until=NULL WHERE user_id=? AND mode='test'", [userId]);
  await connection.execute("UPDATE users SET plan='free' WHERE id=?", [userId]);
}
