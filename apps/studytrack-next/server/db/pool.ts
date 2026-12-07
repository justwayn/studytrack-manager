import "server-only";
import { createPool, type Pool, type PoolConnection } from "mysql2/promise";
import { settings } from "@/server/config/runtime";

const runtime = globalThis as typeof globalThis & { studytrackPool?: Pool };

export function db(): Pool {
  const config = settings.database;
  if (!config) throw new Error("Identity database unavailable");
  const local = ["localhost", "127.0.0.1", "::1"].includes(config.DB_HOST);
  return runtime.studytrackPool ??= createPool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    socketPath: config.DB_SOCKET_PATH,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    ssl: config.DB_SOCKET_PATH || local ? undefined : { rejectUnauthorized: true, verifyIdentity: true },
    charset: "utf8mb4",
    timezone: "Z",
    dateStrings: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
    connectionLimit: settings.hostedMvp ? 2 : 8,
    maxIdle: settings.hostedMvp ? 1 : 4,
    idleTimeout: settings.hostedMvp ? 5_000 : 60_000,
    waitForConnections: true,
    queueLimit: settings.hostedMvp ? 8 : 32,
    connectTimeout: 5_000,
  });
}

export async function transaction<T>(operation: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      connection.destroy();
    }
    throw error;
  } finally {
    connection.release();
  }
}
