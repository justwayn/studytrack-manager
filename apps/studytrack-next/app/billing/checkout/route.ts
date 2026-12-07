import { NextResponse } from "next/server";
import { chooseFree, startCheckout } from "@/server/billing/checkout";
import { billingFailure, billingForm, choiceSchema, pricingRedirect, privateHeaders } from "@/server/billing/http";

export async function POST(request: Request) {
  try {
    const { digest, form } = await billingForm(request);
    if (form.get("plan") === "free") return pricingRedirect(await chooseFree(digest));
    const choice = choiceSchema.safeParse(Object.fromEntries(form));
    if (!choice.success) return pricingRedirect("catalog");
    const result = await startCheckout(digest, choice.data);
    return "url" in result
      ? NextResponse.redirect(result.url, { status: 303, headers: privateHeaders })
      : pricingRedirect(result.notice);
  } catch (error) {
    return billingFailure(error);
  }
}
