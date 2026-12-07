import { z } from "zod";

export const educationLevels = ["High school", "College / University", "Graduate school", "Other"] as const;

export const emailSchema = z.string().trim().toLowerCase().max(255).pipe(z.email());
const name = z.string().trim().min(1).refine((input) => Array.from(input).length <= 80 && !/[\p{Cc}]/u.test(input));
const profileFields = {
  first_name: name,
  last_name: name,
  age: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(13).max(120)),
  education_level: z.enum(educationLevels),
};

export const profileSchema = z.object(profileFields);
export type ProfileInput = z.output<typeof profileSchema>;

export const passwordPolicy = [
  ["length", "At least 8 characters", (password: string) => Array.from(password).length >= 8],
  ["case", "Uppercase and lowercase letters", (password: string) => /[a-z]/.test(password) && /[A-Z]/.test(password)],
  ["number", "At least one number (0–9)", (password: string) => /\d/.test(password)],
  ["special", "At least one special character", (password: string) => /[^A-Za-z\d\s]/.test(password)],
] as const;

export const passwordSchema = z.string().refine((input) =>
  new TextEncoder().encode(input).length <= 72 &&
  !/[\p{Cc}]/u.test(input) &&
  passwordPolicy.every(([, , check]) => check(input))
);
export const loginPassword = z.string().min(1).max(1024).refine((input) => !input.includes("\0"));
export const otpSchema = z.string().trim().regex(/^\d{6}$/);
