import { redirect } from "next/navigation";
import { Dashboard } from "@/components/workspace/dashboard";
import { accountProfile } from "@/server/auth/profile";
import "@/styles/workspace-dashboard.css";

export const metadata = { title: "Dashboard — StudyTrack Manager" };

export default async function DashboardPage() {
  const account = await accountProfile();
  if (!account) redirect("/auth?action=login");
  return <Dashboard firstName={account.first_name} />;
}
