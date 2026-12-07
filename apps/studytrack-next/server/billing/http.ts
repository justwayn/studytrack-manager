import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/pool";
import { settings } from "@/server/config/runtime";
import { BillingError, authorizeBillingForm, billingAccount, billingSession } from "./access";
import type { BillingNotice } from "@/domain/billing/catalog";

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function limitedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) return Buffer.concat(chunks, bytes);
      bytes += next.value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function billingForm(request: Request) {
  const digest = await billingSession();
  await billingAccount(db(), digest);
  const content = request.headers.get("content-type") ?? "";
  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(content)) throw new BillingError(415, "unavailable");
  const body = await limitedBody(request, 8192);
  if (!body) throw new BillingError(413, "unavailable");
  const form = new FormData();
  for (const [key, value] of new URLSearchParams(body.toString("utf8"))) form.append(key, value);
  await authorizeBillingForm(digest, form);
  return { digest, form };
}

export const choiceSchema = z.object({
  plan: z.enum(["pro", "ultra"]),
  period: z.enum(["monthly", "yearly"]),
  currency: z.enum(["php", "usd"]),
});

export function pricingRedirect(notice: BillingNotice) {
  if (!settings.appUrl) return Response.json({ error: "Billing unavailable." }, { status: 503, headers: privateHeaders });
  const target = new URL("/subscription", settings.appUrl);
  target.searchParams.set("billing", notice);
  return NextResponse.redirect(target, { status: 303, headers: privateHeaders });
}

export function billingFailure(error: unknown) {
  if (error instanceof BillingError) {
    if ([409, 422, 503].includes(error.status)) return pricingRedirect(error.notice);
    return Response.json({ error: error.status === 401 ? "Sign in to use billing." : "Billing request rejected." },
      { status: error.status, headers: privateHeaders });
  }
  console.error("Billing request failed.");
  return pricingRedirect("unavailable");
}
