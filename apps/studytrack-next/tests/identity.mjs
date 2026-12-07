import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";
import mysql from "mysql2/promise";
import { chromium } from "playwright-core";
import { SMTPServer } from "smtp-server";
import { checkWorkspace } from "./workspace.mjs";
import { stripeFixture } from "./stripe-fixture.mjs";
import { checkBilling } from "./billing.mjs";
import { runPhase7 } from "./phase7.mjs";
import { checkGoogle, googleFixture } from "./google.mjs";
import { isolatedSettings } from "../scripts/environment.mjs";
import { findMySQL, findOpenSSL, findPHP } from "../scripts/local-tools.mjs";

const mysqlTool = findMySQL("TEST");
const php = findPHP("TEST");
const openssl = findOpenSSL();
console.log(`Fixture tools: MySQL ${mysqlTool.version} at ${mysqlTool.binary}, PHP ${php.version} at ${php.binary}.`);
const root = mkdtempSync(join(realpathSync(tmpdir()), "studytrack-identity-"));
const socket = join(root, "db.sock");
const source = resolve("../..");
const database = "studytrack_identity_fixture";
const phpEnv = { PATH: process.env.PATH, DB_HOST: "localhost", DB_NAME: database, DB_USER: "root" };
const runtimePassword = randomBytes(24).toString("hex");
const mailPassword = randomBytes(24).toString("hex");
const secret = randomBytes(32).toString("hex");
const password = () => "Fixture!A1" + randomBytes(12).toString("hex");
const legacyPassword = password();
const otherPassword = "Ω🙂" + password();
const newPassword = password();
const replacementPassword = password();
const workspace = JSON.stringify({ tasks: [{ id: "legacy-preserved", title: "Stored assignment", subject: "Legacy",
  due: "2026-12-10", type: "Project", priority: "Medium", notes: "", steps: [] }], sessions: [] });
const sensitive = [runtimePassword, mailPassword, secret, legacyPassword, otherPassword, newPassword, replacementPassword];
const legacyEmail = "baseline@example.invalid";
const otherEmail = "other@example.invalid";
const pendingEmail = "pending@example.invalid";
const registerEmail = "phase3@example.invalid";
const avatarSource = resolve("public/assets/studytrack-logo.png");
const snapshots = process.env.STUDYTRACK_TEST_SCREENSHOTS;
const codeQueue = new Map();
const appLogs = [];
const dbLogs = [];
let mysqlServer, runtimeDb, app, smtp, browser, legacyApp, provider, google;

function exec(file, args, options = {}) {
  return execFileSync(file, args, { stdio: ["pipe", "pipe", "pipe"], ...options });
}

async function eventually(check, message) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await delay(150);
  }
  throw new Error(message);
}

async function temporaryPort() {
  const server = createServer();
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address();
  await new Promise((done) => server.close(done));
  return port;
}

function fixturePhp(data) {
  return exec(php.binary, [...php.flags, "-d", "pdo_mysql.default_socket=" + socket, "tests/legacy-fixture.php"], {
    input: JSON.stringify(data),
    env: phpEnv,
  });
}

async function startDatabase() {
  const { base, binary: mysqld } = mysqlTool;
  const datadir = join(root, "mysql");
  mkdirSync(datadir);
  const config = ["--no-defaults", "--datadir=" + datadir, "--mysqlx=OFF", ...(base ? ["--basedir=" + base] : [])];
  exec(mysqld, [...config, "--initialize-insecure"]);
  mysqlServer = spawn(mysqld, [...config, "--skip-networking", "--socket=" + socket, "--pid-file=" + join(root, "mysql.pid")]);
  let spawnError;
  mysqlServer.once("error", (error) => { spawnError = error; });
  mysqlServer.stderr.on("data", (data) => dbLogs.push(String(data)));
  await eventually(async () => {
    if (spawnError || mysqlServer.exitCode !== null || mysqlServer.signalCode !== null) {
      throw new Error(`Disposable MySQL failed during startup (${spawnError?.code ?? mysqlServer.exitCode ?? mysqlServer.signalCode}).`);
    }
    let admin;
    try { admin = await mysql.createConnection({ socketPath: socket, user: "root", connectTimeout: 500 }); }
    catch { return false; }
    try {
      const [[server]] = await admin.query("SELECT @@datadir AS data_dir, @@socket AS socket_path, @@skip_networking AS isolated");
      assert.equal(resolve(server.data_dir), datadir, "Refusing to seed a database outside the disposable test fixture.");
      assert.equal(server.socket_path, socket);
      assert.equal(Number(server.isolated), 1);
      return true;
    } finally { await admin.end(); }
  }, "Disposable MySQL did not become ready on its private socket.");
  fixturePhp({
    operation: "seed", source,
    accounts: [
      { name: "Baseline", family: "Student", email: legacyEmail, password: legacyPassword, verified: true, plan: "pro", customer: "fixture_customer", workspace },
      { name: "Other", email: otherEmail, password: otherPassword, verified: true },
      { name: "Pending", email: pendingEmail, password: otherPassword, verified: false },
      { name: "Google", email: "google@example.invalid", verified: true },
    ],
  });
  runtimeDb = await mysql.createConnection({ socketPath: socket, user: "root", database, multipleStatements: false });
  for (const file of ["sql/identity.sql", "sql/billing.sql", "sql/google.sql"]) {
    for (const statement of readFileSync(file, "utf8").split(";").map((sql) => sql.trim()).filter(Boolean)) {
      await runtimeDb.query(statement);
    }
  }
  await runtimeDb.query("CREATE USER 'identity_fixture'@'localhost' IDENTIFIED BY ?", [runtimePassword]);
  await runtimeDb.query(`GRANT SELECT (id, email, password_hash, verified, first_name, last_name, age, education_level, avatar_data, workspace, plan, stripe_customer_id, google_id),
    INSERT (email, password_hash, first_name, last_name, age, education_level, created_at, google_id, verified),
    UPDATE (password_hash, verified, first_name, last_name, age, education_level, avatar_data, workspace, plan, stripe_customer_id, google_id)
    ON \`${database}\`.users TO 'identity_fixture'@'localhost'`);
  for (const table of ["subscriptions", "studytrack_billing_checkout", "studytrack_billing_events", "studytrack_billing_checks"]) {
    await runtimeDb.query(`GRANT SELECT, INSERT, UPDATE ON \`${database}\`.${table} TO 'identity_fixture'@'localhost'`);
  }
  for (const table of ["studytrack_identity_sessions", "studytrack_identity_rates", "studytrack_google_attempts"]) {
    await runtimeDb.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON \`${database}\`.${table} TO 'identity_fixture'@'localhost'`);
  }
}

async function startMail() {
  const key = join(root, "smtp.key");
  const cert = join(root, "smtp.crt");
  exec(openssl.binary, ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
    "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1",
    "-keyout", key, "-out", cert]);
  smtp = new SMTPServer({
    key: readFileSync(key), cert: readFileSync(cert), disabledCommands: ["AUTH PLAIN"],
    authMethods: ["LOGIN"],
    onAuth(auth, session, done) {
      if (!session.secure || auth.username !== "fixture" || auth.password !== mailPassword) {
        return done(new Error("Invalid test SMTP authentication."));
      }
      done(null, { user: "fixture" });
    },
    onData(stream, session, done) {
      let message = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk) => { message += chunk; });
      stream.on("end", () => {
        const code = /one-time code is: (\d{6})/.exec(message)?.[1];
        const to = session.envelope.rcptTo[0]?.address;
        if (!code || !to || !to.endsWith("@example.invalid")) return done(new Error("Unexpected fixture email."));
        sensitive.push(code);
        const queue = codeQueue.get(to) ?? [];
        queue.push(code);
        codeQueue.set(to, queue);
        done();
      });
    },
  });
  await new Promise((done) => smtp.listen(0, "127.0.0.1", done));
  return { port: smtp.server.address().port, cert };
}

async function nextCode(email) {
  await eventually(() => codeQueue.get(email)?.length, "Fixture SMTP did not receive a code.");
  return codeQueue.get(email).shift();
}

async function startApp() {
  const mail = await startMail();
  if (process.argv.includes("--workspace") || process.argv.includes("--billing") || process.argv.includes("--phase7")) {
    provider = await stripeFixture();
    sensitive.push(provider.env.STRIPE_SECRET_KEY, provider.env.STRIPE_WEBHOOK_SECRET);
  }
  const port = await temporaryPort();
  const origin = "http://127.0.0.1:" + port;
  if (process.argv.includes("--google")) google = await googleFixture(origin, sensitive);
  const preload = provider ? ["--import", "./tests/stripe-transport.mjs"] :
    google ? ["--import", "./tests/google-transport.mjs"] : [];
  app = spawn(process.execPath, [...preload, "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: {
      ...isolatedSettings,
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NEXT_TELEMETRY_DISABLED: "1",
      WORKSPACE_BROWSER_TOOLS: process.argv.includes("--workspace") ? "1" : "",
      APP_URL: origin,
      AUTH_SECRET: secret,
      DB_HOST: "localhost",
      DB_PORT: "3306",
      DB_SOCKET_PATH: socket,
      DB_NAME: database,
      DB_USER: "identity_fixture",
      DB_PASSWORD: runtimePassword,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(mail.port),
      SMTP_USERNAME: "fixture",
      SMTP_PASSWORD: mailPassword,
      MAIL_FROM: "fixture@example.invalid",
      NODE_EXTRA_CA_CERTS: mail.cert,
      ...provider?.env,
      ...google?.env,
    },
  });
  for (const stream of [app.stdout, app.stderr]) stream.on("data", (data) => appLogs.push(String(data)));
  await eventually(async () => {
    try { return (await fetch(origin + "/auth")).ok; } catch { return false; }
  }, "Next.js production server was not ready. Run npm run build first.");
  return origin;
}

async function openBrowser(origin, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", timezoneId: "Asia/Manila" });
  await context.route("**/*", (route) => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  return { context, page, origin };
}

function at(harness, path) {
  return harness.page.goto(harness.origin + path);
}

function fill(page, name, value) {
  return page.locator(`[name="${name}"]`).fill(value);
}

function button(page, name) {
  return page.getByRole("button", { name, exact: true });
}

async function login(harness, email, secret, target = "/dashboard") {
  const { page, origin } = harness;
  await at(harness, "/auth?action=login");
  await fill(page, "email", email);
  await fill(page, "password", secret);
  await button(page, "Sign in").click();
  await page.waitForURL(origin + target);
}

async function requestReset(harness, email) {
  await at(harness, "/auth?action=forgot");
  await fill(harness.page, "email", email);
  await button(harness.page, "Send reset OTP").click();
  await harness.page.waitForURL(harness.origin + "/auth?action=reset");
}

async function registration(harness) {
  const { page, origin } = harness;
  await at(harness, "/auth?action=register");
  await fill(page, "first_name", "Phase");
  await fill(page, "last_name", "Fixture");
  await fill(page, "age", "20");
  await button(page, "Continue").click();
  const toggle = page.getByRole("button", { name: "Show password" }).first();
  await toggle.click();
  assert.equal(await page.locator('[name="password"]').getAttribute("type"), "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await fill(page, "email", registerEmail);
  await fill(page, "password", newPassword);
  await fill(page, "password_confirmation", newPassword);
  await button(page, "Create account").click();
  await page.waitForURL(origin + "/auth?action=verify");
}

async function currentToken(context, kind) {
  const cookie = (await context.cookies()).find((item) => item.name === "studytrack_" + kind);
  assert(cookie && cookie.httpOnly && cookie.sameSite === "Lax" && cookie.path === "/" && !cookie.secure);
  sensitive.push(cookie.value);
  return { cookie, digest: createHash("sha256").update(cookie.value).digest() };
}

async function snapshot(harness, name, width) {
  if (snapshots) await harness.page.screenshot({ path: join(snapshots, `${name}-${width}.jpg`), quality: 88, fullPage: true, animations: "disabled" });
}

async function visualEvidence(origin) {
  if (!snapshots) return;
  mkdirSync(snapshots, { recursive: true });
  for (const width of [1440, 390]) {
    const harness = await openBrowser(origin, width);
    for (const mode of ["login", "register", "forgot", "verify", "reset"]) {
      await at(harness, "/auth?action=" + mode);
      await snapshot(harness, mode, width);
      if (mode === "register") {
        await fill(harness.page, "first_name", "Phase");
        await fill(harness.page, "last_name", "Fixture");
        await fill(harness.page, "age", "20");
        await button(harness.page, "Continue").click();
        await harness.page.locator('[name="password_confirmation"]').waitFor();
        await snapshot(harness, "register-security", width);
      }
    }
    await login(harness, legacyEmail, legacyPassword);
    await at(harness, "/welcome");
    await snapshot(harness, "welcome", width);
    await at(harness, "/profile");
    await snapshot(harness, "profile", width);
    await harness.context.close();
  }
}

async function checkLegacyAndProfile(origin) {
  const harness = await openBrowser(origin);
  const { page, context } = harness;
  const [[original]] = await runtimeDb.execute("SELECT id, password_hash FROM users WHERE email=?", [legacyEmail]);
  for (const path of ["/profile", "/welcome", "/dashboard", "/planner", "/focus", "/deadlines", "/calendar", "/subscription"]) {
    const response = await context.request.get(origin + path, { maxRedirects: 0 });
    assert.equal(response.status(), 307);
    assert.equal(response.headers().location, "/auth?action=login");
  }
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 401);
  assert.equal((await context.request.get(origin + "/logout")).status(), 405);
  assert.equal((await context.request.get(origin + "/billing/checkout")).status(), 405);
  assert.equal((await context.request.get(origin + "/subscription.php")).status(), 404);
  await page.goto(origin + "/google-callback");
  await page.getByText("Google sign-in is temporarily unavailable.").waitFor();
  await login(harness, "absent@example.invalid", legacyPassword, "/auth?action=login&notice=login");
  await login(harness, "google@example.invalid", legacyPassword, "/auth?action=login&notice=login");
  await login(harness, legacyEmail, otherPassword, "/auth?action=login&notice=login");
  await login(harness, legacyEmail.toUpperCase(), legacyPassword);
  const first = await currentToken(context, "auth");
  await login(harness, legacyEmail, legacyPassword);
  const second = await currentToken(context, "auth");
  assert.notEqual(first.cookie.value, second.cookie.value);
  const replay = await browser.newContext();
  await replay.addCookies([first.cookie]);
  assert.equal((await replay.request.get(origin + "/profile/avatar")).status(), 401);
  await replay.close();

  await at(harness, "/profile?user_id=2");
  await page.getByText(legacyEmail).waitFor();
  await page.getByRole("heading", { name: "My profile.", exact: true }).waitFor();
  assert.equal(await page.locator(".profile-saved-name").textContent(), "Baseline Student");
  await fill(page, "first_name", "<b>Literal</b>");
  await page.locator('input[type="file"]').setInputFiles({
    name: "fixture.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await page.getByRole("alert").filter({ hasText: "Choose a valid JPG" }).waitFor();
  assert.equal(await page.locator('input[type="file"]').evaluate((input) => input.files.length), 0);

  // Assign the file without dispatching change to exercise server validation independently.
  await page.locator('input[type="file"]').evaluate((input) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "fixture.svg", { type: "image/svg+xml" }));
    input.files = transfer.files;
  });
  await button(page, "Save profile").click();
  await page.waitForURL(origin + "/profile?notice=avatar");
  await fill(page, "first_name", "<b>Literal</b>");
  await page.locator('input[type="file"]').setInputFiles(avatarSource);
  await page.getByText("Unsaved preview", { exact: true }).waitFor();
  await button(page, "Save profile").click();
  await page.waitForURL(origin + "/profile?notice=saved");
  assert.equal(await page.locator(".profile-saved-name").textContent(), "<b>Literal</b> Student");
  assert.equal(await page.locator(".profile-saved-name b").count(), 0);
  const avatar = await context.request.get(origin + "/profile/avatar?user_id=2");
  assert.equal(avatar.status(), 200);
  assert.equal(avatar.headers()["content-type"], "image/png");
  assert.match(avatar.headers()["cache-control"], /no-store/);
  const other = await openBrowser(origin);
  await login(other, otherEmail, otherPassword);
  await at(other, "/profile?user_id=1");
  await other.page.getByText(otherEmail).waitFor();
  assert.equal((await other.context.request.get(origin + "/profile/avatar?user_id=1")).status(), 404);
  await other.context.close();

  assert.equal((await context.request.post(origin + "/logout", { headers: { Origin: "https://other.invalid" } })).status(), 403);
  assert.equal((await context.request.post(origin + "/logout")).status(), 403);
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 200);
  await button(page, "Log out").click();
  await page.waitForURL(origin + "/");
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 401);
  await context.addCookies([second.cookie]);
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 401);
  await login(harness, legacyEmail, legacyPassword);
  const last = await currentToken(context, "auth");
  await runtimeDb.execute("UPDATE studytrack_identity_sessions SET expires_at=UTC_TIMESTAMP(6) WHERE token_hash=?", [last.digest]);
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 401);
  const [[stored]] = await runtimeDb.execute("SELECT id, password_hash, plan, stripe_customer_id, workspace FROM users WHERE email=?", [legacyEmail]);
  assert.match(stored.password_hash, /^\$2y\$/);
  assert.equal(stored.id, original.id);
  assert.equal(stored.password_hash, original.password_hash);
  assert.equal(stored.plan, "pro");
  assert.equal(stored.stripe_customer_id, "fixture_customer");
  assert.equal(stored.workspace, workspace);
  await context.close();
  console.log("PASS: PHP hashes, session rotation/expiry/logout, protected routes, owner-only profile/avatar, and preserved plan/workspace.");
}

async function checkChallenges(origin) {
  const harness = await openBrowser(origin);
  const { page, context } = harness;
  await registration(harness);
  await snapshot(harness, "verify-active", 1440);
  const pending = await currentToken(context, "flow");
  assert.equal((await context.request.get(origin + "/profile/avatar")).status(), 401);
  const initial = await nextCode(registerEmail);
  const [[stored]] = await runtimeDb.execute("SELECT otp_hash, user_id FROM studytrack_identity_sessions WHERE token_hash=?", [pending.digest]);
  assert.equal(stored.otp_hash.length, 32);
  assert(!stored.otp_hash.includes(Buffer.from(initial)));

  await button(page, "Resend code").click();
  await page.waitForURL(origin + "/auth?action=verify&notice=sent");
  const [[duringCooldown]] = await runtimeDb.execute("SELECT otp_hash FROM studytrack_identity_sessions WHERE token_hash=?", [pending.digest]);
  assert.deepEqual(duringCooldown.otp_hash, stored.otp_hash);

  await runtimeDb.execute("UPDATE studytrack_identity_sessions SET otp_expires_at=UTC_TIMESTAMP(6), resend_at=UTC_TIMESTAMP(6) WHERE token_hash=?", [pending.digest]);
  await fill(page, "otp", initial);
  await button(page, "Continue").click();
  await page.waitForURL(origin + "/auth?action=verify&notice=otp");
  await button(page, "Resend code").click();
  await page.waitForURL(origin + "/auth?action=verify&notice=sent");
  const refreshed = await nextCode(registerEmail);
  const wrong = refreshed === "100000" ? "100001" : "100000";
  for (let attempt = 0; attempt < 5; attempt++) {
    await fill(page, "otp", wrong);
    const submitted = page.waitForResponse((response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === "/auth");
    await button(page, "Continue").click();
    await submitted;
    await eventually(async () => {
      const [[row]] = await runtimeDb.execute("SELECT attempts FROM studytrack_identity_sessions WHERE token_hash=?", [pending.digest]);
      return row.attempts === attempt + 1;
    }, "Incorrect OTP did not consume an attempt.");
    await page.getByText("That OTP is invalid or expired.", { exact: true }).waitFor();
  }
  await fill(page, "otp", refreshed);
  await button(page, "Continue").click();
  await page.waitForURL(origin + "/auth?action=verify&notice=otp");

  await runtimeDb.execute("UPDATE studytrack_identity_sessions SET resend_at=UTC_TIMESTAMP(6) WHERE token_hash=?", [pending.digest]);
  await button(page, "Resend code").click();
  await page.waitForURL(origin + "/auth?action=verify&notice=sent");
  const valid = await nextCode(registerEmail);
  await fill(page, "otp", valid);
  await button(page, "Continue").click();
  await page.waitForURL(origin + "/welcome");
  const loggedIn = await currentToken(context, "auth");
  assert.notEqual(loggedIn.cookie.value, pending.cookie.value);
  const [[used]] = await runtimeDb.execute("SELECT COUNT(*) AS count FROM studytrack_identity_sessions WHERE token_hash=?", [pending.digest]);
  assert.equal(Number(used.count), 0);

  const parallel = await openBrowser(origin);
  await login(parallel, registerEmail, newPassword);
  await requestReset(harness, "unknown@example.invalid");
  assert.equal(codeQueue.get("unknown@example.invalid"), undefined);
  await requestReset(harness, registerEmail);
  await snapshot(harness, "reset-active", 1440);
  const recovery = await nextCode(registerEmail);
  await fill(page, "otp", recovery);
  await fill(page, "password", replacementPassword);
  await fill(page, "password_confirmation", replacementPassword);
  await button(page, "Continue").click();
  await page.waitForURL(origin + "/auth?action=login&notice=reset");
  assert.equal((await parallel.context.request.get(origin + "/profile/avatar")).status(), 401);
  await login(harness, registerEmail, newPassword, "/auth?action=login&notice=login");
  await login(harness, registerEmail, replacementPassword);
  const [[account]] = await runtimeDb.execute("SELECT password_hash, verified FROM users WHERE id=?", [stored.user_id]);
  assert.equal(account.verified, 1);
  fixturePhp({ operation: "verify", password: replacementPassword, hash: account.password_hash });
  await parallel.context.close();
  await context.close();

  const pendingLegacy = await openBrowser(origin);
  await login(pendingLegacy, pendingEmail, otherPassword, "/auth?action=verify");
  assert.equal((await pendingLegacy.context.request.get(origin + "/profile/avatar")).status(), 401);
  await nextCode(pendingEmail);
  await pendingLegacy.context.close();
  console.log("PASS: registration, STARTTLS delivery, OTP expiry/resend/attempt limits, password reset and PHP verification of the Next.js hash.");
}

async function checkLoginLimit(origin) {
  const harness = await openBrowser(origin);
  for (let attempt = 0; attempt < 10; attempt++) {
    await login(harness, "rate-limit@example.invalid", otherPassword, "/auth?action=login&notice=login");
  }
  await login(harness, "rate-limit@example.invalid", otherPassword, "/auth?action=login&notice=rate");
  await harness.context.close();
  console.log("PASS: login rate limit rejects further attempts within the window.");
}

async function startLegacy() {
  const legacyDir = join(root, "legacy");
  mkdirSync(legacyDir);
  for (const name of ["public", "src", "router.php"]) cpSync(join(source, name), join(legacyDir, name), { recursive: true });
  mkdirSync(join(legacyDir, "data"), { mode: 0o700 });
  const port = await temporaryPort();
  const origin = "http://127.0.0.1:" + port;
  legacyApp = spawn(php.binary, [...php.flags, "-d", "pdo_mysql.default_socket=" + socket, "-S", "127.0.0.1:" + port, "-t", "public", "router.php"], {
    cwd: legacyDir, env: phpEnv,
    stdio: "ignore",
  });
  await eventually(async () => {
    try { return (await fetch(origin)).ok; } catch { return false; }
  }, "Legacy PHP comparison server was not ready.");
  return origin;
}

async function run() {
  await startDatabase();
  const origin = await startApp();
  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    if (!error.message.includes("Executable doesn't exist")) throw error;
    throw new Error("Playwright's Chromium headless shell is missing. Run: npm --prefix apps/studytrack-next exec -- playwright-core install --only-shell chromium");
  }
  if (process.argv.includes("--billing")) {
    await checkBilling({ origin, snapshots, openBrowser, login, runtimeDb, provider, legacyEmail, legacyPassword, otherEmail, otherPassword });
  } else if (process.argv.includes("--phase7")) {
    const phpOrigin = await startLegacy();
    await runPhase7({ origin, phpOrigin, browser, openBrowser, login, runtimeDb, otherEmail, otherPassword });
  } else if (process.argv.includes("--workspace")) {
    const phpOrigin = snapshots ? await startLegacy() : null;
    await checkWorkspace({ origin, phpOrigin, snapshots, browser, openBrowser, login, runtimeDb, legacyEmail, legacyPassword, otherEmail, otherPassword });
  } else if (google) {
    await checkGoogle({ origin, openBrowser, login, google, runtimeDb, legacyEmail, legacyPassword, sensitive });
  } else {
    await visualEvidence(origin);
    await checkLegacyAndProfile(origin);
    await checkChallenges(origin);
    await checkLoginLimit(origin);
  }
  const combined = appLogs.join("");
  for (const value of sensitive) assert(!combined.includes(value), "Sensitive fixture material reached application logs");
  assert(!combined.includes("Identity email delivery failed."), "Local SMTP deliveries failed");
  console.log("PASS: no fixture credential, OTP or session token appeared in application logs.");
}

async function stop(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const completed = new Promise((done) => child.once("exit", done));
  child.kill("SIGTERM");
  await completed;
}

run().catch((error) => {
  const redact = (text) => sensitive.reduce((safe, value) => safe.replaceAll(value, "[redacted]"), text);
  console.error(redact(error.stack ?? String(error)));
  const diagnostics = [...dbLogs, ...appLogs].join("").split("\n").filter((line) => /error|fail|ready/i.test(line));
  if (diagnostics.length) console.error(redact(diagnostics.slice(-12).join("\n")));
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  await stop(app);
  await provider?.close();
  await google?.close();
  await stop(legacyApp);
  if (smtp) await new Promise((done) => smtp.close(done));
  await runtimeDb?.end();
  await stop(mysqlServer);
  rmSync(root, { recursive: true, force: true });
});
