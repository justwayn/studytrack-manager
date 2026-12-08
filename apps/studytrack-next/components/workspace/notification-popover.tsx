"use client";

import { Bell, ListTodo } from "lucide-react";
import Link from "next/link";
import * as Popover from "radix-ui/popover";
import { useMemo, useRef, useState } from "react";
import { daysUntil, dueLabel } from "@/domain/study/planning";
import { reminderLabels, studyReminders } from "@/domain/study/reminders";
import { HeaderTooltip } from "./header-tooltip";
import { useWorkspace } from "./state";
import { DateBlock, taskHref } from "./task-elements";

const previewLimit = 8;
const recoveryHref = "/planner?recovery=review#study-recovery-heading";

export function NotificationPopover() {
  const [open, setOpen] = useState(false);
  const viewAll = useRef<HTMLAnchorElement>(null);
  const { state, today } = useWorkspace();
  const { sections, count, hasRecoverableSteps } = useMemo(
    () => studyReminders(state?.tasks ?? [], today, state?.reminderPreferences),
    [state?.tasks, today, state?.reminderPreferences],
  );
  let remainingRows = previewLimit;
  const preview: typeof sections = [];
  for (const { category, reminders } of sections) {
    const visible = reminders.slice(0, remainingRows);
    remainingRows -= visible.length;
    if (visible.length) preview.push({ category, reminders: visible });
    if (!remainingRows) break;
  }
  const close = () => setOpen(false);

  return (
    <div className="notification-wrap">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <HeaderTooltip label="Notifications">
          <Popover.Trigger asChild>
            <button type="button" className="notification-toggle workspace-header-control"
              id="notification-toggle" aria-controls="notification-panel"
              aria-label="Notifications" aria-describedby={count ? "notification-count" : undefined}>
              <Bell size={18} aria-hidden="true" />
              <b className="notification-count" id="notification-count" hidden={!count}>
                {count > 9 ? "9+" : count || ""}
              </b>
            </button>
          </Popover.Trigger>
        </HeaderTooltip>
        <Popover.Portal>
          <Popover.Content id="notification-panel" className="study-notifications"
            align="end" sideOffset={8} collisionPadding={12}
            aria-labelledby="notification-title" aria-describedby="notification-description"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              viewAll.current?.focus({ preventScroll: true });
            }}>
            <div className="study-notifications-header">
              <div className="study-notifications-heading">
                <h2 id="notification-title"><Bell size={16} aria-hidden="true" />Study reminders</h2>
                <Link ref={viewAll} href="/deadlines" onNavigate={close}>View deadlines</Link>
              </div>
              <p id="notification-description" role="status">
                {state ? `${count} assignment ${count === 1 ? "reminder" : "reminders"}` : "Loading reminders…"}
              </p>
            </div>
            <div className="study-notifications-body">
              {preview.map(({ category, reminders }) => (
                <section className="study-notifications-group" key={category}>
                  <h3>{reminderLabels[category]}</h3>
                  <ul className="study-notifications-list">
                    {reminders.map(({ task, deadline, remaining, stepsToday, missedSteps }) => (
                      <li key={task.id}>
                        <Link className="study-notifications-item" href={taskHref(task)} onNavigate={close}>
                          {deadline ? <DateBlock date={task.due} className="notification-date" /> :
                            <ListTodo className="notification-step-icon" size={16} aria-hidden="true" />}
                          <span className="study-notifications-copy">
                            <strong title={task.title}>{task.title}</strong>
                            <span>{task.subject}</span>
                            {deadline && <span className="study-notifications-due" data-urgent={daysUntil(task.due, today) <= 1}>
                              {dueLabel(task.due, today)}{remaining.count > 0 && ` · ${remaining.count} ${remaining.count === 1 ? "step" : "steps"} left · ${remaining.minutes} min`}
                            </span>}
                            {stepsToday.count > 0 && <span>{stepsToday.count} {stepsToday.count === 1 ? "step" : "steps"} today · {stepsToday.minutes} min</span>}
                            {missedSteps.count > 0 && <span>{missedSteps.count} missed {missedSteps.count === 1 ? "step" : "steps"} · {missedSteps.minutes} min</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {state && count === 0 && <p className="study-notifications-empty">No reminders match your preferences.</p>}
              {count > previewLimit && <Link className="study-notifications-more" href="/planner" onNavigate={close}>
                View {count - previewLimit} more in Planner
              </Link>}
            </div>
            <div className="study-notifications-footer">
              {hasRecoverableSteps && <Link href={recoveryHref} onNavigate={close}>Open schedule recovery</Link>}
              <Link href="/profile#notification-preferences" onNavigate={close}>Notification preferences</Link>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
