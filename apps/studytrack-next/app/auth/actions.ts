"use server";

import { redirect } from "next/navigation";
import { emailSchema, loginPassword, otpSchema, passwordSchema, profileSchema } from "@/domain/identity";
import { settings } from "@/server/config/runtime";
import { consumeCode, openFlow, resendCode } from "@/server/auth/challenges";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { allowAttempt } from "@/server/auth/rate";
import { createLoginSession } from "@/server/auth/sessions";
import { validOrigin } from "@/server/auth/tokens";
import { findCredentials, registerAccount } from "@/server/repositories/accounts";

export type Mode = "login" | "register" | "forgot" | "verify" | "reset";

const authPage = (mode: Mode, notice?: string) => `/auth?action=${mode}${notice ? `&notice=${notice}` : ""}`;

async function handle(mode: Mode, form: FormData): Promise<string> {
  if (!settings.database || !settings.authSecret) return authPage(mode, "unavailable");
  if (!await validOrigin()) return authPage(mode, "origin");
  if (!await allowAttempt("auth-global", "all", 180, 60)) return authPage(mode, "rate");

  if (mode === "verify" || mode === "reset") {
    if (form.get("intent") === "resend") {
      if (!settings.smtp) return authPage(mode, "unavailable");
      await resendCode(mode);
      return authPage(mode, "sent");
    }
    const otp = otpSchema.safeParse(form.get("otp"));
    if (!otp.success) return authPage(mode, "otp");
    const replacement = passwordSchema.safeParse(form.get("password"));
    if (mode === "reset" && (!replacement.success || replacement.data !== form.get("password_confirmation"))) {
      return authPage(mode, "password");
    }
    const hash = mode === "reset" && replacement.success ? await hashPassword(replacement.data) : null;
    if (!await consumeCode(mode, otp.data, hash)) return authPage(mode, "otp");
    return mode === "verify" ? "/welcome" : authPage("login", "reset");
  }

  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return authPage(mode, mode === "login" ? "login" : "fields");
  const address = email.data;
  if (!await allowAttempt(mode, address, mode === "login" ? 10 : 5, 900)) return authPage(mode, "rate");

  if (mode === "register") {
    if (!settings.smtp) return authPage(mode, "unavailable");
    const profile = profileSchema.safeParse(Object.fromEntries(form));
    const password = passwordSchema.safeParse(form.get("password"));
    if (!profile.success) return authPage(mode, "fields");
    if (!password.success || password.data !== form.get("password_confirmation")) return authPage(mode, "password");
    const id = await registerAccount(profile.data, address, await hashPassword(password.data));
    await openFlow("verify", id, address);
    return authPage("verify");
  }

  const account = await findCredentials(address);
  if (mode === "forgot") {
    if (!settings.smtp) return authPage(mode, "unavailable");
    await openFlow("reset", account?.id ?? null, address, account?.email);
    return authPage("reset");
  }

  const password = loginPassword.safeParse(form.get("password"));
  if (!password.success || !await verifyPassword(password.data, account?.password_hash ?? null) || !account?.password_hash) {
    return authPage("login", "login");
  }
  if (!account.verified) {
    if (!settings.smtp) return authPage("login", "unavailable");
    await openFlow("verify", account.id, address, account.email);
    return authPage("verify");
  }
  return await createLoginSession(account.id, account.password_hash) ? "/dashboard" : authPage("login", "login");
}

export async function submitIdentity(mode: Mode, form: FormData) {
  if (!(form instanceof FormData) || !["login", "register", "forgot", "verify", "reset"].includes(mode)) {
    redirect(authPage("login", "fields"));
  }
  let destination: string;
  try {
    destination = await handle(mode, form);
  } catch {
    console.error("Identity request failed.");
    destination = authPage(mode, "unavailable");
  }
  redirect(destination);
}
