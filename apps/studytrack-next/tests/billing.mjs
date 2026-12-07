import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const originHeader = (harness) => ({ Origin: harness.origin });
const checkoutChoice = { plan: "pro", period: "monthly", currency: "php" };
const awaitSurface = (harness) => harness.page.locator(".page-loader").waitFor({ state: "detached" });

function write(harness, path, csrf, fields, headers = originHeader(harness)) {
  return harness.context.request.post(harness.origin + path, { headers, form: { csrf, ...fields }, maxRedirects: 0 });
}

const location = (response) => response.headers().location;

async function workspace(harness) {
  const response = await harness.context.request.get(harness.origin + "/api");
  assert.equal(response.status(), 200);
  return response.json();
}

async function csrf(harness) {
  await harness.page.goto(harness.origin + "/subscription");
  return harness.page.locator('input[name="csrf"]').first().inputValue();
}

function deliver(origin, fixture, signature = fixture.signature, body = fixture.body) {
  return fetch(origin + "/billing/webhook", { method: "POST", headers: { "Stripe-Signature": signature }, body });
}

async function planIs(harness, expected) {
  const actual = await workspace(harness);
  assert.equal(actual.plan, expected);
  assert.equal(actual.insight?.kind ?? null, expected === "free" ? null : expected);
  return actual;
}

async function save(harness, snapshot, count) {
  return harness.context.request.post(harness.origin + "/api", {
    headers: { ...originHeader(harness), "X-CSRF-Token": snapshot.csrf, "If-Match": snapshot.revision },
    data: { state: { tasks: Array.from({length: count}, (_, i) => ({
      id: "billing-limit-" + i, title: "Fixture", subject: "Scope", due: "2026-12-10",
      type: "Project", priority: "Medium", notes: "", steps: [],
    })), sessions: [] } },
  });
}

async function verifyStartup(provider) {
  const base = {
    PATH: process.env.PATH, HOME: process.env.HOME, NEXT_TELEMETRY_DISABLED: "1",
    APP_URL: "http://127.0.0.1:3333", DB_HOST: "127.0.0.1", DB_PORT: "3306", DB_NAME: "fixture",
    DB_USER: "fixture", DB_PASSWORD: "fixture", AUTH_SECRET: "a".repeat(64), ...provider.env,
  };
  for (const changes of [
    { STRIPE_SECRET_KEY: "sk_live_rejected" },
    { STRIPE_WEBHOOK_SECRET: "" },
    { STRIPE_PRICE_PRO_YEARLY: provider.env.STRIPE_PRICE_PRO_MONTHLY },
    { STRIPE_PRICE_ULTRA_YEARLY: "not_a_price" },
  ]) {
    const child = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "0"], {
      encoding: "utf8", timeout: 5000, env: { ...base, ...changes },
    });
    assert.equal(child.status, 1);
    assert.match(child.stderr, /Invalid server configuration \(Stripe\)/);
    assert(!child.stderr.includes(provider.env.STRIPE_SECRET_KEY));
    assert(!child.stderr.includes(provider.env.STRIPE_WEBHOOK_SECRET));
  }
}

export async function checkBilling({ origin, snapshots, openBrowser, login, runtimeDb, provider, legacyEmail,
  legacyPassword, otherEmail, otherPassword }) {
  await verifyStartup(provider);
  const other = await openBrowser(origin);
  const legacy = await openBrowser(origin);
  const guest = await openBrowser(origin);
  assert.equal((await write(guest, "/billing/checkout", "invalid", checkoutChoice)).status(), 401);
  assert.equal((await guest.context.request.get(origin + "/billing/checkout")).status(), 405);
  assert.equal((await guest.context.request.get(origin + "/billing/success?session_id=cs_test_unknown", { maxRedirects: 0 })).status(), 307);
  assert.equal((await guest.context.request.get(origin + "/subscription.php")).status(), 404);
  await guest.context.close();
  await login(legacy, legacyEmail, legacyPassword);
  await login(other, otherEmail, otherPassword);
  const legacyCsrf = await csrf(legacy);
  const token = await csrf(other);
  const original = await planIs(legacy, "free");
  const initial = await planIs(other, "free");
  assert.equal((await save(other, initial, 11)).status(), 403);
  await runtimeDb.execute(
    `INSERT INTO subscriptions (user_id,stripe_subscription_id,stripe_customer_id,plan,billing_period,status)
     SELECT id,'sub_legacy_preserved',stripe_customer_id,'pro','yearly','active' FROM users WHERE email=?`,
    [legacyEmail],
  );
  assert.equal((await write(other, "/billing/checkout", legacyCsrf, checkoutChoice)).status(), 403);
  assert.equal((await write(other, "/billing/checkout", token, checkoutChoice, { Origin: "https://example.invalid" })).status(), 403);
  assert.equal((await other.context.request.post(origin + "/subscription", { form: { plan: "ultra" } })).status(), 405);
  assert.match(location(await write(other, "/billing/checkout", token, { plan: "free" })), /billing=free$/);

  const proCard = other.page.locator(".price-card.featured");
  await proCard.getByText("₱199", { exact: false }).first().waitFor();
  await proCard.getByText("or ₱1,982.04/year · save 17%", { exact: true }).waitFor();
  await other.page.locator("[data-period=yearly]").click();
  await proCard.getByText("or ₱165.17/month equivalent", { exact: true }).waitFor();
  await other.page.locator("#currency").selectOption("usd");
  assert.equal(await other.page.locator(".price-card.featured [name=period]").inputValue(), "yearly");
  assert.equal(await other.page.locator(".price-card.featured [name=currency]").inputValue(), "usd");
  await other.page.getByText("$59.66", { exact: false }).first().waitFor();

  const price = provider.prices.get(provider.env.STRIPE_PRICE_PRO_YEARLY);
  price.currency_options.usd.unit_amount = 1;
  assert.match(location(await write(other, "/billing/checkout", token, { ...checkoutChoice, period: "yearly", currency: "usd" })), /billing=catalog$/);
  assert.equal(provider.sessions.size, 0);
  price.currency_options.usd.unit_amount = 5966;

  const selection = { ...checkoutChoice, period: "yearly", currency: "usd", amount: "1", price: "price_forged", customer: "cus_other" };
  provider.faults.createAfterWrite = 1;
  assert.match(location(await write(other, "/billing/checkout", token, selection)), /billing=unavailable$/);
  const [first, concurrent] = await Promise.all([1, 2].map(() => write(other, "/billing/checkout", token, selection)));
  assert.equal(first.status(), 303);
  assert.equal(concurrent.status(), 303);
  assert.equal(location(first), location(concurrent));
  assert.equal(provider.customers.size, 1);
  assert.equal(provider.sessions.size, 1);
  const [cancelled] = provider.sessions.values();
  assert.equal(cancelled.price, provider.env.STRIPE_PRICE_PRO_YEARLY);
  assert.equal(cancelled.currency, "usd");
  assert.equal(cancelled.quantity, 1);
  assert.equal(cancelled.metadata.user_id, cancelled.subscription_user);
  assert.match(cancelled.success_url, /\{CHECKOUT_SESSION_ID\}$/);
  assert.match(location(await write(other, "/billing/checkout", token, { ...checkoutChoice, plan: "ultra" })), /billing=open$/);
  assert.match(location(await other.context.request.get(origin + "/billing/cancel", { maxRedirects: 0 })), /billing=canceled$/);
  assert.equal(cancelled.status, "open");
  assert.match(location(await write(other, "/billing/cancel", token, {})), /billing=closed$/);
  assert.equal(cancelled.status, "expired");
  assert.equal((await legacy.context.request.get(origin + "/billing/success?session_id=" + cancelled.id)).status(), 404);
  await other.page.goto(origin + "/billing/success?session_id=" + cancelled.id);
  await other.page.getByText("This checkout ended", { exact: false }).waitFor();

  provider.faults.createAfterWrite = 1;
  assert.match(location(await write(other, "/billing/checkout", token, checkoutChoice)), /billing=unavailable$/);
  const recovered = await write(other, "/billing/checkout", token, checkoutChoice);
  assert.match(location(recovered), /^https:\/\/checkout\.stripe\.com\//);
  assert.equal(provider.customers.size, 1);
  assert.equal(provider.sessions.size, 2);
  const [, session] = provider.sessions.values();
  const pending = provider.subscription(session.customer, session.price, { status: "incomplete", invoiceStatus: "open" });
  session.status = "complete";
  session.subscription = pending.id;
  assert.equal((await deliver(origin, provider.signed("checkout.session.completed", session))).status, 200);
  await planIs(other, "free");
  assert.equal((await deliver(origin, provider.signed("checkout.session.async_payment_failed", session))).status, 200);
  await planIs(other, "free");
  const [[initialSub]] = await runtimeDb.execute("SELECT user_id, status FROM subscriptions WHERE stripe_subscription_id=?", [pending.id]);
  assert.equal(initialSub.status, "incomplete");

  session.payment_status = "paid";
  const active = provider.subscription(session.customer, session.price, { id: pending.id });
  await other.page.goto(origin + "/billing/success?session_id=" + session.id);
  await other.page.getByText("Your plan will activate", { exact: false }).waitFor();
  await planIs(other, "free");

  const activate = provider.signed("checkout.session.async_payment_succeeded", session);
  assert.equal((await deliver(origin, activate, "t=123,v1=invalid")).status, 400);
  assert.equal((await deliver(origin, activate, activate.signature, activate.body + "\n")).status, 400);
  assert.equal((await deliver(origin, provider.signed("customer.subscription.created", active, { timestamp: Math.floor(Date.now() / 1000) - 500 }))).status, 400);
  assert.equal((await deliver(origin, provider.signed("customer.subscription.created", active, { livemode: true }))).status, 400);
  assert.equal((await deliver(origin, provider.signed("customer.subscription.created", active, { apiVersion: "2024-06-20" }))).status, 400);
  provider.faults.list = 1;
  assert.equal((await deliver(origin, activate)).status, 503);
  const [[staged]] = await runtimeDb.execute("SELECT outcome,failures FROM studytrack_billing_events WHERE event_id=?", [activate.id]);
  assert.equal(staged.outcome, "pending");
  assert.equal(staged.failures, 1);
  await planIs(other, "free");
  const simultaneous = await Promise.all([deliver(origin, activate), deliver(origin, activate)]);
  assert(simultaneous.every((response) => response.status === 200));
  const pro = await planIs(other, "pro");
  const requests = provider.calls.length;
  assert.equal((await deliver(origin, activate)).status, 200);
  assert.equal(provider.calls.length, requests);
  assert.equal((await save(other, pro, 11)).status(), 200);
  assert.match(location(await write(other, "/billing/checkout", token, { plan: "free" })), /billing=active$/);
  assert.match(location(await write(other, "/billing/checkout", token, { ...checkoutChoice, plan: "ultra" })), /billing=active$/);
  assert.equal(provider.sessions.size, 2);

  if (snapshots) await captures({ origin, snapshots, openBrowser, login, otherEmail, otherPassword, sessionId: session.id });
  const renewal = provider.subscription(session.customer, session.price, { id: active.id, end: active.items.data[0].current_period_end + 3600, cancelAtEnd: true });
  assert.equal((await deliver(origin, provider.signed("invoice.paid", renewal.latest_invoice))).status, 200);
  const [[renewed]] = await runtimeDb.execute("SELECT current_period_end FROM subscriptions WHERE stripe_subscription_id=?", [active.id]);
  assert.equal(renewed.current_period_end, renewal.items.data[0].current_period_end);
  await planIs(other, "pro");
  await runtimeDb.execute("UPDATE studytrack_billing_checks SET eligible_until=UNIX_TIMESTAMP() WHERE subscription_id=?", [active.id]);
  await planIs(other, "free");
  assert.match(location(await write(other, "/billing/reconcile", token, {})), /billing=refreshed$/);
  await planIs(other, "pro");

  const overdue = provider.subscription(session.customer, session.price, { id: active.id, status: "past_due", invoiceStatus: "open" });
  assert.equal((await deliver(origin, provider.signed("invoice.payment_failed", overdue.latest_invoice))).status, 200);
  const downgraded = await planIs(other, "free");
  assert.equal(downgraded.state.tasks.length, 11);
  assert.equal((await save(other, pro, 11)).status(), 409);
  assert.equal((await save(other, downgraded, 12)).status(), 403);
  assert.equal((await save(other, downgraded, 11)).status(), 200);
  assert.equal((await deliver(origin, provider.signed("customer.subscription.updated", active, { created: 2 }))).status, 200);
  await planIs(other, "free");

  provider.subscription(session.customer, provider.env.STRIPE_PRICE_ULTRA_YEARLY, { id: active.id });
  assert.match(location(await write(other, "/billing/reconcile", token, {})), /billing=refreshed$/);
  await planIs(other, "ultra");
  const alternative = provider.subscription(session.customer, provider.env.STRIPE_PRICE_PRO_MONTHLY);
  assert.equal((await deliver(origin, provider.signed("customer.subscription.created", alternative))).status, 200);
  const canceled = provider.subscription(session.customer, provider.env.STRIPE_PRICE_ULTRA_YEARLY, { id: active.id, status: "canceled" });
  assert.equal((await deliver(origin, provider.signed("customer.subscription.deleted", canceled))).status, 200);
  await planIs(other, "pro");
  provider.subscription(session.customer, "price_unrecognized", { id: alternative.id });
  assert.match(location(await write(other, "/billing/reconcile", token, {})), /billing=refreshed$/);
  await planIs(other, "free");
  const final = provider.subscription(session.customer, provider.env.STRIPE_PRICE_PRO_MONTHLY, { id: alternative.id, status: "canceled" });
  assert.equal((await deliver(origin, provider.signed("customer.subscription.deleted", final))).status, 200);
  assert.match(location(await write(other, "/billing/checkout", token, { plan: "free" })), /billing=free$/);
  for (const [period, key] of [["monthly", "STRIPE_PRICE_ULTRA_MONTHLY"], ["yearly", "STRIPE_PRICE_ULTRA_YEARLY"]]) {
    const result = await write(other, "/billing/checkout", token, { plan: "ultra", period, currency: "php" });
    const hosted = [...provider.sessions.values()].find((checkout) => checkout.url === location(result));
    assert.equal(hosted?.price, provider.env[key]);
    assert.equal(hosted.customer, session.customer);
    assert.match(location(await write(other, "/billing/cancel", token, {})), /billing=closed$/);
  }
  assert.equal((await workspace(other)).state.tasks.length, 11);
  assert.deepEqual((await workspace(legacy)).state, original.state);
  const [[unchanged]] = await runtimeDb.execute("SELECT plan,stripe_customer_id FROM users WHERE email=?", [legacyEmail]);
  assert.equal(unchanged.plan, "pro");
  assert.equal(unchanged.stripe_customer_id, "fixture_customer");
  const [[legacyRow]] = await runtimeDb.execute("SELECT stripe_customer_id,plan,billing_period,status FROM subscriptions WHERE stripe_subscription_id='sub_legacy_preserved'");
  assert.deepEqual({ ...legacyRow }, { stripe_customer_id: "fixture_customer", plan: "pro", billing_period: "yearly", status: "active" });
  await legacy.context.close();
  await other.context.close();
  console.log("PASS: local Stripe transport, Checkout/cancel/recovery, webhook validation/replay/retry, lifecycle, price and owner checks, plan limits and preserved data.");
}

async function captures({ origin, snapshots, openBrowser, login, otherEmail, otherPassword, sessionId }) {
  mkdirSync(snapshots, { recursive: true });
  const metrics = await Promise.all([1440, 1024, 768, 390].map(async (width) => {
    const harness = await openBrowser(origin, width);
    await login(harness, otherEmail, otherPassword);
    await awaitSurface(harness);
    const rows = [];
    for (const [view, url, baseline] of [
      ["subscription", "/subscription", resolve("../../docs/migration/baselines/workspace/php", `subscription-${width}.jpg`)],
      ["billing-success", "/billing/success?session_id=" + sessionId, resolve("../../docs/migration/baselines/php", `billing-success-${width}.jpg`)],
    ]) {
      await harness.page.goto(origin + url);
      const file = join(snapshots, `${view}-${width}.jpg`);
      await harness.page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 88, animations: "disabled" });
      const [reference, migrated] = await Promise.all([sharp(baseline).metadata(), sharp(file).metadata()]);
      rows.push({ view, viewport: width, php: [reference.width, reference.height], next: [migrated.width, migrated.height] });
    }
    await harness.context.close();
    return rows;
  }));
  writeFileSync(join(snapshots, "dimensions.json"), JSON.stringify(metrics.flat(), null, 2) + "\n");
}
