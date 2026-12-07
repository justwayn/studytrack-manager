import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const client = "test.apps.googleusercontent.com";
const secret = randomBytes(24).toString("hex");
const paramsFrom = (location) => new URL(location).searchParams;

export async function googleFixture(origin, sensitive) {
  const trusted = await generateKeyPair("RS256");
  const foreign = await generateKeyPair("RS256");
  const key = await exportJWK(trusted.publicKey);
  const codes = new Map();
  let exchanges = 0;
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (req.url === "/oauth2/v3/certs") return send(200, { keys: [{ ...key, kid: "local", alg: "RS256", use: "sig" }] });
    if (req.url !== "/token" || req.method !== "POST") return send(404, {});
    exchanges++;
    let body = "";
    for await (const chunk of req) body += chunk;
    const form = new URLSearchParams(body);
    const code = form.get("code");
    const scenario = codes.get(code);
    codes.delete(code);
    if (!scenario || form.get("client_id") !== client || form.get("client_secret") !== secret ||
        form.get("redirect_uri") !== origin + "/google-callback" || form.get("grant_type") !== "authorization_code" ||
        !form.get("code_verifier") ||
        createHash("sha256").update(form.get("code_verifier")).digest("base64url") !== scenario.challenge) {
      return send(400, { error: "invalid_grant" });
    }
    const { badSignature, ...claims } = scenario.claims;
    const idToken = await new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid: "local" })
      .sign(badSignature ? foreign.privateKey : trusted.privateKey);
    sensitive.push(idToken);
    return send(200, { id_token: idToken });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  sensitive.push(secret);
  return {
    env: { GOOGLE_CLIENT_ID: client, GOOGLE_CLIENT_SECRET: secret, GOOGLE_REDIRECT_URI: origin + "/google-callback",
      STUDYTRACK_GOOGLE_FIXTURE_PORT: String(server.address().port) },
    async close() { await new Promise((done) => server.close(done)); },
    exchanges: () => exchanges,
    callback(params, overrides) {
      const code = randomBytes(16).toString("hex");
      const state = params.get("state");
      const iat = Math.floor(Date.now() / 1000);
      const claims = { sub: "subject_new", email: "new@gmail.com", email_verified: true, given_name: "Fixture",
        family_name: "Student", iss: "https://accounts.google.com", aud: client, iat, exp: iat + 300,
        nonce: params.get("nonce"), ...overrides };
      sensitive.push(code, state, params.get("nonce"));
      codes.set(code, { challenge: params.get("code_challenge"), claims });
      return "/google-callback?" + new URLSearchParams({ state, code });
    },
  };
}

export async function checkGoogle({ origin, openBrowser, google, runtimeDb, login, legacyEmail, legacyPassword, sensitive }) {
  const account = (email) => runtimeDb.execute(
    "SELECT id,email,google_id,verified,password_hash,workspace FROM users WHERE email=?", [email],
  ).then(([[row]]) => row);
  await runtimeDb.execute("UPDATE users SET google_id='php_linked' WHERE email='google@example.invalid'");
  await runtimeDb.execute("UPDATE users SET email='pending@gmail.com' WHERE email='pending@example.invalid'");
  await runtimeDb.execute("UPDATE users SET email='linked@gmail.com' WHERE email=?", [legacyEmail]);
  await runtimeDb.execute(
    "INSERT INTO users (first_name,last_name,email,education_level,verified,created_at) VALUES ('Local','Fixture','álu@gmail.com','Other',1,UTC_TIMESTAMP())",
  );
  const baseline = await account("linked@gmail.com");
  const student = await openBrowser(origin);
  const stranger = await openBrowser(origin);
  const get = (browser, path) => browser.context.request.get(origin + path, { maxRedirects: 0 });
  const hop = async (browser, path) => (await get(browser, path)).headers().location;
  const start = async (browser = student) => {
    const result = await get(browser, "/auth/google");
    assert.equal(result.status(), 303);
    assert.equal(result.headers()["cache-control"], "private, no-store");
    assert.match(result.headers().location, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
    const params = paramsFrom(result.headers().location);
    assert.equal(params.get("client_id"), client);
    assert.equal(params.get("redirect_uri"), origin + "/google-callback");
    assert.equal(params.get("scope"), "openid email profile");
    assert.equal(params.get("code_challenge_method"), "S256");
    const cookie = (await browser.context.cookies()).find(({ name }) => name === "studytrack_google");
    assert(cookie?.httpOnly && cookie.sameSite === "Lax");
    sensitive.push(cookie.value);
    return params;
  };
  assert.equal(await hop(student, "/auth?action=google"), "/auth/google");
  const params = await start();
  const path = google.callback(params, { sub: "php_linked", email: "google@example.invalid" });
  assert.match(await hop(stranger, path), /notice=google-state$/);
  const invalidState = new URL(path, origin);
  invalidState.searchParams.set("state", "X".repeat(43));
  assert.match(await hop(student, invalidState.pathname + invalidState.search), /notice=google-state$/);
  assert.equal(google.exchanges(), 0);
  const last = await Promise.all([hop(student, path), hop(student, path)]);
  assert.deepEqual(last.sort(), ["/auth?action=login&notice=google-state", "/welcome"]);
  assert.equal(google.exchanges(), 1);
  assert.equal((await get(student, "/dashboard")).status(), 200);

  const expired = await start();
  await runtimeDb.execute("UPDATE studytrack_google_attempts SET expires_at=UTC_TIMESTAMP(6)");
  assert.match(await hop(student, google.callback(expired, {})), /notice=google-state$/);
  const cancelled = await start();
  assert.match(await hop(student, "/google-callback?" + new URLSearchParams({
    state: cancelled.get("state"), error: "access_denied",
  })), /notice=google-canceled$/);

  for (const claims of [
    { nonce: "mismatch" }, { aud: "wrong-client" }, { azp: "wrong-client" }, { iss: "https://example.invalid" },
    { exp: 1 }, { email_verified: false }, { badSignature: true },
  ]) assert.match(await hop(student, google.callback(await start(), claims)), /notice=google-failed$/);
  assert.equal(await account("new@gmail.com"), undefined);

  for (const claims of [
    { email: "pending@gmail.com" }, { email: "other@example.invalid" },
    { sub: "php_linked", email: "linked@gmail.com" }, { email: "new@example.invalid" }, { email: "alu@gmail.com" },
  ]) assert.match(await hop(student, google.callback(await start(), claims)), /notice=google-account$/);
  assert.equal((await account("pending@gmail.com")).verified, 0);
  assert.equal((await account("linked@gmail.com")).google_id, null);
  assert.equal((await account("álu@gmail.com")).google_id, null);
  assert.equal(await account("new@example.invalid"), undefined);

  await login(student, "linked@gmail.com", legacyPassword);
  const before = (await student.context.cookies()).find(({ name }) => name === "studytrack_auth").value;
  sensitive.push(before);
  assert.equal(await hop(student, google.callback(await start(), { sub: "attach_verified", email: "linked@gmail.com" })), "/welcome");
  const after = (await student.context.cookies()).find(({ name }) => name === "studytrack_auth").value;
  sensitive.push(after);
  assert.notEqual(after, before);
  const [[revoked]] = await runtimeDb.execute("SELECT COUNT(*) AS count FROM studytrack_identity_sessions WHERE token_hash=?",
    [createHash("sha256").update(before).digest()]);
  assert.equal(Number(revoked.count), 0);
  const attached = await account("linked@gmail.com");
  assert.equal(attached.google_id, "attach_verified");
  assert.equal(attached.id, baseline.id);
  assert.equal(attached.workspace, baseline.workspace);
  assert.equal(attached.password_hash, baseline.password_hash);
  assert.match(await hop(student, google.callback(await start(), { sub: "different", email: "linked@gmail.com" })), /notice=google-account$/);
  assert.equal(await hop(stranger, google.callback(await start(stranger), {})), "/welcome");
  const created = await account("new@gmail.com");
  assert.equal(created.google_id, "subject_new");
  assert.equal(created.password_hash, null);
  assert.equal(created.verified, 1);
  assert.equal(await hop(stranger, google.callback(await start(stranger), { email: "changed@gmail.com" })), "/welcome");
  assert.equal(await account("changed@gmail.com"), undefined);
  assert.equal((await get(stranger, "/dashboard")).status(), 200);
  await student.context.close();
  await stranger.context.close();
  console.log("PASS: Google authorization contract, signature and claim validation, one-time browser-bound state, PKCE, account association and session rotation.");
}
