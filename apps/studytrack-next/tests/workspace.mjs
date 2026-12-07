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
  await notice.waitFor();
  assert(await button.isDisabled());
  await card(0).getByRole("button", { name: "Complete Review" }).click();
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
  assert(await card(0).getByRole("button", { name: "Reopen assignment" }).isDisabled());
  assert(await card(0).getByRole("button", { name: "Reopen Review" }).isDisabled());
  const remove = async (id) => {
    await card(id).getByRole("button", { name: /Edit Boundary task/i }).click();
    await page.getByRole("button", { name: "Delete assignment", exact: true }).click();
    await page.getByRole("button", { name: "Confirm deletion" }).click();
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
  await card(2).getByRole("button", { name: "Mark all done" }).click();
  await card(2).getByRole("button", { name: "Reopen assignment" }).waitFor();
  assert.equal(await page.locator("#nav-task-count").textContent(), "8");
  await page.reload();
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
  assert(await page.locator("#notification-toggle").evaluate((element) => document.activeElement === element));

  await page.locator("#account-menu-toggle").click();
  await page.locator('[data-request-logout]').click();
  await page.locator("#logout-dialog[open]").waitFor();
  await page.locator("[data-cancel-logout]").click();
  await page.locator("#logout-dialog[open]").waitFor({ state: "detached" });
  await page.goto(origin + "/planner");
  await page.locator("[data-filter=done]").click();
  await page.locator("#task-search").fill("Nothing matches this search");
  await page.locator(".page-heading [data-new-task]").click();
  await page.locator("#task-dialog[open]").waitFor();
  const form = page.locator("#task-form");
  await form.locator("[name=title]").fill("Parity <safe>");
  await form.locator("[name=subject]").fill("Workspace");
  await form.locator("[name=type]").selectOption("Homework");
  await form.locator("[name=due]").fill("2026-12-10");
  const [created] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api" && response.request().method() === "POST"),
    form.locator("#save-task").click(),
  ]);
  assert.equal(created.status(), 200);
  const task = page.locator(".assignment-card").filter({ hasText: "Parity <safe>" });
  await task.waitFor();
  assert.equal(await page.locator("#task-search").inputValue(), "");
  assert.equal(await task.locator(".assignment-step").count(), 4);
  assert.equal(await task.locator("safe").count(), 0);
  await task.locator("[data-step]").first().click();
  await task.locator("[data-step][aria-pressed=true]").waitFor();
  await task.getByRole("button", { name: "Edit Parity <safe>" }).click();
  await form.locator("[name=due]").fill("2026-12-11");
  await form.locator("[name=notes]").fill("Persistent note");
  await form.locator("#save-task").click();
  await task.getByText("Persistent note").waitFor();
  assert.equal(await task.locator("[data-step][aria-pressed=true]").count(), 1);
  await task.locator("[name=step]").fill("Extra practice");
  await task.getByRole("button", { name: "Add", exact: true }).click();
  await task.getByText("Extra practice").waitFor();
  await task.locator("[data-schedule]").click();
  await page.locator("#toast").getByText("Remaining steps rescheduled.").waitFor();
  await task.locator("[data-complete]").click();
  await task.getByRole("button", { name: "Reopen assignment" }).waitFor();
  await page.locator("[data-filter=done]").click();
  assert.equal(await page.locator(".assignment-card").count(), 1);
  await task.locator("[data-complete]").click();
  await page.getByText("Your next small win is waiting.").waitFor();
  await page.locator("[data-filter=all]").click();
  await page.locator("#task-search").fill("wrong subject");
  await page.getByText("No matching assignments.").waitFor();
  await page.locator("#task-search").fill("");
  await page.locator("#task-sort").selectOption("name");
  await page.reload();
  await task.getByText("Persistent note").waitFor();
  await page.waitForFunction(() => window.fixtureTools.has("set_study_step_completed"));
  await page.evaluate(async () => {
    const task = window.fixtureTools.get("get_study_plan")({}).tasks.find((item) => item.title === "Parity <safe>");
    await window.fixtureTools.get("set_study_step_completed")({ taskId: task.id, stepId: task.steps[0].id, completed: true });
  });
  await task.locator("[data-step][aria-pressed=true]").waitFor();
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
  await page.locator("#deadline-upcoming").getByText("Parity <safe>").waitFor();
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
  assert.deepEqual(errors.filter((error) => !error.includes("503")), []);
  await context.close();
  console.log("PASS: planner, calendar, focus, notifications, account dialog, plan display, tool adapter and browser errors.");
}
