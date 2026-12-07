import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { WelcomeCard } from "@/components/shared/welcome-card";
import { BillingError, billingSession } from "@/server/billing/access";
import { checkoutStatus } from "@/server/billing/checkout";

export const metadata = { title: "Checkout status — StudyTrack Manager", referrer: "no-referrer" as const };

export default async function BillingSuccess({ searchParams }: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const { session_id } = await searchParams;
  if (typeof session_id !== "string") notFound();
  let state: Awaited<ReturnType<typeof checkoutStatus>> | "unavailable";
  try {
    state = await checkoutStatus(await billingSession(), session_id);
  } catch (error) {
    if (error instanceof BillingError && error.status === 401) redirect("/auth?action=login");
    console.error("Checkout status unavailable.");
    state = "unavailable";
  }
  if (!state) notFound();

  const messages = {
    pending: "Stripe is still confirming payment. Check your billing status shortly.",
    confirming: "Stripe received your payment. Your plan will activate when billing is synchronized.",
    active: "Your subscription is active.",
    failed: "This checkout ended without an active subscription. Return to plans to review your options.",
    unavailable: "Checkout status is temporarily unavailable. Return to plans to check again.",
  };
  const confirmed = state === "active" || state === "confirming";
  return <WelcomeCard home="/dashboard">
    <span className="eyebrow">{confirmed ? "PAYMENT RECEIVED" : "CHECKOUT STATUS"}</span>
    <h1>{confirmed ? <>Welcome to <em>your next level.</em></> : <>Check your <em>payment status.</em></>}</h1>
    <p>{messages[state]}</p>
    <Link className="btn btn-white" href={confirmed ? "/dashboard" : "/subscription"}>{confirmed ? "Open dashboard" : "Back to plans"}</Link>
  </WelcomeCard>;
}
