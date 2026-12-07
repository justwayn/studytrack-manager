"use client";

import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { addDays, newTask, schedule } from "@/domain/study/planning";
import { priorities, taskTypes, type Task, type TaskFields } from "@/domain/study/schema";
import { useWorkspace } from "./state";

const OpenAssignment = createContext<(task?: Task, onCreated?: () => void) => void>(() => {});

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
  const [editor, setEditor] = useState<{ task?: Task; onCreated?: () => void } | null>(null);
  return (
    <OpenAssignment.Provider value={(task, onCreated) => setEditor({ task, onCreated })}>
      {children}
      {editor && <AssignmentDialog {...editor} onClose={() => setEditor(null)} />}
    </OpenAssignment.Provider>
  );
}

function AssignmentDialog({ task, onCreated, onClose }: { task?: Task; onCreated?: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { today, busy, mutate } = useWorkspace();

  useEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fields = {
      title: String(values.get("title")).trim(), subject: String(values.get("subject")).trim(),
      type: values.get("type") as Task["type"], due: String(values.get("due")),
      priority: values.get("priority") as Task["priority"], notes: String(values.get("notes")).trim(),
    } satisfies TaskFields;
    if (!fields.title || !fields.subject) {
      setFormError("Please enter a title and subject.");
      return;
    }
    const error = await mutate((draft) => {
      if (!task) {
        draft.tasks.unshift(newTask(fields, today));
        return;
      }
      const index = draft.tasks.findIndex((item) => item.id === task.id);
      if (index < 0) throw new Error("Assignment no longer exists.");
      const old = draft.tasks[index];
      draft.tasks[index] = { ...old, ...fields, steps: old.due === fields.due ? old.steps : schedule(old.steps, fields.due, today) };
    }, task ? "Your plan has been updated." : "Your next chapter has a plan.");
    if (error) setFormError(error);
    else {
      if (!task) onCreated?.();
      dialog.current?.close();
    }
  }

  async function removeAssignment() {
    if (!task) return;
    const error = await mutate((draft) => {
      draft.tasks = draft.tasks.filter((item) => item.id !== task.id);
    }, "Assignment deleted.");
    if (error) setFormError(error);
    else dialog.current?.close();
  }

  return (
    <dialog ref={dialog} id="task-dialog" className="task-dialog" aria-labelledby="task-dialog-title" onClose={onClose}>
      <button type="button" className="dialog-close" data-close-task aria-label="Close assignment form" onClick={() => dialog.current?.close()}>×</button>
      <span className="eyebrow">MAKE ROOM FOR YOUR NEXT SMALL WIN</span>
      <h2 id="task-dialog-title">{confirmDelete ? "Delete assignment?" : task ? <>A little <em>adjustment.</em></> : <>Let’s make <em>a plan.</em></>}</h2>
      <form id="task-form" hidden={confirmDelete} onSubmit={submit}>
        <input type="hidden" name="id" value={task?.id ?? ""} />
        <label>Assignment title<input name="title" defaultValue={task?.title} required maxLength={100} placeholder="e.g. Research paper on sustainable cities" /></label>
        <div className="form-grid">
          <label>Subject<input name="subject" defaultValue={task?.subject} required maxLength={50} placeholder="e.g. Research Methods" /></label>
          <label>Assignment type<select name="type" defaultValue={task?.type}>{taskTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
        </div>
        <div className="form-grid">
          <label>Due date<input type="date" name="due" defaultValue={task?.due ?? addDays(5, today)} required /></label>
          <label>Priority<select name="priority" defaultValue={task?.priority}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
        </div>
        <label>Notes <span className="muted">(optional)</span><textarea name="notes" defaultValue={task?.notes} maxLength={1000} rows={3} placeholder="What do you need to remember?" /></label>
        <p className="form-help" id="form-help">{task ? "Your checklist stays intact. Changing the deadline updates the dates for remaining steps." : "We’ll create a suggested checklist you can adjust as you go."}</p>
        <div className="form-actions">
          {task && <button type="button" className="text-button" disabled={busy} onClick={() => {
            setFormError("");
            setConfirmDelete(true);
          }}>Delete assignment</button>}
          <button type="button" className="btn btn-outline btn-small" data-close-task onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="btn btn-white btn-small" id="save-task" disabled={busy}>{task ? "Save changes" : "Create study plan"}</button>
        </div>
      </form>
      {confirmDelete && <>
        <p className="form-help">Delete {task?.title} and its checklist? Saved focus sessions will remain.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => {
            setFormError("");
            setConfirmDelete(false);
          }}>Keep assignment</button>
          <button type="button" className="btn btn-white btn-small" disabled={busy} onClick={() => void removeAssignment()}>Confirm deletion</button>
        </div>
      </>}
      <p id="form-error" role="alert" className="negative" hidden={!formError}>{formError}</p>
    </dialog>
  );
}
