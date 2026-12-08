"use client";

import { ArrowRight, CalendarDays, CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { addDays, atDate, byDue, complete, daysUntil, dueLabel, shortDate } from "@/domain/study/planning";
import type { Task } from "@/domain/study/schema";
import { PlannerFocus } from "./planner-focus";
import { Heading, LoadingPlan, ProgressBar, taskHref } from "./task-elements";
import { useWorkspace } from "./state";

type Filter = "upcoming" | "overdue" | "completed";
const upcomingLabels = ["Today", "Tomorrow", "This week", "Next week", "Later"];
const filters = [["upcoming", "Upcoming"], ["overdue", "Past due"], ["completed", "Completed"]] as const;

function relativeDeadline(due: string, today: string) {
  const days = daysUntil(due, today);
  return days < 0 ? dueLabel(due, today) : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

export function DeadlinesPage() {
  const { state, today } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("upcoming");
  const overdueFilter = useRef<HTMLButtonElement>(null);
  const tasks = state?.tasks;
  const groups = useMemo(() => {
    const upcoming: Task[] = [];
    const overdue: Task[] = [];
    const completed: Task[] = [];
    for (const task of tasks ?? []) {
      if (complete(task)) completed.push(task);
      else if (today && task.due < today) overdue.push(task);
      else upcoming.push(task);
    }
    upcoming.sort(byDue);
    overdue.sort(byDue);
    completed.sort((a, b) => byDue(b, a));

    const sections = upcomingLabels.map((label) => ({ label, tasks: [] as Task[] }));
    if (today) {
      const tomorrow = addDays(1, today);
      const nextMonday = addDays(7 - (atDate(today).getDay() + 6) % 7, today);
      const followingMonday = addDays(7, nextMonday);
      for (const task of upcoming) {
        const index = task.due === today ? 0 : task.due === tomorrow ? 1
          : task.due < nextMonday ? 2 : task.due < followingMonday ? 3 : 4;
        sections[index].tasks.push(task);
      }
    }
    return { upcoming, overdue, completed, sections };
  }, [tasks, today]);
  const { upcoming, overdue, sections } = groups;
  const nearest = upcoming[0];
  const ready = Boolean(state && today);
  const visibleSections = filter === "upcoming" ? sections.filter((section) => section.tasks.length) : [
    { label: filter === "overdue" ? "Past due" : "Completed", tasks: groups[filter] },
  ].filter((section) => section.tasks.length);

  return (
    <div className="study-deadlines">
      <Heading label="KEEP THE NEXT STEP IN SIGHT" title={<>Your upcoming <em>deadlines.</em></>}>
        See what is coming, what needs attention, and what you have already finished.
      </Heading>
      <div className="deadlines-toolbar">
        <div className="filter-tabs" role="group" aria-label="Deadline status">
          {filters.map(([id, label]) => (
            <button type="button" key={id} ref={id === "overdue" ? overdueFilter : undefined}
              className={filter === id ? "active" : undefined} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label} <span className="deadlines-filter-count">{ready ? groups[id].length : "—"}</span>
            </button>
          ))}
        </div>
        <Link className="deadlines-link" href="/calendar">
          <CalendarDays size={16} aria-hidden="true" /> Open calendar <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {ready && overdue.length > 0 && <div className="deadlines-status">
        <CircleAlert size={18} aria-hidden="true" />
        <span>{overdue.length} {overdue.length === 1 ? "assignment" : "assignments"} past due.</span>
        {filter !== "overdue" && <button type="button" onClick={() => {
          setFilter("overdue");
          overdueFilter.current?.focus();
        }}>View past due</button>}
      </div>}
      <div className="deadlines-groups">
        {!ready ? <LoadingPlan /> : visibleSections.length ? visibleSections.map((section) => (
          <section className="deadline-group" key={section.label}>
            <h2>{section.label} <span aria-label={`${section.tasks.length} assignments`}>{section.tasks.length}</span></h2>
            {section.tasks.map((task) => <DeadlineCard key={task.id} task={task} today={today}
              nearest={filter === "upcoming" && task === nearest} completed={filter === "completed"} />)}
          </section>
        )) : <p className="deadlines-empty">
          {filter === "completed" ? "No completed assignments yet."
            : filter === "overdue" ? "Nothing past due." : "No upcoming deadlines."}
        </p>}
      </div>
    </div>
  );
}

function DeadlineCard({ task, today, nearest, completed }: {
  task: Task; today: string; nearest: boolean; completed: boolean;
}) {
  const date = atDate(task.due);
  const overdue = !completed && task.due < today;
  const next = nearest ? task.steps.find((step) => !step.done) : undefined;
  const done = task.steps.filter((step) => step.done).length;
  const progress = task.steps.length ? Math.round(done / task.steps.length * 100) : 0;
  const openPlan = (
    <Link className="deadlines-link deadline-plan-link" href={taskHref(task)} aria-label={`Open plan for ${task.title}`}>
      Open plan <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );

  return (
    <article className="deadline-card" data-nearest={nearest || undefined}>
      <div className="deadline-card-main">
        <time className="deadline-date" dateTime={task.due}>
          <span>{date.toLocaleDateString("en-US", { weekday: "short" })} {date.toLocaleDateString("en-US", { month: "short" })}</span>
          <strong>{date.getDate()}</strong>
        </time>
        <div className="deadline-card-details">
          <h3>{task.title}</h3>
          <div className="deadline-meta">
            <span>{task.subject}{nearest && ` · ${task.type}`}</span>
            <span className={`deadline-priority ${task.priority.toLowerCase()}`}>{task.priority} priority</span>
          </div>
        </div>
        <div className="deadline-card-status">
          {completed ? <span className="deadline-completed"><CircleCheck size={14} aria-hidden="true" /> Completed</span>
            : <span className="deadline-countdown" data-past-due={overdue || undefined}>{relativeDeadline(task.due, today)}</span>}
          <div className="deadline-progress">
            <ProgressBar value={progress} label="Checklist progress" />
            <span>{done} of {task.steps.length} steps</span>
          </div>
        </div>
        {!nearest && openPlan}
      </div>
      {nearest && <div className="deadline-card-footer">
        <div className="deadline-next">
          {next ? <><strong>Next step</strong><span>{next.title} · {next.minutes} min · <time dateTime={next.date}>{shortDate(next.date)}</time></span></>
            : <span>No study steps yet.</span>}
        </div>
        <div className="deadline-card-actions">
          {next && <PlannerFocus key={`${next.id}:${next.minutes}`} estimate={next.minutes} target={{ taskId: task.id, stepId: next.id }} />}
          {openPlan}
        </div>
      </div>}
    </article>
  );
}
