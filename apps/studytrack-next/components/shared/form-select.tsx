"use client";

import { Check, ChevronDown, ChevronUp } from "lucide-react";
import * as Select from "radix-ui/select";
import { useId, useState, type Ref } from "react";
import "@/styles/form-select.css";

export function FormSelect({ label, name, options, defaultValue, value, container, disabled, tones, onValueChange, triggerRef }: {
  label: string;
  name?: string;
  options: readonly string[];
  defaultValue?: string;
  value?: string;
  container: () => HTMLElement | null;
  disabled?: boolean;
  tones?: Readonly<Record<string, string>>;
  onValueChange?: (value: string) => void;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  function indicator(value: string) {
    return tones?.[value] && <span aria-hidden="true" className="study-select-dot" data-tone={tones[value]} />;
  }

  return (
    <div className="study-select-field">
      <label id={id} htmlFor={`${id}-trigger`}>{label}</label>
      <Select.Root name={name} value={value} defaultValue={defaultValue} disabled={disabled} onValueChange={onValueChange} onOpenChange={(open) => {
        if (open) setPortalContainer(container());
      }}>
        <Select.Trigger ref={triggerRef} id={`${id}-trigger`} className="study-select-trigger" aria-labelledby={id}>
          <Select.Value />
          <Select.Icon asChild><ChevronDown size={16} aria-hidden="true" /></Select.Icon>
        </Select.Trigger>
        <Select.Portal container={portalContainer ?? undefined}>
          <Select.Content className="study-select-menu" position="popper" align="start" sideOffset={8} collisionPadding={12}>
            <Select.ScrollUpButton className="study-select-scroll"><ChevronUp size={16} aria-hidden="true" /></Select.ScrollUpButton>
            <Select.Viewport>
              {options.map((option) => (
                <Select.Item key={option} value={option} className="study-select-item">
                  <Select.ItemText>{indicator(option)}{option}</Select.ItemText>
                  <Select.ItemIndicator asChild><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton className="study-select-scroll"><ChevronDown size={16} aria-hidden="true" /></Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
