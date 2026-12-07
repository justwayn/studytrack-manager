"use client";

import { useState } from "react";
import { passwordPolicy } from "@/domain/identity";

export function PasswordField({ name = "password", label = "Password", autoComplete = "current-password", onChange }: {
  name?: string;
  label?: string;
  autoComplete?: string;
  onChange?: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label>
      {label}
      <span className="password-wrap">
        <input name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} required
          onChange={(event) => onChange?.(event.target.value)} />
        <button type="button" className="password-eye" aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible} onClick={() => setVisible(!visible)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </button>
      </span>
    </label>
  );
}

export function NewPassword({ label = "Password" }: { label?: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const checks = passwordPolicy.map(([key, text, check]) => ({ key, text, passed: check(password) }));
  const score = checks.filter(({ passed }) => passed).length;
  const matching = Boolean(password && password === confirm);
  return (
    <>
      <PasswordField label={label} autoComplete="new-password" onChange={setPassword} />
      <PasswordField name="password_confirmation" label="Confirm password" autoComplete="new-password" onChange={setConfirm} />
      <div className="password-rules">
        <strong>Password requirements</strong>
        {checks.map(({ key, text, passed }) => <span className={passed ? "valid" : undefined} key={key}>{passed ? "✓" : "○"} {text}</span>)}
        <span className={matching ? "valid" : undefined}>{matching ? "✓" : "○"} Passwords must match exactly</span>
        <span className="password-byte-limit">Use 72 bytes or fewer.</span>
        <div className={`strength-head strength-${score}`}><strong>Password strength</strong>
          <b>{score < 2 ? "TOO SHORT" : score < 4 ? "MEDIUM" : "STRONG"}</b>
        </div>
        <div className="strength-bar" aria-hidden="true">
          {[1, 2, 3, 4].map((segment) => <i key={segment} className={segment <= score ? `strength-${score}` : undefined} />)}
        </div>
      </div>
    </>
  );
}
