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
export const recoveryApprovalSchema = z.strictObject({
  date,
  changes: z.array(z.strictObject({ taskId: id, stepId: id, date })).min(1),
});
export type RecoveryApproval = z.output<typeof recoveryApprovalSchema>;
const unique = <T extends { id: string }>(items: T[]) => new Set(items.map((item) => item.id)).size === items.length;

export const stepDetailsSchema = z.object({ title: text(400), minutes: z.number().int().min(1).max(240) });
const step = z.looseObject({ ...stepDetailsSchema.shape, id, date, done: z.boolean(), scheduleMode: z.enum(["manual", "automatic"]).optional() });
export const stepRemovalConfirmationSchema = z.object({
  taskId: id,
  stepIds: z.array(id).min(1).max(40).refine((ids) => new Set(ids).size === ids.length),
});
export type StepRemovalConfirmation = z.output<typeof stepRemovalConfirmationSchema>;
const task = z.looseObject({
  id, title: text(400), subject: text(200), type: z.enum(taskTypes), due: date,
  priority: z.enum(priorities), notes: text(4000, true),
  steps: z.array(step).max(40).refine(unique),
  completedWithoutSteps: z.boolean().optional(),
});
const session = z.looseObject({
  id, date, minutes: z.number().int().min(1).max(180),
  completedAt: z.number().int().min(0).max(8_640_000_000_000_000).optional().catch(undefined),
});

export const studyWeekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const studyTime = z.string().regex(/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/);
const studyWindow = z.strictObject({ start: studyTime, end: studyTime })
  .refine(({ start, end }) => start !== end, "Choose different start and end times.");
export const studyRoutineSchema = z.record(z.enum(studyWeekdays), studyWindow.nullable());
export type StudyRoutine = z.output<typeof studyRoutineSchema>;

export const reminderCategories = ["upcoming", "dueToday", "overdue", "stepsToday", "missedSteps"] as const;
export const reminderPreferencesSchema = z.record(z.enum(reminderCategories), z.boolean());
export type ReminderPreferences = z.output<typeof reminderPreferencesSchema>;
export const plannerSortSchema = z.enum(["due", "priority", "name"]);
export type PlannerSort = z.output<typeof plannerSortSchema>;

export const workspaceSchema = z.object({
  tasks: z.array(task).refine(unique),
  sessions: z.array(session).max(5000).refine(unique),
  studyRoutine: studyRoutineSchema.nullable().optional(),
  reminderPreferences: reminderPreferencesSchema.optional(),
  plannerSort: plannerSortSchema.optional(),
});
export type Workspace = z.output<typeof workspaceSchema>;
export type Task = z.output<typeof task>;
export type Step = z.output<typeof step>;
export type FocusSession = z.output<typeof session>;
export type TaskFields = Pick<Task, "title" | "subject" | "type" | "due" | "priority" | "notes">;

export const complete = (task: Task) => task.steps.length
  ? task.steps.every((step) => step.done)
  : task.completedWithoutSteps === true;

export function assignmentProgress(task: Task, completedSteps: number) {
  if (task.steps.length) return Math.round(completedSteps * 100 / task.steps.length);
  return complete(task) ? 100 : 0;
}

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

export function checklistRemovalError(state: Workspace, previous: Workspace | null, confirmation?: StepRemovalConfirmation) {
  const savedTasks = new Map(previous?.tasks.map((task) => [task.id, task]));
  const confirmed = new Set(confirmation?.stepIds);
  for (const task of state.tasks) {
    const saved = savedTasks.get(task.id);
    if (!saved?.steps.length) continue;
    const retained = new Set(task.steps.map((step) => step.id));
    for (const step of saved.steps) {
      if (!step.done || retained.has(step.id)) continue;
      if (confirmation?.taskId !== task.id || !confirmed.delete(step.id)) {
        return "Confirm removal of completed steps before saving.";
      }
    }
    if (!task.steps.length && complete(task) !== complete(saved)) {
      return "Removing the final step must keep the assignment's completion status.";
    }
  }
  if (confirmed.size) return "The confirmed steps are no longer eligible for removal.";
}

export function manualScheduleConflict(steps: Step[], due: string) {
  return steps.find((step) => !step.done && step.scheduleMode === "manual" && step.date > due);
}

export function scheduleChangeError(state: Workspace, previous: Workspace | null, today: string) {
  const saved = new Map(previous?.tasks.map((task) => [task.id, task.steps]));
  for (const task of state.tasks) {
    const conflict = manualScheduleConflict(task.steps, task.due);
    if (conflict) return `“${conflict.title}” is scheduled after the assignment deadline. Move it or return it to automatic scheduling, or choose a later deadline.`;
    const priorSteps = new Map(saved.get(task.id)?.map((step) => [step.id, step]));
    for (const step of task.steps) {
      const prior = priorSteps.get(step.id);
      if (prior?.done && (prior.date !== step.date || prior.scheduleMode !== step.scheduleMode)) {
        return "Completed step schedules are part of your history. Reopen the step before rescheduling it.";
      }
      if (state.studyRoutine && !step.done && step.scheduleMode !== "manual" &&
        (prior?.date !== step.date || prior?.scheduleMode === "manual")) {
        if (step.date < today) return "Use a manual date to schedule a study step in the past.";
        if (task.due < today && step.date !== today) return "Automatic study dates for overdue assignments use today.";
        if (task.due >= today && step.date > task.due) return "An automatic study date is after the assignment deadline.";
      }
    }
  }
}

export function limitError(state: Workspace, plan: Plan, previous: Workspace | null) {
  const assignmentError = assignmentLimitError(state.tasks, plan, previous?.tasks);
  if (assignmentError) return assignmentError;
  if (state.sessions.length > planLimits[plan].sessions && JSON.stringify(state.sessions) !== JSON.stringify(previous?.sessions)) {
    return `Your ${plan} plan focus history limit has been reached.`;
  }
}
