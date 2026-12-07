import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { transaction, db } from "@/server/db/pool";
import { sendCodeAfterResponse } from "@/server/mail/otp";
import { allowAttempt } from "./rate";
import { deleteToken, insertSession, revokeAccountSessions, signedIn } from "./sessions";
import { clearToken, flowLifetime, keyedDigest, newToken, readToken, setToken } from "./tokens";

type Purpose = "verify" | "reset";
const maxAttempts = 5;
const cooldown = 60;
const codeLifetime = 600;

interface FlowRow extends RowDataPacket {
  user_id: number | null;
  rate_subject: Buffer;
  otp_hash: Buffer;
  fresh: number | string;
  can_resend: number | string;
  attempts: number;
  email: string | null;
  verified: number | null;
}

function makeCode(purpose: Purpose, token: Buffer) {
  const code = String(randomInt(100000, 1000000));
  return { code, hash: hashCode(purpose, token, code) };
}

function hashCode(purpose: Purpose, token: Buffer, code: string) {
  return keyedDigest(purpose, `${token.toString("hex")}:${code}`);
}

const sendAllowed = (subject: Buffer, connection?: PoolConnection) =>
  allowAttempt("otp-send", subject.toString("hex"), 6, 3600, connection);

export async function openFlow(purpose: Purpose, id: number | null, email: string, destination = email) {
  const subject = keyedDigest("otp-subject", email);
  const canSend = await sendAllowed(subject);
  const previous = await readToken("flow");
  const { token, digest } = newToken();
  const { code, hash } = makeCode(purpose, digest);
  await transaction(async (connection) => {
    await deleteToken(connection, previous, "flow");
    await connection.execute(
      `INSERT INTO studytrack_identity_sessions
       (token_hash, user_id, kind, expires_at, rate_subject, otp_hash, otp_expires_at, resend_at)
       VALUES (?, ?, ?, TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)), ?, ?,
               TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)), TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)))`,
      [digest, id, purpose, flowLifetime, subject, hash, codeLifetime, cooldown],
    );
  });
  await setToken("flow", token);
  if (canSend && id !== null) sendCodeAfterResponse(destination, code, purpose);
}

async function flow(
  connection: PoolConnection,
  digest: Buffer,
  purpose: Purpose,
): Promise<FlowRow | undefined> {
  const [rows] = await connection.execute<FlowRow[]>(
    `SELECT s.user_id, s.rate_subject, s.otp_hash, s.attempts, s.otp_expires_at > UTC_TIMESTAMP(6) AS fresh,
            s.resend_at <= UTC_TIMESTAMP(6) AS can_resend, u.email, u.verified
     FROM studytrack_identity_sessions s LEFT JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.kind = ? AND s.expires_at > UTC_TIMESTAMP(6) FOR UPDATE`,
    [digest, purpose],
  );
  return rows[0];
}

export async function resendCode(purpose: Purpose) {
  const digest = await readToken("flow");
  if (!digest) return;
  const { code, hash } = makeCode(purpose, digest);
  const email = await transaction(async (connection) => {
    const row = await flow(connection, digest, purpose);
    if (!row || Number(row.can_resend) !== 1 || !await sendAllowed(row.rate_subject, connection)) return null;
    await connection.execute(
      `UPDATE studytrack_identity_sessions
       SET otp_hash = ?, attempts = 0, otp_expires_at = TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)),
           resend_at = TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6))
       WHERE token_hash = ?`,
      [hash, codeLifetime, cooldown, digest],
    );
    return purpose === "verify" && row.verified ? null : row.email;
  });
  if (email) sendCodeAfterResponse(email, code, purpose);
}

export async function hasFlow(purpose: Purpose) {
  const digest = await readToken("flow");
  if (!digest) return false;
  const [rows] = await db().execute<RowDataPacket[]>(
    `SELECT 1 FROM studytrack_identity_sessions
     WHERE token_hash = ? AND kind = ? AND expires_at > UTC_TIMESTAMP(6)`,
    [digest, purpose],
  );
  return rows.length === 1;
}

export async function consumeCode(purpose: Purpose, code: string, replacementHash: string | null) {
  const digest = await readToken("flow");
  if (!digest) return false;
  const previousAuth = await readToken("auth");
  const next = newToken();
  const accepted = await transaction(async (connection) => {
    const row = await flow(connection, digest, purpose);
    if (!row || Number(row.fresh) !== 1 || row.attempts >= maxAttempts) return false;
    const matched = timingSafeEqual(row.otp_hash, hashCode(purpose, digest, code));
    if (!matched || !row.user_id || (purpose === "verify" && row.verified)) {
      await connection.execute("UPDATE studytrack_identity_sessions SET attempts = attempts + 1 WHERE token_hash = ?", [digest]);
      return false;
    }

    if (purpose === "reset" && replacementHash) {
      await connection.execute("UPDATE users SET verified = 1, password_hash = ? WHERE id = ?", [replacementHash, row.user_id]);
      await revokeAccountSessions(connection, row.user_id);
    } else if (purpose === "verify") {
      const [updated] = await connection.execute<ResultSetHeader>(
        "UPDATE users SET verified = 1 WHERE id = ? AND verified = 0",
        [row.user_id],
      );
      if (updated.affectedRows !== 1) return false;
      await connection.execute("DELETE FROM studytrack_identity_sessions WHERE user_id = ? AND kind = 'verify'", [row.user_id]);
      await deleteToken(connection, previousAuth, "auth");
      await insertSession(connection, next.digest, row.user_id);
    } else {
      return false;
    }
    return true;
  });

  if (accepted) {
    await clearToken("flow");
    if (purpose === "verify") await setToken("auth", next.token);
    else if (!await signedIn()) await clearToken("auth");
  }
  return accepted;
}
