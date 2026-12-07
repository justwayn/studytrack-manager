"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { atDate, complete, dueLabel } from "@/domain/study/planning";
import type { Step, Task } from "@/domain/study/schema";
import { useWorkspace } from "./state";
import { AddAssignment } from "./assignment-dialog";

export function taskHref(task: Task, hash = true) {
  const id = encodeURIComponent(task.id);
  return `/planner?task=${id}${hash ? "#task-" + id : ""}`;
}

export function Heading({ label, title, children, add = true, onCreated }: {
  label: string; title: ReactNode; children: ReactNode; add?: boolean; onCreated?: () => void;
}) {
  return (
    <div className="page-heading"><div><span className="eyebrow">{label}</span><h1>{title}</h1><p>{children}</p></div>
      {add && <AddAssignment onCreated={onCreated} />}
    </div>
  );
}

export function DateBlock({ date, className = "date-block" }: { date: string; className?: string }) {
  const value = atDate(date);
  const month = value.toLocaleDateString("en-US", { month: "short" });
  return <span className={className}>{className === "notification-date" ? month : <small>{month}</small>}<strong>{value.getDate()}</strong></span>;
}

export function DeadlineRow({ task, dashboard = false }: { task: Task; dashboard?: boolean }) {
  const { today } = useWorkspace();
  return (
    <Link className="deadline-row" href={taskHref(task, !dashboard)}>
      <DateBlock date={task.due} />
      <div><h3>{task.title}</h3><p>{task.subject}{!dashboard && " · " + task.type}</p></div>
      <span className={`priority ${task.priority.toLowerCase()}`}>{dashboard ? task.priority : dueLabel(task.due, today)}</span>
    </Link>
  );
}

export function StepToggle({ task, step }: { task: Task; step: Step }) {
  const { mutate, busy, atAssignmentLimit } = useWorkspace();
  const blocked = atAssignmentLimit && complete(task);
  return (
    <button type="button" className="step-toggle" data-task={task.id} data-step={step.id}
      aria-pressed={step.done} aria-label={`${step.done ? "Reopen" : "Complete"} ${step.title}`} disabled={busy || blocked}
      aria-describedby={blocked ? "assignment-quota-notice" : undefined}
      onClick={() => void mutate((draft) => {
        const target = draft.tasks.find((item) => item.id === task.id)?.steps.find((item) => item.id === step.id);
        if (!target) throw new Error("That step could not be found.");
        target.done = !step.done;
      }, "Progress saved. One step at a time.")}>{step.done ? "✓" : ""}</button>
  );
}

export function LoadingPlan() {
  const { error } = useWorkspace();
  return <p className={error ? "muted text-sm" : "muted"}>{error ? "Your workspace could not be loaded. Please refresh to try again." : "Loading your study plan…"}</p>;
}
