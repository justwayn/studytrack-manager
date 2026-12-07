import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, lstatSync, mkdtempSync, readFileSync, rmSync, unlinkSync } from "node:fs";
import { createServer } from "node:http";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SMTPServer } from "smtp-server";
import { findOpenSSL } from "./local-tools.mjs";

const messageLimit = 16_384;
const retentionMs = 10 * 60_000;

function listen(server, ...args) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(...args, () => {
      server.off("error", reject);
      resolve();
    });
  });
}

async function recoverInboxSocket(socket) {
  const file = lstatSync(socket, { throwIfNoEntry: false });
  if (!file?.isSocket()) return;
  const stale = await new Promise((resolve, reject) => {
    const connection = createConnection(socket, () => { connection.end(); resolve(false); });
    connection.once("error", (error) => {
      if (error.code === "ECONNREFUSED" || error.code === "ENOENT") resolve(true);
      else reject(error);
    });
  });
  if (stale && lstatSync(socket, { throwIfNoEntry: false })?.ino === file.ino) unlinkSync(socket);
}

export async function startLocalMail(socket) {
  const directory = mkdtempSync(join(tmpdir(), "studytrack-mail-"));
  const key = join(directory, "smtp.key");
  const cert = join(directory, "smtp.crt");
  const username = "studytrack-local";
  const password = randomBytes(32).toString("hex");
  const messages = new Map();
  let smtp, inbox, inboxStarted = false, smtpStarted = false;

  async function close() {
    try {
      if (smtpStarted) await new Promise((done) => smtp.close(done));
      if (inboxStarted) await new Promise((done) => inbox.close(done));
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  try {
    execFileSync(findOpenSSL().binary, ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2",
      "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1", "-keyout", key, "-out", cert],
    { stdio: "pipe" });
    smtp = new SMTPServer({
      key: readFileSync(key), cert: readFileSync(cert), size: messageLimit, authMethods: ["LOGIN"], authOptional: false,
      onAuth(auth, session, done) {
        if (!session.secure || auth.username !== username || auth.password !== password) {
          return done(new Error("Invalid local SMTP authentication."));
        }
        done(null, { user: username });
      },
      onData(stream, session, done) {
        const chunks = [];
        let bytes = 0;
        stream.on("data", (chunk) => {
          bytes += chunk.length;
          if (bytes <= messageLimit) chunks.push(chunk);
        });
        stream.on("end", () => {
          const recipient = session.envelope.rcptTo[0]?.address.toLowerCase();
          const code = bytes <= messageLimit && /Your one-time code is: (\d{6})/.exec(Buffer.concat(chunks).toString())?.[1];
          if (!recipient || !code || session.envelope.rcptTo.length !== 1) return done(new Error("Unsupported local mail."));
          const now = Date.now();
          for (const [address, message] of messages) {
            if (now - message.receivedAt >= retentionMs) messages.delete(address);
          }
          if (messages.size >= 100 && !messages.has(recipient)) messages.delete(messages.keys().next().value);
          messages.set(recipient, { code, receivedAt: now });
          done();
        });
      },
    });
    inbox = createServer((request, response) => {
      const address = new URL(request.url ?? "/", "http://local").searchParams.get("address")?.toLowerCase();
      const message = request.method === "GET" && messages.get(address);
      response.setHeader("Cache-Control", "no-store");
      if (!message || Date.now() - message.receivedAt >= retentionMs) {
        if (message) messages.delete(address);
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(message));
    });
    await recoverInboxSocket(socket);
    await listen(inbox, socket);
    inboxStarted = true;
    chmodSync(socket, 0o600);
    await listen(smtp, 0, "127.0.0.1");
    smtpStarted = true;
    return {
      close,
      environment: {
        SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.server.address().port), SMTP_USERNAME: username,
        SMTP_PASSWORD: password, MAIL_FROM: "studytrack@example.invalid", NODE_EXTRA_CA_CERTS: cert,
      },
    };
  } catch (error) {
    await close();
    if (error.code === "EADDRINUSE") {
      throw new Error(`The private local inbox socket is already in use at ${socket}. Stop the other dev process first.`);
    }
    throw error;
  }
}
