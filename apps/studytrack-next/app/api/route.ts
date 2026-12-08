import { bodyLimit, recoveryApprovalSchema, reminderPreferencesSchema, stepRemovalConfirmationSchema, studyDate, workspaceSchema } from "@/domain/study/schema";
import { validOrigin } from "@/server/auth/tokens";
import {
  WorkspaceError, loadWorkspace, matchesWorkspaceCsrf, saveWorkspace, workspaceSession,
} from "@/server/workspace/store";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function failure(error: unknown) {
  if (error instanceof WorkspaceError) return Response.json({ error: error.message }, { status: error.status, headers });
  console.error("Workspace request failed.");
  return Response.json({ error: "Your study workspace is temporarily unavailable." }, { status: 503, headers });
}

async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > bodyLimit) {
    throw new WorkspaceError(413, "This workspace is too large to save.");
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
    throw new WorkspaceError(415, "Send workspace data as JSON.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new WorkspaceError(422, "Invalid workspace data.");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > bodyLimit) {
        await reader.cancel().catch(() => undefined);
        throw new WorkspaceError(413, "This workspace is too large to save.");
      }
      chunks.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, bytes)));
  } catch {
    throw new WorkspaceError(422, "Invalid workspace data.");
  }
}

function requestDay(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  if (date === null) return new Date().toISOString().slice(0, 10);
  const valid = studyDate.safeParse(date);
  if (!valid.success) throw new WorkspaceError(422, "Invalid workspace date.");
  return valid.data;
}

export async function GET(request: Request) {
  try {
    const data = await loadWorkspace(await workspaceSession(), requestDay(request));
    if (new URL(request.url).searchParams.get("view") === "reminders") {
      return Response.json({ reminderPreferences: data.state?.reminderPreferences ?? null, csrf: data.csrf, revision: data.revision },
        { headers: { ...headers, ETag: data.revision } });
    }
    return Response.json(data, { headers: { ...headers, ETag: data.revision } });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const digest = await workspaceSession();
    if (!await validOrigin() || !matchesWorkspaceCsrf(digest, request.headers.get("x-csrf-token"))) {
      throw new WorkspaceError(403, "Refresh this page and try again.");
    }
    const expected = request.headers.get("if-match");
    if (!expected || !/^"[0-9a-f]{64}"$/.test(expected)) {
      throw new WorkspaceError(428, "Load your current workspace before saving.");
    }
    const body = await readBody(request);
    if (body?.reminderPreferences !== undefined) {
      const preferences = reminderPreferencesSchema.safeParse(body.reminderPreferences);
      if (!preferences.success || body.state !== undefined || body.recovery !== undefined || body.confirmedStepRemovals !== undefined) {
        throw new WorkspaceError(422, "Invalid reminder preferences.");
      }
      const { revision } = await saveWorkspace(digest, expected, { reminderPreferences: preferences.data }, requestDay(request));
      return Response.json({ saved: true }, { headers: { ...headers, ETag: revision } });
    }
    if (body?.recovery !== undefined) {
      const approval = recoveryApprovalSchema.safeParse(body.recovery);
      if (!approval.success || body.state !== undefined || body.confirmedStepRemovals !== undefined) {
        throw new WorkspaceError(422, "Invalid schedule recovery approval.");
      }
      const { revision, insight } = await saveWorkspace(digest, expected, { recovery: approval.data }, requestDay(request));
      return Response.json({ saved: true, insight }, { headers: { ...headers, ETag: revision } });
    }
    const parsed = workspaceSchema.safeParse(body?.state);
    if (!parsed.success) {
      if (parsed.error.issues.some((issue) => issue.path[0] === "studyRoutine")) {
        throw new WorkspaceError(422, "Invalid study routine. Enter different start and end times for each enabled day.");
      }
      throw new WorkspaceError(422, "Invalid workspace data. Please check the assignment, study step or focus session fields.");
    }
    const confirmation = stepRemovalConfirmationSchema.optional().safeParse(body?.confirmedStepRemovals);
    if (!confirmation.success) throw new WorkspaceError(422, "Invalid completed step removal confirmation.");
    const { revision, insight } = await saveWorkspace(digest, expected, { state: parsed.data, confirmation: confirmation.data }, requestDay(request));
    return Response.json({ saved: true, insight }, { headers: { ...headers, ETag: revision } });
  } catch (error) {
    return failure(error);
  }
}

function methodNotAllowed() {
  return Response.json({ error: "Method not allowed" }, { status: 405, headers: { ...headers, Allow: "GET, POST" } });
}

export const PUT = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
export const HEAD = methodNotAllowed;
