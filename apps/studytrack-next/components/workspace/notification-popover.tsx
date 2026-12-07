"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import * as Popover from "radix-ui/popover";
import { useRef, useState } from "react";
import { daysUntil, dueLabel, upcomingTasks } from "@/domain/study/planning";
import { HeaderTooltip } from "./header-tooltip";
import { useWorkspace } from "./state";
import { DateBlock, taskHref } from "./task-elements";

export function NotificationPopover() {
  const [open, setOpen] = useState(false);
  const viewAll = useRef<HTMLAnchorElement>(null);
  const { state, today } = useWorkspace();
  const upcoming = state && today ? upcomingTasks(state.tasks, today, 7) : [];
  const count = upcoming.length;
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
                <h2 id="notification-title"><Bell size={16} aria-hidden="true" />Upcoming deadlines</h2>
                <Link ref={viewAll} href="/deadlines" onNavigate={close}>View all</Link>
              </div>
              <p id="notification-description" role="status">
                {state ? `${count} ${count === 1 ? "assignment" : "assignments"} due in the next 7 days` : "Due in the next 7 days"}
              </p>
            </div>
            <div className="study-notifications-body">
              {count > 0 ? (
                <ul className="study-notifications-list">
                  {upcoming.slice(0, 8).map((task) => (
                    <li key={task.id}>
                      <Link className="study-notifications-item" href={taskHref(task)} onNavigate={close}>
                        <DateBlock date={task.due} className="notification-date" />
                        <span className="study-notifications-copy">
                          <strong title={task.title}>{task.title}</strong>
                          <span className="study-notifications-subject">{task.subject}</span>
                          <span className="study-notifications-due" data-urgent={daysUntil(task.due, today) <= 1}>
                            {dueLabel(task.due, today)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : state && <p className="study-notifications-empty">No deadlines in the next 7 days. You are all caught up.</p>}
              {count > 8 && <Link className="study-notifications-more" href="/deadlines" onNavigate={close}>See {count - 8} more deadlines</Link>}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
