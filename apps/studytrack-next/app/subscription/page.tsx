import { redirect } from "next/navigation";
import { Pricing } from "@/components/workspace/pricing";
import { LegacyAssets } from "@/components/shared/legacy-assets";
import { billingNotices, type BillingNotice } from "@/domain/billing/catalog";
import { billingAccount, billingCsrf, BillingError, billingSession, effectivePlan } from "@/server/billing/access";
import { billingOptions } from "@/server/billing/checkout";
import { db } from "@/server/db/pool";
import { loadActiveAssignmentCount, WorkspaceError } from "@/server/workspace/store";
import "@/styles/pricing.css";

export const metadata = { title: "Plans — StudyTrack Manager" };

async function pricingData() {
  try {
    const digest = await billingSession();
    const account = await billingAccount(db(), digest);
    const [options, plan, activeAssignments] = await Promise.all([
      billingOptions(digest), effectivePlan(db(), account.id, account.stripe_customer_id), loadActiveAssignmentCount(digest),
    ]);
    return { ...options, current: plan, activeAssignments, csrf: billingCsrf(digest) };
  } catch (error) {
    if ((error instanceof BillingError || error instanceof WorkspaceError) && error.status === 401) redirect("/auth?action=login");
    throw error;
  }
}

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ billing?: string | string[] }> }) {
  const { billing } = await searchParams;
  const notice = typeof billing === "string" && Object.hasOwn(billingNotices, billing)
    ? billingNotices[billing as BillingNotice] : null;
  const pricing = await pricingData();
  return <><LegacyAssets /><Pricing {...pricing} notice={notice} /></>;
}
