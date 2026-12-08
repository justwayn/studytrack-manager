import { ArrowLeft, CalendarDays, LogOut } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/shared/brand";
import { educationLevels } from "@/domain/identity";
import { accountProfile, avatarLimit } from "@/server/auth/profile";
import { ProfileEditor } from "./profile-editor";
import { ReminderPreferences } from "./reminder-preferences";
import "@/styles/profile.css";

const errors = new Map([
  ["fields", "Please enter a valid name, age, and education level."],
  ["avatar", "Choose a valid JPG, PNG, or WebP image up to 2 MB, then try again."],
  ["origin", "Your form expired. Please try again."],
  ["unavailable", "Profile update unavailable. Please try again."],
]);

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const account = await accountProfile();
  if (!account) redirect("/auth?action=login");
  const { notice } = await searchParams;
  const extraEducation = !educationLevels.some((level) => level === account.education_level);
  const options = extraEducation && account.education_level ? [account.education_level, ...educationLevels] : educationLevels;

  return (
    <div className="account-profile">
      <header className="account-profile-header">
        <nav aria-label="Profile navigation">
          <Brand home="/dashboard" />
          <Link className="account-profile-link" href="/dashboard">
            <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
          </Link>
        </nav>
      </header>
      <main className="account-profile-main">
        <h1>My <em>profile.</em></h1>
        <p>Manage your personal information and study details.</p>
        <ProfileEditor key={notice} firstName={account.first_name} lastName={account.last_name}
          email={account.email} age={account.age} education={account.education_level} options={options}
          hasAvatar={Number(account.has_avatar) === 1} photoLimit={avatarLimit}
          saved={notice === "saved"} error={errors.get(notice ?? "")} />
        <ReminderPreferences />
        <div className="account-profile-actions">
          <Link className="account-profile-link" href="/planner?routine=edit">
            <CalendarDays size={16} aria-hidden="true" /> Edit study routine
          </Link>
          <form action="/logout" method="post">
            <button type="submit" className="account-profile-link">
              <LogOut size={16} aria-hidden="true" /> Log out
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
