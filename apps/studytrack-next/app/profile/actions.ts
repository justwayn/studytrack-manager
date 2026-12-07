"use server";

import { redirect } from "next/navigation";
import { educationLevels, profileSchema } from "@/domain/identity";
import { accountProfile, updateProfile, validateAvatar } from "@/server/auth/profile";
import { validOrigin } from "@/server/auth/tokens";

async function save(form: FormData) {
  if (!await validOrigin()) return "/profile?notice=origin";
  const current = await accountProfile();
  if (!current) return "/auth?action=login";
  const fields = Object.fromEntries(form);
  const keepEducation = fields.education_level === current.education_level &&
    !educationLevels.some((level) => level === current.education_level);
  const profile = profileSchema.safeParse(keepEducation ? { ...fields, education_level: "Other" } : fields);
  if (!profile.success) return "/profile?notice=fields";

  const file = form.get("avatar");
  if (file !== null && !(file instanceof File)) return "/profile?notice=avatar";
  const avatar = file instanceof File && file.size ? await validateAvatar(file) : null;
  if (file instanceof File && file.size && !avatar) return "/profile?notice=avatar";

  return await updateProfile(profile.data, avatar, keepEducation) ? "/profile?notice=saved" : "/auth?action=login";
}

export async function saveProfile(form: FormData) {
  let destination: string;
  try {
    destination = await save(form);
  } catch {
    console.error("Profile update failed.");
    destination = "/profile?notice=unavailable";
  }
  redirect(destination);
}
