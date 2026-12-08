import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// Let Node load the app's extensionless TypeScript domain imports without a test dependency.
const domain = new URL("../domain/study/", import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(domain) && /^\.\/[a-z-]+$/.test(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    return nextLoad(url, url.startsWith(domain) && url.endsWith(".ts") ? { ...context, format: "module-typescript" } : context);
  },
});
const { filterTasks, planStudySteps, schedule, studyRoutineConflicts } = await import("../domain/study/planning.ts");
const { nextWeekStart } = await import("../domain/study/calendar.ts");
const { suggestScheduleRecovery } = await import("../domain/study/recovery.ts");
const { studyReminders, defaultReminderPreferences } = await import("../domain/study/reminders.ts");
const { dailyStudyMinutes } = await import("../domain/study/routine.ts");
const { assignmentProgress, studyRoutineSchema, reminderPreferencesSchema, plannerSortSchema } = await import("../domain/study/schema.ts");
hooks.deregister();

const today = "2026-12-06";
const monday = "2026-12-07";
const tuesday = "2026-12-08";
const wednesday = "2026-12-09";
const thursday = "2026-12-10";
const missed = "2026-12-05";
const step = (id, minutes, date = today, fields = {}) => ({ id, minutes, date, title: id, done: false, ...fields });
const assignment = (steps, fields = {}) => ({
  id: "assignment", title: "Study plan", subject: "Coursework", type: "Homework",
  due: thursday, priority: "Medium", notes: "", steps, ...fields,
});
const empty = { Monday: null, Tuesday: null, Wednesday: null, Thursday: null, Friday: null, Saturday: null, Sunday: null };
const window = (start, end) => ({ start, end });
const hour = window("18:00", "19:00");
const workspace = (studyRoutine, ...tasks) => ({ tasks, studyRoutine, sessions: [] });
const dates = (steps) => steps.map(({ date }) => date);

test("deadline weeks run from Monday through Sunday across month and year changes", () => {
  for (const [day, nextMonday] of [
    ["2026-12-11", "2026-12-14"], ["2026-12-13", "2026-12-14"], ["2026-12-14", "2026-12-21"],
    ["2026-01-30", "2026-02-02"], ["2025-12-28", "2025-12-29"], ["2026-12-31", "2027-01-04"],
  ]) assert.equal(nextWeekStart(day), nextMonday);
});

test("assignment progress respects explicit completion for an empty checklist", () => {
  assert.equal(assignmentProgress(assignment([]), 0), 0);
  assert.equal(assignmentProgress(assignment([], { completedWithoutSteps: true }), 0), 100);
  const steps = [step("first", 20, today, { done: true }), step("second", 30)];
  assert.equal(assignmentProgress(assignment(steps, { completedWithoutSteps: true }), 1), 50);
  assert.equal(assignmentProgress(assignment(steps.map((item) => ({ ...item, done: true }))), 2), 100);
});

test("reminders group by assignment, calculate unfinished effort, and update stale dates and completion", () => {
  const overlapping = assignment([step("Today", 25), step("Missed", 35, missed), step("Done", 240, missed, { done: true })],
    { id: "today", due: today });
  const overdue = assignment([], { id: "overdue", due: missed });
  const upcoming = assignment([], { id: "upcoming", due: "2026-12-13" });
  const outside = assignment([], { id: "outside", due: "2026-12-14" });
  const missedManual = assignment([step("Manual", 20, missed, { scheduleMode: "manual" })], { id: "manual", due: outside.due });
  const completed = assignment([step("Complete", 40, missed, { done: true })], { id: "completed", due: today });
  const tasks = [overlapping, overdue, upcoming, outside, missedManual, completed];
  const result = studyReminders(tasks, today);
  assert.equal(result.count, 4);
  assert.equal(result.hasRecoverableSteps, true);
  assert.deepEqual(result.sections.map(({ reminders }) => reminders.map(({ task }) => task.id)),
    [["overdue"], ["today"], [], ["manual"], ["upcoming"]]);
  const first = result.sections[1].reminders[0];
  assert.deepEqual(first.remaining, { count: 2, minutes: 60 });
  assert.deepEqual(first.stepsToday, { count: 1, minutes: 25 });
  assert.deepEqual(first.missedSteps, { count: 1, minutes: 35 });
  const muted = studyReminders(tasks, today, { ...defaultReminderPreferences, dueToday: false, missedSteps: false });
  assert.equal(muted.count, 3);
  assert.equal(muted.hasRecoverableSteps, false);
  assert.equal(muted.sections[2].reminders[0].deadline, undefined);
  assert.equal(studyReminders([missedManual], today).hasRecoverableSteps, false);
  assert.equal(studyReminders([{ ...overlapping, due: "2026-12-14", steps: overlapping.steps.map((item) =>
    item.id === "Today" ? { ...item, date: monday } : { ...item, done: true }) }], today).count, 0);
  assert(reminderPreferencesSchema.safeParse(defaultReminderPreferences).success);
  assert(!reminderPreferencesSchema.safeParse({ ...defaultReminderPreferences, overdue: "false" }).success);
  assert(!reminderPreferencesSchema.safeParse({ overdue: false }).success);
});

test("saved Planner sorting uses the existing independent priority, name, and due date orders", () => {
  const tasks = [
    assignment([], { id: "medium", title: "Astronomy", priority: "Medium", due: monday }),
    assignment([], { id: "low", title: "Biology", priority: "Low", due: today }),
    assignment([], { id: "high", title: "Chemistry", priority: "High", due: thursday }),
  ];
  const sorted = (value) => filterTasks(tasks, "all", "", plannerSortSchema.parse(value)).map(({ id }) => id);
  assert.deepEqual(sorted("priority"), ["high", "medium", "low"]);
  assert.deepEqual(sorted("name"), ["medium", "low", "high"]);
  assert.deepEqual(sorted("due"), ["low", "medium", "high"]);
  assert(!plannerSortSchema.safeParse("urgency").success);
});

test("recovery reserves workload in deadline and priority order without changing the saved plan", () => {
  const routine = { ...empty, Sunday: window("23:00", "01:00"), Tuesday: hour };
  const high = assignment([step("Outline", 25, missed), step("Research", 20, missed)], { id: "high", due: tuesday, priority: "High" });
  const low = assignment([step("Draft", 50, missed), step("Review draft", 10, tuesday)], { id: "low", due: tuesday, priority: "Low" });
  const late = assignment([step("Practice", 30, missed)], { id: "late", due: wednesday, priority: "High" });
  const fixed = assignment([
    step("Reserved", 15, today, { scheduleMode: "manual" }),
    step("Missed manual", 20, missed, { scheduleMode: "manual" }),
    step("Done", 20, missed, { done: true }),
  ], { id: "fixed" });
  const saved = workspace(routine, low, late, fixed, high);
  const copy = structuredClone(saved);
  const recovery = suggestScheduleRecovery(saved, today);
  assert.deepEqual(recovery.approval.changes, [
    { taskId: high.id, stepId: "Outline", date: today },
    { taskId: high.id, stepId: "Research", date: monday },
    { taskId: low.id, stepId: "Draft", date: tuesday },
    { taskId: late.id, stepId: "Practice", date: monday },
  ]);
  assert.deepEqual(recovery.assignments.map(({ preferredMinutes }) => preferredMinutes), [105, 105, 155]);
  assert.deepEqual(recovery.days.map(({ minutes, scheduled, capacity }) => [minutes, scheduled, capacity]), [
    [25, 40, 60], [50, 50, 60], [50, 60, 60],
  ]);
  assert.equal(recovery.totalMinutes, 125);
  assert.equal(recovery.deadlineSteps, 1);
  assert.equal(recovery.tasks[0].steps[1], low.steps[1]);
  assert.equal(recovery.tasks[2], fixed);
  assert.deepEqual(saved, copy);
  assert.deepEqual(suggestScheduleRecovery(saved, today), recovery);
  assert.equal(suggestScheduleRecovery({ ...saved, tasks: recovery.tasks }, today), undefined);
  assert.equal(suggestScheduleRecovery(workspace(routine, fixed), today), undefined);
});

test("recovery reports capacity and deadline limits while keeping overdue dates and the default scheduler", () => {
  const overdue = assignment([step("Overdue", 50, missed)], { id: "late", due: missed });
  const urgent = assignment([step("Due today", 40, missed)], { id: "urgent", due: today });
  const routine = { ...empty, Sunday: window("18:00", "18:30") };
  const recovery = suggestScheduleRecovery(workspace(routine, urgent, overdue), today);
  assert.equal(recovery.overdueAssignments, 1);
  assert.equal(recovery.deadlineSteps, 1);
  assert.equal(recovery.tasks[1].due, missed);
  assert.deepEqual(recovery.assignments.map(({ preferredMinutes }) => preferredMinutes), [0, 0]);
  assert.deepEqual(recovery.days, [{ date: today, minutes: 90, scheduled: 90, capacity: 30 }]);

  const standard = assignment([step("First", 20, missed), step("Second", 30, missed), step("Future", 30, wednesday)]);
  const defaultRecovery = suggestScheduleRecovery(workspace(undefined, standard), today);
  assert.equal(defaultRecovery.hasRoutine, false);
  assert.equal(defaultRecovery.assignments[0].preferredMinutes, null);
  assert.deepEqual(dates(defaultRecovery.tasks[0].steps), [today, monday, wednesday]);
  assert(defaultRecovery.days.every(({ capacity }) => capacity === null));
});

test("weekday totals merge overnight spill and overlapping windows across the week boundary", () => {
  const routine = {
    ...empty, Sunday: window("22:00", "02:00"), Monday: window("01:00", "03:00"),
    Tuesday: window("21:30", "00:30"), Thursday: window("11:00", "11:45"),
  };
  assert.deepEqual(dailyStudyMinutes(studyRoutineSchema.parse(routine)), [180, 150, 30, 45, 0, 0, 120]);
  for (const invalid of [window("24:00", "02:00"), window("9:00", "18:00"), window("10:00", "10:00"), window("10:00", "18:63")]) {
    assert.equal(studyRoutineSchema.safeParse({ ...empty, Monday: invalid }).success, false);
  }
  assert.equal(studyRoutineSchema.safeParse({ Monday: hour }).success, false);
});

test("legacy behavior, overdue dates, and disabled days", () => {
  const task = assignment([step("a", 40, missed), step("b", 40)]);
  assert.deepEqual(planStudySteps(task, workspace(undefined, task), today), schedule(task.steps, task.due, today));
  const overdue = { ...task, due: missed };
  assert.deepEqual(dates(planStudySteps(overdue, workspace(empty, overdue), today, { keepMissed: true })), [missed, today]);
  assert.deepEqual(dates(planStudySteps(overdue, workspace(empty, overdue), today)), [today, today]);
  assert.deepEqual(dates(planStudySteps(task, workspace(empty, task), today)), [today, tuesday]);
});

test("dates reflect existing work, duration, priority, and checklist order", () => {
  const task = assignment([step("a", 25), step("b", 45), step("c", 45)]);
  const other = assignment([step("busy", 40, monday), step("finished", 60, tuesday, { done: true })], { id: "other" });
  const routine = { ...empty, Monday: hour, Tuesday: hour, Wednesday: hour, Thursday: hour };
  const state = workspace(routine, task, other);
  const result = planStudySteps(task, state, today);
  assert.deepEqual(dates(result), [tuesday, wednesday, thursday]);
  assert.equal(other.steps[0].date, monday);
  assert.deepEqual(planStudySteps({ ...task, steps: result }, state, today), result);
  const urgent = assignment([step("urgent", 60)], { due: tuesday, priority: "High" });
  assert.deepEqual(dates(planStudySteps(urgent, state, today)), [tuesday]);
  const flexible = assignment([step("a", 20), step("b", 20)]);
  assert.deepEqual(dates(planStudySteps(flexible, workspace(routine), today)), [monday, wednesday]);
  assert.deepEqual(dates(planStudySteps({ ...flexible, priority: "High" }, workspace(routine), today)), [monday, tuesday]);
  // A fit late in the search range must not move any step past its deadline.
  const sameDay = assignment([step("one", 25), step("two", 35)], { due: monday });
  assert.deepEqual(dates(planStudySteps(sameDay, workspace(routine), today)), [monday, monday]);
});

test("limited capacity yields dated steps and distinguishes estimated size from daily load", () => {
  const task = assignment([step("oversized", 75), step("fits", 60), step("extra", 30)], { due: monday });
  const routine = { ...empty, Monday: hour };
  const state = workspace(routine, task);
  const planned = { ...task, steps: planStudySteps(task, state, today) };
  assert.deepEqual(dates(planned.steps), [today, monday, monday]);
  assert.deepEqual(studyRoutineConflicts(workspace(routine, planned), today).get(task.id), {
    oversizedSteps: [{ id: "oversized", title: "oversized", minutes: 75 }],
    longestDay: 60,
    overloadedDates: [{ date: today, scheduled: 75, capacity: 0 }, { date: monday, scheduled: 90, capacity: 60 }],
  });
  assert.deepEqual(planned.steps.map(({ minutes }) => minutes), [75, 60, 30]);
  const reopened = { ...planned, steps: planned.steps.map((item, index) => ({ ...item, done: index === 2, minutes: index === 0 ? 15 : item.minutes })) };
  assert.deepEqual(studyRoutineConflicts(workspace(routine, reopened), today).get(task.id), {
    oversizedSteps: [],
    longestDay: 60,
    overloadedDates: [{ date: today, scheduled: 15, capacity: 0 }],
  });
  assert.equal(studyRoutineConflicts(workspace(undefined, planned), today).size, 0);
});

test("overload details combine assignments once per date and omit completed or missed work", () => {
  const task = assignment([step("First", 40, monday), step("Second", 35, monday), step("Missed", 60, missed)]);
  const other = assignment([
    step("Shared day", 35, monday), step("Completed work", 60, monday, { done: true }),
  ], { id: "other" });
  const conflicts = studyRoutineConflicts(workspace({ ...empty, Monday: hour }, task, other), today);
  const expected = [{ date: monday, scheduled: 110, capacity: 60 }];
  assert.deepEqual(conflicts.get(task.id).overloadedDates, expected);
  assert.deepEqual(conflicts.get(other.id).overloadedDates, expected);
  assert.deepEqual(conflicts.get(task.id).oversizedSteps, []);
});

test("manual, completed, missed, and other-assignment dates are reserved or retained as appropriate", () => {
  const task = assignment([
    step("history", 60, missed, { done: true, scheduleMode: "manual" }),
    step("missed", 55, missed),
    step("manual", 40, monday, { scheduleMode: "manual" }),
    step("auto", 60, wednesday),
  ]);
  const routine = { ...empty, Monday: hour, Tuesday: hour, Wednesday: hour };
  const state = workspace(routine, task);
  const edited = planStudySteps(task, state, today, { keepMissed: true });
  assert.deepEqual(edited.slice(0, 3), task.steps.slice(0, 3));
  assert.equal(edited[3].date, tuesday);
  assert.deepEqual(dates(planStudySteps(task, state, today)), [missed, tuesday, monday, wednesday]);
  const added = { ...task, steps: [...task.steps, step("new", 25)] };
  const addedDates = planStudySteps(added, state, today, { stepIds: new Set(["new"]) });
  assert.deepEqual(addedDates.slice(0, -1), task.steps);
  assert.equal(addedDates.at(-1).date, wednesday);
});

test("a rebuild uses earlier capacity before allowing priority spacing to reach the deadline", () => {
  const friday = "2026-12-11";
  const deadline = "2026-12-14";
  const manual = step("Submit the project", 15, deadline, { scheduleMode: "manual" });
  const history = step("Completed outline", 30, monday, { done: true });
  const task = assignment([history, step("Build", 60, wednesday), step("Test", 55, deadline), step("Finish", 60, deadline)], {
    id: "web", due: deadline, priority: "Medium",
  });
  const other = assignment([step("Read", 110, wednesday), step("Review", 90, thursday), step("Practice", 45, friday)], {
    id: "other", due: friday,
  });
  const routine = {
    ...empty, Monday: window("14:00", "18:00"), Wednesday: window("14:00", "18:00"),
    Thursday: window("13:00", "18:00"), Friday: hour,
  };
  const state = workspace(routine, task, other);
  const original = structuredClone(state);
  const rebuiltSteps = planStudySteps(task, state, tuesday);
  assert.deepEqual(rebuiltSteps, [history, task.steps[1], { ...task.steps[2], date: thursday }, { ...task.steps[3], date: thursday }]);
  const rebuilt = { ...task, steps: rebuiltSteps };
  const rebuiltState = workspace(routine, rebuilt, other);
  const combinedMinutes = (snapshot) => {
    const unfinished = snapshot.tasks.flatMap(({ steps }) => steps.filter((item) => !item.done));
    return [wednesday, thursday, friday, deadline].map((date) =>
      unfinished.filter((item) => item.date === date).reduce((sum, item) => sum + item.minutes, 0));
  };
  assert.deepEqual(combinedMinutes(state), [170, 90, 45, 115]);
  assert.deepEqual(combinedMinutes(rebuiltState), [170, 205, 45, 0]);
  assert.equal(studyRoutineConflicts(rebuiltState, tuesday).size, 0);
  assert.deepEqual(planStudySteps(rebuilt, rebuiltState, tuesday), rebuiltSteps);

  const pinned = { ...task, steps: [...task.steps, manual] };
  assert.deepEqual(planStudySteps(pinned, workspace(routine, pinned, other), tuesday), [...rebuiltSteps, manual]);
  assert.deepEqual(state, original);
  assert.deepEqual(rebuiltState.tasks[1], original.tasks[1]);
});

test("each priority retains its spacing preference within a feasible pre-deadline period", () => {
  const routine = { ...empty, Monday: hour, Tuesday: hour, Wednesday: hour, Thursday: hour, Friday: hour };
  const task = assignment([step("First", 20), step("Second", 20)], { due: "2026-12-11" });
  for (const [priority, secondDate] of [["High", tuesday], ["Medium", wednesday], ["Low", thursday]]) {
    assert.deepEqual(dates(planStudySteps({ ...task, priority }, workspace(routine), today)), [monday, secondDate]);
  }
});

test("a genuinely tight window can use the deadline, including assignments due today or tomorrow", () => {
  const routine = { ...empty, Sunday: hour, Monday: hour, Wednesday: hour, Thursday: hour };
  const state = workspace(routine);
  const urgent = assignment([step("Due now", 60)], { due: today });
  assert.deepEqual(dates(planStudySteps(urgent, state, today)), [today]);
  const tomorrow = assignment([step("First", 30), step("Second", 30)], { due: monday });
  assert.deepEqual(dates(planStudySteps(tomorrow, state, today)), [today, today]);
  const needsTomorrow = { ...tomorrow, steps: [step("First", 60), step("Second", 30)] };
  assert.deepEqual(dates(planStudySteps(needsTomorrow, state, today)), [today, monday]);

  const tight = assignment([step("First", 45), step("Second", 45)], { due: thursday });
  const planned = { ...tight, steps: planStudySteps(tight, state, wednesday) };
  assert.deepEqual(dates(planned.steps), [wednesday, thursday]);
  assert.equal(studyRoutineConflicts(workspace(routine, planned), wednesday).size, 0);
});
