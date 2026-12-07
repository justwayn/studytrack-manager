import { useId, type ComponentProps, type ReactNode } from "react";

import "@/styles/floating-field.css";

type FieldProps = Omit<ComponentProps<"input">, "id" | "placeholder"> & {
  label: string;
  accessory?: ReactNode;
  aside?: ReactNode;
};

export function FloatingField({ label, accessory, aside, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="auth-field">
      <div className={accessory ? "auth-control has-accessory" : "auth-control"}>
        <input {...input} id={id} placeholder=" " />
        <label htmlFor={id}>{label}</label>
        {accessory}
      </div>
      {aside && <div className="auth-field-aside">{aside}</div>}
    </div>
  );
}
