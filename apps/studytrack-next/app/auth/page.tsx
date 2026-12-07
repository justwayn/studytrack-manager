import { redirect } from "next/navigation";
import { hasFlow } from "@/server/auth/challenges";
import { AuthLink, AuthView } from "@/components/auth/auth-motion";
import { SubmitButton } from "@/components/shared/submit-button";
import { PasswordField, NewPassword } from "@/components/auth/password-fields";
import { FloatingField } from "@/components/auth/floating-field";
import { RegisterForm } from "@/components/auth/register-form";
import { submitIdentity, type Mode } from "./actions";

const titles: Record<Mode, string> = {
  login: "Welcome back.",
  register: "Welcome to StudyTrack Manager.",
  forgot: "Forgot your password?",
  verify: "Check your email.",
  reset: "Reset your password.",
};

const descriptions: Record<Mode, string> = {
  login: "Sign in to continue your study journey.",
  register: "Create an account to organize your studies.",
  forgot: "Enter your email to request a reset code.",
  verify: "Check your email for a six-digit code. It expires in 10 minutes.",
  reset: "Enter your six-digit email code and choose a new password. The code expires in 10 minutes.",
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
    <AuthView mode={mode}>
      <header className="auth-heading">
        <h1 tabIndex={-1}>{titles[mode]}</h1>
        <p>{descriptions[mode]}</p>
      </header>
      {error && <p id="auth-error" className="negative" role="alert">{error}</p>}
      {notice === "reset" && mode === "login" && <p role="status">Your password was updated. Sign in to continue.</p>}
      {mode === "register" ? <RegisterForm action={action} /> : otp ? (
        <>
          {notice === "sent" && <p role="status">If a new code can be sent, check your email shortly.</p>}
          <form action={action}>
            <FloatingField label="OTP" name="otp" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required
              aria-invalid={notice === "otp" || undefined} aria-describedby={notice === "otp" ? "auth-error" : undefined} />
            {mode === "reset" && <NewPassword label="New password" invalid={notice === "password" || undefined} />}
            <SubmitButton>Continue</SubmitButton>
          </form>
          {flowAvailable ? (
            <form action={action} className="resend-form">
              <input name="intent" type="hidden" value="resend" />
              <SubmitButton className="btn btn-outline">Resend code</SubmitButton>
            </form>
          ) : (
            <p><AuthLink href={mode === "reset" ? "/auth?action=forgot" : "/auth?action=login"}>Request a new code</AuthLink></p>
          )}
        </>
      ) : (
        <form action={action}>
          <FloatingField label="Email" name="email" type="email" autoComplete="email" maxLength={255} required
            aria-invalid={mode === "forgot" && notice === "fields" || undefined}
            aria-describedby={notice === "login" || mode === "forgot" && notice === "fields" ? "auth-error" : undefined} />
          {mode === "login" && <PasswordField describedBy={notice === "login" ? "auth-error" : undefined}
            aside={<AuthLink href="/auth?action=forgot">Forgot password?</AuthLink>} />}
          <SubmitButton>{mode === "login" ? "Sign in" : "Send reset OTP"}</SubmitButton>
        </form>
      )}
      {mode === "login" && <>
        <div className="auth-divider" aria-hidden="true">or</div>
        <a className="btn btn-outline auth-google" href="/auth/google">
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z" />
            <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1a12.3 12.3 0 0 1-18.3-6.5H5.8v5.2A20.4 20.4 0 0 0 24 44z" />
            <path fill="#FBBC05" d="M12.6 27.5a12.2 12.2 0 0 1 0-7.1v-5.2H5.8a20 20 0 0 0 0 17.5z" />
            <path fill="#EA4335" d="M24 11.9c3 0 5.6 1 7.7 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20.4 20.4 0 0 0 5.8 15.2l6.8 5.2A12.1 12.1 0 0 1 24 11.9z" />
          </svg>
          Continue with Google
        </a>
      </>}
      {!otp && <p className="auth-switch">{mode === "register" ? "Already have an account? " : "New here? "}<AuthLink href={mode === "register" ? "/auth?action=login" : "/auth?action=register"}>
        {mode === "register" ? "Sign in" : "Create an account"}
      </AuthLink></p>}
    </AuthView>
  );
}
