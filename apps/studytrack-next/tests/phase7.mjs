import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";

const pages = [
  ["landing", "/"], ["login", "/auth?action=login"], ["register", "/auth?action=register"],
  ["forgot", "/auth?action=forgot"], ["welcome", "/welcome"], ["profile", "/profile"],
  ["dashboard", "/dashboard"], ["planner", "/planner"], ["focus", "/focus"],
  ["deadlines", "/deadlines"], ["calendar", "/calendar"], ["subscription", "/subscription"],
];
const workspacePages = new Set(["dashboard", "planner", "focus", "deadlines", "calendar"]);
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function settle(page, route) {
  await page.locator(".page-loader").waitFor({ state: "detached" });
  if (workspacePages.has(route)) {
    await page.waitForFunction(() => performance.getEntriesByType("resource").some((item) =>
      new URL(item.name).pathname === "/api"));
  }
}

async function dimensions(page) {
  return page.evaluate(() => ({
    title: document.title,
    viewport: document.documentElement.clientWidth,
    content: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    main: document.querySelectorAll("main").length,
  }));
}

async function inspect(page, context, name) {
  const report = await page.evaluate(async (scope) => {
    const result = await window.axe.run(document, { runOnly: { type: "tag", values: scope } });
    return {
      version: result.testEngine.version, passes: result.passes.length,
      manualReview: result.incomplete.map((rule) => rule.id),
      violations: result.violations.map(({ id, impact, nodes }) => ({
        id, impact, total: nodes.length,
        elements: nodes.slice(0, 6).map(({ target, failureSummary }) => ({ target, failureSummary })),
      })),
    };
  }, tags);
  return { name, context, ...(await dimensions(page)), ...report };
}

async function keyboard(page) {
  await page.locator("#notification-toggle").focus();
  await page.keyboard.press("Enter");
  const bellExpanded = await page.locator("#notification-toggle").getAttribute("aria-expanded");
  await page.keyboard.press("Escape");
  const notificationFocus = await page.evaluate(() => document.activeElement?.id);
  const opener = page.locator("#account-menu-toggle");
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Log out", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.locator("#logout-dialog[open]").waitFor();
  const focusedInDialog = await page.evaluate(() => Boolean(document.activeElement?.closest("dialog[open]")));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement?.id === "account-menu-toggle");
  return { bellExpanded, notificationFocus, focusedInDialog, logoutFocusRestored: true };
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const round = (n) => Number(n.toFixed(2));
  return { n: sorted.length, min: round(sorted[0]), median: round(sorted[Math.floor(sorted.length / 2)]),
    max: round(sorted.at(-1)) };
}

async function measureBrowser(browser, origin, route, auth) {
  const rows = [];
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ storageState: auth, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    await context.route("**/*", (item) => item.request().url().startsWith(origin + "/") ? item.continue() : item.abort());
    const page = await context.newPage();
    const start = performance.now();
    let ready;
    let entranceGone;
    const response = await page.goto(origin + route, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    if (route === "/dashboard") {
      await page.waitForFunction(() => /^\d+$/.test(document.querySelector("#active-stat")?.textContent?.trim() ?? ""));
      ready = performance.now() - start;
      await page.locator(".page-loader").waitFor({ state: "detached" });
      entranceGone = performance.now() - start;
    }
    await page.waitForLoadState("networkidle");
    const result = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).origin === location.origin);
      return {
        ttfb: nav.responseStart - nav.requestStart,
        dcl: nav.domContentLoadedEventEnd - nav.startTime,
        resourceCount: resources.length + 1,
        transferKB: (nav.transferSize + resources.reduce((total, entry) => total + entry.transferSize, 0)) / 1024,
        jsKB: resources.filter((entry) => entry.initiatorType === "script").reduce((total, entry) => total + entry.encodedBodySize, 0) / 1024,
      };
    });
    rows.push(ready === undefined ? result : { ...result, workspaceReady: ready, entranceGone });
    await context.close();
  }
  return Object.fromEntries(Object.keys(rows[0]).map((key) => [key, summarize(rows.map((row) => row[key]))]));
}

async function measureApi(request, origin) {
  const samples = [];
  let bytes;
  for (let i = 0; i < 22; i++) {
    const started = performance.now();
    const response = await request.get(origin + "/api");
    assert.equal(response.status(), 200);
    bytes = (await response.body()).byteLength;
    if (i >= 2) samples.push(performance.now() - started);
    await response.dispose();
  }
  return { latencyMs: summarize(samples), bytes };
}

export async function runPhase7({ origin, phpOrigin, browser, openBrowser, login, runtimeDb, otherEmail, otherPassword }) {
  const destination = process.env.STUDYTRACK_AUDIT_OUTPUT;
  const axe = process.env.STUDYTRACK_AXE_PATH;
  assert(destination && axe && existsSync(axe), "Set STUDYTRACK_AUDIT_OUTPUT and STUDYTRACK_AXE_PATH to the output directory and axe.min.js.");
  mkdirSync(destination, { recursive: true });
  const a11y = [];
  const reflow = [];
  const widths = [1440, 1024, 768, 390, 320];
  let keyboardResult, nextAuth, phpAuth, headerChecks;
  for (const width of widths) {
    const guest = await openBrowser(origin, width);
    const user = await openBrowser(origin, width);
    const legacy = await openBrowser(phpOrigin, width);
    try {
      await login(user, otherEmail, otherPassword);
      await login(legacy, otherEmail, otherPassword);
      if (width === 1440) {
        nextAuth = await user.context.storageState();
        phpAuth = await legacy.context.storageState();
        headerChecks = {};
      }
      for (const [name, route] of pages) {
        const isPublic = ["landing", "login", "register", "forgot"].includes(name);
        const { page } = isPublic ? guest : user;
        const [response, legacyResponse] = await Promise.all([
          page.goto(origin + route), legacy.page.goto(phpOrigin + route),
        ]);
        assert.equal(response.status(), 200);
        await Promise.all([settle(page, name), legacyResponse.ok() ? settle(legacy.page, name) : undefined]);
        if ([1440, 390].includes(width)) {
          await page.addScriptTag({ path: axe });
          a11y.push(await inspect(page, width, name));
        }
        const row = { name, width, next: await dimensions(page), php: await dimensions(legacy.page) };
        if (name === "dashboard") {
          for (const [result, dashboard] of [[row.next, page], [row.php, legacy.page]]) {
            result.accountTrigger = await dashboard.locator("#account-menu-toggle").isVisible();
            result.sidebarProfile = await dashboard.locator(".sidebar-bottom .profile").isVisible();
          }
        }
        reflow.push(row);
        if (width === 1440) {
          const headers = response.headers();
          headerChecks[name] = { cache: headers["cache-control"] ?? null,
            csp: Boolean(headers["content-security-policy"]), referrer: headers["referrer-policy"] ?? null,
            nosniff: headers["x-content-type-options"] ?? null, frameOptions: headers["x-frame-options"] ?? null,
            poweredBy: headers["x-powered-by"] ?? null };
        }
      }
      if ([1440, 390].includes(width)) {
        await user.page.goto(origin + "/dashboard");
        await settle(user.page, "dashboard");
        await user.page.locator("#notification-toggle").click();
        await user.page.addScriptTag({ path: axe });
        a11y.push(await inspect(user.page, width, "notifications-open"));
        await user.page.keyboard.press("Escape");
        if (width === 1440) keyboardResult = await keyboard(user.page);
        await user.page.goto(origin + "/planner");
        await settle(user.page, "planner");
        await user.page.getByRole("button", { name: /add assignment/i }).first().click();
        await user.page.addScriptTag({ path: axe });
        a11y.push(await inspect(user.page, width, "assignment-dialog"));
      }
    } finally {
      await guest.context.close();
      await user.context.close();
      await legacy.context.close();
    }
    console.log(`Phase 7 browser views measured at ${width}px.`);
  }
  const ui = {};
  for (const [name, url, auth] of [["Next.js", origin, nextAuth], ["PHP", phpOrigin, phpAuth]]) {
    ui[name] = {
      landing: await measureBrowser(browser, url, "/"),
      dashboard: await measureBrowser(browser, url, "/dashboard", auth),
    };
  }
  const account = await openBrowser(origin);
  const endpoint = {};
  try {
    await login(account, otherEmail, otherPassword);
    await settle(account.page, "dashboard");
    endpoint.starter = await measureApi(account.context.request, origin);
    const date = "2026-12-10";
    const tasks = Array.from({ length: 500 }, (_, i) => ({
      id: "audit-task-" + i, title: "Audit assignment " + i, subject: "Fixture", due: date,
      type: "Homework", priority: "Medium", notes: "Synthetic audit workload", steps: [],
    }));
    const sessions = Array.from({ length: 5000 }, (_, i) => ({ id: "audit-session-" + i, date, minutes: 25 }));
    await runtimeDb.execute("UPDATE users SET stripe_customer_id='cus_audit', workspace=? WHERE email=?", [JSON.stringify({ tasks, sessions }), otherEmail]);
    await runtimeDb.execute(`INSERT INTO studytrack_billing_checks (subscription_id,user_id,customer_id,mode,plan,eligible_until)
      SELECT 'sub_audit',id,stripe_customer_id,'test','ultra',UNIX_TIMESTAMP()+3600 FROM users WHERE email=?`, [otherEmail]);
    endpoint.ultra = await measureApi(account.context.request, origin);
    const response = await account.context.request.get(origin + "/api");
    const payload = await response.json();
    assert.equal(payload.plan, "ultra");
    assert.equal(payload.state.sessions.length, 5000);
    headerChecks.api = { cache: response.headers()["cache-control"], nosniff: response.headers()["x-content-type-options"] };
  } finally { await account.context.close(); }

  writeFileSync(join(destination, "browser-audit.json"), JSON.stringify({ reflow, a11y, keyboard: keyboardResult, headers: headerChecks, ui, endpoint }, null, 2) + "\n");
  console.log("PASS: Phase 7 browser measurements recorded.");
}
