import { eventCustomer, processBillingEvent } from "@/server/billing/events";
import { limitedBody, privateHeaders } from "@/server/billing/http";
import { signingSecret, stripe, stripeVersion } from "@/server/billing/provider";

function reply(status: number, message: string) {
  return new Response(message, { status, headers: privateHeaders });
}

export async function POST(request: Request) {
  if (!stripe || !signingSecret) return reply(503, "Webhook unavailable.");
  const signature = request.headers.get("stripe-signature");
  if (!signature) return reply(400, "Invalid webhook signature.");
  let event;
  try {
    const raw = await limitedBody(request, 1024 * 1024);
    if (!raw) return reply(413, "Webhook payload too large.");
    event = stripe.webhooks.constructEvent(raw, signature, signingSecret);
  } catch {
    return reply(400, "Invalid webhook signature.");
  }
  if (event.livemode !== false || event.api_version !== stripeVersion || event.account ||
      typeof event.id !== "string" || !/^evt_[A-Za-z0-9_]{1,240}$/.test(event.id)) {
    return reply(400, "Invalid webhook environment.");
  }
  const customer = eventCustomer(event);
  if (!customer) return reply(200, "ok");
  if (!/^cus_[A-Za-z0-9_]{1,240}$/.test(customer)) return reply(400, "Invalid webhook customer.");
  try {
    await processBillingEvent(stripe, event, customer);
    return reply(200, "ok");
  } catch {
    console.error("Billing webhook processing failed.");
    return reply(503, "Webhook processing unavailable. Retry delivery.");
  }
}
