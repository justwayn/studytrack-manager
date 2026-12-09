"use client";

import { BookOpen, Brain, Check, ChevronDown, CircleCheck, History, Link2, Pause, Play, RotateCcw, SlidersHorizontal, Zap } from "lucide-react";
import * as Select from "radix-ui/select";
import { useId, useRef, useState, type FormEvent } from "react";
import { atDate, complete } from "@/domain/study/planning";
import "@/styles/form-select.css";
import { useFocusClock, useFocusSeconds, useResumableFocus, validFocusDuration } from "./focus-clock";
import { Heading, LoadingPlan } from "./task-elements";
import { useWorkspace } from "./state";

const templates = [
  { name: "Quick review", minutes: 15, description: "Small tasks", Icon: Zap },
  { name: "Focused study", minutes: 25, description: "Everyday studying", Icon: BookOpen },
  { name: "Deep work", minutes: 50, description: "Complex work", Icon: Brain },
  { name: "Custom", minutes: null, description: "Set your own pace", Icon: SlidersHorizontal },
] as const;

function selectedTemplate(minutes: number, custom: boolean) {
  return (!custom && templates.find((template) => template.minutes === minutes)) || templates[3];
}

export function FocusPage() {
  return (
    <div className="study-focus">
      <Heading label="ONE THING AT A TIME" title={<>Make room for <em>focus.</em></>} add={false}>
        Choose a session that fits your energy. Your timer and completed sessions stay saved.
      </Heading>
      <FocusTemplates />
      <div className="study-focus-layout">
        <section className="study-focus-panel" id="focus" aria-label="Focus timer">
          <WorkingOn />
          <FocusTimer />
        </section>
        <FocusHistory />
      </div>
    </div>
  );
}

function FocusTemplates() {
  const clock = useFocusClock();
  const { notify } = useWorkspace();
  const engaged = useResumableFocus();
  const [customOpen, setCustomOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const minutes = clock?.timer?.minutes ?? 25;
  const current = selectedTemplate(minutes, clock?.timer?.custom ?? false);
  const showingCustom = customOpen && !engaged && !clock?.saving;
  const disabled = !clock?.timer || engaged || clock.saving;

  function selectDuration(duration: number) {
    setCustomOpen(false);
    clock?.change(duration);
  }

  function saveCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(input.current?.value);
    if (disabled || !validFocusDuration(value)) return;
    clock?.change(value, true);
    setCustomOpen(false);
    notify(`Custom focus set to ${value} minutes.`);
  }

  return (
    <section aria-label="Session templates">
      <div className="study-focus-duration">
        <label htmlFor="focus-duration-select">Session duration</label>
        <select id="focus-duration-select" value={showingCustom ? "custom" : current.minutes ?? "custom"}
          disabled={disabled} aria-controls="custom-focus-form"
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "custom") setCustomOpen(true);
            else selectDuration(Number(value));
          }}>
          {templates.map(({ name, minutes: duration }) => (
            <option key={name} value={duration ?? "custom"}>
              {name}{duration !== null ? ` · ${duration} min` : current.minutes === null ? ` · ${minutes} min` : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="study-focus-templates" role="group" aria-label="Focus duration">
        {templates.map(({ name, minutes: duration, description, Icon }) => {
          const custom = duration === null;
          const selected = showingCustom ? custom : current.name === name;
          return (
            <button key={name} type="button" className="study-focus-template" aria-pressed={selected} disabled={disabled}
              data-minutes={duration ?? undefined} data-custom-toggle={custom ? "" : undefined}
              aria-expanded={custom ? showingCustom : undefined} aria-controls={custom ? "custom-focus-form" : undefined}
              onClick={() => {
                if (duration !== null) {
                  selectDuration(duration);
                } else {
                  setCustomOpen(!showingCustom);
                  if (!showingCustom) requestAnimationFrame(() => input.current?.focus());
                }
              }}>
              <span className="study-focus-template-icons">
                <Icon size={18} aria-hidden="true" />
                {selected && <CircleCheck size={15} aria-hidden="true" />}
              </span>
              <span>{name}</span>
              <strong>{custom ? current.minutes === null ? `${minutes} min` : "Your time" : `${duration} min`}</strong>
              <small>{description}</small>
            </button>
          );
        })}
      </div>
      <form id="custom-focus-form" className="study-focus-custom"
        data-open={showingCustom || undefined} data-custom-selected={!disabled && current.minutes === null || undefined}
        onSubmit={saveCustom}>
        <label htmlFor="custom-focus-minutes">Custom duration</label>
        <input key={minutes} ref={input} id="custom-focus-minutes" type="number" min={1} max={180} step={1}
          defaultValue={minutes} required aria-describedby="focus-duration-help" />
        <button type="submit" className="btn btn-outline btn-small">Set duration</button>
        <small id="focus-duration-help">Choose 1–180 minutes</small>
      </form>
    </section>
  );
}

function WorkingOn() {
  const { state } = useWorkspace();
  const clock = useFocusClock();
  const engaged = useResumableFocus();
  const label = useId();
  const display = useId();
  const [open, setOpen] = useState(false);
  const target = clock?.timer?.target;
  const selected = state?.tasks.find((task) => task.id === target?.taskId);
  const step = selected?.steps.find((item) => item.id === target?.stepId);
  const choices = open ? state?.tasks.filter((task) => task.id === selected?.id || !complete(task)) : [];
  const unlinked = "unlinked";
  const value = selected ? "task:" + selected.id : unlinked;

  return (
    <div className="study-focus-context">
      <span id={label}>Working on</span>
      <Select.Root open={open} onOpenChange={setOpen} value={value} disabled={!clock?.timer || !state || engaged || clock.saving}
        onValueChange={(next) => clock?.selectTarget(next === unlinked ? undefined : { taskId: next.slice("task:".length) })}>
        <Select.Trigger className="study-focus-context-trigger" aria-labelledby={`${label} ${display}`}>
          <Link2 size={17} aria-hidden="true" />
          <Select.Value id={display} placeholder={<span className="study-focus-context-text"><strong>No assignment linked</strong></span>}>
            <span className="study-focus-context-text">
              <strong>{step?.title ?? selected?.title ?? "No assignment linked"}</strong>
              {selected && <small>{selected.subject}</small>}
            </span>
          </Select.Value>
          <Select.Icon asChild><ChevronDown size={16} aria-hidden="true" /></Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper" align="start" sideOffset={6} collisionPadding={12}
            className="study-select-menu study-focus-context-menu">
            <Select.Viewport>
              <Select.Item className="study-select-item" value={unlinked}>
                <Select.ItemText>No assignment linked</Select.ItemText>
                <Select.ItemIndicator asChild><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
              </Select.Item>
              {choices?.map((task) => (
                <Select.Item className="study-select-item" value={"task:" + task.id} key={task.id}>
                  <div className="study-focus-context-text">
                    <Select.ItemText>{task.title}</Select.ItemText>
                    <small>{task.subject}</small>
                  </div>
                  <Select.ItemIndicator asChild><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

function FocusTimer() {
  const clock = useFocusClock();
  const { busy } = useWorkspace();
  const seconds = useFocusSeconds();
  const engaged = useResumableFocus();
  const minutes = clock?.timer?.minutes ?? 25;
  const running = clock?.timer?.running ?? false;
  const waitingToSave = clock?.awaitingSave ?? false;
  const resetDialog = useRef<HTMLDialogElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const percent = engaged ? Math.max(0, Math.min(100, seconds / (minutes * 60) * 100)) : 0;
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const Icon = running ? Pause : Play;

  return (
    <>
      <div className="study-focus-timer">
        <svg viewBox="0 0 100 100" aria-hidden="true" className="study-focus-ring">
          <circle className="study-focus-track" cx="50" cy="50" r="48" />
          {percent > 0
            ? <circle className="study-focus-progress" cx="50" cy="50" r="48" pathLength="100"
              strokeDasharray={`${percent} 100`} transform="rotate(-90 50 50)" />
            : !engaged && seconds > 0 && <circle className="study-focus-start-dot" cx="50" cy="2" r="1.35" />}
        </svg>
        <div className="study-focus-time">
          <span id="timer-display" role="timer" aria-label="Time remaining">{time}</span>
        </div>
      </div>
      <div className="study-focus-controls">
        <button id="timer-start" className="btn btn-small study-focus-primary"
          aria-describedby={waitingToSave ? clock?.saveFailed ? "focus-save-error" : "focus-note" : undefined}
          disabled={!clock?.timer || clock.saving || (waitingToSave && busy)} onClick={waitingToSave ? clock?.retrySave : clock?.toggle}>
          {waitingToSave ? (clock?.saving ? "Saving session…" : "Retry saving session") : <>
            <Icon size={17} aria-hidden="true" /> {running ? "Pause focus" : engaged ? "Resume focus" : "Start focus"}
          </>}
        </button>
        <button ref={resetButton} id="timer-reset" className="study-focus-reset" type="button" aria-label="Reset focus timer"
          aria-haspopup={engaged && !waitingToSave ? "dialog" : undefined} disabled={!clock?.timer || clock.saving || waitingToSave}
          onClick={() => {
            if (engaged) resetDialog.current?.showModal();
            else clock?.reset();
          }}>
          <RotateCcw size={17} aria-hidden="true" />
        </button>
      </div>
      <dialog ref={resetDialog} className="task-dialog assignment-form assignment-delete study-focus-reset-dialog"
        role="alertdialog" aria-labelledby="focus-reset-title" aria-describedby="focus-reset-description"
        onClose={() => resetButton.current?.focus()}>
        <h2 id="focus-reset-title">Reset session?</h2>
        <p id="focus-reset-description">You’ll lose the progress you’ve made in this session.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-outline btn-small" onClick={() => resetDialog.current?.close()}>Cancel</button>
          <button type="button" className="btn btn-small assignment-delete-primary negative" disabled={clock?.saving}
            onClick={() => {
              if (engaged) clock?.reset();
              resetDialog.current?.close();
            }}>Reset session</button>
        </div>
      </dialog>
      {waitingToSave && clock?.saveFailed && <p className="study-focus-note negative" id="focus-save-error" role="alert">
        Your completed session couldn’t be saved. Retry to add it to your history.
      </p>}
      <p className="study-focus-note" id="focus-note" role="status">
        {waitingToSave && !clock?.saving && !clock?.saveFailed ? "Your completed session is ready to save." :
          clock?.saved ? "Session saved. Stretch, breathe, and take a break." : ""}
      </p>
    </>
  );
}

function FocusHistory() {
  const { state, today } = useWorkspace();
  const total = state?.sessions.reduce((sum, item) => sum + item.minutes, 0) ?? 0;
  const todayTotal = state?.sessions.reduce((sum, item) => sum + (item.date === today ? item.minutes : 0), 0) ?? 0;
  // Stable sorting keeps the last-appended record first when completion times tie.
  const recent = state?.sessions.toReversed().map((session) => ({
    session, completedAt: session.completedAt ?? Date.parse(session.date + "T00:00:00"),
  })).sort((a, b) => b.completedAt - a.completedAt).slice(0, 30).map(({ session }) => session) ?? [];

  return (
    <section className="study-focus-history" aria-labelledby="focus-history-title">
      <h2 id="focus-history-title">Your focus history</h2>
      <div className="study-focus-summary">
        <div><span>Today</span><strong id="focus-today-total">{state ? `${todayTotal} min` : "—"}</strong></div>
        <div><span>Total saved</span><strong id="focus-total">{state ? `${total} min` : "—"}</strong></div>
      </div>
      <h3>Recent sessions</h3>
      <div id="focus-history">
        {!state ? <LoadingPlan /> : recent.length ? (
          <ul className="study-focus-session-list">
            {recent.map((session) => (
              <li key={session.id}>
                <time dateTime={session.date}>{atDate(session.date).toLocaleDateString("en-US", {
                  weekday: "short", month: "short", day: "numeric", year: "numeric",
                })}</time>
                <strong>{session.minutes} min</strong>
              </li>
            ))}
          </ul>
        ) : (
          <div className="study-focus-empty">
            <span><History size={18} aria-hidden="true" /></span>
            <strong>No sessions yet.</strong>
            <p>Completed focus sessions will appear here.</p>
          </div>
        )}
      </div>
    </section>
  );
}
