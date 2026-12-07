"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "btn btn-white", name, value, formNoValidate }: {
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  formNoValidate?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value} formNoValidate={formNoValidate}>
      {pending ? "Please wait…" : children}
    </button>
  );
}
