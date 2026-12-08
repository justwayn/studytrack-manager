"use client";

import { CalendarClock, Info } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { dailyStudyMinutes, studyDuration } from "@/domain/study/routine";
import { studyRoutineSchema, studyWeekdays, type StudyRoutine } from "@/domain/study/schema";
import { useWorkspace } from "./state";

const emptyRoutine: StudyRoutine = {
  Monday: null, Tuesday: null, Wednesday: null, Thursday: null, Friday: null, Saturday: null, Sunday: null,
};

function RoutineWeek({ routine, daily, compact = false }: { routine: StudyRoutine; daily: number[]; compact?: boolean }) {
  const scale = Math.max(360, ...daily);
  return (
    <ul className="routine-week" role="list" aria-label={compact ? "Preferred availability by weekday" : undefined} aria-hidden={!compact || undefined}>
      {studyWeekdays.map((day, index) => {
        const minutes = daily[index];
        const enabled = routine[day] !== null;
        const duration = studyDuration(minutes);
        return (
          <li key={day} data-enabled={enabled || undefined}>
            {compact && <span className="sr-only">{day}, {enabled ? "enabled" : "rest day"}{minutes ? `, ${duration}${enabled ? "" : " from previous night"}` : ""}</span>}
            <span className="routine-week-bar" aria-hidden="true">
              <span style={{ height: `${minutes / scale * 100}%` }} />
            </span>
            <span aria-hidden={compact || undefined}>{day.slice(0, 3)}</span>
            {compact && <strong aria-hidden="true">{minutes || enabled ? duration.replace(" hr", "h").replace(" min", "m") : "Rest"}</strong>}
          </li>
        );
      })}
    </ul>
  );
}

export function StudyRoutinePanel({ openOnLoad }: { openOnLoad: boolean }) {
  const { state, busy } = useWorkspace();
  const [editing, setEditing] = useState(openOnLoad);
  const trigger = useRef<HTMLButtonElement>(null);
  const routine = state?.studyRoutine;
  const daily = routine ? dailyStudyMinutes(routine) : [];
  const weekly = daily.reduce((sum, minutes) => sum + minutes, 0);

  return (
    <section className="study-routine-panel" aria-labelledby="study-routine-heading" data-configured={Boolean(routine) || undefined}>
      <div className="routine-panel-label">
        <h2 id="study-routine-heading">Your study routine</h2>
        <p>{routine ? `${studyDuration(weekly)} available per week` : "Set preferred hours for automatic planning."}</p>
      </div>
      {routine && <RoutineWeek routine={routine} daily={daily} compact />}
      <button ref={trigger} id="edit-study-routine" type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => setEditing(true)}>
        Edit routine
      </button>
      {editing && <RoutineEditor routine={routine ?? null} onClose={() => {
        setEditing(false);
        requestAnimationFrame(() => trigger.current?.focus());
      }} />}
    </section>
  );
}

function RoutineEditor({ routine, onClose }: { routine: StudyRoutine | null; onClose: () => void }) {
  const { busy, mutate } = useWorkspace();
  const [original] = useState(routine);
  const [draft, setDraft] = useState(routine ?? emptyRoutine);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const daily = dailyStudyMinutes(draft);
  const weekly = daily.reduce((sum, minutes) => sum + minutes, 0);

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const parsed = studyRoutineSchema.nullable().safeParse(enabled ? draft : null);
    if (!parsed.success) {
      setError("Choose different start and end times for each enabled day.");
      return;
    }
    const result = await mutate((workspace) => {
      if (JSON.stringify(workspace.studyRoutine ?? null) !== JSON.stringify(original)) {
        throw new Error("Your routine changed. Close the editor and reopen it to see your saved hours.");
      }
      workspace.studyRoutine = parsed.data;
    }, "Study routine saved.");
    if (result) setError(result);
    else dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className="task-dialog assignment-form routine-editor" aria-labelledby={id}
      aria-describedby={`${id}-description`} onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <header className="routine-editor-heading">
        <h2 ref={heading} tabIndex={-1} id={id}>Your study <em>routine</em></h2>
        <CalendarClock size={19} aria-hidden="true" />
        <p id={`${id}-description`}>Set your preferred hours for automatic planning.</p>
      </header>
      <form onSubmit={submit}>
        <fieldset className="routine-editor-body" disabled={busy} aria-label="Weekly study availability">
          <label className="routine-checkbox routine-toggle">
            <input type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); setError(""); }} />
            Use a personalized weekly routine
          </label>
          {enabled && <>
            <div className="routine-days">{studyWeekdays.map((day, index) => {
              const window = draft[day];
              const overnight = window && window.end < window.start;
              const equal = window && window.start === window.end;
              const note = overnight ? "Ends next day" : !window && daily[index] > 0 ? "From previous night" : "";
              const noteId = `${id}-${day}-note`;
              return (
                <div className="routine-day" key={day} data-enabled={Boolean(window) || undefined}>
                  <label className="routine-checkbox">
                    <input type="checkbox" aria-label={`${day} availability`} checked={Boolean(window)} onChange={(event) => {
                      setDraft({ ...draft, [day]: event.target.checked ? { start: "18:00", end: "19:00" } : null });
                      setError("");
                    }} />
                    {day}
                  </label>
                  {window && <div className="routine-times">
                    {(["start", "end"] as const).map((part) => (
                      <input key={part} data-part={part} type="time" required value={window[part]} aria-label={`${day} ${part} time`}
                        aria-describedby={note ? noteId : undefined} aria-invalid={equal || undefined} onChange={(event) => {
                          setDraft({ ...draft, [day]: { ...window, [part]: event.target.value } });
                          setError("");
                        }} />
                    ))}
                    <span className="routine-time-separator" aria-hidden="true">–</span>
                  </div>}
                  <span className="routine-day-total">
                    {window || daily[index] ? studyDuration(daily[index]) : "Rest day"}
                    {note && <small id={noteId}>{note}</small>}
                  </span>
                </div>
              );
            })}</div>
            <div className="routine-overview">
              <RoutineWeek routine={draft} daily={daily} />
              <dl className="routine-metrics">
                <div><dt>Weekly availability</dt><dd aria-live="polite">{studyDuration(weekly)}</dd></div>
                <div><dt>Preferred study days</dt><dd>{studyWeekdays.filter((day) => draft[day]).length}/7</dd></div>
              </dl>
            </div>
          </>}
          {!enabled && <p className="routine-default-message">New plans will use default scheduling.</p>}
          <p className="routine-editor-note"><Info size={14} aria-hidden="true" /> Saving your routine keeps existing study dates.</p>
        </fieldset>
        <div className="form-actions">
          {error && <p className="routine-form-error" role="alert">{error}</p>}
          <button className="btn btn-outline btn-small" type="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="btn btn-white btn-small" type="submit" disabled={busy}>{busy ? "Saving…" : "Save routine"}</button>
        </div>
      </form>
    </dialog>
  );
}
