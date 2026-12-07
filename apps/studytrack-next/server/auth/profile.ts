import "server-only";
import sharp from "sharp";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/server/db/pool";
import { settings } from "@/server/config/runtime";
import type { ProfileInput } from "@/domain/identity";
import { activeSession } from "./sessions";
import { readToken } from "./tokens";

interface ProfileRow extends RowDataPacket {
  first_name: string;
  last_name: string;
  email: string;
  age: number | null;
  education_level: string;
  has_avatar: number | string | null;
}

const accountJoin = "studytrack_identity_sessions s JOIN users u ON u.id = s.user_id";
const activeOwner = `s.token_hash = ? AND ${activeSession}`;
export const avatarLimit = 2_000_000;
const maxPixels = 16_000_000;
const mimeTypes = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

export async function accountProfile() {
  const digest = await readToken("auth");
  if (!digest || !settings.database) return null;
  const [rows] = await db().execute<ProfileRow[]>(
    `SELECT u.first_name, u.last_name, u.email, u.age, u.education_level,
            u.avatar_data LIKE 'data:image/%' AS has_avatar
     FROM ${accountJoin} WHERE ${activeOwner}`,
    [digest],
  );
  return rows[0] ?? null;
}

export async function updateProfile(profile: ProfileInput, avatar: string | null, keepEducation: boolean) {
  const digest = await readToken("auth");
  if (!digest) return false;
  const [result] = await db().execute<ResultSetHeader>(
    `UPDATE ${accountJoin}
     SET u.first_name = ?, u.last_name = ?, u.age = ?, u.education_level = COALESCE(?, u.education_level),
         u.avatar_data = COALESCE(?, u.avatar_data)
     WHERE ${activeOwner}`,
    [profile.first_name, profile.last_name, profile.age, keepEducation ? null : profile.education_level, avatar, digest],
  );
  return result.affectedRows === 1;
}

export async function validateAvatar(file: File): Promise<string | null> {
  if (file.size > avatarLimit || file.size === 0) return null;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const image = sharp(bytes, { limitInputPixels: maxPixels, failOn: "warning" });
    const { format, width, height, pages } = await image.metadata();
    if ((format !== "jpeg" && format !== "png" && format !== "webp") ||
        !width || !height || (pages ?? 1) > 1) return null;
    const mime = mimeTypes[format];
    if (file.type && file.type !== mime) return null;
    const output = await image.autoOrient().toFormat(format).toBuffer();
    if (output.byteLength > avatarLimit) return null;
    return `data:${mime};base64,${output.toString("base64")}`;
  } catch {
    return null;
  }
}

interface AvatarRow extends RowDataPacket {
  avatar_data: string | null;
}

export async function ownerAvatar() {
  const digest = await readToken("auth");
  if (!digest || !settings.database) return null;
  const [rows] = await db().execute<AvatarRow[]>(
    `SELECT u.avatar_data FROM ${accountJoin} WHERE ${activeOwner}`,
    [digest],
  );
  const data = rows[0]?.avatar_data;
  if (!data || data.length > Math.ceil(avatarLimit / 3) * 4 + 32) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!match) return null;
  const body = Buffer.from(match[2], "base64");
  if (body.length > avatarLimit || body.toString("base64") !== match[2]) return null;
  try {
    const { format } = await sharp(body, { limitInputPixels: maxPixels }).metadata();
    if (`image/${format}` !== match[1]) return null;
    return { mime: match[1], body };
  } catch {
    return null;
  }
}
