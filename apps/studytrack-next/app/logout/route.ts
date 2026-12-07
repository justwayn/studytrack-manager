import { NextResponse } from "next/server";
import { settings } from "@/server/config/runtime";
import { endSession } from "@/server/auth/sessions";
import { validOrigin } from "@/server/auth/tokens";

export async function POST() {
  if (!settings.appUrl || !await validOrigin()) {
    return new Response("The form expired. Please try again.", { status: 403 });
  }
  try {
    await endSession();
  } catch {
    return new Response("Sign-out unavailable. Please try again.", { status: 503 });
  }
  return NextResponse.redirect(new URL("/", settings.appUrl), 303);
}
