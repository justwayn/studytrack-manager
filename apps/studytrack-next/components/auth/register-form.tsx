"use client";

import { useEffect, useRef, useState } from "react";
import { educationLevels } from "@/domain/identity";
import { FloatingField } from "./floating-field";
import { NewPassword } from "./password-fields";
import { SubmitButton } from "@/components/shared/submit-button";

export function RegisterForm({ action }: { action: (form: FormData) => Promise<void> }) {
  const [details, setDetails] = useState(true);
  const fields = useRef<HTMLDivElement>(null);
  const securityFields = useRef<HTMLDivElement>(null);
  const focusOnStepChange = useRef(false);

  useEffect(() => {
    if (!focusOnStepChange.current) return;
    focusOnStepChange.current = false;
    (details ? fields : securityFields).current?.querySelector("input")?.focus();
  }, [details]);

  function showStep(showDetails: boolean) {
    focusOnStepChange.current = true;
    setDetails(showDetails);
  }

  function next() {
    const inputs = fields.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select");
    if (inputs && [...inputs].every((input) => input.reportValidity())) showStep(false);
  }

  return (
    <>
      <div className="auth-stagebar">
        <span className={details ? "auth-stage active" : "auth-stage"} aria-current={details ? "step" : undefined}>1 · About you</span>
        <span className={details ? "auth-stage" : "auth-stage active"} aria-current={!details ? "step" : undefined}>2 · Secure account</span>
      </div>
      <form action={action} className="auth-registration" data-step={details ? "details" : "security"} onSubmit={(event) => { if (details) { event.preventDefault(); next(); } }}>
        <div className="auth-stage-fields" ref={fields} hidden={!details} inert={!details}>
          <FloatingField label="First name" name="first_name" autoComplete="given-name" required maxLength={80} />
          <FloatingField label="Last name" name="last_name" autoComplete="family-name" required maxLength={80} />
          <FloatingField label="Age" name="age" type="number" min="13" max="120" required />
          <label className="auth-select">Education level<select name="education_level">{educationLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
        </div>
        <div className="auth-stage-fields" ref={securityFields} hidden={details} inert={details}>
          <FloatingField label="Email" name="email" type="email" autoComplete="email" maxLength={255} required={!details} />
          <NewPassword required={!details} />
        </div>
        <div className="auth-stage-actions">
          {details
            ? <button className="btn btn-white" type="button" onClick={next}>Continue</button>
            : <>
              <button className="btn btn-outline" type="button" onClick={() => showStep(true)}>Back</button>
              <SubmitButton>Create account</SubmitButton>
            </>}
        </div>
      </form>
    </>
  );
}
