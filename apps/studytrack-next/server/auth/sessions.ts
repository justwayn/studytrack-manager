import "server-only";
import { redirect } from "next/navigation";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db, transaction } from "@/server/db/pool";
import { settings } from "@/server/config/runtime";
import { authLifetime, clearToken, newToken, readToken, setToken } from "./tokens";

export const activeSession = "s.kind = 'auth' AND s.expires_at > UTC_TIMESTAMP(6) AND u.verified = 1";

export async function deleteToken(connection: PoolConnection, digest: Buffer | null, kind: "auth" | "flow") {
  if (!digest) return;
  if (kind === "auth") {
    await connection.execute("DELETE FROM studytrack_identity_sessions WHERE token_hash = ? AND kind = 'auth'", [digest]);
  } else {
    await connection.execute("DELETE FROM studytrack_identity_sessions WHERE token_hash = ? AND kind IN ('verify', 'reset')", [digest]);
  }
}

export async function insertSession(connection: PoolConnection, digest: Buffer, userId: number) {
  await connection.execute(
    `INSERT INTO studytrack_identity_sessions (token_hash, user_id, kind, expires_at)
     VALUES (?, ?, 'auth', TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)))`,
    [digest, userId, authLifetime],
  );
}

interface SessionAccount extends RowDataPacket {
  id: number;
  verified: number;
  password_hash: string | null;
}

export async function createLoginSession(userId: number, expectedHash: string) {
  const oldAuth = await readToken("auth");
  const oldFlow = await readToken("flow");
  const { token, digest } = newToken();
  const created = await transaction(async (connection) => {
    const [rows] = await connection.execute<SessionAccount[]>(
      "SELECT id, verified, password_hash FROM users WHERE id = ? FOR UPDATE",
      [userId],
    );
    const account = rows[0];
    if (!account?.verified || account.password_hash !== expectedHash) return false;
    await deleteToken(connection, oldAuth, "auth");
    await deleteToken(connection, oldFlow, "flow");
    await insertSession(connection, digest, userId);
    return true;
  });
  if (created) {
    await setToken("auth", token);
    await clearToken("flow");
  }
  return created;
}

export async function endSession() {
  const auth = await readToken("auth");
  const flow = await readToken("flow");
  if (settings.database && (auth || flow)) {
    await transaction(async (connection) => {
      await deleteToken(connection, auth, "auth");
      await deleteToken(connection, flow, "flow");
    });
  }
  await clearToken("auth");
  await clearToken("flow");
}

export async function signedIn() {
  const digest = await readToken("auth");
  if (!digest || !settings.database) return false;
  const [rows] = await db().execute<RowDataPacket[]>(
    `SELECT 1 FROM studytrack_identity_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND ${activeSession}`,
    [digest],
  );
  return rows.length === 1;
}

export async function requireLogin() {
  if (!await signedIn()) redirect("/auth?action=login");
}

export async function revokeAccountSessions(connection: PoolConnection, userId: number) {
  await connection.execute<ResultSetHeader>("DELETE FROM studytrack_identity_sessions WHERE user_id = ?", [userId]);
}
