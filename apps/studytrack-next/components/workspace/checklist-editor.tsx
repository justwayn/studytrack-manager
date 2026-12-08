"use client";

import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { complete, stepDetailsSchema, type Step, type Task } from "@/domain/study/schema";
import { newStudyStep, planStudySteps } from "@/domain/study/planning";
import { ProgressBar } from "./task-elements";
import { useWorkspace } from "./state";

export function ChecklistEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const { atAssignmentLimit, busy, mutate, today } = useWorkspace();
  const [original] = useState(task.steps);
  const [steps, setSteps] = useState(original);
  const [confirming, setConfirming] = useState<string>();
  const [error, setError] = useState("");
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const keepStep = useRef<HTMLButtonElement>(null);
  const newName = useRef<HTMLInputElement>(null);
  const [focusStep, setFocusStep] = useState<string>();
  const completed = steps.filter((step) => step.done).length;
  const percent = steps.length ? Math.round(completed / steps.length * 100) : complete(task) ? 100 : 0;
  const totalMinutes = steps.reduce((total, step) =>
    total + (Number.isInteger(step.minutes) && step.minutes >= 1 && step.minutes <= 240 ? step.minutes : 0), 0);
  const hours = Math.floor(totalMinutes / 60);
  const effort = hours ? `${hours}h ${totalMinutes % 60}m` : `${totalMinutes}m`;
  const blocked = atAssignmentLimit && complete(task);
  const addHint = blocked ? "Free an active assignment slot to add a step." :
    steps.length >= 40 ? "This assignment has reached the 40-step limit." : undefined;

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (confirming) keepStep.current?.focus();
  }, [confirming]);

  useEffect(() => {
    if (focusStep) newName.current?.focus();
  }, [focusStep]);

  function addStep() {
    if (addHint || busy || confirming || !today) return;
    const step = newStudyStep("", today);
    setSteps((current) => [...current, step]);
    setFocusStep(step.id);
  }

  function updateStep(index: number, fields: Partial<Pick<Step, "title" | "minutes">>) {
    setSteps((current) => current.map((step, position) => position === index ? { ...step, ...fields } : step));
  }

  function moveStep(index: number, offset: number, button: HTMLButtonElement) {
    const destination = index + offset;
    if (destination < 0 || destination >= steps.length) return;
    const next = [...steps];
    [next[index], next[destination]] = [next[destination], next[index]];
    setSteps(next);
    requestAnimationFrame(() => button.focus());
  }

  function removeStep(step: Step) {
    if (step.done && confirming !== step.id) {
      setConfirming(step.id);
      return;
    }
    heading.current?.focus();
    setSteps(steps.filter((item) => item.id !== step.id));
    setConfirming(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirming) return;
    const edited = steps.map((step) => {
      const saved = original.find((item) => item.id === step.id);
      return saved?.title === step.title ? step : { ...step, title: step.title.trim() };
    });
    if (edited.some((step) => !stepDetailsSchema.safeParse(step).success)) {
      setError("Enter a nonblank name of up to 400 bytes and a whole estimate from 1 to 240 minutes for each step.");
      return;
    }
    const removed = original.filter((step) => step.done && !edited.some((item) => item.id === step.id));
    const result = await mutate((workspace) => {
      const assignment = workspace.tasks.find((item) => item.id === task.id);
      if (!assignment || JSON.stringify(assignment.steps) !== JSON.stringify(original)) {
        throw new Error("This checklist changed. Close the editor and reopen it to see the latest steps.");
      }
      const wasComplete = complete(assignment);
      const existingIds = new Set(original.map((step) => step.id));
      const addedIds = new Set(edited.filter((step) => !existingIds.has(step.id)).map((step) => step.id));
      if (addedIds.size) {
        assignment.steps = planStudySteps({ ...assignment, steps: edited }, workspace, today, { stepIds: addedIds });
        delete assignment.completedWithoutSteps;
      } else {
        assignment.steps = edited;
        if (!edited.length) assignment.completedWithoutSteps = wasComplete;
      }
    }, "Checklist saved.", removed.length ? { taskId: task.id, stepIds: removed.map((step) => step.id) } : undefined);
    if (result) setError(result);
    else dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className="task-dialog assignment-form checklist-editor" aria-labelledby={id}
      onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <header className="checklist-editor-header">
        <h2 ref={heading} tabIndex={-1} id={id}>{task.title}</h2>
        <p>Study plan · {steps.length} {steps.length === 1 ? "step" : "steps"}</p>
        <ProgressBar value={percent} label="Draft checklist completion" />
        <div className="checklist-editor-progress" aria-live="polite">
          <span>{completed} of {steps.length} steps completed</span>
          <span>{percent}%</span>
        </div>
      </header>
      <form onSubmit={submit}>
        <div className="checklist-editor-body">
          {steps.length === 0 && <p>{original.length ? "All steps will be removed when you save." : "No study steps yet."}</p>}
          {steps.map((step, index) => (
            <fieldset key={step.id}>
              <legend className="sr-only">Step {index + 1}{step.done ? " · Completed" : ""}</legend>
              <div className="checklist-editor-fields">
                <input ref={step.id === focusStep ? newName : undefined} aria-label={`Step ${index + 1} name`}
                  placeholder="Name the step" required maxLength={400} value={step.title} disabled={busy}
                  onChange={(event) => updateStep(index, { title: event.target.value })} />
                <input type="number" aria-label={`Step ${index + 1} estimated minutes`} required min={1} max={240}
                  step={1} inputMode="numeric" value={step.minutes || ""} disabled={busy}
                  onChange={(event) => updateStep(index, { minutes: event.target.valueAsNumber })} />
                <span aria-hidden="true">min</span>
              </div>
              <div className="checklist-editor-row-actions">
                <button type="button" aria-label={`Move step ${index + 1} up`} title="Move up" aria-disabled={index === 0}
                  disabled={busy || Boolean(confirming)} onClick={(event) => moveStep(index, -1, event.currentTarget)}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`Move step ${index + 1} down`} title="Move down" aria-disabled={index === steps.length - 1}
                  disabled={busy || Boolean(confirming)} onClick={(event) => moveStep(index, 1, event.currentTarget)}><ArrowDown size={16} aria-hidden="true" /></button>
                {step.done && <span className="checklist-editor-done"><Check size={14} aria-hidden="true" /> Completed</span>}
                <button type="button" className="checklist-editor-remove" aria-label={`Remove step ${index + 1}`} title="Remove step"
                  disabled={busy || Boolean(confirming)} onClick={() => removeStep(step)}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
              {confirming === step.id && (
                <div className="checklist-editor-confirm">
                  <p role="status">Remove this completed step from your history when you save?</p>
                  <div className="checklist-editor-actions">
                    <button ref={keepStep} type="button" onClick={() => { heading.current?.focus(); setConfirming(undefined); }}>Keep step</button>
                    <button type="button" onClick={() => removeStep(step)}>Confirm removal</button>
                  </div>
                </div>
              )}
            </fieldset>
          ))}
          <button type="button" className="btn btn-outline checklist-editor-add"
            disabled={Boolean(addHint) || busy || Boolean(confirming) || !today} aria-describedby={addHint ? id + "-add-hint" : undefined}
            onClick={addStep}><Plus size={16} aria-hidden="true" /> Add step</button>
          {addHint && <p className="checklist-editor-hint" id={id + "-add-hint"}>{addHint}</p>}
          <div className="checklist-editor-effort">
            <span>Total estimated effort</span>
            <output>{effort}</output>
          </div>
        </div>
        {error && <p className="checklist-editor-error" role="alert">{error}</p>}
        <div className="form-actions checklist-editor-actions checklist-editor-footer">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="btn btn-white" disabled={busy || Boolean(confirming)}>{busy ? "Saving…" : "Save checklist"}</button>
        </div>
      </form>
    </dialog>
  );
}
