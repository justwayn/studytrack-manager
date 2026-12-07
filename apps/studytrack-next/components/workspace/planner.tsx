"use client";

import { useEffect, useState, type FormEvent } from "react";
import { complete, dueLabel, filterTasks, schedule, shortDate } from "@/domain/study/planning";
import type { Task } from "@/domain/study/schema";
import { useWorkspace } from "./state";
import { AddAssignment, useAssignmentDialog } from "./assignment-dialog";
import { Heading, LoadingPlan, StepToggle } from "./task-elements";

const filters = [["all", "All assignments"], ["active", "In progress"], ["done", "Completed"]] as const;
type Filter = typeof filters[number][0];
type Sort = "due" | "priority" | "name";

export function Planner({ openTask }: { openTask?: string }) {
  const { state, activeAssignments } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("due");
  const loaded = Boolean(state);
  const jumpKey = openTask && loaded ? openTask : null;
  useEffect(() => {
    if (!jumpKey) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("task-" + jumpKey)?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
  }, [jumpKey]);

  const tasks = state ? filterTasks(state.tasks, filter, query, sort) : [];
  function showNewAssignment() {
    setFilter("all");
    setQuery("");
  }

  return (
    <>
      <Heading label="FROM BIG ASSIGNMENTS TO SMALL WINS" title={<>A plan that moves <em>with you.</em></>} onCreated={showNewAssignment}>
        Clear your head. Make a plan. Start with one doable step.
      </Heading>
      <div className="planner-toolbar">
        <div className="filter-tabs" role="group" aria-label="Assignment status">
          {filters.map(([id, label]) => <button key={id} type="button" data-filter={id} className={id === filter ? "active" : undefined}
            aria-pressed={id === filter} onClick={() => setFilter(id)}>{label}{id === "all" && <> <span id="all-count">{state?.tasks.length ?? 0}</span></>}
            {id === "active" && <> <span>{activeAssignments}</span></>}</button>)}
        </div>
        <div className="planner-search">
          <label className="search-box"><span>⌕</span><input type="search" id="task-search" placeholder="Find an assignment"
            aria-label="Find an assignment" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <select id="task-sort" aria-label="Sort assignments" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="due">Due date</option><option value="priority">Priority</option><option value="name">Name</option>
          </select>
        </div>
      </div>
      <div className="planner-layout">
        <section className="assignment-list" id="assignment-list">
          {!state ? <LoadingPlan /> : tasks.length ? tasks.map((task) => <Assignment key={task.id} task={task} />) : (
            <div className="empty-state">
              <strong>{query.trim() ? "No matching assignments." : filter === "done" ? "Your next small win is waiting." : "A little space for something new."}</strong>
              <p>{query.trim() ? "Try another title or subject." : filter === "done" ? "Check off a few steps to see completed work here." : "Add an assignment and turn it into a doable plan."}</p>
              <AddAssignment className="btn btn-outline btn-small" onCreated={showNewAssignment}>Add assignment</AddAssignment>
            </div>
          )}
        </section>
        <aside className="planner-aside">
          <section className="panel plan-helper"><span className="helper-symbol">✧</span><span className="eyebrow">YOUR STUDY COMPANION</span>
            <h2>Big task?<br /><em>Start smaller.</em></h2><p>Add an assignment and turn it into a checklist with suggested study dates.</p>
            <AddAssignment onCreated={showNewAssignment}>Build a study plan</AddAssignment><small>Template-based planning · Editable steps</small>
          </section>
          <section className="panel"><span className="eyebrow">A PLAN, NOT A RULEBOOK</span><h3 className="mt-4 mb-3">Life happens. Adjust.</h3>
            <p className="muted text-sm leading-relaxed">Change a deadline or a task’s details anytime. Rebuild its schedule to spread the remaining steps across the days you have.</p>
          </section>
        </aside>
      </div>
    </>
  );
}

function Assignment({ task }: { task: Task }) {
  const open = useAssignmentDialog();
  const { today, busy, atAssignmentLimit, mutate } = useWorkspace();
  const [stepTitle, setStepTitle] = useState("");
  const done = complete(task);
  const count = task.steps.filter((step) => step.done).length;
  const progress = done ? 100 : task.steps.length ? Math.round(count / task.steps.length * 100) : 0;

  async function change(edit: (item: Task) => void, message: string) {
    return mutate((draft) => {
      const item = draft.tasks.find((item) => item.id === task.id);
      if (!item) throw new Error("Assignment no longer exists.");
      edit(item);
    }, message);
  }

  async function addStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = stepTitle.trim();
    if (!title) return;
    const error = await change((item) => {
      if (item.steps.length >= 40) throw new Error("This assignment has reached the 40-step limit.");
      delete item.completedWithoutSteps;
      item.steps = schedule([...item.steps, { id: crypto.randomUUID(), title, minutes: 25, done: false, date: today }], item.due, today);
    }, "A new step, a little more direction.");
    if (!error) setStepTitle("");
  }

  return (
    <article className="assignment-card" id={"task-" + task.id}>
      <div className="assignment-top"><div><span className="subject-label">{task.subject}</span><h2>{task.title}</h2></div>
        <button type="button" className="text-button" data-edit={task.id} aria-label={`Edit ${task.title}`} onClick={() => open(task)}>Edit</button>
      </div>
      <div className="assignment-meta"><span>{task.type}</span><span>·</span><span>{done ? "Completed" : dueLabel(task.due, today)}</span>
        <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority} priority</span></div>
      <div className="assignment-progress"><div className="progress-track" role="progressbar" aria-valuenow={progress}
        aria-valuemin={0} aria-valuemax={100} aria-label="Assignment progress"><i style={{ width: progress + "%" }} /></div>
        <span>{count}/{task.steps.length} steps</span></div>
      <div className="assignment-steps">{task.steps.map((step) => (
        <div key={step.id} className={`assignment-step${step.done ? " completed" : ""}`}>
          <StepToggle task={task} step={step} /><span>{step.title}</span><small>{step.minutes}m · {shortDate(step.date)}</small>
        </div>
      ))}</div>
      {task.notes && <p className="assignment-notes">{task.notes}</p>}
      <form className="add-step-form" data-add-step={task.id} onSubmit={addStep}>
        <input name="step" aria-label={`Add a step to ${task.title}`} placeholder="Add your own step…" required maxLength={100}
          value={stepTitle} onChange={(event) => setStepTitle(event.target.value)} />
        <button type="submit" disabled={busy || (done && atAssignmentLimit)}
          aria-describedby={done && atAssignmentLimit ? "assignment-quota-notice" : undefined}>Add</button>
      </form>
      <div className="assignment-footer">
        <button type="button" className="text-button" data-schedule={task.id} disabled={busy} onClick={() =>
          void change((item) => { item.steps = schedule(item.steps, item.due, today); }, "Remaining steps rescheduled.")}>↻ Rebuild schedule</button>
        <button type="button" className="text-button" data-complete={task.id} disabled={busy || (done && atAssignmentLimit)}
          aria-describedby={done && atAssignmentLimit ? "assignment-quota-notice" : undefined} onClick={() =>
            void change((item) => {
              if (!item.steps.length) item.completedWithoutSteps = !done;
              else for (const step of item.steps) step.done = !done;
            }, "Assignment updated.")}>
          {done ? "Reopen assignment" : "Mark all done"}
        </button>
        <span>Make the plan your own.</span>
      </div>
    </article>
  );
}
