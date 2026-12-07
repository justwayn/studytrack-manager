"use client";

import { Tooltip } from "radix-ui";
import type { ReactElement } from "react";

export function HeaderTooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="bottom" sideOffset={8} className="study-sidebar-tooltip">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
