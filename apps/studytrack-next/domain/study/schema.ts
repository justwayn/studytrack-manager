import { z } from "zod";

export const taskTypes = ["Research paper", "Exam preparation", "Project", "Homework", "Presentation"] as const;
export const priorities = ["Medium", "High", "Low"] as const;
export const planLimits = {
  free: { tasks: 10, sessions: 100 },
  pro: { tasks: 100, sessions: 1000 },
  ultra: { tasks: 500, sessions: 5000 },
} as const;
export type Plan = keyof typeof planLimits;

export function planFor(value: string | null): Plan {
  return value === "pro" || value === "ultra" ? value : "free";
}

export const bodyLimit = 500_000;
const utf8 = new TextEncoder();
const text = (max: number, allowEmpty = false) => z.string().refine((value) =>
  value.isWellFormed() && utf8.encode(value).length <= max && (allowEmpty || value.trim() !== "")
);
export const studyDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const date = studyDate;
const id = text(80);
const unique = <T extends { id: string }>(items: T[]) => new Set(items.map((item) => item.id)).size === items.length;

const step = z.looseObject({
  id, title: text(400), minutes: z.number().int().min(1).max(240), date, done: z.boolean(),
});
const task = z.looseObject({
  id, title: text(400), subject: text(200), type: z.enum(taskTypes), due: date,
  priority: z.enum(priorities), notes: text(4000, true),
  steps: z.array(step).max(40).refine(unique),
  completedWithoutSteps: z.boolean().optional(),
});
const session = z.looseObject({ id, date, minutes: z.number().int().min(1).max(180) });

export const workspaceSchema = z.object({
  tasks: z.array(task).refine(unique),
  sessions: z.array(session).max(5000).refine(unique),
});
export type Workspace = z.output<typeof workspaceSchema>;
export type Task = z.output<typeof task>;
export type Step = z.output<typeof step>;
export type FocusSession = z.output<typeof session>;
export type TaskFields = Pick<Task, "title" | "subject" | "type" | "due" | "priority" | "notes">;

export const complete = (task: Task) => task.steps.length
  ? task.steps.every((step) => step.done)
  : task.completedWithoutSteps === true;
export const activeAssignmentCount = (tasks: Task[]) => tasks.filter((task) => !complete(task)).length;

export function assignmentLimitMessage(plan: Plan) {
  return `Your plan allows ${planLimits[plan].tasks} active assignments. Complete or delete an active assignment to free a slot.`;
}

export function assignmentLimitError(tasks: Task[], plan: Plan, previous: Task[] = []) {
  const active = tasks.filter((task) => !complete(task));
  if (active.length <= planLimits[plan].tasks) return;
  // After a downgrade, allow progress on currently active work without using another slot.
  const previouslyActive = new Set(previous.filter((task) => !complete(task)).map((task) => task.id));
  if (active.some((task) => !previouslyActive.has(task.id))) return assignmentLimitMessage(plan);
}

export function limitError(state: Workspace, plan: Plan, previous: Workspace | null) {
  const assignmentError = assignmentLimitError(state.tasks, plan, previous?.tasks);
  if (assignmentError) return assignmentError;
  if (state.sessions.length > planLimits[plan].sessions && JSON.stringify(state.sessions) !== JSON.stringify(previous?.sessions)) {
    return `Your ${plan} plan focus history limit has been reached.`;
  }
}
