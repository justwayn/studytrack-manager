"use client";

import * as Checkbox from "@animate-ui/react/primitives/radix-ui/checkbox";
import * as Dropdown from "@animate-ui/react/primitives/radix-ui/dropdown-menu";
import { ArrowRight, Check, ChevronDown, CircleCheck, Ellipsis, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import * as Collapsible from "radix-ui/collapsible";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { FormSelect } from "@/components/shared/form-select";
import { complete, daysUntil, dueLabel, filterTasks, schedule, shortDate } from "@/domain/study/planning";
import type { Step, Task } from "@/domain/study/schema";
import { AddAssignment, useAssignmentDialog } from "./assignment-dialog";
import { PlannerFocus } from "./planner-focus";
import { Heading, LoadingPlan, ProgressBar } from "./task-elements";
import { useWorkspace } from "./state";

const filters = [["active", "In progress"], ["done", "Completed"], ["all", "All"]] as const;
const sorts = { "Due date": "due", Priority: "priority", Name: "name" } as const;
type Filter = typeof filters[number][0];
type SortLabel = keyof typeof sorts;

export function Planner({ openTask }: { openTask?: string }) {
  const { state, today, activeAssignments } = useWorkspace();
  const [filter, setFilter] = useState<Filter>(openTask ? "all" : "active");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortLabel>("Due date");
  const [expanded, setExpanded] = useState(new Map<string, boolean>());
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  const planner = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const assignments = state?.tasks;
  const tasks = useMemo(() => assignments ? filterTasks(assignments, filter, query, sorts[sort]) : [], [assignments, filter, query, sort]);
  const defaultExpanded = tasks.find((task) => task.id === openTask)?.id ?? tasks.find((task) => !complete(task))?.id;
  const completedCount = (assignments?.length ?? 0) - activeAssignments;
  const jumpKey = openTask && assignments ? openTask : null;
  useEffect(() => {
    if (!jumpKey) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("task-" + jumpKey)?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
  }, [jumpKey]);

  function showNewAssignment() {
    setFilter("active");
    setQuery("");
  }

  const editDraft = useCallback((id: string, value: string | null) => {
    setDrafts((previous) => {
      const next = new Map(previous);
      if (value === null) next.delete(id);
      else next.set(id, value);
      return next;
    });
  }, []);

  return (
    <div className="study-planner" ref={planner}>
      <Heading label="FROM BIG ASSIGNMENTS TO SMALL WINS" title={<>A plan that moves <em>with you.</em></>} onCreated={showNewAssignment}>
        Clear your head. Make a plan. Start with one doable step.
      </Heading>
      <PlannerStatistics tasks={assignments} today={today} />
      <div className="planner-toolbar">
        <div className="filter-tabs" role="group" aria-label="Assignment status">
          {filters.map(([id, label]) => <button key={id} type="button" data-filter={id} className={id === filter ? "active" : undefined}
            aria-pressed={id === filter} onClick={() => setFilter(id)}>
            {label} <span id={id === "all" ? "all-count" : undefined}>{id === "active" ? activeAssignments : id === "done" ? completedCount : assignments?.length ?? 0}</span>
          </button>)}
        </div>
        <div className="planner-search">
          <label className="search-box">
            <Search size={16} aria-hidden="true" />
            <input ref={searchInput} type="search" id="task-search" placeholder="Find an assignment" aria-label="Find an assignment"
              value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <FormSelect label="Sort assignments" name="task-sort" options={Object.keys(sorts)} defaultValue={sort}
            container={() => planner.current} onValueChange={(value) => setSort(value as SortLabel)} />
        </div>
      </div>
      <section className="assignment-list" id="assignment-list" aria-label="Assignments">
        {!assignments ? <LoadingPlan /> : tasks.length ? tasks.map((task) => (
          <Assignment key={task.id} task={task} expanded={expanded.get(task.id) ?? task.id === defaultExpanded}
            onToggle={(open) => setExpanded((previous) => new Map(previous).set(task.id, open))}
            draft={drafts.get(task.id)} onDraftChange={editDraft} />
        )) : <div className="empty-state">
          {query.trim() ? <>
            <strong role="status">No matching assignments</strong>
            <button type="button" className="btn btn-outline btn-small" onClick={() => {
              setQuery("");
              searchInput.current?.focus();
            }}>Clear search</button>
          </> : filter === "done" ? (
            <strong>No completed assignments yet.</strong>
          ) : <>
            <strong>{filter === "active" ? "No active assignments yet." : "No assignments yet."}</strong>
            <p>Add an assignment to start a study plan.</p>
            <AddAssignment className="btn btn-outline btn-small" onCreated={showNewAssignment}>Add assignment</AddAssignment>
          </>}
        </div>}
      </section>
      {assignments && filter === "active" && <div className="planner-completed-summary">
        <span><CircleCheck size={16} aria-hidden="true" /> {completedCount} {completedCount === 1 ? "assignment" : "assignments"} completed</span>
        <button type="button" onClick={() => {
          setFilter("done");
          setQuery("");
          document.querySelector<HTMLButtonElement>('.study-planner [data-filter="done"]')?.focus();
        }}>Show completed <ArrowRight size={14} aria-hidden="true" /></button>
      </div>}
    </div>
  );
}

function PlannerStatistics({ tasks, today }: { tasks?: Task[]; today: string }) {
  const { count, minutes, done, total, deadline } = useMemo(() => {
    let count = 0, minutes = 0, done = 0, total = 0;
    let deadline: string | undefined;
    for (const task of tasks ?? []) {
      if (complete(task)) continue;
      if (task.due >= today && (!deadline || task.due < deadline)) deadline = task.due;
      total += task.steps.length;
      for (const step of task.steps) {
        if (step.done) done++;
        else if (step.date === today) {
          count++;
          minutes += step.minutes;
        }
      }
    }
    return { count, minutes, done, total, deadline };
  }, [tasks, today]);
  const days = deadline ? daysUntil(deadline, today) : null;

  return (
    <section className="planner-stats" aria-label="Planning overview">
      <div>
        <h2>Today</h2>
        {tasks ? <><strong>{count}</strong> {count === 1 ? "step" : "steps"} <span>· {minutes} min</span></> : <strong>—</strong>}
      </div>
      <div>
        <h2>Active assignment progress</h2>
        <div className="planner-stat-progress">
          <span><strong>{tasks ? `${done} / ${total}` : "—"}</strong> steps</span>
          <ProgressBar value={total ? Math.round(done * 100 / total) : 0} label="Active assignment progress" />
        </div>
      </div>
      <div>
        <h2>Next deadline</h2>
        {deadline && days !== null ? <>
          <strong><time dateTime={deadline}>{shortDate(deadline)}</time></strong>
          <span> · {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}</span>
        </> : <span>{tasks ? "No upcoming deadline" : "—"}</span>}
      </div>
    </section>
  );
}

function PlannerTaskCheckbox({ task, step, disabled, blocked, onChange }: {
  task: Task; step: Step; disabled: boolean; blocked: boolean; onChange: (checked: boolean) => void;
}) {
  return (
    <Checkbox.Root className="planner-checkbox" checked={step.done} disabled={disabled}
      data-task={task.id} data-step={step.id} aria-label={`${step.done ? "Reopen" : "Complete"} ${step.title}`}
      aria-describedby={blocked ? "assignment-quota-notice" : undefined} onCheckedChange={(value) => onChange(value === true)}>
      <Checkbox.Indicator animation="draw" transition={{ duration: .19, ease: "easeOut" }} exitTransition={{ duration: .18, ease: "easeOut" }}>
        <Check size={15} aria-hidden="true" />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}

function Assignment({ task, expanded, onToggle, draft, onDraftChange }: {
  task: Task; expanded: boolean; onToggle: (open: boolean) => void;
  draft?: string; onDraftChange: (id: string, value: string | null) => void;
}) {
  const open = useAssignmentDialog();
  const { today, busy, atAssignmentLimit, mutate } = useWorkspace();
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const editSelected = useRef(false);
  const [interacted, setInteracted] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const done = complete(task);
  const count = task.steps.filter((step) => step.done).length;
  const progress = task.steps.length ? Math.round(count / task.steps.length * 100) : 0;
  const blocked = done && atAssignmentLimit;
  const quotaNote = blocked ? "assignment-quota-notice" : undefined;
  const overdue = !done && Boolean(today) && task.due < today;

  async function change(edit: (item: Task) => void, message: string) {
    return mutate((workspace) => {
      const item = workspace.tasks.find((item) => item.id === task.id);
      if (!item) throw new Error("Assignment no longer exists.");
      edit(item);
    }, message);
  }

  async function addStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft?.trim();
    if (!title || busy || blocked) return;
    const error = await change((item) => {
      if (item.steps.length >= 40) throw new Error("This assignment has reached the 40-step limit.");
      delete item.completedWithoutSteps;
      item.steps = schedule([...item.steps, { id: crypto.randomUUID(), title, minutes: 25, done: false, date: today }], item.due, today);
    }, "A new step, a little more direction.");
    if (!error) onDraftChange(task.id, null);
  }

  return (
    <Collapsible.Root asChild open={expanded} onOpenChange={(value) => { setInteracted(true); onToggle(value); }}>
      <article className="assignment-card" id={"task-" + task.id} data-interacted={interacted || undefined}>
        <div className="planner-card-header">
          <div className="planner-card-title">
            <span className="subject-label">{task.subject}</span>
            <h2>{task.title}</h2>
            <div className="assignment-meta">
              <span>{task.type}</span>
              <span>Due <time dateTime={task.due}>{shortDate(task.due)}</time></span>
              {overdue && <span className="planner-overdue">{dueLabel(task.due, today)}</span>}
              <span className={`planner-priority ${task.priority.toLowerCase()}`}>{task.priority} priority</span>
              {done && <span>Completed</span>}
            </div>
          </div>
          <div className="assignment-progress">
            <ProgressBar value={progress} label="Assignment progress" />
            <span>{count} of {task.steps.length} steps</span>
          </div>
          <div className="planner-card-controls">
            <Dropdown.Root modal={false}>
              <Dropdown.Trigger asChild>
                <button ref={menuTrigger} type="button" aria-label={`Actions for ${task.title}`}>
                  <Ellipsis size={18} aria-hidden="true" />
                </button>
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content className="planner-action-menu" align="end" sideOffset={4} collisionPadding={12}
                  transition={{ duration: 0 }} exitTransition={{ duration: 0 }} onCloseAutoFocus={(event) => {
                    if (!editSelected.current) return;
                    event.preventDefault();
                    editSelected.current = false;
                    menuTrigger.current?.focus();
                    open(task);
                  }}>
                  <Dropdown.Item data-edit={task.id} onSelect={() => { editSelected.current = true; }}>
                    <Pencil size={16} aria-hidden="true" /> Edit assignment
                  </Dropdown.Item>
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
            <Collapsible.Trigger asChild>
              <button type="button" aria-label={`${expanded ? "Collapse" : "Expand"} ${task.title}`} className="planner-expand">
                <ChevronDown size={18} aria-hidden="true" />
              </button>
            </Collapsible.Trigger>
          </div>
        </div>
        <Collapsible.Content className="planner-card-content" inert={!expanded}>
          <AssignmentChecklist task={task} done={done} blocked={blocked} busy={busy} onStepChange={(id, checked) => {
            void change((item) => {
              const target = item.steps.find((step) => step.id === id);
              if (!target) throw new Error("That step could not be found.");
              target.done = checked;
            }, "Progress saved. One step at a time.");
          }} />
          {task.notes && <p className="assignment-notes">{task.notes}</p>}
          {draft !== undefined && (
            <form className="add-step-form" data-add-step={task.id} onSubmit={addStep}>
              <input ref={addInput} name="step" aria-label={`Add a step to ${task.title}`} placeholder="Add your own step…" required maxLength={100}
                value={draft} disabled={busy} onChange={(event) => onDraftChange(task.id, event.target.value)} />
              <button type="submit" disabled={busy || blocked} aria-describedby={quotaNote}>Add</button>
              <button type="button" disabled={busy} onClick={() => onDraftChange(task.id, null)}>Cancel</button>
            </form>
          )}
          <div className="assignment-footer">
            <button type="button" className="text-button" disabled={busy || blocked} aria-describedby={quotaNote} onClick={() => {
              if (draft === undefined) onDraftChange(task.id, "");
              requestAnimationFrame(() => addInput.current?.focus());
            }}><Plus size={15} aria-hidden="true" /> Add step</button>
            <button type="button" className="text-button" data-schedule={task.id} disabled={busy} onClick={() =>
              void change((item) => { item.steps = schedule(item.steps, item.due, today); }, "Remaining steps rescheduled.")}>
              <RotateCcw size={14} aria-hidden="true" /> Rebuild schedule
            </button>
            <button type="button" className="text-button" data-complete={task.id} disabled={busy || blocked} aria-describedby={quotaNote} onClick={() =>
              void change((item) => {
                if (!item.steps.length) item.completedWithoutSteps = !done;
                else for (const step of item.steps) step.done = !done;
              }, "Assignment updated.")}>
              {done ? "Reopen assignment" : "Mark all done"}
            </button>
          </div>
        </Collapsible.Content>
      </article>
    </Collapsible.Root>
  );
}

function AssignmentChecklist({ task, done, blocked, busy, onStepChange }: {
  task: Task; done: boolean; blocked: boolean; busy: boolean; onStepChange: (id: string, checked: boolean) => void;
}) {
  const next = done ? undefined : task.steps.find((step) => !step.done);
  const orderedSteps = next ? [next, ...task.steps.filter((step) => step.id !== next.id)] : task.steps;

  return (
    <div className="planner-checklist">
      {orderedSteps.map((step, index) => {
        const highlighted = step.id === next?.id;
        return (
          <div key={step.id} className={`planner-step${highlighted ? " planner-next-step" : ""}`} data-done={step.done || undefined}>
            {!highlighted && index === (next ? 1 : 0) && <span className="planner-checklist-label">{done ? "Completed checklist" : "Remaining checklist"}</span>}
            <PlannerTaskCheckbox task={task} step={step} disabled={busy || blocked} blocked={blocked}
              onChange={(checked) => onStepChange(step.id, checked)} />
            <span className="planner-step-title">
              {highlighted && <small className="planner-checklist-label">Next step</small>}
              {step.title}
            </span>
            <span className="planner-step-meta">{step.minutes} min · {highlighted ? "Scheduled " : ""}<time dateTime={step.date}>{shortDate(step.date)}</time></span>
            {highlighted && <PlannerFocus key={step.id} estimate={step.minutes} target={{ taskId: task.id, stepId: step.id }} />}
          </div>
        );
      })}
      {!task.steps.length && <p className="planner-no-steps">{done ? "Assignment completed." : "No study steps yet."}</p>}
    </div>
  );
}
