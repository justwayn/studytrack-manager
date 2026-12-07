import { complete, type Step, type Task, type TaskFields, type Workspace } from "./schema";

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
const priorityOrder = { High: 0, Medium: 1, Low: 2 };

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

export function schedule(steps: Step[], due: string, today: string) {
  const span = Math.max(0, daysUntil(due, today));
  const pending = steps.filter((step) => !step.done).length;
  let index = 0;
  return steps.map((step) => step.done ? step : { ...step, date: addDays(Math.floor(index++ * span / pending), today) });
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
