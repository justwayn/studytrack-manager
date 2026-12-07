"use client";

import { useRef, useState } from "react";
import { educationLevels } from "@/domain/identity";
import { NewPassword } from "./password-fields";
import { SubmitButton } from "@/components/shared/submit-button";

export function RegisterForm({ action }: { action: (form: FormData) => Promise<void> }) {
  const [details, setDetails] = useState(true);
  const fields = useRef<HTMLDivElement>(null);

  function next() {
    const inputs = fields.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select");
    if (inputs && [...inputs].every((input) => input.reportValidity())) setDetails(false);
  }

  return (
    <>
      <div className="auth-stagebar">
        <span className={details ? "auth-stage active" : "auth-stage"} aria-current={details ? "step" : undefined}>1 · About you</span>
        <span className={details ? "auth-stage" : "auth-stage active"} aria-current={!details ? "step" : undefined}>2 · Secure account</span>
      </div>
      <form action={action} onSubmit={(event) => { if (details) { event.preventDefault(); next(); } }}>
        <div className="auth-stage-fields" ref={fields} hidden={!details}>
          <label>First name<input name="first_name" autoComplete="given-name" required maxLength={80} /></label>
          <label>Last name<input name="last_name" autoComplete="family-name" required maxLength={80} /></label>
          <label>Age<input name="age" type="number" min="13" max="120" required /></label>
          <label>Education level<select name="education_level">{educationLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
        </div>
        <div className="auth-stage-fields" hidden={details}>
          <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required={!details} /></label>
          <NewPassword />
        </div>
        <div className="auth-stage-actions">
          {details
            ? <button className="btn btn-white" type="button" onClick={next}>Continue</button>
            : <>
              <button className="btn btn-outline" type="button" onClick={() => setDetails(true)}>Back</button>
              <SubmitButton>Create account</SubmitButton>
            </>}
        </div>
      </form>
    </>
  );
}
