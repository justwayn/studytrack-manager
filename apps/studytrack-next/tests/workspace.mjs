import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import sharp from "sharp";

const today = "2026-12-06";
const date = new Date(today + "T04:00:00Z");
const endpoint = "/api?date=" + today;
const sample = (i) => ({
  id: "task-" + i, title: "Boundary task " + i, subject: "Fixture",
  type: "Homework", due: "2026-12-10", priority: "Medium", notes: "", steps: [],
});
const session = (i) => ({ id: "focus-" + i, date: today, minutes: 25 });
const items = (n, create) => Array.from({ length: n }, (_, i) => create(i));

async function get(harness) {
  const response = await harness.context.request.get(harness.origin + endpoint);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["cache-control"], /no-store/);
  const info = await response.json();
  assert.equal(info.revision, response.headers().etag);
  return info;
}

function post(harness, snapshot, state, overrides = {}, extra = {}) {
  const headers = { Origin: harness.origin, "X-CSRF-Token": snapshot.csrf, "If-Match": snapshot.revision, ...overrides };
  return harness.context.request.post(harness.origin + endpoint, { headers, data: { state, ...extra } });
}

async function afterEntrance(page) {
  await page.locator(".page-loader").waitFor({ state: "detached" });
}

async function stableWorkspace(harness, login, email, password) {
  const { page } = harness;
  await page.clock.setFixedTime(date);
  await login(harness, email, password);
  await page.waitForFunction(() => document.querySelector("#active-stat")?.textContent !== "—");
  await afterEntrance(page);
}

export async function checkWorkspace({ origin, phpOrigin, snapshots, browser, openBrowser, login, runtimeDb,
  legacyEmail, legacyPassword, otherEmail, otherPassword }) {
  const alice = await openBrowser(origin);
  const bob = await openBrowser(origin);
  const anonymous = await openBrowser(origin);
  assert.equal((await anonymous.context.request.get(origin + endpoint)).status(), 401);
  assert.equal((await anonymous.context.request.post(origin + endpoint, { data: {} })).status(), 401);
  assert.equal((await anonymous.context.request.delete(origin + endpoint)).status(), 405);
  await anonymous.context.close();

  await runtimeDb.execute(
    `INSERT INTO studytrack_billing_checks
       (subscription_id,user_id,customer_id,mode,plan,eligible_until)
     SELECT 'sub_workspace_alice',id,stripe_customer_id,'test','pro',UNIX_TIMESTAMP()+3600
     FROM users WHERE email=?`, [legacyEmail],
  );
  await stableWorkspace(alice, login, legacyEmail, legacyPassword);
  await stableWorkspace(bob, login, otherEmail, otherPassword);
  const original = await get(alice);
  const bobDefault = await get(bob);
  assert.equal(original.state.tasks[0].id, "legacy-preserved");
  assert.equal(bobDefault.state.tasks.length, 4);
  assert.equal(bobDefault.insight, null);
  assert.notEqual(original.timerScope, bobDefault.timerScope);
  assert.notEqual(original.csrf, bobDefault.csrf);
  assert.equal(original.insight.kind, "pro");
  assert.equal((await post(bob, original, original.state)).status(), 403);
  assert.equal((await post(bob, { ...original, csrf: bobDefault.csrf }, original.state)).status(), 409);
  assert.equal((await post(bob, bobDefault, bobDefault.state, { Origin: "https://example.invalid" })).status(), 403);
  assert.equal((await post(bob, { ...bobDefault, revision: "*" }, bobDefault.state)).status(), 428);
  assert.equal((await post(bob, bobDefault, { tasks: [{ ...sample(0), due: "2026-02-31" }], sessions: [] })).status(), 422);
  assert.equal((await post(bob, bobDefault, { tasks: [sample(0), sample(0)], sessions: [] })).status(), 422);
  const manySteps = items(41, (i) => ({ id: String(i), title: "Limit", minutes: 25, date: today, done: false }));
  assert.equal((await post(bob, bobDefault, { tasks: [{ ...sample(0), steps: manySteps }], sessions: [] })).status(), 422);
  assert.equal((await post(bob, bobDefault, { tasks: [{ ...sample(0), title: "🌏".repeat(101) }], sessions: [] })).status(), 422);
  const cookie = (await bob.context.cookies()).map(({ name, value }) => name + "=" + value).join("; ");
  const tooLarge = await fetch(origin + endpoint, {
    method: "POST", duplex: "half", body: Readable.from([Buffer.alloc(260000), Buffer.alloc(260000)]),
    headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", "X-CSRF-Token": bobDefault.csrf, "If-Match": bobDefault.revision },
  });
  assert.equal(tooLarge.status, 413);

  for (const [plan, tasks, sessions] of [["free", 10, 100], ["pro", 100, 1000], ["ultra", 500, 5000]]) {
    const beforePlan = await get(bob);
    await runtimeDb.execute("UPDATE users SET plan=?,stripe_customer_id='cus_workspace_bob' WHERE email=?", [plan, otherEmail]);
    if (plan !== "free") {
      await runtimeDb.execute(
        `INSERT INTO studytrack_billing_checks (subscription_id,user_id,customer_id,mode,plan,eligible_until)
         SELECT 'sub_workspace_bob',id,stripe_customer_id,'test',?,UNIX_TIMESTAMP()+3600 FROM users WHERE email=?
         ON DUPLICATE KEY UPDATE plan=?`, [plan, otherEmail, plan],
      );
    }
    const snapshot = await get(bob);
    assert.equal(snapshot.plan, plan);
    if (plan !== beforePlan.plan) {
      assert.equal((await post(bob, beforePlan, { tasks: [], sessions: [] })).status(), 409);
    }
    assert.equal(snapshot.insight?.kind ?? null, plan === "free" ? null : plan);
    const boundary = { tasks: items(tasks, sample), sessions: items(sessions, session) };
    boundary.tasks[0].due = "2026-12-01";
    for (const assignment of boundary.tasks.slice(0, 2)) {
      assignment.steps = [{ id: "review", title: "Review", date: today, minutes: 25, done: false }];
    }
    const accepted = await post(bob, snapshot, boundary);
    assert.equal(accepted.status(), 200, plan + " exact limits");
    assert.equal((await accepted.json()).saved, true);
    const saved = await get(bob);
    assert.equal(saved.state.tasks.length, tasks);
    assert.equal(saved.state.sessions.length, sessions);
    assert.equal((await post(bob, saved, { ...boundary, tasks: [...boundary.tasks, sample(tasks)] })).status(), 403);
    assert.equal((await post(bob, saved, { ...boundary, sessions: items(sessions + 1, session) })).status(), plan === "ultra" ? 422 : 403);

    const draft = structuredClone(saved.state);
    draft.tasks[0].steps[0].done = true;
    assert.equal((await post(bob, saved, draft)).status(), 200);
    const oneSlot = await get(bob);
    draft.tasks[1].steps[0].done = true;
    draft.tasks.push(sample(tasks));
    assert.equal((await post(bob, oneSlot, draft)).status(), 200);
    const secondSlot = await get(bob);
    draft.tasks.push(sample(tasks + 1));
    assert.equal((await post(bob, secondSlot, draft)).status(), 200);
    const full = await get(bob);
    assert.equal(full.state.tasks.length, tasks + 2);
    assert.deepEqual(full.state.tasks.slice(0, 2), draft.tasks.slice(0, 2));
    assert.deepEqual(full.state.sessions, draft.sessions);
    const reopen = structuredClone(full.state);
    reopen.tasks[0].steps[0].done = false;
    assert.equal((await post(bob, full, reopen)).status(), 403);
    draft.tasks.pop();
    assert.equal((await post(bob, full, draft)).status(), 200);
    const afterActiveDelete = await get(bob);
    reopen.tasks.pop();
    assert.equal((await post(bob, afterActiveDelete, reopen)).status(), 200);
    const reopened = await get(bob);
    assert.equal(reopened.state.tasks[0].steps[0].done, false);
    reopen.tasks.splice(1, 1);
    assert.equal((await post(bob, reopened, reopen)).status(), 200);
    const afterCompletedDelete = await get(bob);
    assert.equal((await post(bob, afterCompletedDelete, { ...reopen, tasks: [...reopen.tasks, sample(tasks + 1)] })).status(), 403);
    assert.deepEqual(afterCompletedDelete.state.sessions, draft.sessions);
  }

  const current = await get(bob);
  const a = { tasks: [{ ...sample(1), metadata: { source: "legacy" } }], sessions: [] };
  const b = { tasks: [sample(2)], sessions: [] };
  const [saveA, saveB] = await Promise.all([post(bob, current, a, {}, { userId: original.state.tasks[0].id }), post(bob, current, b)]);
  assert.deepEqual([saveA.status(), saveB.status()].sort(), [200, 409]);
  assert.deepEqual((await get(bob)).state, saveA.ok() ? a : b);
  assert.deepEqual((await get(alice)).state, original.state);

  const beforeRace = await get(bob);
  const almostFull = { tasks: items(499, sample), sessions: [] };
  assert.equal((await post(bob, beforeRace, almostFull)).status(), 200);
  const lastSlot = await get(bob);
  const race = await Promise.all([499, 500].map((index) =>
    post(bob, lastSlot, { ...almostFull, tasks: [...almostFull.tasks, sample(index)] })));
  assert.deepEqual(race.map((response) => response.status()).sort(), [200, 409]);
  assert.equal((await get(bob)).state.tasks.length, 500);

  const selected = await get(bob);
  assert.equal((await post(bob, selected, { tasks: [], sessions: [] })).status(), 200);
  await bob.page.reload();
  await bob.page.waitForFunction(() => document.querySelector("#active-stat")?.textContent === "0");
  assert.deepEqual((await get(bob)).state, { tasks: [], sessions: [] });
  await runtimeDb.execute("UPDATE users SET workspace='invalid JSON' WHERE email=?", [otherEmail]);
  const broken = await bob.context.request.get(origin + endpoint);
  assert.equal(broken.status(), 422);
  const [[row]] = await runtimeDb.execute("SELECT workspace FROM users WHERE email=?", [otherEmail]);
  assert.equal(row.workspace, "invalid JSON");
  await runtimeDb.execute("UPDATE studytrack_billing_checks SET eligible_until=NULL WHERE subscription_id='sub_workspace_bob'");
  await runtimeDb.execute("UPDATE users SET workspace=?, plan='free', stripe_customer_id=NULL WHERE email=?", [JSON.stringify(bobDefault.state), otherEmail]);
  console.log("PASS: all plan boundaries, active and completed deletion, checklist and focus history, reopening, and concurrent last-slot saves.");

  if (snapshots) await compareVisuals({ origin, phpOrigin, browser, openBrowser, login, snapshots, otherEmail, otherPassword });
  await bob.context.close();
  await alice.context.close();
  await checkInteractions({ origin, openBrowser, login, otherEmail, otherPassword, snapshots, legacyEmail, legacyPassword });
  await checkQuotaControls({ origin, openBrowser, login, otherEmail, otherPassword });
  await checkChecklistEditing({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword });
  await checkStepScheduling({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword });
  await checkStudyRoutine({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword });
  // Earlier browser journeys use the loopback login allowance in this disposable database.
  await runtimeDb.execute("DELETE FROM studytrack_identity_rates");
  await checkAcceptanceRemediation({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword });
}

async function checkAcceptanceRemediation({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword }) {
  const harness = await openBrowser(origin);
  const { page, context } = harness;
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  const task = { ...sample("concurrent"), title: "Concurrent assignment", steps: [
    { id: "fixed-step", title: "Manual review", minutes: 25, date: today, done: false, scheduleMode: "manual" },
  ] };
  assert.equal((await post(harness, await get(harness), { tasks: [task], sessions: [] })).status(), 200);
  await page.goto(origin + "/planner");
  const tab = await context.newPage();
  await tab.setViewportSize({ width: 320, height: 600 });
  await tab.clock.setFixedTime(date);
  await tab.goto(origin + "/planner");

  async function openEditor(target) {
    await target.getByRole("button", { name: "Actions for Concurrent assignment" }).click();
    await target.getByRole("menuitem", { name: "Edit assignment", exact: true }).click();
    return target.locator("#task-dialog[open]");
  }
  const finished = (target) => target.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api" && response.request().method() === "POST");
  async function saveEditor(target, editor, status, choice = "Save changes") {
    const request = finished(target);
    await editor.getByRole("button", { name: choice, exact: true }).click();
    assert.equal((await request).status(), status);
    if (status === 200) await editor.waitFor({ state: "hidden" });
    if (status === 409) await editor.locator("#form-error").getByText(/Your workspace changed/).waitFor();
  }

  for (const scenario of ["unrelated", "saved", "draft"]) {
    await page.reload();
    await tab.reload();
    const first = await openEditor(page);
    const second = await openEditor(tab);
    await first.getByLabel("Notes").fill("Saved notes " + scenario);
    await first.locator("[name=due]").fill("2026-12-12");
    await second.getByLabel("Subject", { exact: true }).fill("Second subject " + scenario);
    if (scenario !== "unrelated") await second.getByLabel("Notes").fill("Draft notes " + scenario);
    await saveEditor(page, first, 200);
    await saveEditor(tab, second, 409);
    if (scenario === "unrelated") {
      await saveEditor(tab, second, 200);
    } else {
      await second.getByRole("button", { name: "Save changes", exact: true }).click();
      const review = second.getByRole("region", { name: "Conflicting assignment changes" });
      await review.getByText("Saved value · Saved notes " + scenario, { exact: true }).waitFor();
      await review.getByText("Your draft · Draft notes " + scenario, { exact: true }).waitFor();
      await tab.waitForFunction(() => document.activeElement?.id === "assignment-conflict-title");
      assert.deepEqual(await second.locator(".form-actions:visible button").allTextContents(),
        ["Keep saved values and save", "Use my values and save"]);
      assert.equal((await get(harness)).state.tasks[0].notes, "Saved notes " + scenario);
      await saveEditor(tab, second, 200, scenario === "saved" ? "Keep saved values and save" : "Use my values and save");
    }
    const updated = (await get(harness)).state.tasks[0];
    assert.equal(updated.notes, (scenario === "draft" ? "Draft" : "Saved") + " notes " + scenario);
    assert.equal(updated.subject, "Second subject " + scenario);
    assert.equal(updated.due, "2026-12-12");
    assert.deepEqual(updated.steps, task.steps);
  }
  await tab.close();
  console.log("PASS: assignment retry preserves unrelated fields and dates, and same-field conflicts require an explicit choice.");

  await page.goto(origin + "/focus");
  await page.locator("[data-custom-toggle]").click();
  await page.locator("#custom-focus-minutes").fill("1");
  await page.getByRole("button", { name: "Set duration" }).click();
  let completionAttempts = 0;
  const temporaryFailure = async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    completionAttempts++;
    if (completionAttempts === 3) assert.equal((await route.fetch()).status(), 200);
    if (completionAttempts <= 3) return route.fulfill({ status: 503, json: { error: "Temporary focus save failure." } });
    await route.continue();
  };
  await page.route(/\/api\?date=/, temporaryFailure);
  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  await page.clock.setFixedTime(new Date(date.getTime() + 61_000));
  const retry = page.getByRole("button", { name: "Retry saving session", exact: true });
  await retry.waitFor();
  await page.locator("#focus-save-error").waitFor();
  assert.equal(await retry.getAttribute("aria-describedby"), "focus-save-error");
  assert(!(await page.locator("#load-error").isVisible()));
  assert.equal(completionAttempts, 1);
  assert.equal((await get(harness)).state.sessions.length, 0);
  await page.reload();
  await retry.waitFor();
  assert.equal(await page.locator("#timer-display").textContent(), "00:00");
  assert(await page.getByRole("button", { name: "Reset focus timer" }).isDisabled());
  assert.equal(completionAttempts, 1);

  await login(harness, legacyEmail, legacyPassword);
  const otherSessions = (await get(harness)).state.sessions;
  await page.goto(origin + "/focus");
  await page.getByRole("button", { name: "Start focus", exact: true }).waitFor();
  assert.equal(await page.locator("#timer-display").textContent(), "25:00");
  assert.equal(await retry.count(), 0);
  assert.deepEqual((await get(harness)).state.sessions, otherSessions);
  assert.equal(completionAttempts, 1);

  await login(harness, otherEmail, otherPassword);
  await page.goto(origin + "/focus");
  await retry.click();
  await retry.waitFor();
  assert.equal(completionAttempts, 2);
  assert.equal((await get(harness)).state.sessions.length, 0);
  await retry.evaluate((button) => { button.click(); button.click(); });
  await retry.waitFor();
  assert.equal(completionAttempts, 3);
  const acknowledgedByServer = (await get(harness)).state.sessions;
  assert.equal(acknowledgedByServer.length, 1);
  assert.equal(acknowledgedByServer[0].minutes, 1);
  assert.equal(acknowledgedByServer[0].completedAt, date.getTime() + 60_000);
  await page.reload();
  await retry.click();
  await page.getByText(/Session saved\. Stretch/).waitFor();
  assert.equal(completionAttempts, 3);
  assert.deepEqual((await get(harness)).state.sessions, acknowledgedByServer);
  await page.goto(origin + "/dashboard");
  await page.waitForFunction(() => document.querySelector("#focus-stat").textContent === "1 min");
  await page.unroute(/\/api\?date=/, temporaryFailure);
  console.log("PASS: Focus keeps an unsaved completion across reloads and account switches, and retries a lost acknowledgement without double-counting.");

  const legacySessions = items(31, (i) => ({ ...session(i), minutes: i + 1 }));
  const stamped = (id, minutes, completedAt) => ({ id, date: today, minutes, completedAt });
  const sessions = [...legacySessions, stamped("later", 40, date.getTime() + 1),
    stamped("same-a", 41, date.getTime()), stamped("same-b", 42, date.getTime())];
  const emptyTask = { ...sample("no-steps"), title: "Assignment without checklist", due: today };
  assert.equal((await post(harness, await get(harness), { tasks: [emptyTask], sessions })).status(), 200);
  await page.goto(origin + "/focus");
  const recorded = page.locator("#focus-history li strong");
  await recorded.first().waitFor();
  assert.equal(await recorded.count(), 30);
  assert.deepEqual((await recorded.allTextContents()).slice(0, 5), ["40 min", "42 min", "41 min", "31 min", "30 min"]);
  assert.equal(await recorded.last().textContent(), "5 min");

  await page.goto(origin + "/planner?task=" + emptyTask.id);
  const planner = page.locator("#task-" + emptyTask.id);
  await planner.getByRole("button", { name: "Mark all done" }).click();
  await planner.getByText("Completed", { exact: true }).waitFor();
  assert.equal(await planner.getByRole("progressbar").getAttribute("aria-valuenow"), "100");
  await page.goto(origin + "/deadlines");
  await page.getByRole("button", { name: /^Completed/ }).click();
  const deadline = page.locator(".deadline-card").filter({ hasText: emptyTask.title });
  await deadline.getByText("Completed", { exact: true }).waitFor();
  assert.equal(await deadline.getByRole("progressbar").getAttribute("aria-valuenow"), "100");
  await page.goto(origin + "/calendar");
  const calendar = page.getByRole("progressbar", { name: "Progress for " + emptyTask.title });
  await calendar.waitFor();
  assert.equal(await calendar.getAttribute("aria-valuenow"), "100");

  for (const [localDay, sunday, monday, mondayGroup] of [
    ["2026-12-11", "2026-12-13", "2026-12-14", "Next week"],
    ["2026-12-13", "2026-12-13", "2026-12-14", "Tomorrow"],
    ["2026-01-30", "2026-02-01", "2026-02-02", "Next week"],
    ["2026-12-31", "2027-01-03", "2027-01-04", "Next week"],
  ]) {
    await page.clock.setFixedTime(new Date(localDay + "T04:00:00Z"));
    const tasks = [
      { ...sample("sunday-boundary"), title: "Sunday deadline", due: sunday },
      { ...sample("monday-boundary"), title: "Monday deadline", due: monday },
    ];
    assert.equal((await post(harness, await get(harness), { tasks, sessions: [] })).status(), 200);
    await page.goto(origin + "/dashboard");
    await page.waitForFunction(() => document.querySelector("#active-stat").textContent === "2");
    assert.equal(await page.locator("#due-stat").textContent(), "1 due");
    await page.goto(origin + "/deadlines");
    const mondaySection = page.locator(".deadline-group").filter({ has: page.getByRole("heading", { name: "Monday deadline", exact: true }) });
    await mondaySection.getByRole("heading", { name: new RegExp("^" + mondayGroup) }).waitFor();
  }
  await context.close();
  console.log("PASS: Focus history orders before limiting, checklist-free completion is consistent, and local weeks respect day, month and year boundaries.");
}

async function checkScheduleRecovery({ origin, harness, other }) {
  const { page } = harness;
  const captures = process.env.STUDYTRACK_RECOVERY_SCREENSHOTS;
  if (captures) mkdirSync(captures, { recursive: true });
  const missed = "2026-12-05";
  const monday = "2026-12-07";
  const tuesday = "2026-12-08";
  const first = { ...sample("recovery-outline"), title: "Research methods", due: monday, steps: [
    { id: "outline", title: "Create research outline", date: missed, minutes: 25, done: false },
    { id: "concepts", title: "Review programming concepts", date: missed, minutes: 20, done: false },
    { id: "manual", title: "Manual study date", date: missed, minutes: 10, done: false, scheduleMode: "manual" },
    { id: "complete", title: "Completed research notes", date: missed, minutes: 10, done: true },
  ] };
  const second = { ...sample("recovery-draft"), title: "Writing workshop", due: tuesday, steps: [
    { id: "draft", title: "Write the first draft", date: missed, minutes: 50, done: false },
    { id: "review", title: "Review citations", date: tuesday, minutes: 15, done: false },
  ] };
  const fixed = { ...sample("recovery-fixed"), title: "Daily practice", steps: [
    { id: "practice", title: "Practice problems", date: today, minutes: 15, done: false },
  ] };
  const fixture = { tasks: [second, fixed, first], sessions: [], plannerSort: "due", studyRoutine: {
    Monday: null, Tuesday: null, Wednesday: null, Thursday: null, Friday: null, Saturday: null,
    Sunday: { start: "23:00", end: "01:00" },
  } };
  const approval = { date: today, changes: [
    { taskId: first.id, stepId: "outline", date: today },
    { taskId: first.id, stepId: "concepts", date: today },
    { taskId: second.id, stepId: "draft", date: monday },
  ] };
  const approve = (target, snapshot, recovery = approval) => post(target, snapshot, undefined, {}, { recovery });
  async function seed() {
    assert.equal((await post(harness, await get(harness), { ...fixture, studyRoutine: null })).status(), 200);
    assert.equal((await post(harness, await get(harness), fixture)).status(), 200);
  }
  await seed();
  await page.goto(origin + "/planner");
  const panel = page.getByRole("region", { name: "Let's get back on track." });
  const reviewButton = panel.getByRole("button", { name: "Review suggested schedule" });
  const dialog = page.getByRole("dialog", { name: "Review your new schedule" });
  const apply = dialog.getByRole("button", { name: "Apply suggested schedule" });
  await panel.getByText("3 missed study steps · 95 min · 2 assignments").waitFor();
  const baseline = await get(harness);
  assert.deepEqual(baseline.state, fixture);
  await panel.getByRole("button", { name: "Keep schedule and dismiss" }).click();
  await panel.waitFor({ state: "hidden" });
  await page.reload();
  await page.getByRole("button", { name: "Edit routine", exact: true }).waitFor();
  assert.equal(await panel.count(), 0);
  assert.equal((await get(harness)).revision, baseline.revision);

  const revised = { ...fixture, tasks: [{ ...second, notes: "Draft due this week" }, fixed, first] };
  assert.equal((await post(harness, baseline, revised)).status(), 200);
  await page.reload();
  const current = await get(harness);
  const desktop = page.viewportSize();
  for (const [width, height] of [[1440, 900], [390, 700], [320, 550]]) {
    await page.setViewportSize({ width, height });
    await panel.getByText("45 min", { exact: true }).waitFor();
    await panel.getByText("50 min", { exact: true }).waitFor();
    await panel.getByText(/fit within preferred hours/).waitFor();
    await panel.scrollIntoViewIfNeeded();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (captures) await page.screenshot({ path: join(captures, `recovery-${width}.png`), animations: "disabled" });
    await reviewButton.click();
    await dialog.getByText("Research methods", { exact: true }).waitFor();
    await dialog.getByText("Writing workshop", { exact: true }).waitFor();
    await dialog.getByText("3 proposed date changes").waitFor();
    assert.deepEqual(await dialog.locator("del time").evaluateAll((times) => times.map((time) => time.dateTime)), [missed, missed, missed]);
    assert.deepEqual(await dialog.locator(".recovery-change-dates > time").evaluateAll((times) => times.map((time) => time.dateTime)), [today, today, monday]);
    const box = await dialog.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height);
    assert(await apply.evaluate((button) => button.getBoundingClientRect().bottom <= innerHeight));
    assert(await dialog.locator(".recovery-review-body").evaluate((element) => element.scrollWidth <= element.clientWidth));
    if (captures) await page.screenshot({ path: join(captures, `recovery-review-${width}.png`), animations: "disabled" });
    assert.deepEqual((await get(harness)).state, revised);
    assert.equal((await get(harness)).revision, current.revision);
    assert(await dialog.getByRole("button", { name: "Dismiss suggestion", exact: true }).evaluate((button) => button.getBoundingClientRect().bottom <= innerHeight));
    if (width === 320) {
      await dialog.getByRole("button", { name: "Dismiss suggestion", exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.id === "notification-toggle");
    } else {
      // Reload discards the open preview and leaves the saved revision available for review.
      await page.reload();
    }
    await dialog.waitFor({ state: "hidden" });
  }
  await panel.waitFor({ state: "hidden" });
  assert.equal((await get(harness)).revision, current.revision);
  await page.setViewportSize(desktop);

  const modified = structuredClone(revised);
  modified.tasks[0].steps[0].minutes = 55;
  assert.equal((await post(harness, current, modified)).status(), 200);
  await page.reload();
  await reviewButton.click();
  const changed = await get(harness);
  const noCapacity = { ...modified, studyRoutine: { ...fixture.studyRoutine, Sunday: null }, tasks: [
    { ...modified.tasks[0], due: missed }, fixed, first,
  ] };
  // The future review step can stay saved while the assignment moves past due.
  assert.equal((await post(harness, changed, noCapacity)).status(), 200);
  await apply.click();
  await dialog.getByRole("alert").getByText(/workspace changed/).waitFor();
  assert(await apply.isDisabled());
  assert.deepEqual((await get(harness)).state, noCapacity);
  await dialog.getByRole("button", { name: "Dismiss suggestion", exact: true }).click();
  await panel.getByText(/exceeds preferred study time/).waitFor();
  await panel.getByText(/assignment is already overdue/).waitFor();
  if (captures) await page.screenshot({ path: join(captures, "recovery-warnings.png"), animations: "disabled" });

  const overloaded = await get(harness);
  const restored = { ...revised, tasks: [{ ...revised.tasks[0], notes: "Ready for another review" }, fixed, first] };
  assert.equal((await post(harness, overloaded, restored)).status(), 200);
  await page.reload();
  const beforeApply = await get(harness);
  assert.equal((await approve(harness, beforeApply, { ...approval, date: missed })).status(), 409);
  const tampered = structuredClone(approval);
  tampered.changes[0].stepId = "manual";
  assert.equal((await approve(harness, beforeApply, tampered)).status(), 409);
  assert.deepEqual((await get(harness)).state, restored);
  await reviewButton.click();
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  await panel.waitFor({ state: "hidden" });
  const saved = await get(harness);
  assert.deepEqual(saved.state.tasks[0].steps, [{ ...second.steps[0], date: monday }, second.steps[1]]);
  assert.deepEqual(saved.state.tasks[1], fixed);
  assert.deepEqual(saved.state.tasks[2].steps, [
    { ...first.steps[0], date: today }, { ...first.steps[1], date: today }, ...first.steps.slice(2),
  ]);
  assert.deepEqual(saved.state.studyRoutine, fixture.studyRoutine);

  await seed();
  const raceRevision = await get(harness);
  const isolated = await get(other);
  assert.equal((await approve(other, { ...raceRevision, csrf: isolated.csrf })).status(), 409);
  assert.equal((await approve(other, isolated)).status(), 409);
  assert.deepEqual((await get(other)).state, isolated.state);
  const race = await Promise.all([approve(harness, raceRevision), approve(harness, raceRevision)]);
  assert.deepEqual(race.map((response) => response.status()).sort(), [200, 409]);
  assert.deepEqual((await get(harness)).state.tasks.map(({ steps }) => steps), saved.state.tasks.map(({ steps }) => steps));
  console.log("PASS: recovery previews are read-only, dismissal is remembered, capacity and overdue status are shown, and approvals are atomic, isolated, and revision checked.");
  await checkRemindersAndPriority({ origin, harness, other });
}

async function checkRemindersAndPriority({ origin, harness, other }) {
  const { page } = harness;
  const captures = process.env.STUDYTRACK_REMINDER_SCREENSHOTS;
  if (captures) mkdirSync(captures, { recursive: true });
  const makeStep = (id, date, minutes, done = false) => ({ id, title: id, date, minutes, done });
  const fixture = {
    tasks: [
      { ...sample("lab"), title: "Lab report", due: "2026-12-05" },
      { ...sample("quiz"), title: "Calculus quiz", due: today, priority: "Low", steps: [
        makeStep("Practice problems", today, 25), makeStep("Review formulas", "2026-12-05", 30),
        makeStep("Read chapter", "2026-12-04", 60, true),
      ] },
      { ...sample("history"), title: "History notes", due: "2026-12-20", steps: [makeStep("Summarize sources", today, 35)] },
      { ...sample("outline"), title: "Presentation outline", due: "2026-12-22", steps: [makeStep("Outline slides", "2026-12-04", 40)] },
      { ...sample("reading"), title: "Economics reading", due: "2026-12-08" },
      { ...sample("completed"), title: "Completed worksheet", due: today, completedWithoutSteps: true },
    ],
    sessions: [], studyRoutine: null, plannerSort: "due",
  };
  assert.equal((await post(harness, await get(harness), fixture)).status(), 200);
  const bell = page.getByRole("button", { name: "Notifications" });
  const panel = page.getByRole("dialog", { name: "Study reminders" });
  const preferences = page.getByRole("region", { name: "Notification preferences" });
  const stepsToday = preferences.getByRole("checkbox", { name: "Study steps scheduled today" });
  const sort = page.getByRole("combobox", { name: "Sort assignments" });
  const quiz = page.locator("#task-task-quiz");
  const desktop = page.viewportSize();
  for (const [width, height] of [[1440, 900], [390, 760], [320, 630]]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/dashboard");
    await bell.click();
    await panel.getByText("5 assignment reminders").waitFor();
    const quizReminder = panel.getByRole("link", { name: /Calculus quiz/ });
    assert.equal(await quizReminder.count(), 1);
    await quizReminder.getByText("Due today · 2 steps left · 55 min").waitFor();
    await quizReminder.getByText("1 step today · 25 min").waitFor();
    await quizReminder.getByText("1 missed step · 30 min").waitFor();
    for (const label of ["Overdue assignments", "Assignments due today", "Study steps scheduled today", "Missed study steps", "Upcoming deadlines"]) {
      await panel.getByRole("heading", { name: label, exact: true }).waitFor();
    }
    assert.equal(await panel.getByText("Completed worksheet", { exact: true }).count(), 0);
    const box = await panel.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height);
    if (captures) await page.screenshot({ path: join(captures, `reminders-${width}.png`), animations: "disabled" });
    await panel.getByRole("link", { name: "Notification preferences" }).click();
    await page.waitForURL("**/profile#notification-preferences");
    await stepsToday.waitFor();
    assert(await stepsToday.isChecked());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await preferences.scrollIntoViewIfNeeded();
    if (captures) await page.screenshot({ path: join(captures, `preferences-${width}.png`), animations: "disabled" });
  }
  await page.setViewportSize(desktop);
  await stepsToday.uncheck();
  await preferences.getByRole("button", { name: "Save preferences" }).click();
  await preferences.getByRole("status").getByText("Notification preferences saved.").waitFor();
  const savedPreferences = await get(harness);
  assert.equal(savedPreferences.state.reminderPreferences.stepsToday, false);
  assert.deepEqual(savedPreferences.state.tasks, fixture.tasks);
  await page.reload();
  await stepsToday.waitFor();
  assert.equal(await stepsToday.isChecked(), false);

  await page.goto(origin + "/planner");
  await page.getByRole("button", { name: "Keep schedule and dismiss" }).click();
  await page.getByRole("region", { name: "Let's get back on track." }).waitFor({ state: "hidden" });
  await page.goto(origin + "/dashboard");
  await bell.click();
  await panel.getByText("4 assignment reminders").waitFor();
  assert.equal(await panel.getByText("History notes", { exact: true }).count(), 0);
  assert.equal(await panel.getByText("1 step today · 25 min").count(), 0);
  await panel.getByRole("link", { name: "Open schedule recovery" }).click();
  await page.waitForURL("**/planner?recovery=review#study-recovery-heading");
  await page.getByRole("region", { name: "Let's get back on track." }).waitFor();
  assert.equal((await get(harness)).revision, savedPreferences.revision);
  await page.getByRole("button", { name: "Keep schedule and dismiss" }).click();

  await quiz.getByRole("button", { name: "Actions for Calculus quiz" }).click();
  await page.getByRole("menuitem", { name: "Edit priority", exact: true }).click();
  const editor = page.locator("#task-dialog");
  const priority = editor.getByRole("combobox", { name: "Priority", exact: true });
  await priority.waitFor();
  assert(await priority.evaluate((element) => document.activeElement === element));
  if (captures) await page.screenshot({ path: join(captures, "edit-priority.png"), animations: "disabled" });
  await priority.click();
  await page.getByRole("option", { name: "High", exact: true }).click();
  await editor.locator("#save-task").click();
  await editor.waitFor({ state: "hidden" });
  await quiz.getByText("High priority", { exact: true }).waitFor();
  assert.deepEqual((await get(harness)).state.tasks[1], { ...fixture.tasks[1], priority: "High" });
  await sort.click();
  await page.getByRole("option", { name: "Priority", exact: true }).click();
  await sort.getByText("Priority", { exact: true }).waitFor();
  await page.reload();
  await sort.getByText("Priority", { exact: true }).waitFor();
  await page.locator(".assignment-card").first().getByRole("heading", { name: "Calculus quiz" }).waitFor();
  assert.equal((await get(harness)).state.plannerSort, "priority");

  const expectedColor = await quiz.locator(".study-priority").evaluate((element) => getComputedStyle(element).color);
  for (const [width, height] of [[1440, 900], [390, 760], [320, 630]]) {
    await page.setViewportSize({ width, height });
    for (const [path, locator] of [
      ["/dashboard", ".dashboard-v1-deadline"], ["/deadlines", ".deadline-card"], ["/calendar", ".study-calendar-assignments > li"],
    ]) {
      await page.goto(origin + path);
      const label = page.locator(locator).filter({ hasText: "Calculus quiz" }).locator(".study-priority").filter({ hasText: "High priority" });
      await label.waitFor();
      assert.equal(await label.evaluate((element) => getComputedStyle(element).color), expectedColor);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (path === "/deadlines") {
        assert.deepEqual(await page.locator(".deadline-card-details h3").allTextContents(),
          ["Calculus quiz", "Economics reading", "History notes", "Presentation outline"]);
      }
      if (captures) {
        await label.scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(captures, `${path.slice(1)}-priority-${width}.png`), animations: "disabled" });
      }
    }
  }

  await page.setViewportSize(desktop);
  await page.goto(origin + "/planner");
  const recovered = page.getByRole("region", { name: "Let's get back on track." });
  await recovered.getByRole("button", { name: "Keep schedule and dismiss" }).click();
  for (const [width, height] of [[1440, 900], [390, 760], [320, 630]]) {
    await page.setViewportSize({ width, height });
    await sort.getByText("Priority", { exact: true }).waitFor();
    await quiz.getByText("High priority", { exact: true }).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await quiz.locator(".study-priority").scrollIntoViewIfNeeded();
    if (captures) await page.screenshot({ path: join(captures, `priority-${width}.png`), animations: "disabled" });
  }
  await page.setViewportSize(desktop);
  const expand = quiz.getByRole("button", { name: "Expand Calculus quiz" });
  if (await expand.count()) await expand.click();
  await quiz.getByRole("checkbox", { name: "Complete Practice problems" }).click();
  await quiz.getByRole("checkbox", { name: "Reopen Practice problems" }).waitFor();
  await quiz.getByRole("checkbox", { name: "Complete Review formulas" }).click();
  await quiz.waitFor({ state: "hidden" });
  await bell.click();
  await panel.getByText("3 assignment reminders").waitFor();
  assert.equal(await panel.getByRole("link", { name: /Calculus quiz/ }).count(), 0);
  await page.keyboard.press("Escape");

  const beforeRace = await get(harness);
  const ownSettings = beforeRace.state.reminderPreferences;
  const reminderSave = (target, snapshot, values) => post(target, snapshot, undefined, {}, { reminderPreferences: values });
  assert.equal((await reminderSave(harness, beforeRace, { overdue: false })).status(), 422);
  const distinctAccount = await get(other);
  assert.equal((await reminderSave(other, { ...beforeRace, csrf: distinctAccount.csrf }, ownSettings)).status(), 409);
  const restricted = await other.context.request.get(origin + "/api?view=reminders&date=" + today);
  assert.equal(restricted.status(), 200);
  assert.equal((await restricted.json()).reminderPreferences, null);
  const results = await Promise.all([
    reminderSave(harness, beforeRace, { ...ownSettings, overdue: false }),
    reminderSave(harness, beforeRace, { ...ownSettings, upcoming: false }),
  ]);
  assert.deepEqual(results.map((response) => response.status()).sort(), [200, 409]);
  const afterRace = await get(harness);
  assert.equal(afterRace.state.plannerSort, "priority");
  assert.deepEqual(afterRace.state.tasks, beforeRace.state.tasks);
  assert.deepEqual((await get(other)).state, distinctAccount.state);
  console.log("PASS: grouped accurate reminders, saved preferences and sorting, recovery navigation, priority editing and display, responsive views, account isolation, and concurrent settings saves.");
}

async function checkStudyRoutine({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword }) {
  const harness = await openBrowser(origin);
  const { page } = harness;
  const captures = process.env.STUDYTRACK_ROUTINE_SCREENSHOTS;
  if (captures) mkdirSync(captures, { recursive: true });
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  const task = { ...sample("routine"), title: "Environmental science review", steps: [
    { id: "history", title: "Outline the reading", date: "2026-12-04", minutes: 15, done: true },
    { id: "missed", title: "Review notes", date: "2026-12-05", minutes: 25, done: false },
    { id: "manual", title: "Compare case studies", date: today, minutes: 90, done: false, scheduleMode: "manual" },
    { id: "tables", title: "Summarize the data", date: "2026-12-08", minutes: 50, done: false },
    { id: "long", title: "Write the report", date: "2026-12-09", minutes: 200, done: false },
  ] };
  const other = { ...sample("routine-other"), title: "Statistics project", steps: [
    { id: "busy", title: "Work through the problem set", date: "2026-12-07", minutes: 150, done: false },
  ] };
  const fixture = { tasks: [task, other], sessions: [], plannerSort: "due" };
  const before = await get(harness);
  assert.equal((await post(harness, before, fixture)).status(), 200);
  await page.goto(origin + "/planner");
  const edit = page.getByRole("button", { name: "Edit routine", exact: true });
  const dialog = page.getByRole("dialog", { name: "Your study routine" });
  const save = dialog.getByRole("button", { name: "Save routine" });
  const panel = page.getByRole("region", { name: "Your study routine" });
  await panel.getByText("Set preferred hours for automatic planning.").waitFor();
  assert.equal(await panel.getByRole("list").count(), 0);
  await edit.click();
  await dialog.getByRole("checkbox", { name: "Sunday availability" }).check();
  await dialog.getByLabel("Sunday start time").fill("22:00");
  await dialog.getByLabel("Sunday end time").fill("22:00");
  await save.click();
  await dialog.getByRole("alert").getByText(/different start and end times/).waitFor();
  await dialog.getByLabel("Sunday end time").fill("02:00");
  await dialog.getByText("Ends next day").waitFor();
  await dialog.getByRole("checkbox", { name: "Monday availability" }).check();
  await dialog.getByLabel("Monday start time").fill("01:00");
  await dialog.getByLabel("Monday end time").fill("03:00");
  await dialog.getByRole("checkbox", { name: "Wednesday availability" }).check();
  await dialog.locator(".routine-metrics").getByText("6 hr", { exact: true }).waitFor();
  assert.deepEqual((await get(harness)).state, fixture);
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.textContent.trim() === "Edit routine");
  const stored = await get(harness);
  assert.deepEqual(stored.state.tasks, fixture.tasks);
  assert.deepEqual(stored.state.studyRoutine.Monday, { start: "01:00", end: "03:00" });
  assert.deepEqual(stored.state.studyRoutine.Sunday, { start: "22:00", end: "02:00" });
  assert.equal(stored.state.studyRoutine.Tuesday, null);

  const invalid = structuredClone(stored.state);
  invalid.studyRoutine.Monday.end = "24:00";
  assert.equal((await post(harness, stored, invalid)).status(), 422);
  const invalidDate = structuredClone(stored.state);
  invalidDate.tasks[0].steps[1].date = "2026-12-11";
  assert.equal((await post(harness, stored, invalidDate)).status(), 422);
  invalidDate.tasks[0].steps[1].date = "2026-12-04";
  assert.equal((await post(harness, stored, invalidDate)).status(), 422);
  assert.equal((await post(harness, stored, fixture)).status(), 200);
  assert.deepEqual((await get(harness)).state, stored.state);
  await page.reload();

  const card = page.locator("#task-task-routine");
  const desktop = page.viewportSize();
  for (const [width, height] of [[1440, 900], [390, 844], [320, 740]]) {
    await page.setViewportSize({ width, height });
    await panel.getByText("6 hr available per week").waitFor();
    assert.equal(await panel.getByRole("list", { name: "Preferred availability by weekday" }).getByRole("listitem").count(), 7);
    await panel.getByText("Monday, enabled, 3 hr", { exact: true }).waitFor();
    await panel.getByText("Tuesday, rest day", { exact: true }).waitFor();
    await card.getByText(/longest available study day/).waitFor();
    await card.getByText("Dec 8 · 50 min scheduled / 0 min preferred · 50 min over").waitFor();
    await card.getByText("Dec 9 · 200 min scheduled / 60 min preferred · 140 min over").waitFor();
    await card.getByText("Write the report · 200 min estimated / 180 min available").waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (captures) await page.screenshot({ path: join(captures, `planner-${width}.png`), animations: "disabled" });
    if (captures && width === 390) {
      await card.locator(".routine-conflict").scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(captures, "capacity-390.png"), animations: "disabled" });
    }
    await edit.click();
    const box = await dialog.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height);
    if (width === 1440) assert(box.width >= 680 && box.width <= 720);
    const overflowing = await dialog.evaluate((element) => [...element.querySelectorAll("fieldset, .routine-times")]
      .filter((item) => item.scrollWidth > item.clientWidth)
      .map((item) => [item.className, item.scrollWidth, item.clientWidth]));
    assert.deepEqual(overflowing, [], `Routine editor horizontal overflow at ${width}px`);
    assert(await save.evaluate((button) => button.getBoundingClientRect().bottom <= innerHeight));
    await page.keyboard.press("Tab");
    assert(await dialog.evaluate((element) => element.contains(document.activeElement)));
    if (captures) await page.screenshot({ path: join(captures, `routine-${width}.png`), animations: "disabled" });
    await dialog.getByLabel("Sunday end time").scrollIntoViewIfNeeded();
    if (captures && width === 320) await page.screenshot({ path: join(captures, "routine-320-overnight.png"), animations: "disabled" });
    await dialog.getByRole("checkbox", { name: "Sunday availability" }).uncheck();
    if (width === 390) await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    else await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.textContent.trim() === "Edit routine");
  }
  assert.deepEqual((await get(harness)).state, stored.state);
  for (const [width, height] of [[1440, 768], [390, 600], [320, 530]]) {
    await page.setViewportSize({ width, height });
    await edit.click();
    const weekdays = dialog.getByRole("checkbox", { name: /day availability$/ });
    assert.equal(await weekdays.count(), 7);
    for (const day of await weekdays.all()) await day.check();
    await dialog.getByLabel("Tuesday end time").fill("19:37");
    await dialog.getByText("7/7", { exact: true }).waitFor();
    await dialog.locator(".routine-metrics").getByText("10 hr 37 min", { exact: true }).waitFor();
    const body = dialog.locator(".routine-editor-body");
    const bodyScrolls = await body.evaluate((element) => element.scrollHeight > element.clientHeight);
    assert.equal(bodyScrolls, width < 1440);
    for (const button of [save, dialog.getByRole("button", { name: "Cancel", exact: true })]) {
      assert(await button.evaluate((element) => element.getBoundingClientRect().bottom <= innerHeight));
    }
    await body.evaluate((element) => { element.scrollTop = 0; });
    if (captures) await page.screenshot({ path: join(captures, `routine-all-days-${width}.png`), animations: "disabled" });
    await dialog.getByLabel("Sunday end time").scrollIntoViewIfNeeded();
    if (captures && width === 320) {
      await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      await page.screenshot({ path: join(captures, "routine-all-days-320-scrolled.png"), animations: "disabled" });
    }
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
  }
  assert.deepEqual((await get(harness)).state, stored.state);
  await page.setViewportSize(desktop);

  await card.getByRole("button", { name: `Collapse ${task.title}` }).click();
  await card.getByRole("button", { name: "Edit schedule", exact: true }).click();
  const editDates = card.locator('[aria-label="Edit step dates"]');
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Edit step dates");
  await editDates.waitFor();
  await card.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.textContent.trim() === "Edit schedule");
  await card.getByRole("button", { name: "Actions for Environmental science review" }).click();
  await page.getByRole("menuitem", { name: "Edit assignment", exact: true }).click();
  await page.locator("#task-form [name=due]").fill("2026-12-09");
  await page.locator("#save-task").click();
  await page.locator("#task-dialog").waitFor({ state: "hidden" });
  const deadlineEdit = await get(harness);
  assert.deepEqual(deadlineEdit.state.tasks[0].steps.slice(0, 3), task.steps.slice(0, 3));
  assert.equal(deadlineEdit.state.tasks[0].steps[3].date, "2026-12-09");
  assert.deepEqual(deadlineEdit.state.tasks[1], other);
  await card.locator("[data-schedule]").click();
  await page.locator("#toast").getByText("Remaining steps rescheduled.").waitFor();
  const rebuilt = await get(harness);
  assert.deepEqual(rebuilt.state.tasks[0].steps.map(({ date }) => date), ["2026-12-04", today, today, "2026-12-09", "2026-12-09"]);
  assert.deepEqual(rebuilt.state.tasks[0].steps[0], task.steps[0]);
  assert.deepEqual(rebuilt.state.tasks[0].steps[2], task.steps[2]);
  assert.deepEqual(rebuilt.state.tasks[1], other);
  await card.getByRole("button", { name: "Edit checklist", exact: true }).click();
  const checklist = page.getByRole("dialog", { name: task.title });
  await checklist.getByRole("spinbutton", { name: "Step 5 estimated minutes" }).fill("25");
  await checklist.getByRole("button", { name: "Save checklist" }).click();
  await card.getByText(/longest available study day/).waitFor({ state: "hidden" });
  assert.deepEqual((await get(harness)).state.tasks[0].steps.map(({ date }) => date), rebuilt.state.tasks[0].steps.map(({ date }) => date));
  await card.getByText("Dec 9 · 75 min scheduled / 60 min preferred · 15 min over").waitFor();
  await card.getByRole("checkbox", { name: "Complete Write the report" }).click();
  await card.getByText("Over preferred capacity").waitFor({ state: "hidden" });

  await page.locator(".page-heading [data-new-task]").click();
  const form = page.locator("#task-form");
  await form.locator("[name=title]").fill("Ecology homework");
  await form.locator("[name=subject]").fill("Science");
  await form.getByRole("combobox", { name: "Assignment type" }).click();
  await page.getByRole("option", { name: "Homework", exact: true }).click();
  await form.locator("[name=due]").fill("2026-12-14");
  await form.locator("#save-task").click();
  const created = page.locator(".assignment-card").filter({ hasText: "Ecology homework" });
  await created.waitFor();
  const afterCreate = await get(harness);
  const createdTask = afterCreate.state.tasks[0];
  assert.equal(createdTask.title, "Ecology homework");
  assert.deepEqual(createdTask.steps.map(({ date }) => date), ["2026-12-07", "2026-12-13", "2026-12-13", "2026-12-13"]);
  await created.getByRole("button", { name: "Expand Ecology homework" }).click();
  await created.getByRole("button", { name: "Add step", exact: true }).click();
  const add = created.locator(".add-step-form");
  await add.getByRole("textbox").fill("Proofread");
  await add.getByRole("textbox").press("Enter");
  await created.getByText("Proofread", { exact: true }).waitFor();
  const afterAdd = await get(harness);
  assert.deepEqual(afterAdd.state.tasks[0].steps.slice(0, -1), createdTask.steps);
  assert.equal(afterAdd.state.tasks[0].steps.at(-1).date, "2026-12-13");

  await page.goto(origin + "/profile");
  await page.getByRole("link", { name: "Edit study routine" }).click();
  await dialog.getByLabel("Sunday end time").waitFor();
  assert.equal(await dialog.getByLabel("Sunday end time").inputValue(), "02:00");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.reload();
  await dialog.locator(".routine-metrics").getByText("6 hr", { exact: true }).waitFor();
  await harness.context.close();

  const again = await openBrowser(origin);
  await stableWorkspace(again, login, otherEmail, otherPassword);
  const current = await get(again);
  assert.deepEqual(current.state, afterAdd.state);
  const results = await Promise.all([
    post(again, current, { ...current.state, studyRoutine: { ...current.state.studyRoutine, Monday: null } }),
    post(again, current, { ...current.state, studyRoutine: { ...current.state.studyRoutine, Sunday: null } }),
  ]);
  assert.deepEqual(results.map((response) => response.status()).sort(), [200, 409]);
  assert.deepEqual((await get(again)).state.tasks, current.state.tasks);
  await again.page.goto(origin + "/planner");
  await again.page.getByRole("button", { name: "Edit routine", exact: true }).click();
  const disableDialog = again.page.getByRole("dialog", { name: "Your study routine" });
  await disableDialog.getByRole("checkbox", { name: "Use a personalized weekly routine" }).uncheck();
  await disableDialog.getByText("New plans will use default scheduling.").waitFor();
  assert.equal(await disableDialog.getByRole("checkbox").count(), 1);
  if (captures) await again.page.screenshot({ path: join(captures, "routine-disabled.png"), animations: "disabled" });
  await disableDialog.getByRole("button", { name: "Save routine" }).click();
  await disableDialog.waitFor({ state: "hidden" });
  const cleared = await get(again);
  assert.equal(cleared.state.studyRoutine, null);
  assert.deepEqual(cleared.state.tasks, current.state.tasks);
  const unrelated = await openBrowser(origin);
  await stableWorkspace(unrelated, login, legacyEmail, legacyPassword);
  const separate = await get(unrelated);
  assert.equal(separate.state.studyRoutine, undefined);
  assert.equal((await post(unrelated, { ...current, csrf: separate.csrf }, current.state)).status(), 409);
  assert.deepEqual((await get(unrelated)).state, separate.state);
  console.log("PASS: routine editing, responsive layout, capacity and conflict updates, rebuilding, creation and adding, preference persistence, concurrent saves, and isolation.");
  try {
    // Reuse authenticated fixtures within the suite's login rate limit.
    await checkScheduleRecovery({ origin, harness: again, other: unrelated });
  } finally {
    await again.context.close();
    await unrelated.context.close();
  }
}

async function checkStepScheduling({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword }) {
  const harness = await openBrowser(origin);
  const { page } = harness;
  const captures = process.env.STUDYTRACK_SCHEDULE_SCREENSHOTS;
  if (captures) mkdirSync(captures, { recursive: true });
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  const task = { ...sample("schedule"), title: "Presentation study plan", steps: [
    { id: "history", title: "Outline the presentation", date: "2026-12-04", minutes: 15, done: true },
    { id: "practice", title: "Practice the delivery", date: "2026-12-05", minutes: 25, done: false },
    { id: "slides", title: "Create the slides", date: "2026-12-08", minutes: 45, done: false },
  ] };
  assert.equal((await post(harness, await get(harness), { tasks: [task], sessions: [] })).status(), 200);
  const initial = await get(harness);
  const attempt = async (edit) => {
    const state = structuredClone(initial.state);
    edit(state.tasks[0]);
    return (await post(harness, initial, state)).status();
  };
  assert.equal(await attempt((item) => { item.steps[1].date = "2026-02-30"; }), 422);
  assert.equal(await attempt((item) => { item.steps[0].date = today; }), 422);
  assert.equal(await attempt((item) => { Object.assign(item.steps[1], { scheduleMode: "manual", date: "2026-12-11" }); }), 422);
  await page.goto(origin + "/planner");
  const card = page.locator("#task-" + task.id);
  const editSchedule = card.getByRole("button", { name: "Edit schedule" });
  const saveSchedule = card.getByRole("button", { name: "Save schedule" });
  const practiceDate = card.getByRole("button", { name: /Change date for Practice the delivery/ });
  async function changeDeadline(date) {
    await card.getByRole("button", { name: "Actions for Presentation study plan" }).click();
    await page.getByRole("menuitem", { name: "Edit assignment" }).click();
    await page.locator("#task-form [name=due]").fill(date);
    await page.locator("#save-task").click();
  }
  await card.getByText("Missed Dec 5").waitFor();
  await changeDeadline("2026-12-11");
  await page.locator("#task-dialog").waitFor({ state: "hidden" });
  await changeDeadline("2026-12-10");
  await page.locator("#task-dialog").waitFor({ state: "hidden" });
  const baseline = await get(harness);
  assert.deepEqual(baseline.state.tasks[0].steps.slice(0, 2), task.steps.slice(0, 2));
  await editSchedule.click();
  await practiceDate.click();
  const picker = page.getByRole("dialog", { name: "Schedule Practice the delivery" });
  await picker.getByRole("button", { name: /Wednesday, December 9/ }).click();
  assert.deepEqual((await get(harness)).state, baseline.state);
  await card.locator(".planner-expand").click();
  await card.locator(".planner-expand").click();
  await card.getByRole("button", { name: "Use automatic date for Practice the delivery" }).waitFor();
  await card.getByRole("button", { name: "Cancel", exact: true }).click();
  await card.getByText("Missed Dec 5").waitFor();
  await editSchedule.click();
  await practiceDate.click();
  assert(await picker.getByRole("button", { name: /Friday, December 11/ }).isDisabled());
  await picker.getByRole("button", { name: /Wednesday, December 9/ }).click();
  await saveSchedule.click();
  await editSchedule.waitFor();
  const manual = await get(harness);
  assert.equal(manual.state.tasks[0].steps[1].date, "2026-12-09");
  assert.equal(manual.state.tasks[0].steps[1].scheduleMode, "manual");
  assert.equal((await post(harness, initial, initial.state)).status(), 409);

  await changeDeadline("2026-12-08");
  await page.locator("#form-error").getByText(/scheduled after the assignment deadline/).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#task-dialog").waitFor({ state: "hidden" });
  assert.deepEqual((await get(harness)).state, manual.state);
  await card.getByRole("button", { name: "Edit checklist" }).click();
  const checklist = page.getByRole("dialog", { name: task.title });
  await checklist.getByRole("spinbutton", { name: "Step 2 estimated minutes" }).fill("30");
  await checklist.getByRole("button", { name: "Save checklist" }).click();
  await checklist.waitFor({ state: "hidden" });
  const afterChecklist = await get(harness);
  assert.deepEqual(afterChecklist.state.tasks[0].steps[1], { ...manual.state.tasks[0].steps[1], minutes: 30 });
  await card.locator("[data-schedule]").click();
  await page.locator("#toast").getByText("Remaining steps rescheduled.").waitFor();
  const rebuilt = await get(harness);
  assert.deepEqual(rebuilt.state.tasks[0].steps.slice(0, 2), afterChecklist.state.tasks[0].steps.slice(0, 2));
  assert.equal(rebuilt.state.tasks[0].steps[2].date, today);

  await page.goto(origin + "/dashboard");
  await page.locator('#next-steps time[datetime="2026-12-09"]').waitFor();
  await page.goto(origin + "/deadlines");
  await page.locator('.deadline-next time[datetime="2026-12-09"]').waitFor();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 840 });
    await page.goto(origin + "/calendar");
    if (width === 1440) await page.getByRole("button", { name: /^Wednesday, December 9, 2026, 0 due/ }).click();
    await page.getByRole("link", { name: "Practice the delivery", exact: true }).waitFor();
    assert.equal(await page.getByRole("link", { name: "Outline the presentation", exact: true }).count(), 0);
    if (captures) await page.screenshot({ path: join(captures, `study-calendar-${width}.png`), animations: "disabled" });
    await page.getByRole("link", { name: "Practice the delivery", exact: true }).click();
    await editSchedule.click();
    await practiceDate.waitFor();
    assert.equal(await card.getByRole("button", { name: /Change date for Outline/ }).count(), 0);
    assert(await card.evaluate((element) => element.scrollWidth <= element.clientWidth + 1));
    if (captures) {
      await saveSchedule.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(captures, `study-schedule-${width}.png`), animations: "disabled" });
    }
    await practiceDate.click();
    await picker.getByRole("button", { name: /Wednesday, December 9/ }).waitFor();
    const bounds = await picker.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
    if (captures && width === 390) await page.screenshot({ path: join(captures, "study-date-picker-390.png"), animations: "disabled" });
    await page.keyboard.press("Escape");
    await picker.waitFor({ state: "hidden" });
  }
  await card.getByRole("button", { name: "Use automatic date for Practice the delivery" }).click();
  await saveSchedule.click();
  await editSchedule.waitFor();
  const reset = await get(harness);
  assert.equal(reset.state.tasks[0].steps[1].scheduleMode, "automatic");
  assert.equal(reset.state.tasks[0].steps[1].date, today);
  assert.deepEqual(reset.state.tasks[0].steps[0], task.steps[0]);
  await harness.context.close();
  const again = await openBrowser(origin);
  await stableWorkspace(again, login, otherEmail, otherPassword);
  assert.deepEqual((await get(again)).state, reset.state);
  await again.context.close();
  const other = await openBrowser(origin);
  await stableWorkspace(other, login, legacyEmail, legacyPassword);
  const otherSnapshot = await get(other);
  assert.equal((await post(other, { ...reset, csrf: otherSnapshot.csrf }, reset.state)).status(), 409);
  assert.deepEqual((await get(other)).state, otherSnapshot.state);
  await other.context.close();
  console.log("PASS: manual schedules, reset, deadline conflict, history, Calendar agenda, responsive picker, persistence, and revision isolation.");
}

async function checkChecklistEditing({ origin, openBrowser, login, otherEmail, otherPassword, legacyEmail, legacyPassword }) {
  const harness = await openBrowser(origin);
  const { page } = harness;
  const captures = process.env.STUDYTRACK_CHECKLIST_SCREENSHOTS;
  if (captures) mkdirSync(captures, { recursive: true });
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  const assignment = { ...sample("checklist"), title: "Editable checklist", steps: [
    { id: "done", title: "Read the brief", date: today, minutes: 10, done: true },
    { id: "outline", title: "Outline", date: today, minutes: 20, done: false },
    { id: "draft", title: "Draft", date: "2026-12-08", minutes: 30, done: false },
    { id: "review", title: "Review draft", date: "2026-12-09", minutes: 15, done: false },
  ] };
  const completed = { ...sample("history"), title: "Completed checklist", steps: [assignment.steps[0]] };
  const finalActive = { ...sample("final-active"), title: "Last unfinished step", steps: [assignment.steps[1]] };
  const fixture = { tasks: [assignment, completed, finalActive, ...items(8, sample)], sessions: [] };
  assert.equal((await post(harness, await get(harness), fixture)).status(), 200);
  const original = await get(harness);
  const invalid = (edit) => {
    const draft = structuredClone(original.state);
    edit(draft.tasks);
    return post(harness, original, draft);
  };
  assert.equal((await invalid(([task]) => { task.steps[1].title = " "; })).status(), 422);
  assert.equal((await invalid(([task]) => { task.steps[1].minutes = 241; })).status(), 422);
  assert.equal((await invalid(([task]) => { task.steps.push(task.steps[1]); })).status(), 422);
  assert.equal((await invalid(([task]) => { task.steps.shift(); })).status(), 422);
  assert.equal((await invalid(([, , task]) => { task.steps = []; task.completedWithoutSteps = true; })).status(), 422);
  assert.equal((await invalid(([, task]) => { task.steps.push(assignment.steps[1]); })).status(), 403);

  const card = page.locator("#task-" + assignment.id);
  const editor = page.locator(".checklist-editor[open]");
  const open = async (target) => {
    const expand = target.locator(".planner-expand");
    if (await expand.getAttribute("aria-expanded") === "false") await expand.click();
    await target.getByRole("button", { name: "Edit checklist" }).click();
    await editor.waitFor();
  };

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 740 });
    await page.goto(origin + "/planner");
    await open(card);
    await editor.getByRole("heading", { name: assignment.title }).waitFor();
    await editor.getByText("1 of 4 steps completed").waitFor();
    assert.equal(await editor.getByRole("progressbar").getAttribute("aria-valuenow"), "25");
    assert.equal(await editor.locator("output").textContent(), width === 320 ? "1h 50m" : "1h 15m");
    const body = editor.locator(".checklist-editor-body");
    assert(await body.evaluate((element) => element.scrollWidth <= element.clientWidth));
    if (width === 1440) assert(await body.evaluate((element) => element.scrollHeight <= element.clientHeight));
    if (captures) await page.screenshot({ path: join(captures, `checklist-editor-${width}.png`), animations: "disabled" });
    const bounds = await editor.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width + 1);
    assert(bounds.y + bounds.height <= page.viewportSize().height + 1);
    if (width === 1440) assert(bounds.width >= 680 && bounds.width <= 720);
    assert(await editor.evaluate((element) => element.contains(document.activeElement)));
    if (width !== 390) {
      await editor.getByRole("button", { name: "Add step" }).click();
      assert(await editor.getByRole("textbox", { name: "Step 5 name" }).evaluate((element) => element === document.activeElement));
      assert.equal(await editor.locator("output").textContent(), width === 320 ? "2h 15m" : "1h 40m");
      if (width === 320) {
        await page.setViewportSize({ width, height: 600 });
        for (let index = 0; index < 4; index++) await editor.getByRole("button", { name: "Add step" }).click();
        assert(await body.evaluate((element) => element.scrollHeight > element.clientHeight));
        assert(await editor.getByRole("button", { name: "Save checklist" }).evaluate((element) =>
          element.getBoundingClientRect().bottom <= window.innerHeight));
        await editor.getByRole("button", { name: "Cancel", exact: true }).click();
      } else {
        await page.keyboard.press("Escape");
      }
      await editor.waitFor({ state: "hidden" });
      assert(await card.getByRole("button", { name: "Edit checklist" }).evaluate((element) => element === document.activeElement));
      continue;
    }
    await editor.getByRole("textbox", { name: "Step 2 name" }).fill("Outline evidence");
    await editor.getByRole("spinbutton", { name: "Step 2 estimated minutes" }).fill("45");
    assert.equal(await editor.locator("output").textContent(), "1h 40m");
    await editor.getByRole("button", { name: "Move step 3 up" }).press("Enter");
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Move step 2 up");
    await editor.getByRole("button", { name: "Remove step 4" }).click();
    await editor.getByRole("button", { name: "Remove step 1" }).click();
    await editor.getByRole("button", { name: "Keep step" }).click();
    assert.equal(await editor.locator("output").textContent(), "1h 25m");
    await editor.getByRole("button", { name: "Add step" }).click();
    await editor.getByRole("textbox", { name: "Step 4 name" }).fill("Check citations");
    assert.equal(await editor.locator("output").textContent(), "1h 50m");
    assert.deepEqual((await get(harness)).state.tasks[0], assignment);
    await editor.getByRole("button", { name: "Save checklist" }).click();
    await editor.waitFor({ state: "hidden" });
    await card.getByText("1 of 4 steps · 100 min left", { exact: true }).waitFor();
    assert.equal(await card.getByRole("progressbar").getAttribute("aria-valuenow"), "25");
    const [read, draft, outline, added] = (await get(harness)).state.tasks[0].steps;
    assert.deepEqual([read, draft, outline], [
      assignment.steps[0], assignment.steps[2], { ...assignment.steps[1], title: "Outline evidence", minutes: 45 },
    ]);
    assert.deepEqual(added, { id: added.id, title: "Check citations", minutes: 25, done: false, date: "2026-12-08" });
    assert.equal((await post(harness, original, original.state)).status(), 409);
  }
  await card.getByText("Outline evidence", { exact: true }).waitFor();

  const last = page.locator("#task-" + finalActive.id);
  await open(last);
  await editor.getByRole("button", { name: "Remove step 1" }).click();
  await editor.getByRole("button", { name: "Save checklist" }).click();
  await last.getByText("No study steps yet.").waitFor();
  await page.locator("[data-filter=done]").click();
  const history = page.locator("#task-" + completed.id);
  await open(history);
  assert(await editor.getByRole("button", { name: "Add step" }).isDisabled());
  await editor.getByRole("button", { name: "Remove step 1" }).click();
  await editor.getByRole("button", { name: "Confirm removal" }).click();
  await editor.getByRole("button", { name: "Save checklist" }).click();
  await history.getByText("Assignment completed.").waitFor();
  assert.equal(await history.getByRole("progressbar").getAttribute("aria-valuenow"), "100");
  assert(await history.getByRole("button", { name: "Add step" }).isDisabled());
  assert(await history.getByRole("button", { name: "Reopen assignment" }).isDisabled());
  const saved = await get(harness);
  assert.equal(saved.state.tasks[1].completedWithoutSteps, true);
  assert.equal(saved.state.tasks[2].completedWithoutSteps, false);
  await harness.context.close();

  const again = await openBrowser(origin);
  await stableWorkspace(again, login, otherEmail, otherPassword);
  assert.deepEqual((await get(again)).state, saved.state);
  await again.context.close();
  const other = await openBrowser(origin);
  await stableWorkspace(other, login, legacyEmail, legacyPassword);
  const otherSnapshot = await get(other);
  assert.equal((await post(other, { ...saved, csrf: otherSnapshot.csrf }, saved.state)).status(), 409);
  assert.deepEqual((await get(other)).state, otherSnapshot.state);
  await other.context.close();
  console.log("PASS: checklist editing, completed removal, persistence, quota, isolation, and stale revision at desktop and mobile widths.");
}

async function checkQuotaControls({ origin, openBrowser, login, otherEmail, otherPassword }) {
  const harness = await openBrowser(origin);
  const { page } = harness;
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  const fixture = {
    tasks: items(10, sample),
    sessions: [session(0)],
  };
  fixture.tasks[0].steps = [{ id: "review", title: "Review", date: today, minutes: 25, done: false }];
  assert.equal((await post(harness, await get(harness), fixture)).status(), 200);
  await page.goto(origin + "/planner");
  const button = page.locator(".page-heading [data-new-task]");
  const notice = page.locator("#assignment-quota-notice");
  const card = (id) => page.locator("#task-task-" + id);
  const all = page.locator("[data-filter=all]");
  async function expandCard(id) {
    const trigger = card(id).locator(".planner-expand");
    await trigger.waitFor();
    if (await trigger.getAttribute("aria-expanded") === "false") await trigger.click();
    await card(id).locator(".planner-checklist").waitFor();
  }

  await notice.waitFor();
  assert(await button.isDisabled());
  await all.click();
  await expandCard(0);
  await card(0).getByRole("checkbox", { name: "Complete Review", exact: true }).click();
  await notice.waitFor({ state: "detached" });
  assert(await button.isEnabled());
  assert.equal(await card(0).getByRole("progressbar").getAttribute("aria-valuenow"), "100");
  assert.equal(await page.locator("#nav-task-count").textContent(), "9");
  await page.goto(origin + "/subscription");
  await page.getByText("9 of 10 active assignment slots used", { exact: true }).waitFor();
  await page.goto(origin + "/planner");
  await button.click();
  await page.locator("#task-form [name=title]").fill("Uses the released slot");
  await page.locator("#task-form [name=subject]").fill("Quota");
  await page.locator("#save-task").click();
  await notice.waitFor();
  assert(await button.isDisabled());
  await all.click();
  await expandCard(0);
  assert(await card(0).getByRole("button", { name: "Reopen assignment" }).isDisabled());
  assert(await card(0).getByRole("checkbox", { name: "Reopen Review", exact: true }).isDisabled());
  const remove = async (id) => {
    await card(id).getByRole("button", { name: /Actions for Boundary task/i }).click();
    await page.getByRole("menuitem", { name: "Edit assignment", exact: true }).click();
    await page.locator("#task-dialog").getByRole("button", { name: "Delete assignment", exact: true }).click();
    await page.getByRole("dialog", { name: "Delete assignment?", exact: true })
      .getByRole("button", { name: "Delete assignment", exact: true }).click();
    await card(id).waitFor({ state: "detached" });
  };
  await remove(1);
  await notice.waitFor({ state: "detached" });
  await card(0).getByRole("button", { name: "Reopen assignment" }).click();
  await notice.waitFor();
  await card(0).getByRole("button", { name: "Mark all done" }).click();
  await notice.waitFor({ state: "detached" });
  await remove(0);
  assert.equal(await page.locator("#nav-task-count").textContent(), "9");

  // Legacy records with empty checklists still support completion.
  await expandCard(2);
  await card(2).getByRole("button", { name: "Mark all done" }).click();
  await card(2).getByText("Completed", { exact: true }).waitFor();
  await expandCard(2);
  await card(2).getByRole("button", { name: "Reopen assignment" }).waitFor();
  assert.equal(await page.locator("#nav-task-count").textContent(), "8");
  await page.reload();
  await all.click();
  await expandCard(2);
  await card(2).getByRole("button", { name: "Reopen assignment" }).waitFor();
  assert.equal(await page.locator("#nav-task-count").textContent(), "8");
  await harness.context.close();

  const again = await openBrowser(origin);
  await stableWorkspace(again, login, otherEmail, otherPassword);
  assert.equal(await again.page.locator("#active-stat").textContent(), "8");
  assert.deepEqual((await get(again)).state.sessions, fixture.sessions);
  await again.context.close();
  console.log("PASS: quota controls, subscription usage, completion progress, deletion, refresh and sign-in.");
}

async function compareVisuals({ origin, phpOrigin, openBrowser, login, snapshots, otherEmail, otherPassword }) {
  const legacyImages = join(snapshots, "php");
  const nextImages = join(snapshots, "next");
  mkdirSync(legacyImages, { recursive: true });
  mkdirSync(nextImages, { recursive: true });
  const routes = [["landing", "/"], ["dashboard", "/dashboard"], ["planner", "/planner"], ["focus", "/focus"],
    ["deadlines", "/deadlines"], ["calendar", "/calendar"], ["subscription", "/subscription"]];
  const rows = await Promise.all([1440, 1024, 768, 390].map(async (width) => {
    const [next, php] = await Promise.all([openBrowser(origin, width), openBrowser(phpOrigin, width)]);
    await Promise.all([
      stableWorkspace(next, login, otherEmail, otherPassword),
      stableWorkspace(php, login, otherEmail, otherPassword),
    ]);
    const measurements = [];
    for (const [name, route] of routes) {
      const capture = async (harness, folder) => {
        const page = harness.page;
        await page.goto(harness.origin + route);
        if (name === "planner") await page.locator(".assignment-card").first().waitFor();
        if (name === "dashboard") await page.waitForFunction(() => document.querySelector("#active-stat")?.textContent !== "—");
        if (name === "calendar") await page.locator(".calendar-day.today").waitFor();
        await afterEntrance(page);
        await page.waitForFunction(() => getComputedStyle(document.documentElement).overflowY !== "hidden");
        return page.screenshot({ path: join(folder, `${name}-${width}.jpg`), fullPage: true, type: "jpeg", quality: 88, animations: "disabled" });
      };
      const [left, right] = await Promise.all([capture(php, legacyImages), capture(next, nextImages)]);
      const [a, b] = await Promise.all([sharp(left).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
        sharp(right).removeAlpha().raw().toBuffer({ resolveWithObject: true })]);
      const compareWidth = Math.min(a.info.width, b.info.width);
      const compareHeight = Math.min(a.info.height, b.info.height);
      let different = 0;
      for (let y = 0; y < compareHeight; y++) {
        for (let x = 0; x < compareWidth; x++) {
          const i = (y * a.info.width + x) * 3;
          const j = (y * b.info.width + x) * 3;
          if ([0, 1, 2].some((channel) => Math.abs(a.data[i + channel] - b.data[j + channel]) > 16)) different++;
        }
      }
      measurements.push({ page: name, viewport: width, php: [a.info.width, a.info.height], next: [b.info.width, b.info.height],
        commonAreaDifferencePercent: Number((100 * different / (compareWidth * compareHeight)).toFixed(2)) });
    }
    for (const [harness, folder] of [[php, legacyImages], [next, nextImages]]) {
      await harness.page.goto(harness.origin + "/dashboard");
      await afterEntrance(harness.page);
      const page = harness.page;
      await page.locator("#notification-toggle").click();
      await page.screenshot({ path: join(folder, `notifications-${width}.jpg`), fullPage: true, quality: 88, type: "jpeg" });
      await page.keyboard.press("Escape");
      await page.locator("[data-new-task]").first().click();
      await page.screenshot({ path: join(folder, `assignment-dialog-${width}.jpg`), fullPage: true, quality: 88, type: "jpeg" });
      await page.keyboard.press("Escape");
      if (width === 1440) {
        await page.locator("#account-menu-toggle").click();
        await page.screenshot({ path: join(folder, `account-menu-${width}.jpg`), fullPage: true, quality: 88, type: "jpeg" });
        await page.locator("[data-request-logout]").click();
        await page.locator("#logout-dialog[open]").waitFor();
        await page.screenshot({ path: join(folder, `logout-dialog-${width}.jpg`), fullPage: true, quality: 88, type: "jpeg" });
      }
      if (width === 1440 || width === 390) {
        await page.goto(harness.origin + "/focus");
        await afterEntrance(page);
        await page.locator("[data-custom-toggle]").click();
        await page.screenshot({ path: join(folder, `custom-focus-${width}.jpg`), fullPage: true, quality: 88, type: "jpeg" });
      }
      await harness.context.close();
    }
    return measurements;
  }));
  writeFileSync(join(snapshots, "comparison.json"), JSON.stringify(rows.flat(), null, 2) + "\n");
  console.log("PASS: captured 80 matched PHP and Next views and recorded 28 pixel comparisons.");
}

async function checkInteractions({ origin, openBrowser, login, otherEmail, otherPassword, snapshots, legacyEmail, legacyPassword }) {
  const harness = await openBrowser(origin);
  const { page, context } = harness;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => { if (entry.type() === "error" && !entry.text().includes("net::ERR_FAILED")) errors.push(entry.text()); });
  await page.addInitScript(() => {
    localStorage.setItem("studytrack.workspace.v1", '{"tasks":[],"sessions":[]}');
    window.fixtureTools = new Map();
    document.modelContext = { registerTool(tool, { signal }) {
      window.fixtureTools.set(tool.name, tool.execute);
      signal.addEventListener("abort", () => window.fixtureTools.delete(tool.name));
    } };
  });
  await stableWorkspace(harness, login, otherEmail, otherPassword);
  await page.waitForFunction(() => window.fixtureTools.has("get_study_plan"));
  assert.equal(await page.evaluate(() => window.fixtureTools.get("get_study_plan")({}).tasks.length), 4);
  await page.locator("#notification-toggle").click();
  await page.locator("#notification-panel").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#notification-toggle").getAttribute("aria-expanded"), "false");
  await page.waitForFunction(() => document.activeElement?.id === "notification-toggle");

  const accountToggle = page.locator("#account-menu-toggle");
  const logout = page.locator("#logout-dialog");
  const dismiss = page.locator("[data-cancel-logout]");
  const openLogout = async () => {
    await accountToggle.click();
    await page.locator("[data-request-logout]").click();
    await page.locator("#logout-dialog[open]").waitFor();
  };
  await openLogout();
  assert.equal(await logout.evaluate((element) => getComputedStyle(element).transitionDuration), "0s");
  await dismiss.click();
  await logout.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "account-menu-toggle");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openLogout();
  const supportsTransition = await logout.evaluate(() =>
    CSS.supports("overlay: auto") && CSS.supports("transition-behavior: allow-discrete"));
  await logout.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  assert.equal(await logout.evaluate((element) => getComputedStyle(element, "::backdrop").backdropFilter), "blur(3px)");
  await page.keyboard.press("Tab");
  assert(await logout.evaluate((element) => element.contains(document.activeElement)));
  const exit = await logout.evaluate((element) => {
    element.querySelector("[data-cancel-logout]").click();
    return { open: element.open, display: getComputedStyle(element).display,
      duration: getComputedStyle(element).transitionDuration };
  });
  assert.equal(exit.open, false);
  if (supportsTransition) {
    assert.notEqual(exit.display, "none", "Dismissed dialog should still render during its exit");
    assert.match(exit.duration, /^0\.15s/);
  }
  await openLogout();
  await page.keyboard.press("Escape");
  await logout.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "account-menu-toggle");

  const desktop = page.viewportSize();
  await openLogout();
  await page.setViewportSize({ width: 390, height: 600 });
  const bounds = await logout.boundingBox();
  assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390);
  await page.mouse.click(2, 2);
  await logout.waitFor({ state: "hidden" });
  await page.setViewportSize(desktop);
  await page.emulateMedia({ reducedMotion: "reduce" });
  console.log("PASS: logout dialog backdrop, animated exit, rapid reopening, keyboard focus, mobile dismissal, and reduced motion.");
  await page.goto(origin + "/planner");
  await page.locator("[data-filter=done]").click();
  await page.locator("#task-search").fill("Nothing matches this search");
  await page.locator(".page-heading [data-new-task]").click();
  await page.locator("#task-dialog[open]").waitFor();
  const form = page.locator("#task-form");
  await form.locator("[name=title]").fill("Parity <safe>");
  await form.locator("[name=subject]").fill("Workspace");
  await form.getByRole("combobox", { name: "Assignment type" }).click();
  await page.getByRole("option", { name: "Homework", exact: true }).click();
  await form.locator("[name=due]").fill("2026-12-10");
  const [created] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api" && response.request().method() === "POST"),
    form.locator("#save-task").click(),
  ]);
  assert.equal(created.status(), 200);
  const task = page.locator(".assignment-card").filter({ hasText: "Parity <safe>" });
  await task.waitFor();
  assert.equal(await page.locator("#task-search").inputValue(), "");
  const expand = task.getByRole("button", { name: "Expand Parity <safe>", exact: true });
  async function expandTask() {
    if (await expand.isVisible()) await expand.click();
    await task.locator(".planner-checklist").waitFor();
  }
  const checkedStep = task.locator("[data-step][aria-checked=true]");
  await expandTask();
  assert.equal(await task.getByRole("checkbox").count(), 4);
  assert.equal(await task.locator("safe").count(), 0);
  await task.getByRole("checkbox").first().click();
  await checkedStep.waitFor();
  await task.getByRole("button", { name: "Actions for Parity <safe>", exact: true }).click();
  await page.getByRole("menuitem", { name: "Edit assignment", exact: true }).click();
  await form.locator("[name=due]").fill("2026-12-11");
  await form.locator("[name=notes]").fill("Persistent note");
  await form.locator("#save-task").click();
  await task.getByText("Persistent note").waitFor();
  assert.equal(await checkedStep.count(), 1);
  await task.getByRole("button", { name: "Add step", exact: true }).click();
  await task.locator("[name=step]").fill("Extra practice");
  await task.getByRole("button", { name: "Add", exact: true }).click();
  await task.getByText("Extra practice").waitFor();
  await task.locator("[data-schedule]").click();
  await page.locator("#toast").getByText("Remaining steps rescheduled.").waitFor();
  await task.locator("[data-complete]").click();
  await task.waitFor({ state: "detached" });
  await page.locator("[data-filter=done]").click();
  await task.waitFor();
  assert.equal(await page.locator(".assignment-card").count(), 1);
  await expandTask();
  await task.getByRole("button", { name: "Reopen assignment", exact: true }).click();
  await page.getByText("No completed assignments yet.", { exact: true }).waitFor();
  await page.locator("[data-filter=all]").click();
  await page.locator("#task-search").fill("wrong subject");
  await page.getByText("No matching assignments", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  assert.equal(await page.locator("#task-search").inputValue(), "");
  await page.getByRole("combobox", { name: "Sort assignments", exact: true }).click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await page.reload();
  await task.waitFor();
  await expandTask();
  await task.getByText("Persistent note").waitFor();
  await page.waitForFunction(() => window.fixtureTools.has("set_study_step_completed"));
  await page.evaluate(async () => {
    const task = window.fixtureTools.get("get_study_plan")({}).tasks.find((item) => item.title === "Parity <safe>");
    await window.fixtureTools.get("set_study_step_completed")({ taskId: task.id, stepId: task.steps[0].id, completed: true });
  });
  await checkedStep.waitFor();
  await page.locator(".sidebar a.profile").click();
  await page.waitForURL(origin + "/profile");
  await page.waitForFunction(() => window.fixtureTools.size === 0);

  await page.goto(origin + "/calendar");
  await afterEntrance(page);
  const month = await page.locator("#calendar-month").textContent();
  await page.locator("[data-calendar-next]").click();
  assert.notEqual(await page.locator("#calendar-month").textContent(), month);
  await page.locator("[data-calendar-today]").click();
  assert.equal(await page.locator("#calendar-month").textContent(), month);
  await page.getByRole("link", { name: "Parity <safe>", exact: true }).click();
  await page.waitForURL(/\/planner\?task=.*#task-/);
  await task.getByText("Persistent note").waitFor();

  await page.goto(origin + "/deadlines");
  await page.locator(".deadline-card").getByRole("heading", { name: "Parity <safe>", exact: true }).waitFor();
  await page.goto(origin + "/focus");
  await afterEntrance(page);
  await page.locator("[data-custom-toggle]").click();
  await page.locator("#custom-focus-minutes").fill("1");
  await page.getByRole("button", { name: "Set duration" }).click();
  await page.locator("#timer-start").click();
  await page.locator("#timer-start").click();
  await page.goto(origin + "/planner");
  await afterEntrance(page);
  await task.waitFor();
  await page.goto(origin + "/focus");
  await afterEntrance(page);
  await page.locator("#timer-start").click();
  await page.clock.setFixedTime(new Date(date.getTime() + 61_000));
  await page.locator("#focus-history").getByText("1 min", { exact: true }).waitFor();
  assert.equal((await get(harness)).state.sessions.filter((item) => item.minutes === 1).length, 1);

  await page.goto(origin + "/subscription");
  await page.locator("[data-period=yearly]").click();
  await page.locator("#currency").selectOption("usd");
  await page.getByText("$59.66", { exact: false }).first().waitFor();
  assert(await page.getByRole("button", { name: "Choose Pro" }).isEnabled());
  assert.equal((await get(harness)).plan, "free");
  assert.equal((await context.request.post(origin + "/subscription", { form: { plan: "ultra" } })).status(), 405);
  assert.equal((await get(harness)).plan, "free");
  const delayApi = async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2400));
    await route.continue();
  };
  await page.route(/\/api\?date=/, delayApi);
  await page.goto(origin + "/dashboard");
  await afterEntrance(page);
  assert.equal(await page.locator("#active-stat").textContent(), "—");
  if (snapshots) await page.screenshot({ path: join(snapshots, "next", "dashboard-loading-1440.jpg"), quality: 88 });
  await page.waitForFunction(() => document.querySelector("#active-stat")?.textContent !== "—");
  await page.unroute(/\/api\?date=/, delayApi);
  const failApi = (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
  await page.route(/\/api\?date=/, failApi);
  await page.goto(origin + "/dashboard");
  await page.locator("#load-error").waitFor();
  await afterEntrance(page);
  assert(await page.locator(".page-heading [data-new-task]").isDisabled());
  if (snapshots) await page.screenshot({ path: join(snapshots, "next", "dashboard-error-1440.jpg"), quality: 88 });
  await page.unroute(/\/api\?date=/, failApi);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.locator(".page-heading [data-new-task]").click();
  await page.locator("#task-dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.goto(origin + "/");
  await afterEntrance(page);
  await page.locator("[data-demo]").click();
  await page.locator("#demo-dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#demo-dialog[open]").waitFor({ state: "detached" });
  await login(harness, legacyEmail, legacyPassword);
  await page.locator("#focus-stat").waitFor();
  await page.goto(origin + "/focus");
  await afterEntrance(page);
  assert.equal(await page.locator("#timer-display").textContent(), "25:00");
  assert.equal(await page.locator("#focus-total").textContent(), "0 min");
  await checkSidebar(page);
  await checkWorkspaceHeader(page, origin);
  await checkAccountDropdown(page, origin);
  await checkNotifications(page, origin);
  await checkAssignmentDatePicker(page, origin);
  assert.deepEqual(errors.filter((error) => !error.includes("503")), []);
  await context.close();
  console.log("PASS: planner, calendar, focus, notifications, account dialog, plan display, tool adapter and browser errors.");
}


async function checkSidebar(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const rail = page.locator(".study-sidebar-container");
  const workspace = page.locator(".workspace-main");
  const collapse = page.getByRole("button", { name: "Collapse workspace sidebar" });
  const expand = page.getByRole("button", { name: "Expand workspace sidebar" });
  await rail.waitFor();
  assert.equal((await rail.boundingBox()).width, 240);
  assert.equal((await workspace.boundingBox()).x, 240);
  assert.equal(await rail.evaluate((node) => getComputedStyle(node).transitionDuration), "0.22s");
  await collapse.click();
  await page.waitForFunction(() => document.querySelector(".study-sidebar-container").getBoundingClientRect().width === 64);
  assert.equal((await workspace.boundingBox()).x, 64);
  const planner = page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Study planner" });
  await planner.focus();
  await page.getByRole("tooltip").filter({ hasText: "Study planner" }).waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/planner");
  assert.equal(await planner.getAttribute("aria-current"), "page");
  await page.reload();
  await expand.waitFor();
  assert.equal((await rail.boundingBox()).width, 64);
  await afterEntrance(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await rail.evaluate((node) => getComputedStyle(node).transitionDuration), "0s");
  await expand.focus();
  await page.keyboard.press("Enter");
  assert.equal((await rail.boundingBox()).width, 240);
  for (const width of [1024, 768]) {
    await page.setViewportSize({ width, height: 600 });
    assert.equal((await workspace.boundingBox()).x, 240);
    assert.equal(await page.getByRole("navigation", { name: "Workspace" }).getByRole("link").count(), 5);
    assert(await page.getByRole("button", { name: "Open account menu" }).isVisible());
  }

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 480 });
    const trigger = page.getByRole("button", { name: "Open workspace navigation" });
    const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
    await trigger.waitFor();
    assert.equal((await workspace.boundingBox()).x, 0);
    await trigger.click();
    await drawer.waitFor();
    assert.equal(await drawer.getByRole("navigation", { name: "Workspace" }).getByRole("link").count(), 5);
    const bounds = await drawer.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width);
    assert(await drawer.evaluate((node) => node.contains(document.activeElement)));
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Open workspace navigation");
    await trigger.click();
    const destination = width === 390 ? "Calendar" : "Focus session";
    await drawer.getByRole("link", { name: destination, exact: true }).click();
    await page.waitForURL(width === 390 ? "**/calendar" : "**/focus");
    await drawer.waitFor({ state: "hidden" });
    assert(await page.getByRole("button", { name: "Open account menu" }).isVisible());
  }
  console.log("PASS: sidebar width, cookie persistence, keyboard tooltip and navigation, active route, reduced motion, and mobile drawer at five widths.");
}


async function checkWorkspaceHeader(page, origin) {
  await page.goto(origin + "/dashboard");
  await page.keyboard.press("Escape");
  await afterEntrance(page);
  const header = page.locator(".workspace-header");
  const breadcrumb = header.getByRole("navigation", { name: "Breadcrumb" });
  const bell = header.getByRole("button", { name: "Notifications" });
  const account = header.getByRole("button", { name: "Open account menu" });
  const panel = page.locator("#notification-panel");
  const menu = page.locator("#account-menu");
  for (const width of [1440, 1024, 768, 390, 320]) {
    const mobile = width < 768;
    await page.setViewportSize({ width, height: 520 });
    await page.waitForFunction((height) => document.querySelector(".workspace-header").offsetHeight === height, mobile ? 56 : 64);
    assert.equal(await header.evaluate((node) => getComputedStyle(node).paddingInlineStart), mobile ? "16px" : "24px");
    assert.equal(await breadcrumb.locator('[aria-current="page"]').textContent(), "Dashboard");
    assert.equal(await breadcrumb.getByText("My workspace").isVisible(), !mobile);
    assert.equal(await header.getByText("Prototype", { exact: true }).isVisible(), !mobile);
    await header.getByRole("button", { name: mobile ? "Open workspace navigation" : "Collapse workspace sidebar" }).waitFor();
    assert.equal(await header.evaluate((node) => {
      const edge = node.getBoundingClientRect();
      const controls = [...node.querySelectorAll(".workspace-header-control")].map((control) => control.getBoundingClientRect());
      return edge.right <= innerWidth && controls.every((rect, index) =>
        rect.left >= edge.left && rect.right <= edge.right && (!index || controls[index - 1].right <= rect.left));
    }), true, `Header controls fit at ${width}px`);

    await page.evaluate(() => window.scrollTo({ top: 240, behavior: "instant" }));
    await page.waitForFunction(() => scrollY > 0 && Math.abs(document.querySelector(".workspace-header").getBoundingClientRect().top) < 1);

    await bell.focus();
    await page.keyboard.press("Enter");
    await panel.waitFor();
    assert.equal(await panel.evaluate((node) => {
      const { left, right } = node.getBoundingClientRect();
      return left >= 0 && right <= innerWidth;
    }), true, `Notification panel fits at ${width}px`);
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.id === "notification-toggle");

    await account.focus();
    await page.keyboard.press("Enter");
    await menu.waitFor();
    assert(await menu.getByRole("menuitem", { name: "My profile" }).isVisible());
    const mobileHeight = mobile ? 44 : 36;
    assert((await menu.getByRole("menuitem", { name: "My profile" }).boundingBox()).height >= mobileHeight);
    const bounds = await menu.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width, `Account menu fits at ${width}px`);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.id === "account-menu-toggle");
    assert.equal(await bell.evaluate((node) => getComputedStyle(node).transitionDuration), "0s");
  }
  console.log("PASS: sticky header, compact breadcrumbs, Prototype visibility, keyboard notifications and account access, reduced motion, and five viewport widths.");
}


async function checkAccountDropdown(page, origin) {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const trigger = page.getByRole("button", { name: "Open account menu" });
  const menu = page.getByRole("menu", { name: "Open account menu" });
  const profile = menu.getByRole("menuitem", { name: "My profile" });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await menu.waitFor();
  assert.equal(await menu.evaluate((element) => getComputedStyle(element).backdropFilter), "none");
  assert.equal(await menu.evaluate((element) =>
    element.getAnimations({ subtree: true }).some((animation) => animation.id === "animate-ui-stagger")), false);
  await page.waitForFunction(() => document.activeElement?.getAttribute("href") === "/subscription");
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(() => document.activeElement?.getAttribute("href") === "/profile");
  await page.keyboard.press("Escape");
  await trigger.click();
  await menu.waitFor();
  await page.locator(".workspace-breadcrumb-current").click();
  await menu.waitFor({ state: "hidden" });

  await page.getByRole("button", { name: "Collapse workspace sidebar" }).click();
  await trigger.click();
  await menu.getByRole("menuitem", { name: "Subscription" }).click();
  await page.waitForURL(origin + "/subscription");
  await page.goBack();
  await page.waitForURL(origin + "/dashboard");
  await page.keyboard.press("Escape");
  await afterEntrance(page);
  await trigger.click();
  await profile.click();
  await page.waitForURL(origin + "/profile");
  console.log("PASS: Animate UI account menu arrow keys, rapid reopen, outside dismissal, and account routes with the sidebar collapsed.");
}


async function checkNotifications(page, origin) {
  const title = "A long fixture assignment title with enough words to span more than two lines on a narrow viewport";
  let tasks = [{ ...sample(0), title, due: today }, ...items(8, (i) => sample(i + 1))];
  const fixture = async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const snapshot = await response.json();
    await route.fulfill({ response, json: { ...snapshot, state: { tasks, sessions: [] } } });
  };
  const api = /\/api\?date=/;
  await page.route(api, fixture);
  await page.setViewportSize({ width: 320, height: 400 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + "/dashboard");
  await page.keyboard.press("Escape");
  await afterEntrance(page);
  const bell = page.getByRole("button", { name: "Notifications" });
  const panel = page.getByRole("dialog", { name: "Study reminders" });
  const account = page.getByRole("button", { name: "Open account menu" });
  const menu = page.getByRole("menu", { name: "Open account menu" });
  await sectionReady();
  await bell.focus();
  await page.keyboard.press("Enter");
  await panel.waitFor();
  assert.equal(await panel.evaluate((node) => getComputedStyle(node).animationDuration), "0.18s");
  await panel.getByText("9 assignment reminders").waitFor();
  const item = panel.getByRole("link", { name: new RegExp(title) });
  assert.equal(await item.locator(".study-notifications-copy strong").evaluate((node) => getComputedStyle(node).webkitLineClamp), "2");
  await item.getByText("Due today").waitFor();
  const list = panel.locator(".study-notifications-body");
  assert(await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
    const scrolled = node.scrollTop > 0;
    node.scrollTop = 0;
    return scrolled;
  }));
  assert.equal(await bell.locator("#notification-count").textContent(), "9");
  assert.equal(await panel.getByRole("link", { name: "View 1 more in Planner" }).getAttribute("href"), "/planner");
  const bounds = await panel.boundingBox();
  assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 320 && bounds.y + bounds.height <= 400);
  await page.waitForFunction(() => document.activeElement?.textContent === "View deadlines");
  await page.keyboard.press("Tab");
  assert(await item.evaluate((node) => document.activeElement === node));
  await page.keyboard.press("Escape");
  const closing = page.locator('#notification-panel[data-state="closed"]');
  assert.equal(await closing.evaluate((node) => getComputedStyle(node).animationDuration), "0.15s");
  await panel.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.id === "notification-toggle");

  await bell.click();
  await panel.waitFor();
  await account.click();
  await menu.waitFor();
  await panel.waitFor({ state: "hidden" });
  await bell.click();
  await panel.waitFor();
  await menu.waitFor({ state: "hidden" });
  await page.locator(".workspace-breadcrumb-current").click();
  await panel.waitFor({ state: "hidden" });

  await bell.click();
  await item.click();
  await page.waitForURL((url) => url.pathname === "/planner" && url.href.includes("task-0"));
  await panel.waitFor({ state: "hidden" });

  tasks = [];
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/dashboard");
  await page.keyboard.press("Escape");
  await afterEntrance(page);
  await sectionReady();
  await bell.click();
  await panel.getByText("0 assignment reminders").waitFor();
  await panel.getByText("No reminders match your preferences.").waitFor();
  assert.equal(await panel.evaluate((node) => getComputedStyle(node).animationName), "none");
  await panel.getByRole("link", { name: "View deadlines" }).click();
  await page.waitForURL(origin + "/deadlines");
  await page.unroute(api, fixture);
  console.log("PASS: notification motion, scroll, long titles, empty state, keyboard focus, navigation, and mutual dismissal with the account menu.");

  async function sectionReady() {
    await page.waitForFunction(() => document.querySelector("#active-stat")?.textContent !== "—");
  }
}


async function checkAssignmentDatePicker(page, origin) {
  await page.goto(origin + "/dashboard");
  await page.keyboard.press("Escape");
  await afterEntrance(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const add = page.locator(".page-heading [data-new-task]");
  const dialog = page.locator(".assignment-create");
  const due = dialog.locator('[name="due"]');
  const picker = dialog.getByRole("button", { name: /^Open due date calendar/ });
  const calendar = dialog.getByRole("dialog", { name: "Due date calendar" });
  const localOffset = (offset) => page.evaluate((days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((value, index) => String(value).padStart(index ? 2 : 4, "0")).join("-");
  }, offset);

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width <= 390 ? 480 : 740 });
    await add.click();
    await dialog.waitFor();
    await picker.click();
    await calendar.getByRole("grid").waitFor();
    const bounds = await calendar.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width + 1
      && bounds.y + bounds.height <= (width <= 390 ? 480 : 740) + 1, `Calendar fits at ${width}px`);
    await page.keyboard.press("Escape");
    await calendar.waitFor({ state: "hidden" });
    assert(await dialog.evaluate((element) => element.open));
    await page.waitForFunction(() => document.activeElement?.classList.contains("study-date-trigger"));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.hasAttribute("data-new-task"));
  }

  await add.click();
  assert.deepEqual(await dialog.locator("form").evaluate((form) => {
    const values = new FormData(form);
    return [values.get("type"), values.get("priority")];
  }), ["Research paper", "Medium"]);
  const priority = dialog.getByRole("combobox", { name: "Priority" });
  await priority.focus();
  await page.keyboard.press("Enter");
  const options = dialog.getByRole("listbox");
  await options.waitFor();
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Medium");
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "High");
  await page.keyboard.press("Enter");
  await options.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox");
  assert.equal(await dialog.locator("form").evaluate((form) => new FormData(form).get("priority")), "High");

  const title = dialog.getByLabel("Assignment title");
  await title.focus();
  assert.equal(await dialog.locator(".auth-control label").first().evaluate((label) => label.tagName), "LABEL");
  await title.fill(" ");
  await dialog.getByLabel("Subject", { exact: true }).fill("Coursework");
  await dialog.getByRole("button", { name: "Create study plan" }).click();
  await dialog.getByRole("alert").getByText("Please enter a title and subject.").waitFor();
  assert.equal(await title.getAttribute("aria-describedby"), "form-error");
  await title.fill("Date validation fixture");
  await due.fill("");
  await dialog.getByRole("button", { name: "Create study plan" }).click();
  assert(await due.evaluate((element) => element.validity.valueMissing));
  for (const [label, offset] of [["Today", 0], ["Tomorrow", 1], ["In 1 week", 7]]) {
    await picker.click();
    await calendar.getByRole("button", { name: label, exact: true }).click();
    await calendar.waitFor({ state: "hidden" });
    assert.equal(await due.inputValue(), await localOffset(offset));
  }
  await picker.click();
  const month = calendar.getByRole("combobox", { name: /month/i });
  await month.selectOption("0");
  const year = calendar.getByRole("combobox", { name: /year/i });
  await year.selectOption("2027");
  const day = calendar.getByRole("button", { name: /January 12th,? 2027/i });
  await day.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await calendar.waitFor({ state: "hidden" });
  assert.equal(await due.inputValue(), "2027-01-13");
  await picker.click();
  await calendar.getByRole("grid").waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-new-task"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await add.click();
  await picker.click();
  await calendar.getByRole("grid").waitFor();
  assert.equal(await calendar.evaluate((element) => getComputedStyle(element).animationName), "none");
  await page.keyboard.press("Escape");
  await calendar.waitFor({ state: "hidden" });
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  console.log("PASS: assignment floating labels, validation, date presets, keyboard day selection, month/year navigation, nested Escape and focus, reduced motion, and five viewports.");
}
