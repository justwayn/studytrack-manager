import Link from "next/link";
import { WelcomeCard } from "@/components/shared/welcome-card";
import { requireLogin } from "@/server/auth/sessions";

export default async function WelcomePage() {
  await requireLogin();
  return (
    <WelcomeCard>
      <span className="eyebrow">YOUR ACCOUNT IS READY</span>
      <h1>Welcome to <em>StudyTrack Manager.</em></h1>
      <p>Let’s turn big assignments into small wins, one doable step at a time.</p>
      <Link className="btn btn-white" href="/dashboard">Open my dashboard</Link>
    </WelcomeCard>
  );
}
