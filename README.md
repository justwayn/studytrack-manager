# StudyTrack Manager

A responsive, animated student-planning prototype using HTML, Tailwind CSS, vanilla JavaScript, and PHP 8.2+.

## Run locally

From this folder:

```powershell
& 'C:\xampp\php\php.exe' -S 127.0.0.1:8080 -t public router.php
```

If PHP is on PATH, `npm start` does the same. Open http://127.0.0.1:8080.

Compiled CSS is included, so Node is not required just to run the PHP prototype. To edit and rebuild styles: `npm install`, then `npm run build:css`.

## Pages and working features

- `/`: animated landing page, floating navigation tiles, moving grid, scroll reveals, walkthrough dialog, and FAQs.
- `/dashboard`: live task counts, upcoming deadlines, checklist completion, progress, and a 15/25/50-minute focus timer with pause, resume, reset, and completed-session tracking.
- `/planner`: create/edit assignments, generate editable template checklists, add custom steps, complete/reopen steps, search/filter/sort assignments, and rebuild dates for remaining steps.

The four initial assignments are sample content; their deadlines are relative to the day the workspace is first opened. No images from the supplied PDF are included.

## Persistence and prototype limits

The local PHP version saves each browser's workspace in a server session under `data/`, protected by an HTTP-only SameSite cookie and a CSRF token. The data directory must be writable. Sessions expire after approximately 30 days and are not authenticated user accounts. Clearing cookies loses access to that browser session. Session files are ignored by Git and excluded from deployment artifacts.

The static hosted demo saves its workspace in browser localStorage. It does not run PHP or sync with the local PHP version. The focus timer stores its deadline in browser storage and reconciles elapsed time when a workspace page is open. It does not issue OS notifications while the app is closed.

Assignment breakdowns use deterministic templates, not a live AI model. Email/push reminders, sign-in, cloud account sync, and learned study-habit recommendations are not implemented. Deadline reminders appear inside the dashboard.

## Source map

- `public/index.php`: shared document and landing page.
- `src/workspace.php`: dashboard and planner markup.
- `public/api.php`: validated session-backed JSON API.
- `public/assets/study.js`: task planning, UI interactions, persistence, and focus timer.
- `public/assets/app.js`: navigation, reveals, and walkthrough dialog.
- `public/assets/style.css` and `workspace.css`: visual theme and responsive layouts.
- `src/tailwind.css`: Tailwind entry point.
- `scripts/export.mjs`: PHP-rendered static export for the hosted demo.
- `public/assets/studytrack-logo.png`: transparent supplied-logo edit.

## Validation

`python scripts/test_api.py` checks the running PHP server's routes, assets, persistence, step updates, CSRF rejection, and invalid-date rejection using a separate test session. `node scripts/test_ui.cjs` runs DOM integration tests for the planner, dashboard, and timer. These are not visual browser tests.

## Visual reference and logo

Design direction: [Alturos landing page by Barly Design / Uxerflow](https://dribbble.com/shots/26627259-Alturos-Landing-Page). The implementation adapts the dark teal geometry, floating elements, and serif accents to StudyTrack Manager.

The user-supplied STM / Smart Task Mentor logo was processed with the built-in image generation tool to remove its white background, preserving the supplied lettering and colors. Edit prompt: "Remove only the white background, including white negative spaces, to genuine alpha transparency. Preserve the existing graduation-cap/chat/checklist logo, exact blue/navy/teal gradients, proportions, and all lettering verbatim: STM and Smart Task Mentor. Do not redesign, add, recolor, or change any text. Tight clean edges, no white fringe."
