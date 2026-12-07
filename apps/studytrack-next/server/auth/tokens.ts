import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { settings } from "@/server/config/runtime";

export const authLifetime = 30 * 24 * 60 * 60;
export const flowLifetime = 30 * 60;
export const googleLifetime = 10 * 60;
const secure = Boolean(settings.appUrl && new URL(settings.appUrl).protocol === "https:");
const prefix = secure ? "__Host-" : "";
const names = { auth: `${prefix}studytrack_auth`, flow: `${prefix}studytrack_flow`, google: `${prefix}studytrack_google` };
const cookieOptions = { httpOnly: true, sameSite: "lax", path: "/", secure } as const;
type CookieKind = keyof typeof names;

export function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, digest: digestToken(token) };
}

export function digestToken(token: string) {
  return createHash("sha256").update(token).digest();
}

export function keyedDigest(scope: string, input: string) {
  if (!settings.authSecret) throw new Error("Identity unavailable");
  return createHmac("sha256", Buffer.from(settings.authSecret, "hex")).update(scope).update("\0").update(input).digest();
}

export async function readToken(kind: CookieKind): Promise<Buffer | null> {
  const value = (await cookies()).get(names[kind])?.value;
  return value && /^[\w-]{43}$/.test(value) ? digestToken(value) : null;
}

export async function setToken(kind: CookieKind, token: string) {
  (await cookies()).set(names[kind], token, {
    ...cookieOptions,
    maxAge: kind === "auth" ? authLifetime : kind === "google" ? googleLifetime : flowLifetime,
  });
}

export async function clearToken(kind: CookieKind) {
  (await cookies()).set(names[kind], "", { ...cookieOptions, maxAge: 0 });
}

export async function validOrigin() {
  return Boolean(settings.appUrl && (await headers()).get("origin") === new URL(settings.appUrl).origin);
}
