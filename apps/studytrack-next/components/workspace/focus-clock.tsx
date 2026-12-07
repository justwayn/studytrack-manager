"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { dateKey } from "@/domain/study/planning";
import { planLimits } from "@/domain/study/schema";
import { useWorkspace } from "./state";

type Timer = { minutes: number; remaining: number; running: boolean; end: number; id: string };
const presets = [15, 25, 50];
const idleTimer = (minutes: number): Timer => ({ minutes, remaining: minutes * 60, running: false, end: 0, id: crypto.randomUUID() });

function loadTimer(key: string): Timer {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved && Number.isInteger(saved.minutes) && saved.minutes >= 1 && saved.minutes <= 180 &&
        Number.isFinite(saved.remaining) && saved.remaining >= 0 && saved.remaining <= saved.minutes * 60 &&
        typeof saved.running === "boolean" && Number.isFinite(saved.end) && typeof saved.id === "string") return saved;
  } catch {}
  return idleTimer(25);
}

interface Clock {
  timer: Timer | null;
  seconds: number;
  saving: boolean;
  saved: boolean;
  change: (minutes: number) => void;
  toggle: () => void;
}
const Context = createContext<Clock | null>(null);

export function FocusClockProvider({ children }: { children: ReactNode }) {
  const { timerScope, state, busy, plan, mutate, notify } = useWorkspace();
  const key = timerScope ? `studytrack.timer.v1.account.${timerScope}` : null;
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const pending = useRef(false);
  const current = useRef<Timer | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!key) return;
    const read = () => {
      current.current = loadTimer(key);
      setTimer(current.current);
      setNow(Date.now());
    };
    const sync = (event: StorageEvent) => { if (event.key === key) read(); };
    const initialize = window.setTimeout(read, 0);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(initialize);
      window.removeEventListener("storage", sync);
    };
  }, [key]);

  const update = useCallback((value: Timer) => {
    if (!key || !mounted.current) return;
    current.current = value;
    setTimer(value);
    setNow(Date.now());
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      notify("Timer preferences cannot be saved in this browser.");
    }
  }, [key, notify]);

  useEffect(() => {
    if (!timer?.running) return;
    async function tick() {
      const latest = current.current;
      const now = Date.now();
      setNow(now);
      if (!latest?.running || latest.end > now || pending.current || busy || !state) return;
      pending.current = true;
      setSaving(true);
      const error = state.sessions.some((item) => item.id === latest.id) ? null : await mutate((draft) => {
        if (draft.sessions.some((item) => item.id === latest.id)) return;
        draft.sessions.push({ id: latest.id, minutes: latest.minutes, date: dateKey(new Date(latest.end)) });
        draft.sessions = draft.sessions.slice(-planLimits[plan].sessions);
      }, "Focus session complete. Take a well-earned break.");
      if (mounted.current && current.current?.id === latest.id) {
        // The refreshed snapshot handles a competing tab save before the next tick.
        if (!error?.startsWith("Your workspace changed")) {
          update(error ? { ...latest, running: false, remaining: 0 } : idleTimer(latest.minutes));
          setSaved(!error);
        }
      }
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
    const interval = window.setInterval(() => void tick(), 1000);
    return () => window.clearInterval(interval);
  }, [busy, mutate, plan, state, timer, update]);

  const seconds = timer ? (timer.running ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : timer.remaining) : 1500;
  const change = (minutes: number) => {
    if (pending.current) return;
    setSaved(false);
    update(idleTimer(minutes));
  };
  const toggle = () => {
    if (!timer || pending.current) return;
    setSaved(false);
    update(timer.running ? { ...timer, remaining: seconds, running: false }
      : { ...timer, end: Date.now() + (timer.remaining || timer.minutes * 60) * 1000, running: true });
  };
  return <Context.Provider value={{ timer, seconds, saving, saved, change, toggle }}>{children}</Context.Provider>;
}

export function FocusPanel({ dashboard = false }: { dashboard?: boolean }) {
  const clock = useContext(Context);
  const { notify } = useWorkspace();
  const [customOpen, setCustomOpen] = useState<boolean | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const minutes = clock?.timer?.minutes ?? 25;
  const custom = !presets.includes(minutes);
  const running = clock?.timer?.running ?? false;
  const seconds = clock?.seconds ?? 1500;
  const ready = Boolean(clock?.timer);
  const open = customOpen ?? custom;

  function setCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(input.current?.value);
    if (!Number.isInteger(value) || value < 1 || value > 180) return;
    clock?.change(value);
    setCustomOpen(false);
    notify(`Custom focus set to ${value} minutes.`);
  }

  return (
    <section className="panel focus-panel" id="focus">
      <div className="panel-top"><h2>{dashboard ? "Find your focus" : "Focus session"}</h2><span className="muted">◎</span></div>
      <div className="focus-tabs" role="group" aria-label="Focus duration">
        {presets.map((preset) => <button key={preset} data-minutes={preset} type="button"
          className={minutes === preset ? "active" : undefined} aria-pressed={minutes === preset}
          disabled={!ready || running || clock?.saving} onClick={() => clock?.change(preset)}>{preset} min</button>)}
        <button type="button" data-custom-toggle aria-expanded={open} aria-pressed={custom} className={custom ? "active" : undefined}
          disabled={!ready || running || clock?.saving} onClick={() => {
            setCustomOpen(!open);
            if (!open) requestAnimationFrame(() => input.current?.focus());
          }}>Custom</button>
      </div>
      <form id="custom-focus-form" className="custom-focus-form" hidden={!open} onSubmit={setCustom}>
        <label htmlFor="custom-focus-minutes">Minutes</label>
        <input key={minutes} ref={input} id="custom-focus-minutes" type="number" min="1" max="180" step="1" defaultValue={minutes} required />
        <button type="submit" className="btn btn-outline btn-small" disabled={running || clock?.saving}>Set duration</button>
        <small>Choose 1–180 minutes</small>
      </form>
      <div className="timer-circle">
        <span id="timer-display" role="timer" aria-label="Time remaining">{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</span>
        <small id="timer-label">{running ? "A LITTLE SPACE TO FOCUS" : "ONE THING AT A TIME"}</small>
      </div>
      <div className="timer-controls">
        <button id="timer-start" className="btn btn-white btn-small" disabled={!ready || clock?.saving} onClick={clock?.toggle}>
          {running ? "Pause focus" : seconds < minutes * 60 ? "Resume focus" : "Start focus"}
        </button>
        <button id="timer-reset" className="icon-button" aria-label="Reset focus timer" disabled={!ready || clock?.saving}
          onClick={() => clock?.change(minutes)}>↺</button>
      </div>
      <p className="muted text-xs" id="focus-note">{clock?.saved ? "Session saved. Stretch, breathe, and take a break." : "Close a few tabs. Take a breath. Begin."}</p>
    </section>
  );
}
