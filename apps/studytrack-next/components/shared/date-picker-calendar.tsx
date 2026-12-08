"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { atDate } from "@/domain/study/planning";

export function DatePickerCalendar({ selected, onSelect, latest }: {
  selected?: Date;
  latest?: Date;
  onSelect: (value: Date) => void;
}) {
  const currentYear = new Date().getFullYear();
  const selectedYear = selected?.getFullYear() ?? currentYear;

  return (
    <DayPicker mode="single" required selected={selected} onSelect={onSelect} defaultMonth={selected} disabled={latest ? { after: latest } : undefined}
      startMonth={atDate(`${String(Math.max(1, Math.min(currentYear, selectedYear) - 100)).padStart(4, "0")}-01-01`)}
      endMonth={atDate(`${String(Math.min(9999, Math.max(currentYear, selectedYear) + 100)).padStart(4, "0")}-12-01`)}
      captionLayout="dropdown" navLayout="after" autoFocus fixedWeeks showOutsideDays
      formatters={{ formatMonthDropdown: (date) => date.toLocaleDateString("en-US", { month: "short" }) }}
      components={{
        Chevron: ({ orientation, className }) => {
          const Icon = orientation === "left" ? ChevronLeft : orientation === "right" ? ChevronRight : ChevronDown;
          return <Icon className={className} size={16} aria-hidden="true" />;
        },
      }}
    />
  );
}
