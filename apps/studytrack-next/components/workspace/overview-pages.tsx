"use client";

import { atDate, byDue, complete } from "@/domain/study/planning";
import { FocusPanel } from "./focus-clock";
import { DeadlineRow, Heading } from "./task-elements";
import { useWorkspace } from "./state";

export function FocusPage() {
  const { state, today } = useWorkspace();
  const total = state?.sessions.reduce((sum, item) => sum + item.minutes, 0) ?? 0;
  const todayTotal = state?.sessions.reduce((sum, item) => sum + (item.date === today ? item.minutes : 0), 0) ?? 0;
  const recent = state?.sessions.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 30) ?? [];
  return (
    <>
      <Heading label="ONE THING AT A TIME" title={<>Make room for <em>focus.</em></>} add={false}>
        Choose a session that fits your energy. Your timer and completed sessions stay saved.
      </Heading>
      <div className="focus-detail-grid">
        <FocusPanel />
        <section className="panel focus-history-panel">
          <div className="panel-top"><div><h2>Your focus history</h2><p className="muted text-sm">A record of the time you made for yourself.</p></div></div>
          <div className="focus-summary"><div><strong id="focus-total">{total} min</strong><small>Total saved</small></div>
            <div><strong id="focus-today-total">{todayTotal} min</strong><small>Today</small></div></div>
          <div id="focus-history" className="focus-history-list">
            {state && (recent.length ? recent.map((session) => <div className="focus-history-row" key={session.id}>
              <span className="focus-history-date">{atDate(session.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
              <strong>{session.minutes} min</strong></div>)
            : <div className="empty-state"><strong>Your first focus session starts here.</strong><p>Choose a duration, press Start, and this page will keep a record when the timer finishes.</p></div>)}
          </div>
        </section>
      </div>
    </>
  );
}

export function DeadlinesPage() {
  const { state, today } = useWorkspace();
  const active = state?.tasks.filter((task) => !complete(task)) ?? [];
  const groups = [
    { id: "upcoming", title: "Coming up", label: "UP NEXT", empty: "Nothing due ahead. Keep that breathing room.", tasks: active.filter((task) => task.due >= today).sort(byDue) },
    { id: "overdue", title: "Past due", label: "NEEDS ATTENTION", empty: "No past-due assignments. Nice work keeping up.", tasks: active.filter((task) => task.due < today).sort(byDue) },
    { id: "completed", title: "Completed", label: "SMALL WINS", empty: "Completed assignments will appear here.", tasks: state?.tasks.filter(complete).sort((a, b) => byDue(b, a)) ?? [] },
  ];

  return (
    <>
      <Heading label="KEEP THE NEXT STEP IN SIGHT" title={<>Your upcoming <em>deadlines.</em></>}>
        See what is coming, what needs attention, and what you have already finished.
      </Heading>
      <div className="deadline-page-grid">
        {groups.map(({ id, title, label, empty, tasks }) => (
          <section className={id === "completed" ? "panel deadline-completed-panel" : "panel"} key={id}>
            <div className="panel-top"><h2>{title}</h2><span className="eyebrow">{label}</span></div>
            <div id={`deadline-${id}`}>{state && (tasks.length ? tasks.map((task) => <DeadlineRow key={task.id} task={task} />)
              : <p className="muted text-sm">{empty}</p>)}</div>
          </section>
        ))}
      </div>
    </>
  );
}
