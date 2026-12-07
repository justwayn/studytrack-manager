"use client";

import Link from "next/link";
import { useState } from "react";
import { atDate, complete, dateKey } from "@/domain/study/planning";
import type { Task } from "@/domain/study/schema";
import { Heading, taskHref } from "./task-elements";
import { useWorkspace } from "./state";

export function CalendarPanel({ dashboard = false }: { dashboard?: boolean }) {
  const { state, today } = useWorkspace();
  const [cursor, setCursor] = useState<string | null>(null);
  const first = today ? atDate((cursor ?? today).slice(0, 7) + "-01") : null;
  const map = new Map<string, Task[]>();
  for (const task of state?.tasks ?? []) {
    const tasks = map.get(task.due);
    if (tasks) tasks.push(task);
    else map.set(task.due, [task]);
  }

  function change(offset: number) {
    if (!first) return;
    setCursor(dateKey(new Date(first.getFullYear(), first.getMonth() + offset, 1)));
  }

  const days = first ? new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() : 0;
  const offset = first?.getDay() ?? 0;
  const length = Math.ceil((offset + days) / 7) * 7;

  return (
    <section className={`panel calendar-panel${dashboard ? "" : " calendar-page-panel"}`} id="study-calendar">
      <div className="panel-top">
        <div><h2>{dashboard ? "Study calendar" : "Assignment calendar"}</h2><p className="muted text-sm">
          {dashboard ? "See upcoming assignments and jump to a planner task." : "Your due dates, all in one place."}
        </p></div>
        <div className="calendar-controls">
          <button type="button" data-calendar-prev aria-label="Previous month" onClick={() => change(-1)}>‹</button>
          <button type="button" data-calendar-today onClick={() => setCursor(null)}>Today</button>
          <button type="button" data-calendar-next aria-label="Next month" onClick={() => change(1)}>›</button>
        </div>
      </div>
      <h3 className="calendar-month" id="calendar-month">{state && first?.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
      <div className="calendar-grid calendar-weekdays" aria-hidden="true">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-grid calendar-days" id="calendar-days" aria-live="polite">
        {state && first && Array.from({ length }, (_, index) => {
          const day = index - offset + 1;
          if (day < 1 || day > days) return <div className="calendar-day empty" key={index} aria-hidden="true" />;
          const date = dateKey(new Date(first.getFullYear(), first.getMonth(), day));
          const tasks = map.get(date) ?? [];
          return (
            <div key={index} className={`calendar-day${date === today ? " today" : ""}${tasks.length ? " has-events" : ""}`}>
              <span className="calendar-date">{day}</span>
              {tasks.slice(0, 2).map((task) => <Link className={`calendar-event${complete(task) ? " completed" : ""}`}
                href={taskHref(task)} title={task.title} key={task.id}>{task.title}</Link>)}
              {tasks.length > 2 && <small className="calendar-more">+{tasks.length - 2} more</small>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CalendarPage() {
  return <><Heading label="YOUR WORK, IN TIME" title={<>Study <em>calendar.</em></>}>
    See assignment deadlines by month. Select an assignment to open its plan.
  </Heading><CalendarPanel /></>;
}
