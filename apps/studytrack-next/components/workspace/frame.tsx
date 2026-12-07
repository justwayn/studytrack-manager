"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Brand } from "@/components/shared/brand";
import { LegacyAssets } from "@/components/shared/legacy-assets";
import { PageEntrance } from "@/components/shared/page-entrance";
import { daysUntil, dueLabel, upcomingTasks } from "@/domain/study/planning";
import { assignmentLimitMessage } from "@/domain/study/schema";
import { AssignmentDialogs } from "./assignment-dialog";
import { BrowserTools } from "./browser-tools";
import { FocusClockProvider } from "./focus-clock";
import { WorkspaceProvider, useWorkspace } from "./state";
import { DateBlock, taskHref } from "./task-elements";

const pages = [
  ["/dashboard", "▦", "Dashboard"], ["/planner", "▤", "Study planner"], ["/focus", "◎", "Focus session"],
  ["/deadlines", "◷", "Upcoming deadlines"], ["/calendar", "▦", "Calendar"],
] as const;

export interface WorkspaceIdentity {
  name: string;
  initials: string;
  education: string;
  avatar: boolean;
}

export function WorkspaceFrame({ account, tools, children }: { account: WorkspaceIdentity; tools: boolean; children: ReactNode }) {
  return (
    <WorkspaceProvider><FocusClockProvider><AssignmentDialogs>
      <Frame account={account}>{children}</Frame>
      <BrowserTools enabled={tools} />
    </AssignmentDialogs></FocusClockProvider></WorkspaceProvider>
  );
}

function Frame({ account, children }: { account: WorkspaceIdentity; children: ReactNode }) {
  const path = usePathname();
  const { state, plan, activeAssignments, atAssignmentLimit, error, toast, today, retryLoad } = useWorkspace();
  const avatar = account.avatar ? { backgroundImage: "url('/profile/avatar')", backgroundSize: "cover", backgroundPosition: "center" } : undefined;
  return (
    <div className="legacy-app">
      <LegacyAssets workspace />
      <div className="app-shell">
        <aside className="sidebar">
          <Brand />
          <div className="workspace-label">YOUR STUDY SPACE</div>
          <nav aria-label="Workspace">{pages.map(([href, glyph, label]) => (
            <Link href={href} key={href} className={`side-link${path === href ? " active" : ""}`} aria-current={path === href ? "page" : undefined}>
              <span>{glyph}</span> {label}{href === "/planner" && <> <b id="nav-task-count">{activeAssignments}</b></>}
            </Link>
          ))}</nav>
          <div className="sidebar-bottom">
            <div className="demo-notice"><span className="eyebrow">A GENTLE REMINDER</span><p>Progress counts.<br />Even the small kind.</p><Link href="/planner">Find your next step</Link></div>
            <Link href="/profile" className="profile"><span className="avatar" style={avatar}>{account.avatar ? "" : account.initials}</span>
              <div>{account.name}<small>{account.education} workspace</small></div></Link>
          </div>
        </aside>
        <div className="workspace-main">
          <header className="app-header">
            <div className="app-breadcrumb">My workspace <span>/</span> {pages.find(([href]) => href === path)?.[2] ?? "Dashboard"}</div>
            <HeaderControls key={path} account={account} avatar={avatar} />
          </header>
          <main id="main" className="dashboard-main"><div id="load-error" hidden={!error}>
            <span role="alert">{error}</span>
            {error && !state && <button type="button" className="btn btn-outline btn-small" onClick={retryLoad}>Retry</button>}
          </div>{atAssignmentLimit && <p id="assignment-quota-notice" className="muted text-sm" role="status">
            {assignmentLimitMessage(plan)}
          </p>}{children}</main>
          <footer className="app-footer"><span>© {today ? today.slice(0, 4) : ""} StudyTrack Manager</span><span>Your pace. Your progress.</span></footer>
        </div>
      </div>
      <div id="toast" className={toast ? "show" : undefined} role="status" aria-live="polite">{toast}</div>
      <PageEntrance key={path} />
    </div>
  );
}

function HeaderControls({ account, avatar }: { account: WorkspaceIdentity; avatar?: React.CSSProperties }) {
  const [notifications, setNotifications] = useState(false);
  const [menu, setMenu] = useState(false);
  const header = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLDivElement>(null);
  const bellButton = useRef<HTMLButtonElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const logout = useRef<HTMLDialogElement>(null);
  const { state, today } = useWorkspace();
  const upcoming = state && today ? upcomingTasks(state.tasks, today, 7) : [];

  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!bell.current?.contains(event.target)) setNotifications(false);
      if (!header.current?.contains(event.target)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || logout.current?.open) return;
      if (notifications) { setNotifications(false); bellButton.current?.focus(); }
      if (menu) { setMenu(false); accountButton.current?.focus(); }
    };
    document.addEventListener("click", click);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", escape);
    };
  }, [menu, notifications]);

  return (
    <div ref={header} className="app-header-right">
      <span className="demo-chip">Prototype</span>
      <div className="notification-wrap" ref={bell}>
        <button ref={bellButton} type="button" className="notification-toggle" id="notification-toggle" aria-expanded={notifications}
          aria-controls="notification-panel" aria-label="Notifications" onClick={() => setNotifications(!notifications)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>
          <span>Notifications</span><b className="notification-count" id="notification-count" hidden={!upcoming.length}>
            {upcoming.length > 9 ? "9+" : upcoming.length || ""}
          </b>
        </button>
        <div className="notification-panel" id="notification-panel" hidden={!notifications}>
          <div className="notification-panel-head"><strong>Upcoming deadlines</strong><Link href="/deadlines" onClick={() => setNotifications(false)}>View all</Link></div>
          <p className="notification-subtitle">Due in the next 7 days</p>
          <div className="notification-list" id="notification-list" aria-live="polite">
            {upcoming.length ? upcoming.slice(0, 8).map((task) => (
              <Link className="notification-item" href={taskHref(task)} key={task.id} onClick={() => setNotifications(false)}>
                <DateBlock date={task.due} className="notification-date" />
                <span className="notification-copy"><strong>{task.title}</strong><small>{task.subject}</small></span>
                <span className={`notification-due ${daysUntil(task.due, today) <= 1 ? "urgent" : ""}`}>{dueLabel(task.due, today)}</span>
              </Link>
            )) : state && <p className="notification-empty">No deadlines in the next 7 days. You are all caught up.</p>}
            {upcoming.length > 8 && <Link className="notification-more" href="/deadlines" onClick={() => setNotifications(false)}>See {upcoming.length - 8} more deadlines</Link>}
          </div>
        </div>
      </div>
      <Link href="/" className="text-sm muted">Back to website</Link>
      <button ref={accountButton} type="button" className="avatar account-avatar" id="account-menu-toggle" aria-label="Open account menu"
        aria-controls="account-menu" aria-expanded={menu} style={avatar} onClick={() => setMenu(!menu)}>{account.avatar ? "" : account.initials}</button>
      <div id="account-menu" className={`account-menu${menu ? " open" : ""}`}>
        <strong>{account.name}</strong><small>{account.education}</small>
        <Link href="/subscription">Subscription</Link><Link href="/profile">My profile</Link>
        <button type="button" className="account-menu-logout" data-request-logout onClick={() => {
          setMenu(false);
          logout.current?.showModal();
        }}>Log out</button>
      </div>
      <dialog ref={logout} id="logout-dialog" className="logout-dialog" aria-labelledby="logout-title"
        onClose={() => accountButton.current?.focus()} onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
        }}>
        <span className="eyebrow">YOUR STUDY SPACE</span><h2 id="logout-title">Log out?</h2>
        <p>Are you sure you want to log out of StudyTrack Manager?</p>
        <form method="post" action="/logout" className="logout-actions">
          <button type="button" className="btn btn-outline btn-small" data-cancel-logout onClick={() => logout.current?.close()}>Stay signed in</button>
          <button type="submit" className="btn btn-white btn-small" data-confirm-logout>Log out</button>
        </form>
      </dialog>
    </div>
  );
}
