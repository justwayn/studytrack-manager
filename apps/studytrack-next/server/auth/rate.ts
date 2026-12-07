import "server-only";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { transaction } from "@/server/db/pool";
import { keyedDigest } from "./tokens";

interface RateRow extends RowDataPacket {
  hits: number;
}

export async function allowAttempt(scope: string, identity: string, limit: number, windowSeconds: number, connection?: PoolConnection) {
  const window = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = keyedDigest("rate", `${scope}:${window}:${identity}`);
  const take = async (client: PoolConnection) => {
    await client.execute(
      `INSERT INTO studytrack_identity_rates (rate_key, hits, expires_at)
       VALUES (?, 1, TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP(6)))
       ON DUPLICATE KEY UPDATE hits = LEAST(hits + 1, ?)`,
      [key, windowSeconds, limit + 1],
    );
    const [rows] = await client.execute<RateRow[]>(
      "SELECT hits FROM studytrack_identity_rates WHERE rate_key = ?",
      [key],
    );
    return rows[0].hits <= limit;
  };
  return connection ? take(connection) : transaction(take);
}
