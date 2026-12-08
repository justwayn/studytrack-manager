"use client";

import { CalendarDays } from "lucide-react";
import dynamic from "next/dynamic";
import * as Popover from "radix-ui/popover";
import { useId, useState } from "react";
import { addDays, atDate, dateKey, shortDate } from "@/domain/study/planning";

const DatePickerCalendar = dynamic(() => import("./date-picker-calendar").then((module) => module.DatePickerCalendar), {
  loading: () => <p className="study-date-loading" role="status">Loading calendar…</p>,
});

const presets = [[0, "Today"], [1, "Tomorrow"], [7, "In 1 week"]] as const;

export function DatePicker({ label, name, defaultValue, required, container, onExitEscape }: {
  label: string;
  name: string;
  defaultValue: string;
  required?: boolean;
  container: () => HTMLElement | null;
  onExitEscape?: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const selected = value ? atDate(value) : undefined;
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const displayDate = selected?.toLocaleDateString("en-US", { dateStyle: "long" });

  function choose(date: string) {
    setValue(date);
    setOpen(false);
  }

  return (
    <div className="study-date-field">
      <label htmlFor={id}>{label}</label>
      <Popover.Root open={open} onOpenChange={(next) => {
        if (next) setPortalContainer(container());
        setOpen(next);
      }}>
        <div className="study-date-control">
          <input id={id} type="date" name={name} value={value} required={required}
            onChange={(event) => setValue(event.target.value)} />
          <Popover.Trigger asChild>
            <button type="button" className="study-date-trigger"
              aria-label={`Open ${label.toLowerCase()} calendar${displayDate ? `, ${displayDate}` : ""}`}>
              <CalendarDays size={18} aria-hidden="true" />
            </button>
          </Popover.Trigger>
        </div>
        {portalContainer && (
          <Popover.Portal container={portalContainer}>
            <Popover.Content className="study-date-popover" aria-label={`${label} calendar`}
              align="start" sideOffset={8} collisionPadding={12}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onEscapeKeyDown={(event) => {
                // Radix keeps the dismissable layer present during the exit animation.
                if (!open && onExitEscape) {
                  event.preventDefault();
                  onExitEscape();
                }
              }}>
              <DatePickerCalendar selected={selected} onSelect={(date) => choose(dateKey(date))} />
              <div className="study-date-presets">
                {presets.map(([days, text]) => (
                  <button key={days} type="button" onClick={() => choose(addDays(days, dateKey()))}>{text}</button>
                ))}
              </div>
            </Popover.Content>
          </Popover.Portal>
        )}
      </Popover.Root>
    </div>
  );
}

export function StepDatePicker({ date, due, label, onSelect }: {
  date: string;
  due: string;
  label: string;
  onSelect: (date: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="planner-schedule-date" aria-label={`Change date for ${label}, ${date}`}>
          <CalendarDays size={15} aria-hidden="true" /><time dateTime={date}>{shortDate(date)}</time>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="study-date-popover planner-schedule-popover" aria-label={`Schedule ${label}`}
          align="end" sideOffset={6} collisionPadding={12} onOpenAutoFocus={(event) => event.preventDefault()}>
          <DatePickerCalendar selected={atDate(date)} latest={atDate(due)} onSelect={(day) => {
            onSelect(dateKey(day));
            setOpen(false);
          }} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
