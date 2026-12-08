import { addDays, byDue, capacityOn, daysUntil, planStudySteps, priorityOrder, unfinishedLoad } from "./planning";
import { dailyStudyMinutes } from "./routine";
import type { RecoveryApproval, Workspace } from "./schema";

function missedAutomaticSteps(workspace: Workspace, today: string) {
  return workspace.tasks.flatMap((task, index) => {
    const missed = task.steps.filter((step) => !step.done && step.scheduleMode !== "manual" && step.date < today);
    return missed.length ? [{ task, index, missed }] : [];
  }).sort((a, b) => byDue(a.task, b.task) || priorityOrder[a.task.priority] - priorityOrder[b.task.priority]);
}

function preferredMinutesBefore(daily: number[], weekly: number, today: string, deadline: string) {
  const days = Math.max(0, daysUntil(deadline, today));
  let minutes = Math.floor(days / 7) * weekly;
  for (let offset = 0; offset < days % 7; offset++) {
    minutes += capacityOn(daily, addDays(offset, today));
  }
  return minutes;
}

export function suggestScheduleRecovery(workspace: Workspace, today: string) {
  if (!today) return;
  const affected = missedAutomaticSteps(workspace, today);
  if (!affected.length) return;

  const tasks = [...workspace.tasks];
  const proposed = { ...workspace, tasks };
  const daily = workspace.studyRoutine ? dailyStudyMinutes(workspace.studyRoutine) : null;
  const weekly = daily?.reduce((sum, minutes) => sum + minutes, 0) ?? 0;
  const reserved = daily ? [...unfinishedLoad(tasks)].filter(([date]) => date >= today)
    .sort(([first], [second]) => first.localeCompare(second)) : [];
  let reservedIndex = 0;
  let reservedMinutes = 0;
  const changes: RecoveryApproval["changes"] = [];
  const distribution = new Map<string, number>();
  let totalMinutes = 0;
  let overdueAssignments = 0;
  let deadlineSteps = 0;

  const assignments = affected.map(({ task, index, missed }) => {
    const steps = planStudySteps(task, proposed, today, { stepIds: new Set(missed.map((step) => step.id)) });
    tasks[index] = { ...task, steps };
    const byId = new Map(steps.map((step) => [step.id, step]));
    if (task.due < today) overdueAssignments++;
    let preferredMinutes: number | null = null;
    if (daily) {
      // Count availability against the saved workload. Overlapping deadline windows share these minutes.
      while (reservedIndex < reserved.length && reserved[reservedIndex][0] < task.due) {
        const [date, load] = reserved[reservedIndex++];
        reservedMinutes += Math.min(load, capacityOn(daily, date));
      }
      preferredMinutes = preferredMinutesBefore(daily, weekly, today, task.due) - reservedMinutes;
    }
    return {
      id: task.id, title: task.title, due: task.due, preferredMinutes,
      steps: missed.map((step) => {
        const date = byId.get(step.id)!.date;
        if (date === task.due) deadlineSteps++;
        totalMinutes += step.minutes;
        distribution.set(date, (distribution.get(date) ?? 0) + step.minutes);
        changes.push({ taskId: task.id, stepId: step.id, date });
        return { id: step.id, title: step.title, originalDate: step.date, date, minutes: step.minutes };
      }),
    };
  });

  const finalLoad = daily ? unfinishedLoad(tasks) : new Map<string, number>();
  const days = [...distribution].sort(([first], [second]) => first.localeCompare(second)).map(([date, minutes]) => {
    const scheduled = finalLoad.get(date) ?? 0;
    const capacity = daily ? capacityOn(daily, date) : null;
    return { date, minutes, scheduled, capacity };
  });
  return {
    approval: { date: today, changes }, tasks, assignments, days, totalMinutes, overdueAssignments, deadlineSteps,
    hasRoutine: daily !== null,
  };
}

export type ScheduleRecovery = NonNullable<ReturnType<typeof suggestScheduleRecovery>>;
