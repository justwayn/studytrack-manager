import { complete, daysUntil, upcomingTasks } from "./planning";
import type { Plan, Workspace } from "./schema";

export type PlanInsight =
  | { kind: "pro"; completion: number; weeklyMinutes: number }
  | { kind: "ultra"; subjects: [string, number][]; dueSoon: number };

export function planInsight(state: Workspace | null, plan: Plan, today: string): PlanInsight | null {
  if (!state || plan === "free") return null;
  if (plan === "pro") {
    const steps = state.tasks.flatMap((task) => task.steps);
    const completion = steps.length ? Math.round(steps.filter((step) => step.done).length / steps.length * 100) : 0;
    const weeklyMinutes = state.sessions.reduce((total, item) => {
      const difference = daysUntil(item.date, today);
      return difference >= -6 && difference <= 0 ? total + item.minutes : total;
    }, 0);
    return { kind: "pro", completion, weeklyMinutes };
  }
  const subjects = new Map<string, number>();
  for (const task of state.tasks) if (!complete(task)) subjects.set(task.subject, (subjects.get(task.subject) ?? 0) + 1);
  return {
    kind: "ultra", subjects: Array.from(subjects).sort((a, b) => b[1] - a[1]).slice(0, 4),
    dueSoon: upcomingTasks(state.tasks, today, 3).length,
  };
}
