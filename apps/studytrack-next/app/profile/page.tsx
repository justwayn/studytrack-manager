import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { educationLevels } from "@/domain/identity";
import { accountProfile } from "@/server/auth/profile";
import { WelcomeCard } from "@/components/shared/welcome-card";
import { SubmitButton } from "@/components/shared/submit-button";
import { saveProfile } from "./actions";
import "@/styles/identity.css";

const errors = new Map([
  ["fields", "Please enter a valid name, age, and education level."],
  ["avatar", "Use a valid JPG, PNG, or WebP image under 2 MB."],
  ["origin", "Your form expired. Please try again."],
  ["unavailable", "Profile update unavailable. Please try again."],
]);

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const account = await accountProfile();
  if (!account) redirect("/auth?action=login");
  const { notice } = await searchParams;
  const initials = [account.first_name, account.last_name].map((name) => Array.from(name)[0] ?? "").join("").toUpperCase();
  const error = errors.get(notice ?? "");
  const extraEducation = !educationLevels.some((level) => level === account.education_level);
  return (
    <WelcomeCard home="/dashboard">
      <span className="eyebrow">MY PROFILE</span>
      {Number(account.has_avatar) === 1 ? <Image className="profile-photo" src="/profile/avatar" alt="Profile picture" width={100} height={100} unoptimized />
        : <span className="profile-photo profile-initials">{initials}</span>}
      <h1>{account.first_name} {account.last_name}</h1>
      <p>{account.email}</p>
      {error && <p className="negative" role="alert">{error}</p>}
      {notice === "saved" && <p className="positive" role="status">Profile updated successfully.</p>}
      <form action={saveProfile} className="profile-form">
        <label>Profile picture<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" /></label>
        <label>First name<input name="first_name" maxLength={80} defaultValue={account.first_name} required /></label>
        <label>Last name<input name="last_name" maxLength={80} defaultValue={account.last_name} required /></label>
        <label>Age<input name="age" type="number" min={13} max={120} defaultValue={account.age ?? undefined} required /></label>
        <label>Education level<select name="education_level" defaultValue={account.education_level}>
          {extraEducation && <option value={account.education_level}>{account.education_level}</option>}
          {educationLevels.map((level) => <option key={level}>{level}</option>)}
        </select></label>
        <SubmitButton>Save profile</SubmitButton>
      </form>
      <div className="profile-footer">
        <Link className="btn btn-outline" href="/dashboard">Back to dashboard</Link>
        <form action="/logout" method="post"><button type="submit" className="btn btn-outline">Log out</button></form>
      </div>
    </WelcomeCard>
  );
}
