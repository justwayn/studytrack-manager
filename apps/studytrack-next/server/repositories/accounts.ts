import "server-only";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { ProfileInput } from "@/domain/identity";
import { db } from "@/server/db/pool";

interface CredentialRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string | null;
  verified: number;
}

export async function findCredentials(email: string): Promise<CredentialRow | undefined> {
  const [rows] = await db().execute<CredentialRow[]>(
    "SELECT id, email, password_hash, verified FROM users WHERE LOWER(email) = ? LIMIT 1",
    [email],
  );
  return rows[0];
}

export async function registerAccount(profile: ProfileInput, email: string, hash: string): Promise<number | null> {
  try {
    const [result] = await db().execute<ResultSetHeader>(
      `INSERT INTO users (first_name, last_name, age, education_level, email, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [profile.first_name, profile.last_name, profile.age, profile.education_level, email, hash],
    );
    return result.insertId;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") return null;
    throw error;
  }
}
