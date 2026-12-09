"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dateKey } from "@/domain/study/planning";
import { planLimits } from "@/domain/study/schema";
import { useWorkspace } from "./state";

export type FocusTarget = { taskId: string; stepId?: string };
type Timer = { minutes: number; remaining: number; running: boolean; end: number; id: string; target?: FocusTarget; custom?: boolean };
export const focusPresets = [15, 25, 50];
const idleTimer = (minutes: number, target?: FocusTarget, custom?: boolean): Timer =>
  ({ minutes, remaining: minutes * 60, running: false, end: 0, id: crypto.randomUUID(), target, custom });

export function validFocusDuration(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 180;
}

function resumable(timer: Timer | null) {
  return Boolean(timer && (timer.running || timer.end > 0));
}

function awaitingSave(timer: Timer | null) {
  return Boolean(timer && !timer.running && timer.remaining === 0 && timer.end > 0);
}

function loadTimer(key: string): Timer {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved && validFocusDuration(saved.minutes) &&
        Number.isFinite(saved.remaining) && saved.remaining >= 0 && saved.remaining <= saved.minutes * 60 &&
        typeof saved.running === "boolean" && Number.isSafeInteger(saved.end) && saved.end >= 0 &&
        Number.isFinite(new Date(saved.end).getTime()) && typeof saved.id === "string") {
      const target = saved.target;
      return {
        minutes: saved.minutes, remaining: saved.remaining, running: saved.running, end: saved.end, id: saved.id,
        custom: saved.custom === true,
        target: typeof target?.taskId === "string" ? {
          taskId: target.taskId, stepId: typeof target.stepId === "string" ? target.stepId : undefined,
        } : undefined,
      };
    }
  } catch {}
  return idleTimer(25);
}

interface Clock {
  timer: Timer | null;
  saving: boolean;
  saved: boolean;
  saveFailed: boolean;
  awaitingSave: boolean;
  retrySave: () => void;
  change: (minutes: number, custom?: boolean) => void;
  reset: () => void;
  toggle: () => void;
  start: (minutes: number, target?: FocusTarget, custom?: boolean) => boolean;
  selectTarget: (target?: FocusTarget) => void;
}
const Context = createContext<Clock | null>(null);
const SecondsContext = createContext(1500);

export function FocusClockProvider({ children }: { children: ReactNode }) {
  const { timerScope, state, busy, plan, mutate, notify } = useWorkspace();
  const key = timerScope ? `studytrack.timer.v1.account.${timerScope}` : null;
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failedTimerId, setFailedTimerId] = useState<string | null>(null);
  const pending = useRef(false);
  const current = useRef<Timer | null>(null);
  const loadedKey = useRef<string | null>(null);
  const mounted = useRef(false);

  const syncTime = useCallback(() => {
    const timestamp = Date.now();
    setNow(timestamp);
    return timestamp;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!key) return;
    const read = () => {
      loadedKey.current = key;
      current.current = loadTimer(key);
      setTimer(current.current);
      syncTime();
    };
    const sync = (event: StorageEvent) => { if (event.key === key) read(); };
    const initialize = window.setTimeout(read, 0);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(initialize);
      window.removeEventListener("storage", sync);
    };
  }, [key, syncTime]);

  const update = useCallback((value: Timer) => {
    if (!key || loadedKey.current !== key || !mounted.current) return;
    current.current = value;
    setTimer(value);
    syncTime();
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      notify("Timer preferences cannot be saved in this browser.");
    }
  }, [key, notify, syncTime]);

  const saveCompletion = useCallback(async (finished: Timer) => {
    if (!key || loadedKey.current !== key || pending.current || busy || !state || current.current?.id !== finished.id) return;
    pending.current = true;
    setSaving(true);
    setFailedTimerId(null);
    // Keep the finished timer and its ID on disk until the workspace acknowledges it.
    if (finished.running) update({ ...finished, running: false, remaining: 0 });
    try {
      const error = state.sessions.some((item) => item.id === finished.id) ? null : await mutate((draft) => {
        if (draft.sessions.some((item) => item.id === finished.id)) return;
        draft.sessions.push({ id: finished.id, minutes: finished.minutes, date: dateKey(new Date(finished.end)), completedAt: finished.end });
        draft.sessions = draft.sessions.slice(-planLimits[plan].sessions);
      }, "Focus session complete. Take a well-earned break.", undefined, { localError: true });
      if (mounted.current && loadedKey.current === key && current.current?.id === finished.id) {
        if (error) {
          setFailedTimerId(finished.id);
          if (window.location.pathname !== "/focus") notify("Focus session could not be saved. Open Focus session to retry.");
        } else {
          update(idleTimer(finished.minutes, finished.target, finished.custom));
          setSaved(true);
        }
      }
    } finally {
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [busy, key, mutate, notify, plan, state, update]);

  useEffect(() => {
    if (!timer?.running) return;
    const interval = window.setInterval(() => {
      const latest = current.current;
      const timestamp = syncTime();
      if (latest?.running && latest.end <= timestamp) void saveCompletion(latest);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [saveCompletion, syncTime, timer?.running]);

  const retrySave = useCallback(() => {
    const finished = current.current;
    if (finished && awaitingSave(finished)) void saveCompletion(finished);
  }, [saveCompletion]);

  const seconds = timer ? (timer.running ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : timer.remaining) : 1500;
  const change = useCallback((minutes: number, custom?: boolean) => {
    if (pending.current || resumable(current.current) || !validFocusDuration(minutes)) return;
    setSaved(false);
    update(idleTimer(minutes, current.current?.target, custom));
  }, [update]);
  const reset = useCallback(() => {
    const timer = current.current;
    if (!timer || pending.current || awaitingSave(timer) || (timer.running && timer.end <= Date.now())) return;
    setSaved(false);
    update(idleTimer(timer.minutes, timer.target, timer.custom));
  }, [update]);
  const toggle = useCallback(() => {
    const timer = current.current;
    const timestamp = Date.now();
    if (!timer || pending.current || awaitingSave(timer) || (timer.running && timer.end <= timestamp)) return;
    setSaved(false);
    update(timer.running ? { ...timer, remaining: Math.ceil((timer.end - timestamp) / 1000), running: false }
      : { ...timer, end: timestamp + timer.remaining * 1000, running: true });
  }, [update]);
  const start = useCallback((minutes: number, target?: FocusTarget, custom?: boolean) => {
    if (!key || loadedKey.current !== key || !current.current || !validFocusDuration(minutes)) return false;
    if (pending.current || resumable(current.current)) return true;
    const persisted = loadTimer(key);
    if (resumable(persisted)) {
      current.current = persisted;
      setTimer(persisted);
      syncTime();
      return true;
    }
    setSaved(false);
    update({ ...idleTimer(minutes, target, custom), end: Date.now() + minutes * 60_000, running: true });
    return true;
  }, [key, syncTime, update]);
  const selectTarget = useCallback((target?: FocusTarget) => {
    const timer = current.current;
    if (!timer || pending.current || resumable(timer)) return;
    update({ ...timer, target });
  }, [update]);
  const clock = useMemo(() => ({ timer, saving, saved, saveFailed: timer?.id === failedTimerId, awaitingSave: awaitingSave(timer), retrySave, change, reset, toggle, start, selectTarget }),
    [timer, saving, saved, failedTimerId, retrySave, change, reset, toggle, start, selectTarget]);
  return <Context.Provider value={clock}>
    <SecondsContext.Provider value={seconds}>{children}</SecondsContext.Provider>
  </Context.Provider>;
}

export function useResumableFocus() {
  return resumable(useContext(Context)?.timer ?? null);
}

export function usePlannerFocus() {
  const clock = useContext(Context);
  return { ready: Boolean(clock?.timer), resume: resumable(clock?.timer ?? null), start: clock?.start };
}

export function useFocusClock() {
  return useContext(Context);
}

export function useFocusSeconds() {
  return useContext(SecondsContext);
}
