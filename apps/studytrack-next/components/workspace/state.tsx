"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { dateKey, starterWorkspace } from "@/domain/study/planning";
import { activeAssignmentCount, assignmentLimitError, planLimits, type Plan, type RecoveryApproval, type StepRemovalConfirmation, type Workspace } from "@/domain/study/schema";
import type { ScheduleRecovery } from "@/domain/study/recovery";
import type { PlanInsight } from "@/domain/study/insights";

interface Snapshot {
  state: Workspace | null;
  csrf: string;
  revision: string;
  plan: Plan;
  insight: PlanInsight | null;
  timerScope: string;
}

class SaveError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function read(signal?: AbortSignal): Promise<Snapshot> {
  const response = await fetch("/api?date=" + dateKey(), { cache: "no-store", signal });
  if (!response.ok) throw new SaveError(response.status, "Your study workspace could not be loaded. Please try again.");
  return response.json();
}

async function save(
  snapshot: Snapshot, state: Workspace, signal?: AbortSignal, confirmedStepRemovals?: StepRemovalConfirmation, recovery?: RecoveryApproval,
) {
  const response = await fetch("/api?date=" + dateKey(), {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": snapshot.csrf, "If-Match": snapshot.revision },
    body: JSON.stringify(recovery ? { recovery } : { state, confirmedStepRemovals }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new SaveError(response.status, body?.error ?? "Your changes could not be saved.");
  }
  const revision = response.headers.get("etag");
  if (!revision) throw new Error("Refresh your workspace before saving again.");
  const { insight } = await response.json();
  return { ...snapshot, state, revision, insight };
}

function subscribeToDate(notify: () => void) {
  const interval = window.setInterval(notify, 30_000);
  window.addEventListener("focus", notify);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", notify);
  };
}

interface WorkspaceContext {
  state: Workspace | null;
  plan: Plan;
  activeAssignments: number;
  atAssignmentLimit: boolean;
  insight: PlanInsight | null;
  timerScope: string | null;
  revision: string | null;
  today: string;
  loading: boolean;
  busy: boolean;
  error: string;
  toast: string;
  retryLoad: () => void;
  notify: (message: string) => void;
  mutate: (edit: (draft: Workspace) => void, success?: string, confirmation?: StepRemovalConfirmation, options?: { localError?: boolean }) => Promise<string | null>;
  applyRecovery: (proposal: ScheduleRecovery, revision: string) => Promise<string | null>;
}

const Context = createContext<WorkspaceContext | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const today = useSyncExternalStore(subscribeToDate, () => dateKey(), () => "");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const lifetime = useRef<AbortController | null>(null);
  const saving = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const abort = new AbortController();
    lifetime.current = abort;
    void (async () => {
      try {
        let loaded = await read(abort.signal);
        if (loaded.state === null) {
          try {
            loaded = await save(loaded, starterWorkspace(dateKey()), abort.signal);
          } catch (error) {
            if (!(error instanceof SaveError) || error.status !== 409) throw error;
            loaded = await read(abort.signal);
            if (loaded.state === null) throw new Error("Your workspace changed. Refresh to try again.");
          }
        }
        if (!abort.signal.aborted) setSnapshot(loaded);
      } catch (error) {
        if (!abort.signal.aborted) setError(error instanceof Error ? error.message : "Your workspace could not be loaded.");
      }
    })();
    return () => {
      abort.abort();
      clearTimeout(toastTimer.current);
    };
  }, [loadAttempt]);

  const retryLoad = useCallback(() => {
    setError("");
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  const csrf = snapshot?.csrf;
  useEffect(() => {
    if (!csrf) return;
    const abort = new AbortController();
    async function checkSession() {
      try {
        const latest = await read(abort.signal);
        if (latest.csrf !== csrf && !abort.signal.aborted) window.location.reload();
      } catch (error) {
        if (error instanceof SaveError && error.status === 401 && !abort.signal.aborted) window.location.reload();
      }
    }
    const restored = (event: PageTransitionEvent) => { if (event.persisted) void checkSession(); };
    window.addEventListener("focus", checkSession);
    window.addEventListener("pageshow", restored);
    return () => {
      abort.abort();
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("pageshow", restored);
    };
  }, [csrf]);

  const notify = useCallback((message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  const mutate = useCallback(async (
    edit: (draft: Workspace) => void, success?: string, confirmation?: StepRemovalConfirmation,
    { recovery, localError }: { recovery?: RecoveryApproval; localError?: boolean } = {},
  ) => {
    const signal = lifetime.current?.signal;
    if (!snapshot?.state || !signal || signal.aborted) return "Your workspace could not be loaded.";
    if (saving.current) {
      const message = "Please wait for the current change to save.";
      notify(message);
      return message;
    }
    saving.current = true;
    setBusy(true);
    try {
      const next = structuredClone(snapshot.state);
      edit(next);
      const quotaError = assignmentLimitError(next.tasks, snapshot.plan, snapshot.state.tasks);
      if (quotaError) throw new Error(quotaError);
      const persisted = await save(snapshot, next, signal, confirmation, recovery);
      if (!signal.aborted) {
        setSnapshot(persisted);
        setError("");
        if (success) notify(success);
      }
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Your changes could not be saved.";
      if (error instanceof SaveError && error.status === 409 && !signal.aborted) {
        const latest = await read(signal).catch(() => null);
        if (latest?.csrf === snapshot.csrf && !signal.aborted) setSnapshot(latest);
      }
      if (!signal.aborted && !localError) setError(message);
      return message;
    } finally {
      saving.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }, [notify, snapshot]);

  function applyRecovery(proposal: ScheduleRecovery, revision: string) {
    return mutate((draft) => {
      if (snapshot?.revision !== revision || proposal.approval.date !== dateKey()) {
        throw new Error("This recovery suggestion is out of date. Review the latest schedule.");
      }
      draft.tasks = proposal.tasks;
    }, "Suggested schedule applied.", undefined, { recovery: proposal.approval });
  }

  const activeAssignments = activeAssignmentCount(snapshot?.state?.tasks ?? []);
  return (
    <Context.Provider value={{
      state: snapshot?.state ?? null, plan: snapshot?.plan ?? "free", insight: snapshot?.insight ?? null, timerScope: snapshot?.timerScope ?? null,
      revision: snapshot?.revision ?? null,
      activeAssignments, atAssignmentLimit: activeAssignments >= planLimits[snapshot?.plan ?? "free"].tasks,
      today, loading: !snapshot && !error, busy, error, toast, retryLoad, notify, mutate, applyRecovery,
    }}>
      {children}
    </Context.Provider>
  );
}

export function useWorkspace() {
  const workspace = useContext(Context);
  if (!workspace) throw new Error("Workspace context unavailable");
  return workspace;
}
