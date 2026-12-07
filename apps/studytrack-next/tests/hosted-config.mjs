import assert from "node:assert/strict";
import test from "node:test";
import { readServerConfig } from "../server/config/env.ts";

const hosted = {
  NODE_ENV: "production",
  STUDYTRACK_HOSTED_MVP: "1",
  APP_URL: "https://studytrack.example.invalid",
  AUTH_SECRET: "f".repeat(64),
  DB_HOST: "mysql.example.invalid",
  DB_PORT: "3306",
  DB_NAME: "studytrack",
  DB_USER: "fixture_runtime",
  DB_PASSWORD: "fixture-value",
  GOOGLE_CLIENT_ID: "fixture.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "fixture-value",
  GOOGLE_REDIRECT_URI: "https://studytrack.example.invalid/google-callback",
  SMTP_HOST: "smtp.example.invalid",
  SMTP_PORT: "587",
  SMTP_USERNAME: "sender@example.invalid",
  SMTP_PASSWORD: "fixture-value",
  MAIL_FROM: "sender@example.invalid",
};

test("hosted mode requires providers and leaves billing disabled", () => {
  for (const env of [hosted, { ...hosted, STUDYTRACK_HOSTED_MVP: "", VERCEL: "1", VERCEL_ENV: "preview" }]) {
    const settings = readServerConfig(env);
    assert.equal(settings.hostedMvp, true);
    assert.equal(settings.stripe, undefined);
  }
  assert.throws(() => readServerConfig({ NODE_ENV: "production", VERCEL: "1", VERCEL_ENV: "production" }), /public HTTPS origin/);
  assert.throws(() => readServerConfig({ ...hosted, STUDYTRACK_LOCAL_DEVELOPMENT: "1" }), /development launcher/);
  assert.throws(() => readServerConfig({ NODE_ENV: "production", STUDYTRACK_LOCAL_DEVELOPMENT: "1" }), /development launcher/);
  assert.throws(() => readServerConfig({ ...hosted, NODE_TLS_REJECT_UNAUTHORIZED: "0" }), /TLS verification/);
  assert.throws(() => readServerConfig({ ...hosted, DB_PASSWORD: "" }), /database\): DB_PASSWORD/);
  assert.throws(() => readServerConfig({ ...hosted, DB_SOCKET_PATH: "/private/tmp/studytrack.sock" }), /remote MySQL/);
  assert.throws(() => readServerConfig({ ...hosted, DB_HOST: "localhost." }), /remote MySQL/);
  assert.throws(() => readServerConfig({ ...hosted, DB_HOST: "192.0.2.7" }), /remote MySQL/);
  assert.throws(() => readServerConfig({ ...hosted, SMTP_HOST: "127.0.0.1" }), /external TLS SMTP/);
  assert.throws(() => readServerConfig({ ...hosted, SMTP_PORT: "25" }), /port 465 or 587/);
  assert.throws(() => readServerConfig({ ...hosted, GOOGLE_REDIRECT_URI: "https://wrong.example.invalid/google-callback" }), /matching callback/);
  assert.throws(() => readServerConfig({
    ...hosted, STRIPE_SECRET_KEY: "sk_test_fixture", STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    STRIPE_PRICE_PRO_MONTHLY: "price_pro_month", STRIPE_PRICE_PRO_YEARLY: "price_pro_year",
    STRIPE_PRICE_ULTRA_MONTHLY: "price_ultra_month", STRIPE_PRICE_ULTRA_YEARLY: "price_ultra_year",
  }), /leave Stripe settings empty/);
});
