"use client";

import * as Dropdown from "@animate-ui/react/primitives/radix-ui/dropdown-menu";
import { AnimateUIProvider } from "@animate-ui/react/provider";
import { ChevronDown, CreditCard, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import type { WorkspaceIdentity } from "./frame";
import { HeaderTooltip } from "./header-tooltip";

const motionPreference = "(prefers-reduced-motion: reduce)";
const ease = [0.22, 1, 0.36, 1] as const;

function subscribeMotion(callback: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener("change", callback);
  return () => preference.removeEventListener("change", callback);
}

export function AccountDropdown({ account, avatar, trigger, onLogout }: {
  account: WorkspaceIdentity;
  avatar?: CSSProperties;
  trigger: RefObject<HTMLButtonElement | null>;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const logoutSelected = useRef(false);
  const reduceMotion = useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionPreference).matches, () => true);
  const avatarContent = account.avatar ? "" : account.initials;

  return (
    // Keep Animate UI's presence fade and use CSS for the smaller spatial transition.
    <AnimateUIProvider reducedMotion="always">
      <Dropdown.Root open={open} onOpenChange={(next) => {
        if (!next || !logoutSelected.current) setOpen(next);
      }} modal={false}>
        <HeaderTooltip label="Account menu">
          <Dropdown.Trigger asChild>
            <button ref={trigger} type="button" className="workspace-header-control workspace-account-trigger"
              id="account-menu-toggle" aria-label="Open account menu" aria-controls="account-menu">
              <span className="avatar workspace-header-avatar" style={avatar} aria-hidden="true">{avatarContent}</span>
              <ChevronDown className="workspace-account-chevron" size={14} aria-hidden="true" />
            </button>
          </Dropdown.Trigger>
        </HeaderTooltip>
        <Dropdown.Portal>
          <Dropdown.Content id="account-menu" aria-labelledby="account-menu-toggle" className="workspace-account-menu"
            side="bottom" align="end" sideOffset={8} collisionPadding={12}
            transition={{ duration: reduceMotion ? 0 : .18, ease }}
            exitTransition={{ duration: reduceMotion ? 0 : .15, ease }}
            onCloseAutoFocus={(event) => {
              if (!logoutSelected.current) return;
              event.preventDefault();
              logoutSelected.current = false;
              onLogout();
            }}>
            <Dropdown.Label className="workspace-account-identity">
              <span className="avatar" style={avatar} aria-hidden="true">{avatarContent}</span>
              <span className="workspace-account-details">
                <strong>{account.name}</strong>
                <small>{account.education}</small>
              </span>
            </Dropdown.Label>
            <Dropdown.Group aria-label="Account navigation">
              <Dropdown.Item className="workspace-account-item" asChild>
                <Link href="/subscription"><CreditCard size={16} aria-hidden="true" />Subscription</Link>
              </Dropdown.Item>
              <Dropdown.Item className="workspace-account-item" asChild>
                <Link href="/profile"><UserRound size={16} aria-hidden="true" />My profile</Link>
              </Dropdown.Item>
            </Dropdown.Group>
            <Dropdown.Separator className="workspace-account-separator" />
            <Dropdown.Item className="workspace-account-item workspace-account-destructive" data-request-logout
              onSelect={() => { logoutSelected.current = true; }}>
              <LogOut size={16} aria-hidden="true" />Log out
            </Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </AnimateUIProvider>
  );
}
