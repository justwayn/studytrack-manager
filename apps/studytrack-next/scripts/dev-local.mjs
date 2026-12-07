import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs, parseEnv } from "node:util";
import mysql from "mysql2/promise";
import { googleKeys, isolatedSettings, smtpKeys, stripeKeys } from "./environment.mjs";
import { findMySQL, findPHP, isTemporaryToolPath } from "./local-tools.mjs";
import { startLocalMail } from "./local-mail.mjs";

const { values } = parseArgs({ options: {
  init: { type: "boolean" }, stop: { type: "boolean" }, google: { type: "boolean" }, smtp: { type: "boolean" },
  stripe: { type: "boolean" }, port: { type: "string", default: "3000" },
} });
const port = Number(values.port);
if (!/^\d+$/.test(values.port) || port < 1024 || port > 65535) throw new Error("Choose a port from 1024 through 65535.");
const database = "studytrack_local_dev";
const storage = resolve(".studytrack-dev");
mkdirSync(storage, { recursive: true, mode: 0o700 });
if (realpathSync(storage) !== join(realpathSync("."), ".studytrack-dev")) throw new Error("Use a regular local fixture directory.");
chmodSync(storage, 0o700);
const socket = join(storage, "db.sock");
const pidFile = join(storage, "mysql.pid");
const logFile = join(storage, "mysql.log");
const datadir = join(storage, "mysql");
const accountFile = join(storage, "account.json");
const configFile = join(storage, "identity.json");
const ready = join(storage, "ready-v1");
const random = () => randomBytes(32).toString("hex");
const account = { name: "Local", family: "Student", email: "student@example.invalid",
  password: "Dev!A1" + random(), verified: true };
const identity = { password: random(), authSecret: random() };
const appOrigin = "http://127.0.0.1:" + port;
let server, app, admin, mail;
let databaseExit;
let stopping = false;

function writePrivate(file, obj) {
  writeFileSync(file, JSON.stringify(obj, null, 2) + "\n", { mode: 0o600, flag: "wx" });
}

function readPrivate(file) {
  const metadata = lstatSync(file);
  if (!metadata.isFile() || (metadata.mode & 0o077)) throw new Error("Check local fixture file permissions.");
  return JSON.parse(readFileSync(file, "utf8"));
}

async function waitForDb() {
  let lastCode;
  for (let retry = 0; retry < 60 && !stopping && !databaseExit; retry++) {
    try { return await mysql.createConnection({ socketPath: socket, user: "root", connectTimeout: 500 }); }
    catch (error) {
      lastCode = error.code;
      if (lastCode === "ER_ACCESS_DENIED_ERROR") break;
      await delay(250);
    }
  }
  if (!stopping) {
    throw new Error(`Could not connect to the fixture socket ${socket} (${databaseExit ?? lastCode ?? "startup timeout"}). Check ${logFile}.`);
  }
}

async function verifyLocalDatabase(connection) {
  const [[serverConfig]] = await connection.query("SELECT @@datadir AS data_dir, @@socket AS socket_path, @@skip_networking AS isolated, @@basedir AS base, VERSION() AS version");
  if (resolve(serverConfig.data_dir) !== datadir || serverConfig.socket_path !== socket || !Number(serverConfig.isolated)) {
    throw new Error("The socket is connected to a different MySQL instance.");
  }
  return serverConfig;
}

async function hasSocket() {
  if (!existsSync(socket)) return false;
  const metadata = lstatSync(socket);
  if (!metadata.isSocket()) throw new Error("Check the existing local fixture socket.");
  const listening = await new Promise((done, reject) => {
    const client = createConnection(socket, () => { client.end(); done(true); });
    client.once("error", (error) => {
      if (error.code === "ECONNREFUSED" || error.code === "ENOENT") done(false);
      else reject(error);
    });
  });
  if (listening) return true;
  if (existsSync(pidFile)) {
    const pid = Number(readFileSync(pidFile, "utf8").trim());
    if (Number.isInteger(pid) && pid > 1 && processExists(pid)) {
      throw new Error("The local MySQL fixture process is still starting or stopping.");
    }
  }
  if (existsSync(socket) && lstatSync(socket).ino === metadata.ino) unlinkSync(socket);
  return false;
}

function processExists(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === "ESRCH") return false; throw error; }
}

async function checkAppPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen({ host: "127.0.0.1", port, exclusive: true }, () => probe.close(resolve));
  }).catch((error) => {
    if (error.code === "EADDRINUSE") {
      throw new Error(`Port ${port} already has a listener. Stop the previous development server before restarting so the browser uses the new settings.`);
    }
    throw error;
  });
}

function appSettings() {
  const local = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
  const overrides = { ...local, ...process.env };
  const settings = { ...process.env, ...isolatedSettings };
  const callback = appOrigin + "/google-callback";
  const googleReady = googleKeys.every((key) => overrides[key]?.trim()) && overrides.GOOGLE_REDIRECT_URI === callback;
  if (values.google && !googleReady) {
    throw new Error(`Google sign-in requires its client ID, client secret and GOOGLE_REDIRECT_URI=${callback}.`);
  }
  if (googleReady) {
    for (const key of googleKeys) settings[key] = overrides[key];
    console.log("Google settings loaded for this launch.");
  } else if (googleKeys.some((key) => overrides[key]?.trim())) {
    console.log(`Google sign-in disabled. Complete the Google settings and use callback ${callback}.`);
  }
  for (const keys of [values.smtp && smtpKeys, values.stripe && stripeKeys].filter(Boolean)) {
    if (!keys.every((key) => key === "MAIL_FROM_NAME" || overrides[key]?.trim())) throw new Error("Complete the selected provider configuration in the app .env.");
    for (const key of keys) settings[key] = overrides[key] ?? "";
  }
  if (values.stripe && !/^(sk|rk)_test_/.test(settings.STRIPE_SECRET_KEY)) throw new Error("The local fixture accepts only Stripe test keys.");
  return settings;
}

async function provision(php) {
  execFileSync(php.binary, [...php.flags, "-d", "pdo_mysql.default_socket=" + socket, "tests/legacy-fixture.php"], {
    env: { PATH: process.env.PATH, DB_HOST: "localhost", DB_NAME: database, DB_USER: "root" },
    input: JSON.stringify({ operation: "seed", source: resolve("../.."), accounts: [account] }),
  });
  await admin.query("USE studytrack_local_dev");
  for (const file of ["sql/identity.sql", "sql/billing.sql", "sql/google.sql"]) {
    for (const statement of readFileSync(file, "utf8").split(";").map((sql) => sql.trim()).filter(Boolean)) {
      await admin.query(statement);
    }
  }
  await admin.query("CREATE USER 'studytrack_local_app'@'localhost' IDENTIFIED BY ?", [identity.password]);
  await admin.query("GRANT SELECT, INSERT, UPDATE, DELETE ON studytrack_local_dev.* TO 'studytrack_local_app'@'localhost'");
  writePrivate(accountFile, { email: account.email, password: account.password });
  writePrivate(configFile, identity);
  writePrivate(ready, { schema: 1 });
}

async function closeDatabase() {
  if (!server?.pid || server.exitCode !== null || server.signalCode !== null) return;
  const exited = new Promise((done) => server.once("exit", () => done(true)));
  const timer = new AbortController();
  server.kill("SIGTERM");
  const stopped = await Promise.race([exited, delay(15000, false, { signal: timer.signal })]);
  timer.abort();
  if (!stopped) {
    server.unref();
    console.error(`MySQL is still shutting down. Check ${logFile} or use npm run db:next:stop.`);
    process.exitCode = 1;
  }
}

function requestStop() {
  stopping = true;
  app?.kill("SIGTERM");
}

async function main() {
  if (!values.init && !values.stop) await checkAppPort();
  const settings = values.init || values.stop ? {} : appSettings();
  const fresh = !existsSync(ready);
  const existing = await hasSocket();
  if (values.stop && !existing) return;
  if (fresh && existsSync(datadir)) throw new Error(`An incomplete fixture exists at ${storage}. Inspect it before retrying.`);
  const php = fresh ? findPHP("DEV") : null;
  if (existing) {
    if (fresh) throw new Error("Check the existing local fixture socket.");
  } else {
    const { binary, base, version } = findMySQL("DEV");
    console.log(`Using MySQL ${version} at ${binary}.`);
    const options = ["--no-defaults", "--datadir=" + datadir, "--mysqlx=OFF", ...(base ? ["--basedir=" + base] : [])];
    if (fresh) {
      mkdirSync(datadir, { mode: 0o700 });
      execFileSync(binary, [...options, "--initialize-insecure", "--log-error=" + logFile], { stdio: "pipe" });
    }
    if (stopping) return;
    server = spawn(binary, [...options, ...(!fresh ? ["--upgrade=NONE"] : []), "--skip-networking", "--socket=" + socket,
      "--pid-file=" + pidFile, "--log-error=" + logFile],
    { stdio: "ignore", detached: true });
    server.once("error", (error) => { databaseExit = error.code ?? "spawn failed"; });
    server.once("exit", (code, signal) => {
      databaseExit = signal ? "signal " + signal : "exit " + code;
      if (app && !stopping) {
        if (code !== 0) {
          console.error(`MySQL stopped (${databaseExit}). Check ${logFile}.`);
          process.exitCode = 1;
        }
        requestStop();
      }
    });
  }
  admin = await waitForDb();
  if (!admin || stopping) return;
  const { base, version } = await verifyLocalDatabase(admin);
  if (values.stop) {
    await admin.query("SHUTDOWN");
    for (let retry = 0; retry < 60 && existsSync(socket); retry++) await delay(250);
    if (existsSync(socket)) throw new Error(`MySQL is still shutting down. Check ${logFile}.`);
    console.log("Local MySQL stopped.");
    return;
  }
  if (existing && isTemporaryToolPath(resolve(base))) {
    throw new Error("The local fixture is already running from a temporary MySQL installation. Run npm run db:next:stop, then npm run dev:next.");
  }
  if (existing) console.log(`Reusing local MySQL ${version} from ${base}.`);
  if (php) await provision(php);
  await admin.end();
  admin = undefined;
  if (stopping) return;
  console.log(`Local MySQL ${version} is ready on ${socket}.`);
  console.log("Development sign-in is saved in .studytrack-dev/account.json.");
  if (values.init) return;
  const saved = readPrivate(configFile);
  if (!values.smtp) {
    mail = await startLocalMail(join(storage, `mail-${port}.sock`));
    console.log("Local email verification is ready. Read a code with npm run mail:next -- <email> [dev-port].");
  }
  if (stopping) return;
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1",
    "--port", String(port)], {
    stdio: "inherit", env: { ...settings, ...mail?.environment, NEXT_TELEMETRY_DISABLED: "1", STUDYTRACK_LOCAL_DEVELOPMENT: "1",
      APP_URL: appOrigin, AUTH_SECRET: saved.authSecret,
      DB_HOST: "localhost", DB_PORT: "3306", DB_SOCKET_PATH: socket, DB_NAME: database,
      DB_USER: "studytrack_local_app", DB_PASSWORD: saved.password },
  });
  await new Promise((done, reject) => {
    app.once("error", reject);
    app.once("exit", (code, signal) => {
      process.exitCode ||= stopping ? 0 : code ?? (signal === "SIGINT" || signal === "SIGTERM" ? 0 : 1);
      done();
    });
  });
}

process.on("SIGINT", requestStop);
process.on("SIGTERM", requestStop);
try {
  await main();
} catch (error) {
  if (!stopping) {
    console.error(error instanceof Error && !error.code && error.status == null
      ? error.message : `Local fixture setup failed (${error.code ?? error.status ?? "unknown error"}). Check ${logFile} and the setup guide.`);
    process.exitCode = 1;
  }
} finally {
  stopping = true;
  await admin?.end().catch(() => undefined);
  try { await mail?.close(); }
  finally { await closeDatabase(); }
}
