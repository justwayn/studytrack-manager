import { addDays, atDate, dateKey } from "./planning";
import type { Step, Task } from "./schema";

export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function nextWeekStart(date: string) {
  // Deadline groups use Monday through Sunday in the student's local calendar.
  const daysSinceMonday = (atDate(date).getDay() + 6) % 7;
  return addDays(7 - daysSinceMonday, date);
}

export function monthBounds(first: Date) {
  const offset = first.getDay();
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return { offset, days, cells: Math.ceil((offset + days) / 7) * 7 };
}

export function shiftMonth(month: string, change: number) {
  const first = atDate(month + "-01");
  first.setMonth(first.getMonth() + change);
  return dateKey(first).slice(0, 7);
}

export function tasksByDueDate(tasks?: Task[]) {
  const dates = new Map<string, Task[]>();
  for (const task of tasks ?? []) {
    const due = dates.get(task.due);
    if (due) due.push(task);
    else dates.set(task.due, [task]);
  }
  return dates;
}

export function unfinishedStepsByDate(tasks?: Task[]) {
  const dates = new Map<string, { task: Task; step: Step }[]>();
  for (const task of tasks ?? []) {
    for (const step of task.steps) {
      if (step.done) continue;
      const day = dates.get(step.date) ?? [];
      if (!dates.has(step.date)) dates.set(step.date, day);
      day.push({ task, step });
    }
  }
  return dates;
}
