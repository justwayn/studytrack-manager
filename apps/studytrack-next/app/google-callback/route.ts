import { finishGoogle, googleResponse } from "@/server/auth/google";

export async function GET(request: Request) {
  try {
    const outcome = await finishGoogle(new URL(request.url).searchParams);
    return googleResponse(outcome === "success" ? "/welcome" : "/auth?action=login&notice=" + outcome);
  } catch {
    console.error("Google sign-in callback failed.");
    return googleResponse("/auth?action=login&notice=google-failed");
  }
}
