"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { atDate, byDue, complete, daysUntil, dueLabel, upcomingTasks } from "@/domain/study/planning";
import { FocusPanel } from "./focus-clock";
import { CalendarPanel } from "./calendar";
import { AddAssignment } from "./assignment-dialog";
import { DeadlineRow, Heading, LoadingPlan, StepToggle } from "./task-elements";
import { useWorkspace } from "./state";

export function Dashboard({ firstName }: { firstName: string }) {
  const { state, plan, today } = useWorkspace();
  const active = state?.tasks.filter((item) => !complete(item)) ?? [];
  const steps = state?.tasks.flatMap((task) => task.steps) ?? [];
  const done = steps.filter((item) => item.done).length;
  const focus = state?.sessions.filter((session) => session.date === today).reduce((sum, item) => sum + item.minutes, 0) ?? 0;
  const upcoming = state && today ? upcomingTasks(state.tasks, today, 7) : [];
  const deadlines = active.toSorted(byDue).slice(0, 4);
  const pending = active.toSorted(byDue).filter((task) => task.steps.some((step) => !step.done)).slice(0, 4);
  const progress = steps.length ? Math.round(done * 100 / steps.length) : 0;
  const label = state && today ? atDate(today).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toUpperCase()
    : "YOUR DAY, WITH A LITTLE DIRECTION";

  return (
    <>
      <Heading label={label} title={<>A fresh start, <em>{firstName.split(" ")[0]}.</em></>}>
        You don’t have to do it all. Just take the next step.
      </Heading>
      <div className="summary-grid">
        <article className="summary-card"><span>Active assignments <span className="stat-icon">▤</span></span><strong id="active-stat">{state ? active.length : "—"}</strong><small className="muted">One step at a time</small></article>
        <article className="summary-card"><span>Due this week <span className="stat-icon">◷</span></span><strong id="due-stat">{state ? upcoming.length : "—"}</strong><small className="muted">Keep your next deadline in sight</small></article>
        <article className="summary-card"><span>Steps completed <span className="stat-icon">✓</span></span><strong id="completed-stat">{state ? done : "—"}</strong><small className="positive" id="completed-caption">{state ? `of ${steps.length} planned steps · every one counts` : "Every small win matters"}</small></article>
        <article className="summary-card"><span>Focus time today <span className="stat-icon">◎</span></span><strong id="focus-stat">{focus} <small>min</small></strong><small className="muted">Make a little room for deep work</small></article>
      </div>
      <section className="plan-promo" data-plan-promo hidden={!state || plan !== "free"}>
        <div><span className="eyebrow">A LITTLE MORE ROOM TO STUDY</span><h2>Make space for more progress.</h2>
          <p>Pro gives you up to 100 assignments and keeps a longer record of your focus sessions. Ultra adds deeper workload insights across your subjects.</p></div>
        <Link className="btn btn-white btn-small" href="/subscription">Explore Pro &amp; Ultra <span aria-hidden="true">→</span></Link>
      </section>
      <div className="dashboard-grid">
        <section className="panel next-panel">
          <div className="panel-top"><div><h2>Your next small steps</h2><p className="muted text-sm">A little direction for the day ahead.</p></div><Link href="/planner" className="text-sm text-mint">View planner</Link></div>
          <div id="next-steps" className="next-steps">
            {!state ? <LoadingPlan /> : pending.length ? pending.map((task) => {
              const step = task.steps.find((item) => !item.done);
              if (!step) return null;
              return <div className="next-step" key={task.id}><StepToggle step={step} task={task} />
                <div><strong>{step.title}</strong><small>{task.subject} · {step.minutes} min</small></div>
                <span className={`deadline-badge ${daysUntil(task.due, today) <= 1 ? "urgent" : ""}`}>{dueLabel(task.due, today)}</span></div>;
            }) : <div className="empty-state"><strong>A little breathing room.</strong><p>All your planned steps are complete.</p>
              <AddAssignment className="btn btn-outline btn-small">Add an assignment</AddAssignment></div>}
          </div>
        </section>
        <FocusPanel dashboard />
        <section className="panel" id="deadlines"><div className="panel-top"><h2>On the horizon</h2><span className="eyebrow">UPCOMING DEADLINES</span></div>
          <div id="deadline-list">{state && (deadlines.length ? deadlines.map((task) => <DeadlineRow key={task.id} task={task} dashboard />)
            : <p className="muted text-sm">No upcoming deadlines. Enjoy the space.</p>)}</div>
        </section>
        <section className="panel progress-panel">
          <div className="panel-top"><h2>Your progress</h2><span className="muted">◌</span></div>
          <div className="progress-ring" id="progress-ring" style={{ "--progress": progress + "%" } as CSSProperties}>
            <div><strong id="progress-percent">{progress}%</strong><span>steps completed</span></div>
          </div>
          <p id="progress-message">{!state ? "A little progress, every day." : progress === 100 ? "You did it. Take a moment to enjoy that." : `${done} small wins. Keep showing up for yourself.`}</p>
          <Link href="/planner" className="text-sm text-mint">Keep the momentum going</Link>
        </section>
        <PlanInsights />
      </div>
      <CalendarPanel dashboard />
    </>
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
