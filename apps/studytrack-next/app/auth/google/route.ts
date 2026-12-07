import { googleAuthorization, googleResponse } from "@/server/auth/google";

export async function GET() {
  try {
    const result = await googleAuthorization();
    if (result.status === "ready") return googleResponse(result.url.href);
    console.warn(`Google sign-in start: ${result.status}.`);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    const databaseErrors = ["ER_NO_SUCH_TABLE", "ER_TABLEACCESS_DENIED_ERROR", "ER_DBACCESS_DENIED_ERROR",
      "ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT", "ECONNREFUSED", "ETIMEDOUT"];
    const detail = typeof code === "string" && databaseErrors.includes(code) ? ` (${code})` : "";
    console.error(`Google sign-in could not create an authorization attempt${detail}.`);
  }
  return googleResponse("/auth?action=login&notice=google-unavailable");
}
