import { complete, type Step, type Task, type TaskFields, type Workspace } from "./schema";
import { dailyStudyMinutes } from "./routine";

export { complete };

export function dateKey(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export const atDate = (date: string) => new Date(date + "T12:00:00");
export function addDays(days: number, base: string) {
  const date = atDate(base);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export const daysUntil = (due: string, today: string) => Math.round((atDate(due).getTime() - atDate(today).getTime()) / 86_400_000);
export const shortDate = (date: string) => atDate(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const byDue = (a: Task, b: Task) => a.due.localeCompare(b.due);
export const priorityOrder = { High: 0, Medium: 1, Low: 2 } as const;

export function dueLabel(due: string, today: string) {
  const days = daysUntil(due, today);
  if (days < 0) return `${Math.abs(days)}d past due`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due ${shortDate(due)}`;
}

const templates: Record<Task["type"], [string, number][]> = {
  "Research paper": [["Read the brief and choose a research question",20],["Find and review credible sources",45],["Build an outline and organize your evidence",30],["Write your first draft",50],["Revise, check citations, and submit",30]],
  "Exam preparation": [["List the topics you need to review",15],["Review your notes and key concepts",40],["Practice questions without your notes",45],["Revisit difficult topics",30],["Do a final review and prepare your materials",25]],
  Project: [["Define the goal and project requirements",20],["Break the work into deliverables",25],["Build the first version",50],["Test, review, and improve",40],["Prepare and submit the final output",25]],
  Homework: [["Read the instructions and gather your materials",15],["Work through the first set of questions",30],["Complete the remaining questions",30],["Check your answers and submit",20]],
  Presentation: [["Choose your main message and audience",15],["Research and outline your key points",30],["Create your presentation slides",45],["Practice your delivery and timing",25],["Polish your slides and prepare to present",20]],
};

export function schedule(steps: Step[], due: string, today: string, keepMissed = false) {
  const eligible = (step: Step) => !step.done && step.scheduleMode !== "manual" && (!keepMissed || step.date >= today);
  const span = Math.max(0, daysUntil(due, today));
  const pending = steps.filter(eligible).length;
  let index = 0;
  return steps.map((step) => eligible(step) ? { ...step, date: addDays(Math.floor(index++ * span / pending), today) } : step);
}

const weekdayIndex = (date: string) => (atDate(date).getDay() + 6) % 7;
export const capacityOn = (daily: number[], date: string) => daily[weekdayIndex(date)];

function maxCapacity(daily: number[], start: string, end: string) {
  let max = 0;
  const days = Math.min(6, daysUntil(end, start));
  for (let offset = 0; offset <= days; offset++) {
    max = Math.max(max, daily[(weekdayIndex(start) + offset) % 7]);
  }
  return max;
}

export function unfinishedLoad(tasks: Task[], movingTask?: Task, movingIds?: Set<string>) {
  const load = new Map<string, number>();
  for (const task of tasks) {
    for (const step of task.steps) {
      if (step.done || (task.id === movingTask?.id && movingIds?.has(step.id))) continue;
      load.set(step.date, (load.get(step.date) ?? 0) + step.minutes);
    }
  }
  return load;
}

function fitDay(
  minutes: number, start: string, end: string, direction: 1 | -1, daily: number[], load: Map<string, number>,
) {
  if (start > end || minutes > maxCapacity(daily, start, end)) return;
  const limit = direction === 1 ? end : start;
  for (let date = direction === 1 ? start : end; ; date = addDays(direction, date)) {
    if (capacityOn(daily, date) - (load.get(date) ?? 0) >= minutes) return date;
    if (date === limit) return;
  }
}

const progressSpacing = { High: 1, Medium: 2, Low: 3 };

function orderedBounds(task: Task, moving: Set<string>, today: string) {
  const fixed = (step: Step) => !moving.has(step.id) && !step.done &&
    step.scheduleMode !== "manual" && step.date >= today && step.date <= task.due;
  const lower = new Map<string, string>();
  const upper = new Map<string, string>();
  let date = today;
  for (const step of task.steps) {
    if (fixed(step)) {
      // Checklist reordering can leave fixed dates out of order. Keep those dates as saved.
      if (step.date < date) return { lower: new Map<string, string>(), upper };
      date = step.date;
    } else if (moving.has(step.id)) lower.set(step.id, date);
  }
  date = task.due;
  for (const step of task.steps.toReversed()) {
    if (fixed(step)) date = step.date;
    else if (moving.has(step.id)) upper.set(step.id, date);
  }
  return { lower, upper };
}

export function planStudySteps(
  task: Task, workspace: Workspace, today: string, options: { keepMissed?: boolean; stepIds?: Set<string> } = {},
) {
  const { steps, due } = task;
  const legacy = schedule(steps, due, today, options.keepMissed);
  const moving = steps.filter((step) => !step.done && step.scheduleMode !== "manual" &&
    (!options.keepMissed || step.date >= today) && (!options.stepIds || options.stepIds.has(step.id)));
  const ids = new Set(moving.map((step) => step.id));
  if (!workspace.studyRoutine || due < today || !moving.length) {
    return steps.map((step, index) => ids.has(step.id) ? legacy[index] : step);
  }

  const daily = dailyStudyMinutes(workspace.studyRoutine);
  const bounds = orderedBounds(task, ids, today);
  // The task passed here contains any new steps or edited dates. Count its fixed workload once.
  const load = unfinishedLoad([...workspace.tasks.filter((item) => item.id !== task.id), task], task, ids);
  function latestFeasibleDates(cutoff: string) {
    const latest = new Map<string, string>();
    const reverseLoad = new Map(load);
    let end = cutoff;
    for (const step of moving.toReversed()) {
      const upper = bounds.upper.get(step.id) ?? cutoff;
      const date = fitDay(step.minutes, bounds.lower.get(step.id) ?? today, upper < end ? upper : end, -1, daily, reverseLoad);
      if (!date) return;
      latest.set(step.id, date);
      reverseLoad.set(date, (reverseLoad.get(date) ?? 0) + step.minutes);
      end = date;
    }
    return latest;
  }

  // Reserve a full pre-deadline fit before applying priority spacing.
  const beforeDeadline = due > today ? latestFeasibleDates(addDays(-1, due)) : undefined;
  const latest = beforeDeadline ?? latestFeasibleDates(due);
  // If either pass found room for all steps, spread work within those bounds.
  // Otherwise take the first available fit and retain dated fallback work for gaps.
  const planned = new Map<string, string>();
  let earliest = today;
  for (const step of moving) {
    const first = bounds.lower.get(step.id) ?? today;
    if (first > earliest) earliest = first;
    const last = latest?.get(step.id) ?? bounds.upper.get(step.id) ?? due;
    const spread = planned.size && latest && last > earliest
      ? Math.min(progressSpacing[task.priority], daysUntil(last, earliest)) : 0;
    const prefer = spread ? addDays(spread, earliest) : earliest;
    const date = fitDay(step.minutes, prefer, last, 1, daily, load) ??
      (prefer !== earliest ? fitDay(step.minutes, earliest, last, 1, daily, load) : undefined);
    if (!date) continue;
    planned.set(step.id, date);
    load.set(date, (load.get(date) ?? 0) + step.minutes);
    earliest = date;
  }

  // Preserve dated steps for Calendar and Dashboard even when preferred capacity falls short.
  const upcoming = moving.filter((step) => planned.has(step.id)).map((step) => planned.get(step.id)!);
  let nextPlanned = 0;
  let previous = today;
  return steps.map((step, index) => {
    if (!ids.has(step.id)) return step;
    const saved = planned.get(step.id);
    if (saved) nextPlanned++;
    const first = bounds.lower.get(step.id) ?? today;
    const last = bounds.upper.get(step.id) ?? due;
    const next = upcoming[nextPlanned] ?? due;
    const lower = first > previous ? first : previous;
    const upper = last < next ? last : next;
    const fallback = legacy[index].date;
    previous = saved ?? (fallback < lower ? lower : fallback > upper ? upper : fallback);
    return { ...step, date: previous };
  });
}

type OverloadedDate = { date: string; scheduled: number; capacity: number };
export type StudyRoutineConflict = {
  oversizedSteps: Pick<Step, "id" | "title" | "minutes">[];
  longestDay: number;
  overloadedDates: OverloadedDate[];
};

export function studyRoutineConflicts(workspace: Workspace, today: string) {
  const conflicts = new Map<string, StudyRoutineConflict>();
  if (!workspace.studyRoutine || !today) return conflicts;
  const daily = dailyStudyMinutes(workspace.studyRoutine);
  const load = unfinishedLoad(workspace.tasks);
  for (const task of workspace.tasks) {
    const longestDay = maxCapacity(daily, today, task.due < today ? today : task.due);
    const oversizedSteps: StudyRoutineConflict["oversizedSteps"] = [];
    const overloaded = new Map<string, OverloadedDate>();
    for (const step of task.steps) {
      if (step.done || step.date < today) continue;
      if (longestDay > 0 && step.minutes > longestDay) {
        oversizedSteps.push({ id: step.id, title: step.title, minutes: step.minutes });
      }
      const scheduled = load.get(step.date) ?? 0;
      const capacity = capacityOn(daily, step.date);
      if (scheduled > capacity) overloaded.set(step.date, { date: step.date, scheduled, capacity });
    }
    if (oversizedSteps.length || overloaded.size) {
      const overloadedDates = [...overloaded.values()].sort((a, b) => a.date.localeCompare(b.date));
      conflicts.set(task.id, { oversizedSteps, longestDay, overloadedDates });
    }
  }
  return conflicts;
}

export function newStudyStep(title: string, today: string): Step {
  return { id: crypto.randomUUID(), title, minutes: 25, done: false, date: today };
}

export function newTask(fields: TaskFields, today: string, completed = 0): Task {
  const steps = templates[fields.type].map(([title, minutes], index) => ({
    id: crypto.randomUUID(), title, minutes, done: index < completed, date: today,
  }));
  return { ...fields, id: crypto.randomUUID(), steps: schedule(steps, fields.due, today) };
}

export function starterWorkspace(today: string): Workspace {
  const make = (title: string, subject: string, type: Task["type"], offset: number, priority: Task["priority"], count: number) =>
    newTask({ title, subject, type, due: addDays(offset, today), priority, notes: "" }, today, count);
  return { tasks: [
    make("Research paper: sustainable cities", "Research Methods", "Research paper", 4, "High", 2),
    make("Midterm review: functions & derivatives", "Mathematics", "Exam preparation", 2, "High", 1),
    make("Design a student productivity app", "Web Development", "Project", 7, "Medium", 1),
    make("The art of effective communication", "Oral Communication", "Presentation", 6, "Low", 0),
  ], sessions: [] };
}

export function filterTasks(tasks: Task[], filter: "all" | "active" | "done", query: string, sort: "due" | "priority" | "name") {
  const needle = query.toLowerCase().trim();
  return tasks.filter((task) =>
    (filter === "all" || complete(task) === (filter === "done")) &&
    `${task.title} ${task.subject}`.toLowerCase().includes(needle),
  ).sort(sort === "name" ? (a, b) => a.title.localeCompare(b.title)
    : sort === "priority" ? (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] : byDue);
}

export function upcomingTasks(tasks: Task[], today: string, days: number) {
  return tasks.filter((task) => {
    const difference = daysUntil(task.due, today);
    return !complete(task) && difference >= 0 && difference <= days;
  }).sort(byDue);
}
