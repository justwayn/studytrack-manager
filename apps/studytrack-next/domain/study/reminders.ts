import { addDays, byDue, complete } from "./planning";
import type { ReminderPreferences, Task } from "./schema";

export const defaultReminderPreferences: ReminderPreferences = {
  upcoming: true, dueToday: true, overdue: true, stepsToday: true, missedSteps: true,
};

export const reminderLabels: Record<keyof ReminderPreferences, string> = {
  upcoming: "Upcoming deadlines",
  dueToday: "Assignments due today",
  overdue: "Overdue assignments",
  stepsToday: "Study steps scheduled today",
  missedSteps: "Missed study steps",
};

type DeadlineReminder = "upcoming" | "dueToday" | "overdue";
const groupOrder = ["overdue", "dueToday", "stepsToday", "missedSteps", "upcoming"] as const;

type Effort = { count: number; minutes: number };
type AssignmentReminder = {
  task: Task;
  deadline?: DeadlineReminder;
  remaining: Effort;
  stepsToday: Effort;
  missedSteps: Effort;
};

export function studyReminders(tasks: Task[], today: string, preferences = defaultReminderPreferences) {
  const sections = groupOrder.map((category) => ({ category, reminders: [] as AssignmentReminder[] }));
  let count = 0;
  let hasRecoverableSteps = false;
  if (!today) return { sections, count, hasRecoverableSteps };
  const horizon = addDays(7, today);

  for (const task of tasks.slice().sort(byDue)) {
    if (complete(task)) continue;
    const remaining = { count: 0, minutes: 0 };
    const stepsToday = { count: 0, minutes: 0 };
    const missedSteps = { count: 0, minutes: 0 };
    for (const step of task.steps) {
      if (step.done) continue;
      remaining.count++;
      remaining.minutes += step.minutes;
      if (preferences.stepsToday && step.date === today) {
        stepsToday.count++;
        stepsToday.minutes += step.minutes;
      }
      if (preferences.missedSteps && step.date < today) {
        missedSteps.count++;
        missedSteps.minutes += step.minutes;
        if (step.scheduleMode !== "manual") hasRecoverableSteps = true;
      }
    }
    const timing = task.due < today ? "overdue" : task.due === today ? "dueToday" : "upcoming";
    const deadline = preferences[timing] && task.due <= horizon ? timing : undefined;
    const section = sections.find(({ category }) => category === deadline ||
      (category === "stepsToday" && stepsToday.count > 0) || (category === "missedSteps" && missedSteps.count > 0));
    if (!section) continue;
    section.reminders.push({ task, deadline, remaining, stepsToday, missedSteps });
    count++;
  }
  return { sections, count, hasRecoverableSteps };
}
