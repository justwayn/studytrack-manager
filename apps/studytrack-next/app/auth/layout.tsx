import type { ReactNode } from "react";
import { Brand } from "@/components/shared/brand";
import { AuthCard } from "@/components/auth/auth-motion";
import "@/styles/identity.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page auth-screen">
      {/* eslint-disable-next-line @next/next/no-css-tags -- Use the corresponding PHP route stylesheets. */}
      <link rel="stylesheet" href="/assets/workspace.css" precedence="legacy" />
      {/* eslint-disable-next-line @next/next/no-css-tags -- Reuse the original visibility icon styling. */}
      <link rel="stylesheet" href="/assets/password-eye.css" precedence="legacy" />
      <AuthCard brand={<Brand />}>{children}</AuthCard>
    </div>
  );
}
