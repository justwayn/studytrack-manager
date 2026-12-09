"use client";

import { ListChecks, Trash2, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FloatingField } from "@/components/auth/floating-field";
import { DatePicker } from "@/components/shared/date-picker";
import { FormSelect } from "@/components/shared/form-select";
import { addDays, newTask, planStudySteps } from "@/domain/study/planning";
import { priorities, taskTypes, type Task, type TaskFields } from "@/domain/study/schema";
import { useWorkspace } from "./state";

const priorityTones = { Medium: "amber", High: "coral", Low: "mint" } as const;
const fieldLabels = {
  title: "Assignment title", subject: "Subject", type: "Assignment type", due: "Due date", priority: "Priority", notes: "Notes",
} satisfies Record<keyof TaskFields, string>;
const editableFields = Object.keys(fieldLabels) as (keyof TaskFields)[];
type FieldConflict = { field: keyof TaskFields; saved: string; draft: string };
const conflictMessage = "Another tab changed the same fields. Review the saved values and your draft before saving.";

const OpenAssignment = createContext<(task?: Task, onCreated?: () => void, focusPriority?: boolean) => void>(() => {});

export function useAssignmentDialog() { return useContext(OpenAssignment); }

export function AddAssignment({ children = "＋ Add assignment", className = "btn btn-white btn-small", onCreated }: {
  children?: ReactNode; className?: string; onCreated?: () => void;
}) {
  const open = useAssignmentDialog();
  const { state, busy, atAssignmentLimit } = useWorkspace();
  return <button type="button" data-new-task className={className} disabled={!state || busy || atAssignmentLimit}
    aria-describedby={atAssignmentLimit ? "assignment-quota-notice" : undefined} onClick={() => open(undefined, onCreated)}>{children}</button>;
}

export function AssignmentDialogs({ children }: { children: ReactNode }) {
  const [editor, setEditor] = useState<{ task?: Task; onCreated?: () => void; focusPriority?: boolean } | null>(null);
  return (
    <OpenAssignment.Provider value={(task, onCreated, focusPriority) => setEditor({ task, onCreated, focusPriority })}>
      {children}
      {editor && <AssignmentDialog {...editor} onClose={() => setEditor(null)} />}
    </OpenAssignment.Provider>
  );
}

function AssignmentDialog({ task, onCreated, focusPriority, onClose }: {
  task?: Task; onCreated?: () => void; focusPriority?: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const editTrigger = useRef<Element | null>(null);
  const priorityTrigger = useRef<HTMLButtonElement>(null);
  const conflictHeading = useRef<HTMLHeadingElement>(null);
  const returnToEditor = useRef(false);
  const deleted = useRef(false);
  const [formError, setFormError] = useState("");
  const [conflicts, setConflicts] = useState<FieldConflict[]>([]);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [closing, setClosing] = useState(false);
  const [invalid, setInvalid] = useState({ title: false, subject: false });
  const create = !task;
  const reviewing = conflicts.length > 0;
  const { today, busy, mutate } = useWorkspace();

  useEffect(() => {
    if (reviewing) conflictHeading.current?.focus();
  }, [reviewing]);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      editTrigger.current = document.activeElement;
      element.showModal();
      if (focusPriority) priorityTrigger.current?.focus();
    }
  }, [focusPriority]);

  useEffect(() => {
    const element = confirmation.current;
    if (confirmDelete && element && !element.open) {
      element.showModal();
      element.querySelector<HTMLButtonElement>("[data-cancel-delete]")?.focus();
    }
  }, [confirmDelete]);

  function dismiss(element = dialog.current) {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && element?.getAnimations) {
      setClosing(true);
    } else {
      element?.close();
    }
  }

  useEffect(() => {
    if (!closing) return;
    const element = confirmDelete ? confirmation.current : dialog.current;
    if (!element) return;
    const animations = element.getAnimations().filter((animation) =>
      "animationName" in animation && animation.animationName === "assignment-form-exit");
    let active = true;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (active) element.close();
    });
    return () => { active = false; };
  }, [closing, confirmDelete]);

  async function submit(event: FormEvent<HTMLFormElement>, resolution?: "saved" | "draft") {
    event.preventDefault();
    if (busy || closing) return;
    const values = new FormData(event.currentTarget);
    const fields = {
      title: String(values.get("title")).trim(), subject: String(values.get("subject")).trim(),
      type: values.get("type") as Task["type"], due: String(values.get("due")),
      priority: values.get("priority") as Task["priority"], notes: String(values.get("notes")).trim(),
    } satisfies TaskFields;
    if (!fields.title || !fields.subject) {
      setInvalid({ title: !fields.title, subject: !fields.subject });
      setFormError("Please enter a title and subject.");
      return;
    }
    setInvalid({ title: false, subject: false });
    setFormError("");
    const latestConflicts: FieldConflict[] = [];
    const error = await mutate((draft) => {
      if (!task) {
        const created = newTask(fields, today);
        if (draft.studyRoutine) created.steps = planStudySteps(created, draft, today);
        draft.tasks.unshift(created);
        return;
      }
      const index = draft.tasks.findIndex((item) => item.id === task.id);
      if (index < 0) throw new Error("Assignment no longer exists.");
      const old = draft.tasks[index];
      const updated = { ...old };
      for (const field of editableFields) {
        const intended = fields[field];
        const saved = old[field];
        if (intended === task[field].trim() || intended === saved) continue;
        if (saved !== task[field]) {
          latestConflicts.push({ field, saved, draft: intended });
          if (resolution === "saved") continue;
        }
        Object.assign(updated, { [field]: intended });
      }
      if (latestConflicts.length && (!resolution || JSON.stringify(latestConflicts) !== JSON.stringify(conflicts))) {
        throw new Error(conflictMessage);
      }
      if (old.due !== updated.due) updated.steps = planStudySteps(updated, draft, today, { keepMissed: true });
      draft.tasks[index] = updated;
    }, task ? "Your plan has been updated." : "Your next chapter has a plan.");
    setConflicts(latestConflicts);
    if (error) setFormError(error === conflictMessage ? "" : error);
    else {
      if (!task) onCreated?.();
      dismiss();
    }
  }

  async function removeAssignment() {
    if (!task || busy || closing || deleting) return;
    setDeleteError("");
    setDeleting(true);
    const error = await mutate((draft) => {
      draft.tasks = draft.tasks.filter((item) => item.id !== task.id);
    }, "Assignment deleted.");
    setDeleting(false);
    if (error) setDeleteError(error);
    else {
      deleted.current = true;
      if (confirmation.current?.open) dismiss(confirmation.current);
      else if (document.activeElement === editTrigger.current || document.activeElement === document.body) {
        requestAnimationFrame(() => {
          if (!editTrigger.current?.isConnected && document.activeElement === document.body) {
            document.querySelector<HTMLInputElement>("#task-search")?.focus();
          }
        });
      }
    }
  }

  function closeConfirmation() {
    if (returnToEditor.current) {
      setClosing(false);
      setConfirmDelete(false);
    } else {
      dialog.current?.close();
    }
  }

  useEffect(() => {
    if (!confirmDelete && returnToEditor.current) {
      returnToEditor.current = false;
      deleteTrigger.current?.focus();
    }
  }, [confirmDelete]);

  return <>
    <dialog ref={dialog} id="task-dialog" className={create ? "task-dialog assignment-form assignment-create" : "task-dialog assignment-form"}
      data-reviewing-conflicts={reviewing || undefined}
      data-confirming-delete={confirmDelete ? "" : undefined}
      data-closing={closing && !confirmDelete ? "" : undefined} aria-labelledby={reviewing ? "assignment-conflict-title" : "task-dialog-title"}
      aria-describedby={reviewing ? undefined : create ? "assignment-intro form-help" : "form-help"} onClose={() => {
        onClose();
        if (deleted.current && !editTrigger.current?.isConnected) {
          document.querySelector<HTMLInputElement>("#task-search")?.focus();
        }
      }}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}>
      <button type="button" className="dialog-close" data-close-task aria-label="Close assignment form" onClick={() => dismiss()}><X size={18} aria-hidden="true" /></button>
      {!reviewing && <>
        <span className="eyebrow">MAKE ROOM FOR YOUR NEXT SMALL WIN</span>
        <h2 id="task-dialog-title">{task ? <>A little <em>adjustment.</em></> : <>Create a <em>study plan.</em></>}</h2>
      </>}
      {create && <p id="assignment-intro">Start with the details. We’ll help you break it down.</p>}
      <form id="task-form" onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const choice = submitter instanceof HTMLButtonElement ? submitter.value : "";
        void submit(event, choice === "saved" || choice === "draft" ? choice : undefined);
      }} aria-busy={busy || undefined}>
        <div className="assignment-edit-fields" hidden={reviewing}>
          <input type="hidden" name="id" value={task?.id ?? ""} />
          <FloatingField label="Assignment title" name="title" defaultValue={task?.title} required maxLength={100}
            aria-invalid={invalid.title || undefined} aria-describedby={invalid.title ? "form-error" : undefined}
            onChange={() => { if (invalid.title) setInvalid({ ...invalid, title: false }); }} />
          <div className="form-grid">
            <FloatingField label="Subject" name="subject" defaultValue={task?.subject} required maxLength={50}
              aria-invalid={invalid.subject || undefined} aria-describedby={invalid.subject ? "form-error" : undefined}
              onChange={() => { if (invalid.subject) setInvalid({ ...invalid, subject: false }); }} />
            <FormSelect label="Assignment type" name="type" options={taskTypes} defaultValue={task?.type ?? taskTypes[0]}
              container={() => dialog.current} />
          </div>
          <div className="form-grid">
            <DatePicker label="Due date" name="due" defaultValue={task?.due ?? addDays(5, today)} required
              container={() => dialog.current} onExitEscape={() => dismiss()} />
            <FormSelect label="Priority" name="priority" options={priorities} defaultValue={task?.priority ?? priorities[0]} triggerRef={priorityTrigger}
              tones={priorityTones} container={() => dialog.current} />
          </div>
          <label>Notes <span className="muted">(optional)</span><textarea name="notes" defaultValue={task?.notes} maxLength={1000} rows={3} placeholder="What do you need to remember?" /></label>
          <p className="form-help assignment-checklist-hint" id="form-help">
            <ListChecks size={16} aria-hidden="true" />
            <span>{create
              ? "We’ll create a suggested checklist you can adjust as you go."
              : "Your checklist stays intact. Changing the deadline updates the dates for remaining steps."}</span>
          </p>
          {!reviewing && <div className="form-actions">
            {task && <button ref={deleteTrigger} type="button" className="text-button" disabled={busy || closing} onClick={() => {
              setFormError("");
              setDeleteError("");
              setConfirmDelete(true);
            }}>Delete assignment</button>}
            <button type="button" className="btn btn-outline btn-small" data-close-task onClick={() => dismiss()}>Cancel</button>
            <button type="submit" className="btn btn-white btn-small" id="save-task" disabled={busy || closing}>{task ? "Save changes" : "Create study plan"}</button>
          </div>}
        </div>
        {reviewing && <>
          <section className="assignment-edit-conflicts" aria-labelledby="assignment-conflict-title">
            <h2 ref={conflictHeading} id="assignment-conflict-title" tabIndex={-1}>Conflicting assignment changes</h2>
            <p>Compare the saved values with your draft before choosing what to keep.</p>
            <ul>
              {conflicts.map(({ field, saved, draft }) => <li key={field}>
                <strong>{fieldLabels[field]}</strong>
                <p>Saved value · {saved || "(empty)"}</p>
                <p>Your draft · {draft || "(empty)"}</p>
              </li>)}
            </ul>
          </section>
          <div className="form-actions assignment-conflict-actions">
            <button type="submit" value="saved" className="btn btn-outline btn-small" disabled={busy || closing}>Keep saved values and save</button>
            <button type="submit" value="draft" className="btn btn-white btn-small" disabled={busy || closing}>Use my values and save</button>
          </div>
        </>}
      </form>
      <p id="form-error" role="alert" className="negative" hidden={!formError}>{formError}</p>
    </dialog>
    {confirmDelete && task && (
      <dialog ref={confirmation} className="task-dialog assignment-form assignment-delete"
        aria-labelledby="assignment-delete-title" aria-describedby="assignment-delete-help"
        data-closing={closing ? "" : undefined} onClose={closeConfirmation}
        onCancel={(event) => { event.preventDefault(); dismiss(event.currentTarget); }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            dismiss(event.currentTarget);
          }
        }}>
        <div className="assignment-delete-icon negative"><Trash2 size={20} aria-hidden="true" /></div>
        <h2 id="assignment-delete-title">Delete assignment?</h2>
        <p id="assignment-delete-help">This permanently removes the assignment, its checklist, and checklist progress. Saved focus sessions will remain.</p>
        <div className="assignment-delete-details">
          <strong>{task.title}</strong>
          <span>{task.subject}</span>
        </div>
        {deleteError && <p role="alert" className="negative">{deleteError}</p>}
        <div className="form-actions">
          <button type="button" data-cancel-delete className="btn btn-outline btn-small" disabled={busy || closing} onClick={() => {
            returnToEditor.current = true;
            dismiss(confirmation.current);
          }}>Cancel</button>
          <button type="button" className="btn btn-small assignment-delete-primary negative" disabled={busy || closing || deleting}
            aria-busy={deleting || undefined} onClick={() => void removeAssignment()}>
            <span className="assignment-delete-button-width" aria-hidden="true">Delete assignment</span>
            <span>{deleting ? "Deleting…" : "Delete assignment"}</span>
          </button>
        </div>
      </dialog>
    )}
  </>;
}
