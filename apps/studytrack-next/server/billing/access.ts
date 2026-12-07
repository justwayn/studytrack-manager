import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { Plan } from "@/domain/study/schema";
import type { BillingNotice } from "@/domain/billing/catalog";
import { settings } from "@/server/config/runtime";
import { activeSession } from "@/server/auth/sessions";
import { keyedDigest, readToken, validOrigin } from "@/server/auth/tokens";

export class BillingError extends Error {
  constructor(public readonly status: number, public readonly notice: BillingNotice) { super(notice); }
}

export interface BillingAccount extends RowDataPacket {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  stripe_customer_id: string | null;
}
type Db = Pool | PoolConnection;

export async function billingAccount(client: Db, digest: Buffer, lock = false) {
  const [rows] = await client.execute<BillingAccount[]>(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.stripe_customer_id FROM studytrack_identity_sessions s
     JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND ${activeSession}${lock ? " FOR UPDATE" : ""}`, [digest],
  );
  if (!rows[0]) throw new BillingError(401, "unavailable");
  const account = rows[0];
  if (account.stripe_customer_id) {
    const [owners] = await client.execute<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM users WHERE stripe_customer_id=? LIMIT 2", [account.stripe_customer_id],
    );
    if (owners.length !== 1 || owners[0].id !== account.id) throw new BillingError(409, "conflict");
  }
  return account;
}

export async function billingSession() {
  const digest = await readToken("auth");
  if (!digest || !settings.database) throw new BillingError(401, "unavailable");
  return digest;
}

export function billingCsrf(digest: Buffer) {
  return keyedDigest("billing-csrf", digest.toString("hex")).toString("hex");
}

export async function authorizeBillingForm(digest: Buffer, form: FormData) {
  const value = form.get("csrf");
  if (!await validOrigin() || typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value) ||
    !timingSafeEqual(Buffer.from(billingCsrf(digest), "hex"), Buffer.from(value, "hex"))) {
    throw new BillingError(403, "unavailable");
  }
}

export async function effectivePlan(client: Db, userId: number, customer: string | null): Promise<Plan> {
  if (!settings.stripe || !customer) return "free";
  const [rows] = await client.execute<(RowDataPacket & { plan: Plan })[]>(
    `SELECT plan FROM studytrack_billing_checks WHERE user_id=? AND customer_id=? AND mode='test'
     AND eligible_until>UNIX_TIMESTAMP() ORDER BY FIELD(plan,'ultra','pro') LIMIT 1`, [userId, customer],
  );
  return rows[0]?.plan ?? "free";
}
