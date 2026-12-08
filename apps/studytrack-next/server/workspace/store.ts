import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { activeAssignmentCount, bodyLimit, checklistRemovalError, limitError, scheduleChangeError, workspaceSchema, type Plan, type RecoveryApproval, type ReminderPreferences, type StepRemovalConfirmation, type Workspace } from "@/domain/study/schema";
import { planInsight } from "@/domain/study/insights";
import { starterWorkspace } from "@/domain/study/planning";
import { suggestScheduleRecovery } from "@/domain/study/recovery";
import { db, transaction } from "@/server/db/pool";
import { activeSession } from "@/server/auth/sessions";
import { keyedDigest, readToken } from "@/server/auth/tokens";
import { effectivePlan } from "@/server/billing/access";
import { settings } from "@/server/config/runtime";

export class WorkspaceError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

interface WorkspaceRow extends RowDataPacket {
  id: number;
  workspace: string | null;
  stripe_customer_id: string | null;
}

export async function workspaceSession() {
  const digest = await readToken("auth");
  if (!digest || !settings.database) throw new WorkspaceError(401, "Please sign in to use your study workspace.");
  return digest;
}

async function owner(client: Pool | PoolConnection, digest: Buffer, lock = false) {
  const [rows] = await client.execute<WorkspaceRow[]>(
    `SELECT u.id, u.workspace, u.stripe_customer_id FROM studytrack_identity_sessions s
     JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND ${activeSession}${lock ? " FOR UPDATE" : ""}`,
    [digest],
  );
  if (!rows[0]) throw new WorkspaceError(401, "Please sign in to use your study workspace.");
  return rows[0];
}

function version(row: WorkspaceRow, plan: Plan) {
  return '"' + keyedDigest("workspace-revision", JSON.stringify([row.id, plan, row.workspace])).toString("hex") + '"';
}

function csrf(digest: Buffer) {
  return keyedDigest("workspace-csrf", digest.toString("hex"));
}

export function matchesWorkspaceCsrf(digest: Buffer, header: string | null) {
  return Boolean(header && /^[0-9a-f]{64}$/.test(header) && timingSafeEqual(csrf(digest), Buffer.from(header, "hex")));
}

function legacyList(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? Object.values(value) as unknown[] : value;
}

function readSnapshot(raw: string | null) {
  if (raw === null) return null;
  try {
    const stored = JSON.parse(raw);
    const tasks = legacyList(stored?.tasks);
    const parsed = workspaceSchema.safeParse({
      tasks: Array.isArray(tasks) ? tasks.map((item) =>
        item && typeof item === "object" ? { ...item, steps: legacyList(item.steps) } : item) : tasks,
      sessions: legacyList(stored?.sessions),
      studyRoutine: stored?.studyRoutine,
      reminderPreferences: stored?.reminderPreferences,
      plannerSort: stored?.plannerSort,
    });
    if (parsed.success) return parsed.data;
  } catch {
    // Malformed snapshots never become starter data.
  }
  throw new WorkspaceError(422, "Saved workspace could not be read.");
}

export async function loadWorkspace(digest: Buffer, today: string) {
  const row = await owner(db(), digest);
  const state = readSnapshot(row.workspace);
  const plan = await effectivePlan(db(), row.id, row.stripe_customer_id);
  return {
    state,
    plan,
    insight: planInsight(state, plan, today),
    csrf: csrf(digest).toString("hex"),
    revision: version(row, plan),
    timerScope: keyedDigest("workspace-timer", String(row.id)).toString("hex"),
  };
}

export async function loadActiveAssignmentCount(digest: Buffer) {
  const row = await owner(db(), digest);
  try {
    return activeAssignmentCount(readSnapshot(row.workspace)?.tasks ?? []);
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 422) return null;
    throw error;
  }
}

type WorkspaceUpdate = { state: Workspace; confirmation?: StepRemovalConfirmation } | { recovery: RecoveryApproval } |
  { reminderPreferences: ReminderPreferences };

function recoveryState(previous: Workspace | null, approval: RecoveryApproval, today: string) {
  const proposed = previous && today === approval.date ? suggestScheduleRecovery(previous, today) : undefined;
  if (!previous || !proposed || JSON.stringify(proposed.approval.changes) !== JSON.stringify(approval.changes)) {
    throw new WorkspaceError(409, "This recovery suggestion is out of date. Review the latest schedule.");
  }
  return { ...previous, tasks: proposed.tasks };
}

export async function saveWorkspace(digest: Buffer, expected: string, update: WorkspaceUpdate, today: string) {
  return transaction(async (connection) => {
    const row = await owner(connection, digest, true);
    const plan = await effectivePlan(connection, row.id, row.stripe_customer_id);
    if (version(row, plan) !== expected) {
      throw new WorkspaceError(409, "Your workspace changed in another tab. Refresh it before saving again.");
    }
    const previous = readSnapshot(row.workspace);
    const state = "recovery" in update ? recoveryState(previous, update.recovery, today)
      : "reminderPreferences" in update ? { ...(previous ?? starterWorkspace(today)), reminderPreferences: update.reminderPreferences }
        : update.state;
    // Earlier snapshot clients omit preferences. An explicit null restores default scheduling.
    const next = {
      ...state,
      studyRoutine: state.studyRoutine === undefined ? previous?.studyRoutine : state.studyRoutine,
      reminderPreferences: state.reminderPreferences ?? previous?.reminderPreferences,
      plannerSort: state.plannerSort ?? previous?.plannerSort,
    };
    const encoded = JSON.stringify(next);
    if (Buffer.byteLength(encoded) > bodyLimit) throw new WorkspaceError(413, "This workspace is too large to save.");
    const removalError = checklistRemovalError(state, previous, "confirmation" in update ? update.confirmation : undefined);
    if (removalError) throw new WorkspaceError(422, removalError);
    const scheduleError = scheduleChangeError(next, previous, today);
    if (scheduleError) throw new WorkspaceError(422, scheduleError);
    const error = limitError(state, plan, previous);
    if (error) throw new WorkspaceError(403, error);
    await connection.execute("UPDATE users SET workspace = ? WHERE id = ?", [encoded, row.id]);
    return { revision: version({ ...row, workspace: encoded }, plan), insight: planInsight(state, plan, today) };
  });
}
