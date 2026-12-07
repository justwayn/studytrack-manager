import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";

export const apiVersion = "2026-11-18.endive";
const paidAmounts = { pro: [19900, 198204, 599, 5966], ultra: [59900, 596604, 1099, 10946] };

export async function stripeFixture() {
  const key = "sk_test_" + randomBytes(16).toString("hex");
  const secret = "whsec_" + randomBytes(16).toString("hex");
  const sdk = new Stripe(key, { apiVersion });
  const customers = new Map();
  const sessions = new Map();
  const subscriptions = new Map();
  const prices = new Map();
  const keys = new Map();
  const calls = [];
  const faults = { list: 0, createAfterWrite: 0 };
  const env = { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret };
  for (const plan of ["pro", "ultra"]) {
    for (const [i, period] of ["monthly", "yearly"].entries()) {
      const id = `price_fixture_${plan}_${period}`;
      env[`STRIPE_PRICE_${plan.toUpperCase()}_${period.toUpperCase()}`] = id;
      const amounts = paidAmounts[plan];
      prices.set(id, { id, active: true, livemode: false, unit_amount: amounts[i], currency: "php",
        currency_options: { usd: { unit_amount: amounts[i + 2] } }, type: "recurring",
        recurring: { interval: i === 0 ? "month" : "year", interval_count: 1, usage_type: "licensed" } });
    }
  }

  let number = 0;
  const uid = (prefix) => prefix + (++number);
  const list = (objects) => ({ object: "list", data: objects, has_more: false });
  const error = (code) => ({ error: { type: "invalid_request_error", code, message: "Fixture request rejected" } });
  const provider = createServer(async (req, res) => {
    try {
      const respond = (status, body) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(body));
      };
      if (req.headers.authorization !== "Bearer " + key || req.headers["stripe-version"] !== apiVersion) {
        return respond(403, error("invalid_fixture_configuration"));
      }
      const url = new URL(req.url, "http://localhost");
      const [, , resource, segment, sessionId, action] = url.pathname.split("/");
      const query = url.searchParams;
      calls.push({ method: req.method, path: url.pathname, query });
      let content = "";
      for await (const chunk of req) content += chunk;
      const form = new URLSearchParams(content);
      const requestKey = req.headers["idempotency-key"];
      if (req.method === "POST" && !requestKey) return respond(400, error("missing_idempotency_key"));
      if (req.method === "POST" && keys.has(requestKey)) return respond(200, keys.get(requestKey));
      if (req.method === "GET" && resource === "prices") return prices.has(segment)
        ? respond(200, prices.get(segment)) : respond(404, error("resource_missing"));
      if (req.method === "GET" && resource === "subscriptions") {
        if (faults.list > 0) {
          faults.list--;
          return respond(503, { error: { type: "api_error", message: "Fixture temporary failure" } });
        }
        return respond(200, list([...subscriptions.values()].filter((sub) => sub.customer === query.get("customer"))));
      }
      if (req.method === "POST" && resource === "customers") {
        const customer = { id: uid("cus_fixture"), livemode: false, metadata: { user_id: form.get("metadata[user_id]") } };
        customers.set(customer.id, customer);
        keys.set(requestKey, customer);
        return respond(200, customer);
      }
      if (resource === "checkout" && segment === "sessions") {
        if (req.method === "GET" && !sessionId) return respond(200, list([...sessions.values()].filter((session) =>
          session.customer === query.get("customer") && session.status === query.get("status"))));
        if (req.method === "GET") {
          const session = sessions.get(sessionId);
          if (!session) return respond(404, error("resource_missing"));
          const expand = Array.from(query.values()).includes("subscription");
          return respond(200, { ...session, subscription: expand && session.subscription ? subscriptions.get(session.subscription) : session.subscription });
        }
        if (req.method === "POST" && action === "expire") {
          const session = sessions.get(sessionId);
          if (session?.status !== "open") return respond(400, error("not_open"));
          session.status = "expired";
          keys.set(requestKey, session);
          return respond(200, session);
        }
        if (req.method === "POST") {
          const id = uid("cs_test_fixture");
          const session = {
            id, url: "https://checkout.stripe.com/c/pay/" + id, livemode: false, customer: form.get("customer"),
            mode: form.get("mode"), currency: form.get("currency"), status: "open", payment_status: "unpaid",
            subscription: null, metadata: {
              user_id: form.get("metadata[user_id]"), studytrack_attempt: form.get("metadata[studytrack_attempt]"),
            },
            price: form.get("line_items[0][price]"), quantity: Number(form.get("line_items[0][quantity]")),
            success_url: form.get("success_url"), cancel_url: form.get("cancel_url"),
            subscription_user: form.get("subscription_data[metadata][user_id]"),
          };
          sessions.set(id, session);
          keys.set(requestKey, session);
          if (faults.createAfterWrite > 0) {
            faults.createAfterWrite--;
            return respond(503, { error: { type: "api_error", message: "Fixture lost after creation" } });
          }
          return respond(200, session);
        }
      }
      return respond(404, error("resource_missing"));
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise((done) => provider.listen(0, "127.0.0.1", done));
  env.STUDYTRACK_STRIPE_FIXTURE_PORT = String(provider.address().port);

  function subscription(customer, priceId, options = {}) {
    const id = options.id ?? uid("sub_fixture");
    const status = options.status ?? "active";
    const end = options.end ?? Math.floor(Date.now() / 1000) + 3600;
    const object = {
      id, customer, status, livemode: false, pause_collection: null, cancel_at_period_end: options.cancelAtEnd ?? false,
      latest_invoice: { id: uid("in_fixture"), customer, livemode: false, status: options.invoiceStatus ?? "paid",
        parent: { type: "subscription_details", subscription_details: { subscription: id } } },
      items: list([{ quantity: 1, current_period_end: end, price: prices.get(priceId) ?? { id: priceId, livemode: false } }]),
    };
    subscriptions.set(id, object);
    return object;
  }

  function signed(type, object, options = {}) {
    const id = options.id ?? uid("evt_fixture");
    const body = JSON.stringify({ id, type, livemode: options.livemode ?? false, api_version: options.apiVersion ?? apiVersion,
      created: options.created ?? Math.floor(Date.now() / 1000), data: { object } });
    const signature = sdk.webhooks.generateTestHeaderString({ payload: body, secret, timestamp: options.timestamp });
    return { id, body, signature };
  }
  return { env, calls, faults, prices, sessions, customers, subscriptions, subscription, signed,
    close: () => new Promise((done) => provider.close(done)) };
}
