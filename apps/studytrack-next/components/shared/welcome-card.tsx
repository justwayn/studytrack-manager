import type { ReactNode } from "react";
import { Brand } from "./brand";

export function WelcomeCard({ children, home = "/" }: { children: ReactNode; home?: "/" | "/dashboard" }) {
  return (
    <div className="welcome-page">
      <main className="welcome-card">
        <Brand home={home} />
        {children}
      </main>
    </div>
  );
}
