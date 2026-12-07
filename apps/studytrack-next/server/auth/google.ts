import "server-only";
import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { settings } from "@/server/config/runtime";
import { db, transaction } from "@/server/db/pool";
import { allowAttempt } from "./rate";
import { deleteToken, insertSession } from "./sessions";
import { clearToken, digestToken, googleLifetime, newToken, readToken, setToken } from "./tokens";

const config = settings.google;
export function googleResponse(location: string) {
  return new Response(null, {
    status: 303, headers: { Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"), {
  timeoutDuration: 5000,
  [customFetch]: (input, options) => fetch(input, { ...options, redirect: "error" }),
});
const claims = z.object({
  sub: z.string().regex(/^[A-Za-z0-9_-]{1,255}$/),
  email: z.email().max(255).transform((value) => value.toLowerCase()),
  email_verified: z.literal(true),
  nonce: z.string(),
  azp: z.string().optional(),
  hd: z.string().min(1).optional(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
});
type GoogleIdentity = z.infer<typeof claims>;

interface Attempt extends RowDataPacket {
  nonce: string;
  verifier: string;
}

interface Account extends RowDataPacket {
  id: number;
  email: string;
  google_id: string | null;
  verified: number;
}

export async function googleAuthorization() {
  if (!config) return { status: "disabled" } as const;
  if (!await allowAttempt("google-start", "-", 160, 600)) return { status: "rate-limited" } as const;
  const browser = newToken();
  const state = newToken();
  const nonce = newToken();
  const verifier = newToken();
  await db().execute(
    `INSERT INTO studytrack_google_attempts (state_hash,browser_hash,nonce,verifier,expires_at)
     VALUES (?,?,?,?,TIMESTAMPADD(SECOND,?,UTC_TIMESTAMP(6)))`,
    [state.digest, browser.digest, nonce.token, verifier.token, googleLifetime],
  );
  await setToken("google", browser.token);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.GOOGLE_CLIENT_ID, redirect_uri: config.GOOGLE_REDIRECT_URI,
    response_type: "code", scope: "openid email profile", prompt: "select_account",
    state: state.token, nonce: nonce.token,
    code_challenge: verifier.digest.toString("base64url"), code_challenge_method: "S256",
  }).toString();
  return { status: "ready", url } as const;
}

async function takeAttempt(state: string | null) {
  const browser = await readToken("google");
  if (!browser || !state || !/^[\w-]{43}$/.test(state)) return null;
  const digest = digestToken(state);
  const attempt = await transaction(async (connection) => {
    const [rows] = await connection.execute<Attempt[]>(
      `SELECT nonce, verifier FROM studytrack_google_attempts
       WHERE state_hash=? AND browser_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE`, [digest, browser],
    );
    if (!rows[0]) return null;
    await connection.execute("DELETE FROM studytrack_google_attempts WHERE state_hash=?", [digest]);
    return rows[0];
  });
  if (attempt) await clearToken("google");
  return attempt;
}

async function identify(code: string, attempt: Attempt, google: NonNullable<typeof config>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
    body: new URLSearchParams({
      code, client_id: google.GOOGLE_CLIENT_ID, client_secret: google.GOOGLE_CLIENT_SECRET,
      redirect_uri: google.GOOGLE_REDIRECT_URI, grant_type: "authorization_code", code_verifier: attempt.verifier,
    }),
  });
  if (!response.ok) return null;
  const { id_token: idToken } = z.object({ id_token: z.string().max(16384) }).parse(await response.json());
  const { payload } = await jwtVerify(idToken, jwks, {
    algorithms: ["RS256"], audience: google.GOOGLE_CLIENT_ID, issuer: ["https://accounts.google.com", "accounts.google.com"],
    requiredClaims: ["exp", "iat"], maxTokenAge: "10m", clockTolerance: 5,
  });
  const identity = claims.parse(payload);
  if (identity.nonce !== attempt.nonce || (identity.azp && identity.azp !== google.GOOGLE_CLIENT_ID) ||
      (Array.isArray(payload.aud) && payload.aud.length > 1 && identity.azp !== google.GOOGLE_CLIENT_ID)) return null;
  return identity;
}

function profileName(value: string | undefined, fallback: string) {
  return Array.from(value?.trim() || fallback).slice(0, 80).join("");
}

async function signIn(identity: GoogleIdentity) {
  const oldAuth = await readToken("auth");
  const oldFlow = await readToken("flow");
  const next = newToken();
  const authoritative = identity.email.endsWith("@gmail.com") || Boolean(identity.hd);
  const signedIn = await transaction(async (connection) => {
    const [bySubject] = await connection.execute<Account[]>(
      "SELECT id, email, google_id, verified FROM users WHERE google_id=? FOR UPDATE", [identity.sub],
    );
    const [byEmail] = await connection.execute<Account[]>(
      "SELECT id, email, google_id, verified FROM users WHERE email=? FOR UPDATE", [identity.email],
    );
    const subject = bySubject[0];
    const email = byEmail[0];
    let id: number;
    if (subject) {
      if (subject.google_id !== identity.sub || !subject.verified || (email && email.id !== subject.id)) return false;
      id = subject.id;
    } else if (email) {
      if (!authoritative || email.email.toLowerCase() !== identity.email || !email.verified || email.google_id) return false;
      await connection.execute("UPDATE users SET google_id=? WHERE id=?", [identity.sub, email.id]);
      id = email.id;
    } else {
      if (!authoritative) return false;
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (first_name,last_name,age,email,education_level,google_id,verified,created_at)
         VALUES (?,?,0,?,'Other',?,1,UTC_TIMESTAMP())`,
        [profileName(identity.given_name, "Google"), profileName(identity.family_name, "User"), identity.email, identity.sub],
      );
      id = result.insertId;
    }
    await deleteToken(connection, oldAuth, "auth");
    await deleteToken(connection, oldFlow, "flow");
    await insertSession(connection, next.digest, id);
    return true;
  });
  if (signedIn) {
    await setToken("auth", next.token);
    await clearToken("flow");
  }
  return signedIn;
}

export async function finishGoogle(query: URLSearchParams) {
  if (!config) return "google-unavailable";
  if (query.getAll("state").length !== 1) return "google-state";
  const attempt = await takeAttempt(query.get("state"));
  if (!attempt) return "google-state";
  if (query.has("error")) return "google-canceled";
  const code = query.get("code");
  if (!code || code.length > 2048 || query.getAll("code").length !== 1) return "google-state";
  const identity = await identify(code, attempt, config);
  if (!identity) return "google-failed";
  return await signIn(identity) ? "success" : "google-account";
}
