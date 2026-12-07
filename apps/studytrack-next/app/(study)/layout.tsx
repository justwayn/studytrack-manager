import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { WorkspaceFrame } from "@/components/workspace/frame";
import { accountProfile } from "@/server/auth/profile";
import "@/styles/workspace-base.css";

export default async function StudyLayout({ children }: { children: ReactNode }) {
  const account = await accountProfile();
  if (!account) redirect("/auth?action=login");
  const initials = [account.first_name, account.last_name].map((name) => Array.from(name)[0] ?? "").join("").toUpperCase();
  return (
    <WorkspaceFrame tools={process.env.WORKSPACE_BROWSER_TOOLS === "1"} account={{
      name: `${account.first_name} ${account.last_name}`.trim(), initials, education: account.education_level,
      avatar: Number(account.has_avatar) === 1,
    }}>
      {children}
    </WorkspaceFrame>
  );
}
