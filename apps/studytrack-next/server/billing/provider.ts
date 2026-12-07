import "server-only";
import Stripe from "stripe";
import { settings } from "@/server/config/runtime";
import { amounts, type BillingCurrency, type PaidPlan, type Period } from "@/domain/billing/catalog";

export const stripeVersion = "2026-11-18.endive";
const config = settings.stripe;
export const stripe = config ? new Stripe(config.STRIPE_SECRET_KEY, {
  apiVersion: stripeVersion, timeout: 4500, maxNetworkRetries: 0,
  httpClient: Stripe.createFetchHttpClient(), telemetry: false,
}) : null;
export const signingSecret = config?.STRIPE_WEBHOOK_SECRET;

export function stripeId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

export const catalog = config ? [
  { plan: "pro", period: "monthly", id: config.STRIPE_PRICE_PRO_MONTHLY },
  { plan: "pro", period: "yearly", id: config.STRIPE_PRICE_PRO_YEARLY },
  { plan: "ultra", period: "monthly", id: config.STRIPE_PRICE_ULTRA_MONTHLY },
  { plan: "ultra", period: "yearly", id: config.STRIPE_PRICE_ULTRA_YEARLY },
] as const : [];

export const interval = (period: Period) => period === "monthly" ? "month" : "year";

export async function checkoutPrice(client: Stripe, plan: PaidPlan, period: Period, currency: BillingCurrency) {
  const configured = catalog.find((price) => price.plan === plan && price.period === period);
  if (!configured) return null;
  const price = await client.prices.retrieve(configured.id, { expand: ["currency_options"] });
  const amount = currency === price.currency ? price.unit_amount : price.currency_options?.[currency]?.unit_amount;
  return price.id === configured.id && price.livemode === false && price.active &&
    price.type === "recurring" && price.recurring?.interval === interval(period) && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === "licensed" && amount === amounts[plan][currency][period] ? price.id : null;
}

export function checkoutUrl(url: string | null) {
  if (!url) return null;
  const parsed = new URL(url);
  return parsed.origin === "https://checkout.stripe.com" && !parsed.username && !parsed.password ? parsed.href : null;
}
