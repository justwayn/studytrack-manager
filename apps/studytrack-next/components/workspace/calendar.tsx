"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { monthBounds, shiftMonth, tasksByDueDate, unfinishedStepsByDate, weekdays } from "@/domain/study/calendar";
import { addDays, atDate, complete, dueLabel } from "@/domain/study/planning";
import type { Step, Task } from "@/domain/study/schema";
import { AddAssignment } from "./assignment-dialog";
import { LoadingPlan, ProgressBar, taskHref } from "./task-elements";
import { useWorkspace } from "./state";

const agendaQuery = "(max-width: 850px)";
const fullDate = new Intl.DateTimeFormat("en-US", { dateStyle: "full" });
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

function subscribeToAgendaLayout(notify: () => void) {
  const query = window.matchMedia(agendaQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function taskStatus(task: Task, today: string) {
  if (complete(task)) return "completed";
  return task.due < today ? "overdue" : "upcoming";
}

function AssignmentDetails({ task, today }: { task: Task; today: string }) {
  const status = taskStatus(task, today);
  const stepsDone = task.steps.filter((step) => step.done).length;
  const progress = task.steps.length ? Math.round(100 * stepsDone / task.steps.length) : 0;

  return (
    <div className="study-calendar-details">
      <p>{task.subject}</p>
      <div className="study-calendar-meta">
        <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority} priority</span>
        <span data-status={status}>{status === "completed" ? "Completed" : dueLabel(task.due, today)}</span>
      </div>
      <div className="study-calendar-progress">
        <ProgressBar value={progress} label={`Progress for ${task.title}`} />
        <span>{stepsDone}/{task.steps.length} steps</span>
      </div>
      <Link href={taskHref(task)} className="study-calendar-plan" aria-label={`Open plan for ${task.title}`}>
        Open plan <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );
}

function DayAssignments({ tasks, today, detailed }: { tasks: Task[]; today: string; detailed: boolean }) {
  if (!tasks.length) return <p className="study-calendar-empty">No assignments due.</p>;

  return (
    <ul className="study-calendar-assignments">
      {tasks.map((task) => (
        <li key={task.id}>
          <Link href={taskHref(task)} data-status={taskStatus(task, today)} className="study-calendar-title">{task.title}</Link>
          {detailed && <AssignmentDetails task={task} today={today} />}
        </li>
      ))}
    </ul>
  );
}

function DayStudySteps({ entries, today }: { entries?: { task: Task; step: Step }[]; today: string }) {
  if (!entries?.length) return null;
  return (
    <ul className="study-calendar-assignments study-calendar-steps" aria-label="Study steps">
      {entries.map(({ task, step }) => (
        <li key={`${task.id}:${step.id}`}>
          <Link href={taskHref(task)} className="study-calendar-title">{step.title}</Link>
          <p>{task.title} · {step.minutes} min · {step.scheduleMode === "manual" ? "Manual" : "Automatic"}{step.date < today ? " · Missed" : ""}</p>
        </li>
      ))}
    </ul>
  );
}

export function CalendarPage() {
  const { state, today } = useWorkspace();
  const [date, setDate] = useState<string | null>(null);
  const agendaOnly = useSyncExternalStore(subscribeToAgendaLayout, () => window.matchMedia(agendaQuery).matches, () => false);
  const tasks = state?.tasks;
  const dueDates = useMemo(() => tasksByDueDate(tasks), [tasks]);
  const stepDates = useMemo(() => unfinishedStepsByDate(tasks), [tasks]);
  const selected = date ?? today;
  const month = selected.slice(0, 7);
  const firstKey = month ? month + "-01" : "";
  const first = firstKey ? atDate(firstKey) : null;
  const bounds = first ? monthBounds(first) : null;
  const monthDates = useMemo(() => [...new Set([...dueDates.keys(), ...stepDates.keys()])].filter((day) => day.slice(0, 7) === month).sort(), [dueDates, stepDates, month]);
  const agendaDates = monthDates.includes(selected) ? monthDates : [...monthDates, selected].sort();

  function moveMonth(offset: number) {
    const target = shiftMonth(month, offset);
    const nextDate = today.startsWith(target + "-") ? today : target + "-01";
    setDate(nextDate === today ? null : nextDate);
  }

  return (
    <div className="study-calendar">
      <div className="page-heading">
        <h1>Study <em>calendar.</em></h1>
        <AddAssignment />
      </div>
      <div className="study-calendar-layout" id="study-calendar" data-agenda-only={agendaOnly || undefined}>
        <section className="study-calendar-month" aria-labelledby="calendar-month">
          <div className="study-calendar-toolbar">
            <h2 id="calendar-month" aria-live="polite" aria-atomic="true">{first ? monthLabel.format(first) : "Calendar"}</h2>
            <div className="study-calendar-nav" role="group" aria-label="Month navigation">
              <button type="button" className="btn btn-outline btn-small" data-calendar-prev
                aria-label="Previous month" disabled={!first} onClick={() => moveMonth(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <button type="button" className="btn btn-outline btn-small" data-calendar-today
                disabled={!today} onClick={() => setDate(null)}>Today</button>
              <button type="button" className="btn btn-outline btn-small" data-calendar-next
                aria-label="Next month" disabled={!first} onClick={() => moveMonth(1)}><ChevronRight size={18} aria-hidden="true" /></button>
            </div>
          </div>
          {(!state || !bounds) ? <LoadingPlan /> : agendaOnly ? (
            <div className="study-calendar-day-groups">
              {agendaDates.map((day) => (
                <section key={day} aria-labelledby={`calendar-day-${day}`}>
                  <h3 id={`calendar-day-${day}`}>
                    <button type="button" aria-pressed={selected === day} aria-current={day === today ? "date" : undefined}
                      onClick={() => setDate(day)}>
                      {fullDate.format(atDate(day))}{day === today && <span>Today</span>}
                    </button>
                  </h3>
                  {(dueDates.has(day) || !stepDates.has(day)) && (
                    <DayAssignments tasks={dueDates.get(day) ?? []} today={today} detailed={selected === day} />
                  )}
                  <DayStudySteps entries={stepDates.get(day)} today={today} />
                </section>
              ))}
            </div>
          ) : (
            <div className="study-calendar-grid" id="calendar-days">
              {weekdays.map((day) => <span key={day} className="study-calendar-weekday" aria-hidden="true">{day}</span>)}
              {Array.from({ length: bounds.cells }, (_, index) => {
                const day = index - bounds.offset + 1;
                const key = addDays(day - 1, firstKey);
                if (day < 1 || day > bounds.days) return <div key={key} className="study-calendar-cell" aria-hidden="true" />;
                const assignments = dueDates.get(key) ?? [];
                const label = fullDate.format(atDate(key));
                const studyCount = stepDates.get(key)?.length ?? 0;
                return (
                  <div key={key} className="study-calendar-cell" data-selected={selected === key || undefined}>
                    <button type="button" className="study-calendar-date" aria-label={`${label}, ${assignments.length} due${studyCount ? `, ${studyCount} study ${studyCount === 1 ? "step" : "steps"}` : ""}`}
                      aria-pressed={selected === key} aria-current={key === today ? "date" : undefined}
                      aria-controls="calendar-agenda" onClick={() => setDate(key)}><span>{day}</span></button>
                    {studyCount > 0 && <button type="button" className="study-calendar-more study-calendar-step-count"
                      aria-controls="calendar-agenda" aria-label={`Show study steps for ${label}`}
                      onClick={() => setDate(key)}>{studyCount} study {studyCount === 1 ? "step" : "steps"}</button>}
                    {assignments.slice(0, 2).map((task) => (
                      <Link key={task.id} href={taskHref(task)} title={task.title}
                        data-status={taskStatus(task, today)} className="study-calendar-event">{task.title}</Link>
                    ))}
                    {assignments.length > 2 && <button type="button" className="study-calendar-more"
                      aria-label={`Show all ${assignments.length} assignments for ${label}`} aria-controls="calendar-agenda"
                      onClick={() => setDate(key)}>+{assignments.length - 2} more</button>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        {!agendaOnly && state && selected && (
          <section className="study-calendar-agenda" id="calendar-agenda" aria-labelledby="calendar-agenda-date">
            <h2 id="calendar-agenda-date" aria-live="polite" aria-atomic="true">{fullDate.format(atDate(selected))}</h2>
            {(dueDates.has(selected) || !stepDates.has(selected)) && (
              <DayAssignments tasks={dueDates.get(selected) ?? []} today={today} detailed />
            )}
            <DayStudySteps entries={stepDates.get(selected)} today={today} />
          </section>
        )}
      </div>
    </div>
  );
}
