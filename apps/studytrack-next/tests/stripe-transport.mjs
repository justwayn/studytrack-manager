// Loads only in the isolated test worker. Never contacts Stripe.
const fetchLocal = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "api.stripe.com") {
    const port = process.env.STUDYTRACK_STRIPE_FIXTURE_PORT;
    if (!port) throw new Error("Missing local Stripe fixture");
    return fetchLocal("http://127.0.0.1:" + port + url.pathname + url.search, options);
  }
  if (url.protocol === "https:" && url.hostname.endsWith("stripe.com")) {
    throw new Error("External Stripe requests are disabled in this fixture");
  }
  return fetchLocal(input, options);
};
