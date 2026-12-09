"use client";

import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, ListTodo, Play } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { addDays, atDate, byDue, complete, daysUntil, shortDate } from "@/domain/study/planning";
import { monthBounds, nextWeekStart, shiftMonth, tasksByDueDate, weekdays } from "@/domain/study/calendar";
import type { Task } from "@/domain/study/schema";
import { useResumableFocus } from "./focus-clock";
import { AddAssignment } from "./assignment-dialog";
import { DateBlock, LoadingPlan, PriorityLabel, StepToggle, taskHref } from "./task-elements";
import { useWorkspace } from "./state";

export function Dashboard({ firstName }: { firstName: string }) {
  const { state, today } = useWorkspace();
  const resumableFocus = useResumableFocus();
  const active = state?.tasks.filter((task) => !complete(task)).sort(byDue) ?? [];
  const steps = state?.tasks.flatMap((task) => task.steps) ?? [];
  const done = steps.filter((step) => step.done).length;
  const focus = state?.sessions.reduce((sum, session) => sum + (session.date === today ? session.minutes : 0), 0) ?? 0;
  const pastDue: Task[] = [];
  const deadlines: { task: Task; remaining: number }[] = [];
  const pending: { task: Task; step: Task["steps"][number]; remaining: number }[] = [];
  let dueThisWeek = 0;
  let upcomingSteps = 0;
  if (today) {
    const nextMonday = nextWeekStart(today);
    for (const task of active) {
      if (task.due < today) {
        pastDue.push(task);
        continue;
      }
      const remaining = daysUntil(task.due, today);
      if (task.due < nextMonday) dueThisWeek++;
      if (deadlines.length < 4) deadlines.push({ task, remaining });
      const unfinished = task.steps.filter((step) => !step.done);
      upcomingSteps += unfinished.length;
      if (unfinished.length && pending.length < 4) pending.push({ task, step: unfinished[0], remaining: daysUntil(unfinished[0].date, today) });
    }
  }
  const progress = steps.length ? Math.round(done * 100 / steps.length) : 0;
  const label = today ? atDate(today).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toUpperCase()
    : "YOUR DAY, WITH A LITTLE DIRECTION";

  return (
    <div className="dashboard-v1">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{label}</span>
          <h1>A fresh start, <em>{firstName.split(" ")[0]}.</em></h1>
          <p>You don’t have to do it all. Just take the next step.</p>
        </div>
        <div className="dashboard-v1-actions">
          <Link className="btn btn-outline btn-small dashboard-v1-focus-link" href="/focus">
            <Play size={16} aria-hidden="true" /> {resumableFocus ? "Resume focus" : "Start focus"}
          </Link>
          <AddAssignment />
        </div>
      </div>
      <section className="dashboard-v1-stats" aria-label="Study overview">
        <div className="dashboard-v1-stat">
          <h2>This week</h2>
          <strong id="due-stat">{state ? dueThisWeek : "—"} <small>due</small></strong>
          <span><span id="active-stat">{state ? active.length : "—"}</span> active assignments</span>
        </div>
        <div className="dashboard-v1-stat dashboard-v1-progress">
          <div className="dashboard-v1-ring" id="progress-ring" style={{ "--progress": progress + "%" } as CSSProperties}>
            <span id="progress-percent">{state ? progress + "%" : "—"}</span>
          </div>
          <div>
            <h2>Study progress</h2>
            <strong><span id="completed-stat">{state ? done : "—"}</span>{state && <> / {steps.length}</>}</strong>
            <span id="completed-caption">Steps completed</span>
          </div>
        </div>
        <div className="dashboard-v1-stat">
          <h2>Focus today</h2>
          <strong id="focus-stat">{state ? focus : "—"} <small>min</small></strong>
          <span>{state && focus === 0 ? "Ready for a session" : "Recorded focus time"}</span>
        </div>
      </section>

      <div className="dashboard-v1-primary">
        <div className="dashboard-v1-column">
          <section className="panel next-panel">
            <div className="panel-top">
              <h2>Your next small steps</h2>
              <Link href="/planner">View planner <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div id="next-steps" className="next-steps">
              {!state ? <LoadingPlan /> : pending.length ? pending.map(({ task, step, remaining }) => (
                <div className="next-step" key={task.id}>
                  <StepToggle step={step} task={task} />
                  <div><strong>{step.title}</strong><small>{task.subject} · {step.minutes} min</small></div>
                  <time className="dashboard-v1-step-date" dateTime={step.date} title={`Study step scheduled for ${shortDate(step.date)}`}
                    data-urgent={remaining <= 1 || undefined}>{remaining < 0 ? `Missed ${shortDate(step.date)}` : remaining === 0 ? "Today" : remaining === 1 ? "Tomorrow" : shortDate(step.date)}</time>
                </div>
              )) : <div className="empty-state"><strong>A little breathing room.</strong>
                <p>{pastDue.length ? <>No upcoming steps. See <a href="#dashboard-to-do">To-do</a> for assignments that are past due.</>
                  : "All your planned steps are complete."}</p>
                <AddAssignment className="btn btn-outline btn-small">Add an assignment</AddAssignment></div>}
            </div>
            {state && <p className="dashboard-v1-steps-footer">
              {upcomingSteps} upcoming {upcomingSteps === 1 ? "step" : "steps"} remaining
            </p>}
          </section>

          <section id="deadlines">
            <div className="panel-top">
              <h2>Upcoming deadlines</h2>
              <Link href="/deadlines">View all <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div id="deadline-list">{state && (deadlines.length ? deadlines.map(({ task, remaining }, index) => {
              const relative = remaining === 0 ? "Today" : remaining === 1 ? "Tomorrow" : `In ${remaining} days`;
              return (
                <Link className="dashboard-v1-deadline" key={task.id} href={taskHref(task, false)}>
                  <DateBlock date={task.due} />
                  <div className="dashboard-v1-assignment">
                    <span className="dashboard-v1-deadline-title">{task.title}</span>
                    <div className="dashboard-v1-assignment-meta">
                      <PriorityLabel priority={task.priority} />
                      <span>{task.subject}</span>
                    </div>
                  </div>
                  <span className="dashboard-v1-relative" data-nearest={index === 0 || undefined}>{relative}</span>
                </Link>
              );
            }) : <p className="muted text-sm">No upcoming deadlines. Enjoy the space.</p>)}</div>
          </section>
        </div>
        <DashboardSchedule today={today} tasks={state?.tasks} pastDue={pastDue} />
      </div>
      <PlanInsights />
    </div>
  );
}

function DashboardSchedule({ today, tasks, pastDue }: { today: string; tasks?: Task[]; pastDue: Task[] }) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const selected = selectedDate ?? today;
  const month = cursor ?? today.slice(0, 7);
  const first = month ? atDate(month + "-01") : null;
  const dates = useMemo(() => tasksByDueDate(tasks), [tasks]);
  const selectedTasks = dates.get(selected) ?? [];
  const toDo = selected < today ? selectedTasks.filter(complete) : selectedTasks;
  const bounds = first ? monthBounds(first) : null;
  const selectedLabel = selected ? atDate(selected).toLocaleDateString("en-US", { dateStyle: "full" }) : "";

  function moveMonth(change: number) {
    if (!first) return;
    setCursor(shiftMonth(month, change));
  }

  return (
    <div className="dashboard-v1-column">
      <section id="study-calendar" className="dashboard-v1-utility dashboard-v1-calendar">
        <div className="panel-top"><h2><CalendarDays size={18} aria-hidden="true" />Calendar</h2></div>
        <div className="dashboard-v1-month-nav">
          <button type="button" aria-label="Previous month" disabled={!first} onClick={() => moveMonth(-1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <h3 aria-live="polite">{first?.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
          <button type="button" aria-label="Next month" disabled={!first} onClick={() => moveMonth(1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="dashboard-v1-calendar-dates">
          <div className="dashboard-v1-weekdays" aria-hidden="true">
            {weekdays.map((day) => <span key={day}>{day}</span>)}
          </div>
          {bounds && <div className="dashboard-v1-calendar-grid">
            {Array.from({ length: Math.max(35, bounds.cells) }, (_, index) => {
              const date = addDays(index - bounds.offset, month + "-01");
              const day = atDate(date);
              const due = dates.get(date) ?? [];
              const fullDate = day.toLocaleDateString("en-US", { dateStyle: "full" });
              const description = due.length ? `, ${due.length} ${due.length === 1 ? "assignment" : "assignments"} due` : "";
              return (
                <button key={date} type="button" aria-label={fullDate + description} aria-pressed={selected === date}
                  aria-current={date === today ? "date" : undefined} data-outside={!date.startsWith(month + "-") || undefined}
                  aria-controls="dashboard-to-do" onClick={() => setSelectedDate(date)}>
                  <span className="dashboard-v1-date-number">{day.getDate()}</span>
                  <span className="dashboard-v1-day-dots" aria-hidden="true">
                    {[...new Set(due.map((task) => task.priority))].map((priority) =>
                      <i key={priority} className="study-priority" data-priority={priority} />)}
                  </span>
                </button>
              );
            })}
          </div>}
        </div>
        <div className="dashboard-v1-calendar-footer">
          <Link href="/calendar">Open calendar <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
      </section>
      <section className="dashboard-v1-utility dashboard-v1-todo" id="dashboard-to-do">
        <div className="panel-top">
          <h2><ListTodo size={18} aria-hidden="true" />To-do</h2>
          <Link href="/planner">View planner <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {pastDue.length > 0 && (
          <div className="dashboard-v1-past-due">
            <h3>Past due</h3>
            <ul className="dashboard-v1-todo-list">
              {pastDue.map((task) => {
                const step = task.steps.find((item) => !item.done);
                return <li key={task.id} className="dashboard-v1-past-due-row">
                  {step && <StepToggle step={step} task={task} />}
                  <Link href={taskHref(task)}>
                    <span className="dashboard-v1-deadline-title">{task.title}</span>
                    <span className="dashboard-v1-assignment-meta">
                      <span>{task.subject}</span>
                      <PriorityLabel priority={task.priority} />
                      <time dateTime={task.due}>Due {shortDate(task.due)}</time>
                    </span>
                    {step && <span className="dashboard-v1-assignment-meta">Next step: {step.title} · {step.minutes} min</span>}
                  </Link>
                </li>;
              })}
            </ul>
          </div>
        )}
        {selected && <div aria-live="polite">
          {selected !== today ? <p className="dashboard-v1-todo-date">{selectedLabel}</p>
            : pastDue.length > 0 && <h3>Today</h3>}
          {!tasks ? <LoadingPlan /> : toDo.length ? (
            <ul className="dashboard-v1-todo-list">
              {toDo.map((task) => (
                <li key={task.id}>
                  <Link href={taskHref(task)}>
                    <span className="dashboard-v1-deadline-title">{task.title}</span>
                    <span className="dashboard-v1-assignment-meta">
                      <span>{task.subject}</span>
                      <PriorityLabel priority={task.priority} />
                      {complete(task) && <span className="dashboard-v1-todo-completed">Completed</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p>{selected === today ? "Nothing due today."
            : (selectedTasks.length ? "See Past due for assignments on this date." : "Nothing due on this date.")}</p>}
        </div>}
      </section>
    </div>
  );
}

function PlanInsights() {
  const { insight } = useWorkspace();
  if (!insight) return null;
  if (insight.kind === "pro") {
    return (
      <section className="panel plan-insight" data-plan-insight><span className="eyebrow">PRO STUDY INSIGHTS</span><h2>Your momentum, at a glance</h2>
        <div className="plan-insight-stats"><div><strong>{insight.completion}%</strong><small>checklist completion</small></div><div><strong>{insight.weeklyMinutes} min</strong><small>focus this week</small></div></div>
      </section>
    );
  }

  const rows = insight.subjects;
  return (
    <section className="panel plan-insight" data-plan-insight><span className="eyebrow">ULTRA WORKLOAD INSIGHTS</span><h2>Balance across your subjects</h2>
      {rows.length ? <div className="workload-list">{rows.map(([name, count]) => <div key={name}><span>{name}</span><strong>{count} active</strong></div>)}</div>
        : <p className="muted text-sm">Add assignments to see your active workload by subject.</p>}
      <p className="muted text-xs">{insight.dueSoon} active assignments due in the next 3 days.</p>
    </section>
  );
}
