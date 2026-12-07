"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { LegacyAssets } from "@/components/shared/legacy-assets";
import { assignmentLimitMessage } from "@/domain/study/schema";
import { AccountDropdown } from "./account-dropdown";
import { AssignmentDialogs } from "./assignment-dialog";
import { BrowserTools } from "./browser-tools";
import { FocusClockProvider } from "./focus-clock";
import { NotificationPopover } from "./notification-popover";
import { WorkspaceProvider, useWorkspace } from "./state";
import { WorkspaceSidebarLayout, WorkspaceSidebarToggle, workspacePages } from "./sidebar";

export interface WorkspaceIdentity {
  name: string;
  initials: string;
  education: string;
  avatar: boolean;
}

export function WorkspaceFrame({ account, tools, sidebarOpen, children }: { account: WorkspaceIdentity; tools: boolean; sidebarOpen: boolean; children: ReactNode }) {
  return (
    <WorkspaceProvider><FocusClockProvider><AssignmentDialogs>
      <Frame account={account} sidebarOpen={sidebarOpen}>{children}</Frame>
      <BrowserTools enabled={tools} />
    </AssignmentDialogs></FocusClockProvider></WorkspaceProvider>
  );
}

function Frame({ account, sidebarOpen, children }: { account: WorkspaceIdentity; sidebarOpen: boolean; children: ReactNode }) {
  const path = usePathname();
  const { state, plan, activeAssignments, atAssignmentLimit, loading, error, toast, today, retryLoad } = useWorkspace();
  const avatar = account.avatar ? { backgroundImage: "url('/profile/avatar')", backgroundSize: "cover", backgroundPosition: "center" } : undefined;
  return (
    <div className="legacy-app">
      <LegacyAssets workspace />
      <WorkspaceSidebarLayout defaultOpen={sidebarOpen} account={account} avatar={avatar} activeAssignments={activeAssignments}>
        <div className="workspace-main">
          <header className="app-header workspace-header">
            <Tooltip.Provider delayDuration={200}>
              <div className="study-header-start">
                <WorkspaceSidebarToggle />
                <nav className="app-breadcrumb" aria-label="Breadcrumb">
                  <span className="workspace-breadcrumb-parent">My workspace</span>
                  <ChevronRight className="workspace-breadcrumb-separator" size={14} aria-hidden="true" />
                  <span className="workspace-breadcrumb-current" aria-current="page">{workspacePages.find(([href]) => href === path)?.[2] ?? "Dashboard"}</span>
                </nav>
              </div>
              <HeaderControls key={path} account={account} avatar={avatar} />
            </Tooltip.Provider>
          </header>
          <main id="main" className="dashboard-main">
            <span className="sr-only" role="status">{loading ? "Loading your study plan…" : ""}</span>
            <div id="load-error" hidden={!error}>
              <span role="alert">{error}</span>
              {error && !state && <button type="button" className="btn btn-outline btn-small" onClick={retryLoad}>Retry</button>}
            </div>
            {atAssignmentLimit && <p id="assignment-quota-notice" className="muted text-sm" role="status">
              {assignmentLimitMessage(plan)}
            </p>}
            {children}
          </main>
          <footer className="app-footer"><span>© {today ? today.slice(0, 4) : ""} StudyTrack Manager</span><span>Your pace. Your progress.</span></footer>
        </div>
      </WorkspaceSidebarLayout>
      <div id="toast" className={toast ? "show" : undefined} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}

function HeaderControls({ account, avatar }: { account: WorkspaceIdentity; avatar?: React.CSSProperties }) {
  const accountButton = useRef<HTMLButtonElement>(null);
  const logout = useRef<HTMLDialogElement>(null);

  return (
    <div className="app-header-right">
      <span className="demo-chip">Prototype</span>
      <NotificationPopover />
      <Link href="/" className="text-sm muted">Back to website</Link>
      <AccountDropdown account={account} avatar={avatar} trigger={accountButton} onLogout={() => logout.current?.showModal()} />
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
