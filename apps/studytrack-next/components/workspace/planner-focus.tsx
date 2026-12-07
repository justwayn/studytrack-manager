"use client";

import { ChevronDown, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Popover from "radix-ui/popover";
import { useId, useState, type FormEvent } from "react";
import "@/styles/workspace-planner-focus.css";
import { focusPresets, usePlannerFocus, validFocusDuration, type FocusTarget } from "./focus-clock";

export function PlannerFocus({ estimate, target }: { estimate: number; target: FocusTarget }) {
  const { ready, resume, start } = usePlannerFocus();
  const router = useRouter();
  const id = useId();
  const hasSuggestion = validFocusDuration(estimate);
  const [choice, setChoice] = useState<number | "custom">(hasSuggestion ? estimate : 25);
  const [custom, setCustom] = useState("");
  const [open, setOpen] = useState(false);
  const durations = hasSuggestion ? [estimate, ...focusPresets.filter((minutes) => minutes !== estimate)] : focusPresets;
  const minutes = choice === "custom" ? Number(custom) : choice;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (start?.(minutes, target, choice === "custom")) {
      setOpen(false);
      router.push("/focus");
    }
  }

  if (resume) {
    return <Link className="btn btn-small planner-focus-trigger" href="/focus">
      <Play size={16} aria-hidden="true" /> Resume focus
    </Link>;
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="btn btn-small planner-focus-trigger" disabled={!ready}>
          <Play size={16} aria-hidden="true" />
          {hasSuggestion ? `Start ${estimate} min` : "Start focus"}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="planner-focus-popover" aria-labelledby={id} align="end" sideOffset={8} collisionPadding={12}>
          <form onSubmit={submit}>
            <h3 id={id}>Focus duration</h3>
            <p>{hasSuggestion ? "Choose your session duration." : "Choose a focus session of up to 180 minutes."}</p>
            <fieldset>
              <legend className="sr-only">Session duration</legend>
              {durations.map((duration) => (
                <label key={duration}>
                  <input type="radio" name="planner-focus-duration" checked={choice === duration} onChange={() => setChoice(duration)} />
                  {duration} min{hasSuggestion && duration === estimate ? " · Suggested" : ""}
                </label>
              ))}
              <label>
                <input type="radio" name="planner-focus-duration" checked={choice === "custom"} onChange={() => setChoice("custom")} />
                Custom duration
              </label>
              {choice === "custom" && <label className="planner-focus-custom">
                Minutes
                <input type="number" min={1} max={180} step={1} required value={custom} onChange={(event) => setCustom(event.target.value)} />
              </label>}
            </fieldset>
            <div className="planner-focus-submit">
              <button type="submit" className="btn btn-small planner-focus-trigger" disabled={!ready || !validFocusDuration(minutes)}>
                <Play size={16} aria-hidden="true" /> {validFocusDuration(minutes) ? `Start ${minutes} min` : "Start session"}
              </button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
