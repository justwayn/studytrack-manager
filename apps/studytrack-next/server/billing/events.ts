import "server-only";
import type Stripe from "stripe";
import type { RowDataPacket } from "mysql2/promise";
import { db, transaction } from "@/server/db/pool";
import { BillingError, type BillingAccount } from "./access";
import { stripeId } from "./provider";
import { reconcileLocked, revokeBillingProof } from "./synchronize";

export function eventCustomer(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
      return event.data.object.mode === "subscription" ? stripeId(event.data.object.customer) : null;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return stripeId(event.data.object.customer);
    case "invoice.paid":
    case "invoice.payment_failed":
      return event.data.object.parent?.type === "subscription_details" ? stripeId(event.data.object.customer) : null;
    default:
      return null;
  }
}

export async function processBillingEvent(client: Stripe, event: Stripe.Event, customer: string) {
  await db().execute(
    `INSERT INTO studytrack_billing_events (event_id,event_type) VALUES (?,?)
     ON DUPLICATE KEY UPDATE event_id=event_id`, [event.id, event.type],
  );
  try {
    return await transaction(async (connection) => {
      const [entries] = await connection.execute<(RowDataPacket & { outcome: string })[]>(
        "SELECT outcome FROM studytrack_billing_events WHERE event_id=? FOR UPDATE", [event.id],
      );
      if (entries[0].outcome !== "pending") return entries[0].outcome;
      const [accounts] = await connection.execute<BillingAccount[]>(
        "SELECT id,first_name,last_name,email,stripe_customer_id FROM users WHERE stripe_customer_id=? FOR UPDATE", [customer],
      );
      let outcome = "unmapped";
      if (accounts.length > 1) {
        for (const account of accounts) await revokeBillingProof(connection, account.id);
        outcome = "conflict";
      } else if (accounts[0]) {
        const account = accounts[0];
        try {
          await reconcileLocked(connection, client, account);
          outcome = "processed";
        } catch (error) {
          if (!(error instanceof BillingError) || error.notice !== "conflict") throw error;
          await revokeBillingProof(connection, account.id);
          outcome = "conflict";
        }
      }
      await connection.execute(
        "UPDATE studytrack_billing_events SET outcome=?,processed_at=CURRENT_TIMESTAMP WHERE event_id=?", [outcome, event.id],
      );
      return outcome;
    });
  } catch (error) {
    await db().execute(
      "UPDATE studytrack_billing_events SET failures=failures+1 WHERE event_id=? AND outcome='pending'", [event.id],
    ).catch(() => undefined);
    throw error;
  }
}
