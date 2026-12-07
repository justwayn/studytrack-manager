import type { Plan } from "@/domain/study/schema";

export type PaidPlan = Exclude<Plan, "free">;
export type Period = "monthly" | "yearly";
export type BillingCurrency = "php" | "usd";

export const yearlySavingsPercent = 17;

function prices(monthly: number) {
  return { monthly, yearly: Math.round(monthly * 12 * (100 - yearlySavingsPercent) / 100) };
}

export const amounts = {
  pro: { php: prices(19900), usd: prices(599) },
  ultra: { php: prices(59900), usd: prices(1099) },
} as const;

export const billingNotices = {
  canceled: "Checkout was canceled. You can resume it or close it before choosing another plan.",
  closed: "The open checkout was closed.",
  free: "Your plan is Free.",
  refreshed: "Subscription status was refreshed.",
  unavailable: "Billing is temporarily unavailable. Please try again.",
  catalog: "Stripe does not offer this price and currency for checkout. Select another displayed currency or try again later.",
  active: "Your account already has a subscription that may still be billed. Contact support to change it.",
  open: "Close your current checkout or resume it with the same plan, interval, and currency.",
  finishing: "Stripe is still confirming this checkout. Refresh billing status before starting again.",
  expired: "Your previous checkout expired. Select a plan to start again.",
  conflict: "Billing association needs review. Contact support before starting another checkout.",
} as const;
export type BillingNotice = keyof typeof billingNotices;
