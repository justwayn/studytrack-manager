import { billingFailure, billingForm, pricingRedirect } from "@/server/billing/http";
import { refreshBilling } from "@/server/billing/checkout";

export async function POST(request: Request) {
  try {
    const { digest } = await billingForm(request);
    return pricingRedirect(await refreshBilling(digest));
  } catch (error) {
    return billingFailure(error);
  }
}
