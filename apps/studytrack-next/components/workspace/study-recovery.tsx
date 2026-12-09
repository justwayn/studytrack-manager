"use client";

import { ArrowRight, CalendarClock, CircleAlert, CircleCheck, LockKeyhole } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { addDays, shortDate } from "@/domain/study/planning";
import { suggestScheduleRecovery, type ScheduleRecovery } from "@/domain/study/recovery";
import { useWorkspace } from "./state";

function recoveryDate(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(1, today)) return "Tomorrow";
  return shortDate(date);
}

function RecoveryNotices({ proposal, detailed = false }: { proposal: ScheduleRecovery; detailed?: boolean }) {
  const overloaded = proposal.days.filter(({ capacity, scheduled }) => capacity !== null && scheduled > capacity);
  const { overdueAssignments, deadlineSteps, hasRoutine } = proposal;
  const warnings = overloaded.length > 0 || overdueAssignments > 0 || deadlineSteps > 0;
  return (
    <div className="recovery-notices">
      {overloaded.length > 0 && <p className="recovery-warning">
        <CircleAlert size={15} aria-hidden="true" />
        {overloaded.length === 1 ? "One date exceeds" : `${overloaded.length} dates exceed`} preferred study time.
      </p>}
      {detailed && overloaded.length > 0 && <ul>
        {overloaded.map(({ date, scheduled, capacity }) => (
          <li key={date}><time dateTime={date}>{shortDate(date)}</time> · {scheduled} min scheduled / {capacity} min preferred · {scheduled - (capacity ?? 0)} min over</li>
        ))}
      </ul>}
      {overdueAssignments > 0 && <p className="recovery-warning">
        <CircleAlert size={15} aria-hidden="true" />
        {overdueAssignments === 1 ? "One assignment is already overdue." : `${overdueAssignments} assignments are already overdue.`} Overdue steps move to today.
      </p>}
      {deadlineSteps > 0 && <p className="recovery-warning">
        <CircleAlert size={15} aria-hidden="true" />
        {deadlineSteps === 1 ? "One step lands on its deadline." : `${deadlineSteps} steps land on their deadlines.`}
      </p>}
      {!hasRoutine && <p>Uses default scheduling. Preferred capacity is unknown.</p>}
      {hasRoutine && !warnings && <p className="recovery-fit"><CircleCheck size={15} aria-hidden="true" /> The proposed steps fit within preferred hours before their deadlines.</p>}
    </div>
  );
}

export function StudyRecovery({ state, today, revision, accountScope, reopen }: {
  state: NonNullable<ReturnType<typeof useWorkspace>["state"]>; today: string; revision: string; accountScope: string; reopen: boolean;
}) {
  const { busy, applyRecovery } = useWorkspace();
  const proposal = useMemo(() => suggestScheduleRecovery(state, today), [state, today]);
  const storageKey = `studytrack.recovery-dismissed.${accountScope}`;
  const [dismissed, setDismissed] = useState(() => {
    if (reopen) return null;
    try { return sessionStorage.getItem(storageKey); } catch { return null; }
  });
  const [review, setReview] = useState<{ proposal: ScheduleRecovery; revision: string; key: string } | null>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const key = `${revision}:${today}`;
  const visible = proposal && dismissed !== key;

  function focusPlanner() {
    requestAnimationFrame(() => (reviewButton.current ?? document.getElementById("edit-study-routine"))?.focus());
  }

  function dismiss(dismissedKey: string) {
    setDismissed(dismissedKey);
    try { sessionStorage.setItem(storageKey, dismissedKey); } catch { /* The current Planner can still remember the dismissal. */ }
    setReview(null);
    requestAnimationFrame(() => document.getElementById("notification-toggle")?.focus({ preventScroll: true }));
  }

  return (
    <>
      {visible && <section className="recovery-panel" aria-labelledby="study-recovery-heading">
        <h2 id="study-recovery-heading"><CalendarClock size={20} aria-hidden="true" /> Let&apos;s get back on track.</h2>
        <p>{proposal.approval.changes.length} missed {proposal.approval.changes.length === 1 ? "study step" : "study steps"} · {proposal.totalMinutes} min · {proposal.assignments.length} {proposal.assignments.length === 1 ? "assignment" : "assignments"}</p>
        <h3>Suggested adjustment</h3>
        <dl className="recovery-distribution">
          {proposal.days.slice(0, 4).map(({ date, minutes }) => (
            <div key={date}><dt><time dateTime={date}>{recoveryDate(date, today)}</time></dt><dd>{minutes} min</dd></div>
          ))}
        </dl>
        {proposal.days.length > 4 && <p>{proposal.days.length - 4} more {proposal.days.length === 5 ? "date" : "dates"} in the review.</p>}
        <RecoveryNotices proposal={proposal} />
        <div className="recovery-actions">
          <button ref={reviewButton} className="btn btn-white btn-small" type="button" disabled={busy}
            onClick={() => setReview({ proposal, revision, key })}>Review suggested schedule</button>
          <button className="text-button" type="button" aria-describedby="recovery-dismiss-help" disabled={busy} onClick={() => dismiss(key)}>Keep schedule and dismiss</button>
        </div>
        <p id="recovery-dismiss-help" className="sr-only">Dismisses the suggestion. With missed-step reminders on, reopen it from Notifications.</p>
      </section>}
      {review && <RecoveryReview proposal={review.proposal} stale={review.key !== key} busy={busy}
        onClose={() => dismiss(review.key)} onApply={async () => {
          const error = await applyRecovery(review.proposal, review.revision);
          if (!error) {
            setReview(null);
            focusPlanner();
          }
          return error;
        }} />}
    </>
  );
}

function RecoveryReview({ proposal, stale, busy, onClose, onApply }: {
  proposal: ScheduleRecovery; stale: boolean; busy: boolean; onClose: () => void; onApply: () => Promise<string | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState("");
  const id = useId();
  const message = stale ? "Your workspace changed. Close this preview and review the latest suggestion." : error;

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
  }, []);

  return (
    <dialog ref={dialog} className="task-dialog assignment-form recovery-dialog" aria-labelledby={id}
      aria-describedby={`${id}-summary ${id}-dismiss`} onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <header>
        <h2 ref={heading} id={id} tabIndex={-1}>Review your new schedule</h2>
        <p id={`${id}-summary`}>{proposal.approval.changes.length} proposed {proposal.approval.changes.length === 1 ? "date change" : "date changes"}</p>
      </header>
      <div className="recovery-review-body">
        {proposal.assignments.map((assignment) => (
          <section key={assignment.id}>
            <h3>{assignment.title}</h3>
            <p>
              {assignment.due < proposal.approval.date ? "Overdue" : "Due"} <time dateTime={assignment.due}>{shortDate(assignment.due)}</time>
              {assignment.preferredMinutes !== null && assignment.due >= proposal.approval.date && ` · ${assignment.preferredMinutes} min available before deadline`}
            </p>
            <ul>
              {assignment.steps.map((step) => (
                <li key={step.id}>
                  <strong>{step.title}</strong>
                  <span className="recovery-change-dates">
                    <span className="sr-only">Original date</span>
                    <del><time dateTime={step.originalDate}>{shortDate(step.originalDate)}</time></del>
                    <ArrowRight size={14} aria-hidden="true" />
                    <span className="sr-only">Proposed date</span>
                    <time dateTime={step.date}>{shortDate(step.date)}</time>
                  </span>
                  <span>{step.minutes} min</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <RecoveryNotices proposal={proposal} detailed />
      </div>
      <footer>
        <p><LockKeyhole size={14} aria-hidden="true" /> Only missed automatic dates are updated.</p>
        {message && <p role="alert">{message}</p>}
        <div className="recovery-actions">
          <button className="btn btn-white btn-small" type="button" disabled={stale || busy} onClick={async () => {
            setError((await onApply()) ?? "");
          }}>{busy ? "Saving…" : "Apply suggested schedule"}</button>
          <button className="text-button" type="button" disabled={busy} onClick={() => dialog.current?.close()}>Dismiss suggestion</button>
        </div>
        <p id={`${id}-dismiss`}>With missed-step reminders on, reopen a dismissed suggestion from Notifications.</p>
      </footer>
    </dialog>
  );
}
