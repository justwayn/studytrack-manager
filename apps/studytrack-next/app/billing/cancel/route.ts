import { billingFailure, billingForm, pricingRedirect } from "@/server/billing/http";
import { closeCheckout } from "@/server/billing/checkout";

export function GET() {
  return pricingRedirect("canceled");
}

export async function POST(request: Request) {
  try {
    const { digest } = await billingForm(request);
    return pricingRedirect(await closeCheckout(digest));
  } catch (error) {
    return billingFailure(error);
  }
}
