import Link from "next/link";
import { redirect } from "next/navigation";
import { hasFlow } from "@/server/auth/challenges";
import { Brand } from "@/components/shared/brand";
import { SubmitButton } from "@/components/shared/submit-button";
import { PasswordField, NewPassword } from "@/components/auth/password-fields";
import { RegisterForm } from "@/components/auth/register-form";
import { submitIdentity, type Mode } from "./actions";
import "@/styles/identity.css";

const titles: Record<Mode, string> = {
  login: "Welcome back.",
  register: "Welcome to StudyTrack Manager.",
  forgot: "Forgot your password?",
  verify: "Check your email.",
  reset: "Reset your password.",
};

const errors = new Map([
  ["login", "Email or password is incorrect."],
  ["origin", "Your form expired. Please try again."],
  ["fields", "Please check the information you entered."],
  ["password", "Enter matching passwords that meet the password requirements."],
  ["otp", "That OTP is invalid or expired."],
  ["unavailable", "Account service is temporarily unavailable. Please try again."],
  ["rate", "Too many attempts. Please wait and try again."],
  ["google-unavailable", "Google sign-in is temporarily unavailable."],
  ["google-state", "Your Google sign-in request expired. Please try again."],
  ["google-canceled", "Google sign-in was canceled."],
  ["google-failed", "Google sign-in could not be verified. Please try again."],
  ["google-account", "This Google account could not be associated. Use your existing sign-in method or sign up with email."],
]);

export default async function AuthPage({ searchParams }: {
  searchParams: Promise<{ action?: string; notice?: string }>;
}) {
  const { action: requested, notice } = await searchParams;
  if (requested === "google") redirect("/auth/google");
  const mode: Mode = requested === "register" || requested === "verify" || requested === "forgot" || requested === "reset" ? requested : "login";
  const otp = mode === "verify" || mode === "reset";
  const flowAvailable = otp && await hasFlow(mode);
  const action = submitIdentity.bind(null, mode);
  const error = errors.get(notice ?? "");
  return (
    <div className="auth-page">
      {/* eslint-disable-next-line @next/next/no-css-tags -- Use the corresponding PHP route stylesheets. */}
      <link rel="stylesheet" href="/assets/workspace.css" precedence="legacy" />
      {/* eslint-disable-next-line @next/next/no-css-tags -- Reuse the original visibility icon styling. */}
      <link rel="stylesheet" href="/assets/password-eye.css" precedence="legacy" />
      <main className={mode === "register" ? "auth-card staged" : "auth-card"}>
        <Brand />
        {error && <p className="negative" role="alert">{error}</p>}
        {notice === "reset" && mode === "login" && <p role="status">Your password was updated. Sign in to continue.</p>}
        <h1>{titles[mode]}</h1>
        {mode === "register" ? <RegisterForm action={action} /> : otp ? (
          <>
            <p>If the request can proceed, check your email for a six-digit code. The code expires in 10 minutes.</p>
            {notice === "sent" && <p role="status">If a new code can be sent, check your email shortly.</p>}
            <form action={action}>
              <label>OTP<input name="otp" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required /></label>
              {mode === "reset" && <NewPassword label="New password" />}
              <SubmitButton>Continue</SubmitButton>
            </form>
            {flowAvailable ? (
              <form action={action} className="resend-form">
                <input name="intent" type="hidden" value="resend" />
                <SubmitButton className="btn btn-outline">Resend code</SubmitButton>
              </form>
            ) : (
              <p><Link href={mode === "reset" ? "/auth?action=forgot" : "/auth?action=login"}>Request a new code</Link></p>
            )}
          </>
        ) : (
          <form action={action}>
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
            {mode === "login" && <PasswordField />}
            <SubmitButton>{mode === "login" ? "Sign in" : "Send reset OTP"}</SubmitButton>
          </form>
        )}
        {mode === "login" && <>
          <p><Link href="/auth?action=forgot">Forgot password?</Link></p>
          <p><a className="btn btn-outline" href="/auth/google">Continue with Google</a></p>
        </>}
        {!otp && <p><Link href={mode === "register" ? "/auth?action=login" : "/auth?action=register"}>
          {mode === "register" ? "Sign in" : "Create an account"}
        </Link></p>}
      </main>
    </div>
  );
}
