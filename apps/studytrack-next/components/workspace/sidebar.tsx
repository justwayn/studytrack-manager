"use client";

import * as Sidebar from "@animate-ui/react/primitives/sidebar";
import { ArrowRight, CalendarDays, CalendarClock, Clock3, LayoutDashboard, ListTodo, PanelLeft, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog, Tooltip } from "radix-ui";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Brand } from "@/components/shared/brand";
import { HeaderTooltip } from "./header-tooltip";
import type { WorkspaceIdentity } from "./frame";
import { useWorkspace } from "./state";

export const workspacePages = [
  ["/dashboard", LayoutDashboard, "Dashboard"],
  ["/planner", ListTodo, "Study planner"],
  ["/focus", Clock3, "Focus session"],
  ["/deadlines", CalendarClock, "Upcoming deadlines"],
  ["/calendar", CalendarDays, "Calendar"],
] as const;

const resize = { duration: .22, ease: [0.22, 1, 0.36, 1] as const };
const sidebarWidths = { "--study-sidebar-wide": "240px", "--study-sidebar-compact": "64px" } as CSSProperties;

export function WorkspaceSidebarLayout({ defaultOpen, children, ...navigation }: NavigationProps & {
  defaultOpen: boolean;
  children: ReactNode;
}) {
  return (
    <Sidebar.Provider className="study-shell app-shell" style={sidebarWidths} defaultOpen={defaultOpen} animateOnHover={false}>
      <SidebarSurfaces {...navigation}>{children}</SidebarSurfaces>
    </Sidebar.Provider>
  );
}

type NavigationProps = {
  account: WorkspaceIdentity;
  avatar?: CSSProperties;
  activeAssignments: number;
};

function SidebarSurfaces({ children, ...navigation }: NavigationProps & { children: ReactNode }) {
  const { open, isMobile, openMobile, setOpenMobile } = Sidebar.useSidebar();
  return (
    <Dialog.Root open={isMobile && openMobile} onOpenChange={setOpenMobile}>
      {!isMobile && <>
        <Sidebar.Gap className="study-sidebar-gap" data-collapsed={!open} transition={resize} aria-hidden="true" />
        <Sidebar.Container className="study-sidebar-container" data-collapsed={!open} transition={resize} id="study-navigation">
          <Navigation {...navigation} collapsed={!open} />
        </Sidebar.Container>
      </>}
      {children}
      {isMobile && <Dialog.Portal>
        <Dialog.Overlay className="study-sidebar-overlay" />
        <Dialog.Content id="study-navigation" className="study-sidebar-drawer" aria-describedby={undefined}>
          <Dialog.Title className="study-sidebar-sr-only">Workspace navigation</Dialog.Title>
          <Dialog.Close className="study-sidebar-toggle study-sidebar-close" aria-label="Close workspace navigation"><X size={18} /></Dialog.Close>
          <Navigation {...navigation} onNavigate={() => setOpenMobile(false)} />
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  );
}

export function WorkspaceSidebarToggle() {
  const { open, isMobile, toggleSidebar, openMobile } = Sidebar.useSidebar();
  const label = isMobile ? "Open workspace navigation" : open ? "Collapse workspace sidebar" : "Expand workspace sidebar";
  const button = (
    <button type="button" className="study-sidebar-toggle workspace-header-control" aria-label={label}
      aria-expanded={isMobile ? openMobile : open} aria-controls="study-navigation"
      onClick={isMobile ? undefined : toggleSidebar}>
      <PanelLeft aria-hidden="true" size={18} />
    </button>
  );
  return (
    <HeaderTooltip label={label}>
      {isMobile ? <Dialog.Trigger asChild>{button}</Dialog.Trigger> : button}
    </HeaderTooltip>
  );
}

function Navigation({ account, avatar, activeAssignments, collapsed = false, onNavigate }: NavigationProps & {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const { state, plan } = useWorkspace();
  return (
    <aside className="sidebar study-sidebar" data-collapsed={collapsed}>
      <Brand />
      <div className="workspace-label">YOUR STUDY SPACE</div>
      <Tooltip.Provider delayDuration={200}>
        <nav aria-label="Workspace">
          {workspacePages.map(([href, Icon, label]) => {
            const planner = href === "/planner";
            const link = (
              <Link href={href} className={`side-link${path === href ? " active" : ""}`}
                aria-label={collapsed ? label : undefined} aria-current={path === href ? "page" : undefined}
                aria-describedby={collapsed && planner ? "nav-task-count" : undefined} onNavigate={onNavigate}>
                <Icon aria-hidden="true" size={18} />
                <span className="study-sidebar-label">{label}</span>
                {planner && <b id="nav-task-count">{activeAssignments}</b>}
              </Link>
            );
            return <SidebarHint key={href} label={label} enabled={collapsed}>{link}</SidebarHint>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-notice"><span className="eyebrow">A GENTLE REMINDER</span><p>Progress counts.<br />Even the small kind.</p><Link href="/planner" onNavigate={onNavigate}>Find your next step</Link></div>
          {path === "/dashboard" && state && plan === "free" && !collapsed && (
            <Link href="/subscription" className="study-sidebar-plans" onNavigate={onNavigate}>
              Explore plans <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
          <SidebarHint label="My profile" enabled={collapsed}>
            <Link href="/profile" className="profile" onNavigate={onNavigate}>
              <span className="avatar" style={avatar} aria-hidden="true">{account.avatar ? "" : account.initials}</span>
              <div className="study-sidebar-profile-name">{account.name}<small>{account.education} workspace</small></div>
              {collapsed && <span className="study-sidebar-sr-only">My profile</span>}
            </Link>
          </SidebarHint>
        </div>
      </Tooltip.Provider>
    </aside>
  );
}

function SidebarHint({ label, enabled, children }: { label: string; enabled: boolean; children: React.ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root open={enabled && open} onOpenChange={setOpen}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={8} className="study-sidebar-tooltip">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
