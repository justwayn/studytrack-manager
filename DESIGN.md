---
name: StudyTrack Manager
description: Calm Productivity for an academic workspace
colors:
  workspace-background: "#0e1519"
  workspace-surface: "#152329"
  raised-surface: "#192c31"
  input-surface: "#101c21"
  subtle-border: "#30434a"
  text: "#edf1f1"
  secondary-text: "#b0c6c9"
  muted-mint: "#a8d7c5"
  soft-white-action: "#eff4f3"
  on-light-action: "#111b1c"
  high-priority: "#d3aa86"
  low-priority: "#9dbba2"
  past-due: "#e89595"
typography:
  profile-heading:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "clamp(30px, 4vw, 42px)"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  editorial:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontWeight: 400
  dashboard-panel-heading:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
  profile-field:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "16px"
rounded:
  control: "8px"
  panel: "12px"
  pill: "999px"
spacing:
  compact-gap: "8px"
  grid-gap: "16px"
  section-gap: "20px"
  roomy-gap: "24px"
components:
  profile-save:
    backgroundColor: "{colors.soft-white-action}"
    textColor: "{colors.on-light-action}"
    rounded: "{rounded.pill}"
    height: "44px"
  profile-input:
    backgroundColor: "{colors.input-surface}"
    typography: "{typography.profile-field}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "8px 12px"
---

## Overview

**Calm Productivity.** Put the next academic action in the clearest position. Flat surfaces, measured typography, and the original STM logo identify the workspace. Keep the existing motivational sidebar as a quiet companion.

Landing and authentication may use more expressive contrast, gradients, or entrance motion where the current styles establish them. Inside the workspace and profile, prioritize legibility, practical density, and a steady hierarchy.

## Colors

Use the workspace background for the shell and cool blue-teal for work surfaces. Use mint for focus and selection, soft white for primary actions such as Save profile, and existing page-specific treatments where deliberate. Keep due urgency explicit in text. On Dashboard and Deadlines, amber and sage priority markers have a different role from past-due red and near-term timing. The frontmatter records representative values from [workspace](apps/studytrack-next/styles/workspace-dashboard.css), [Deadlines](apps/studytrack-next/styles/workspace-deadlines.css), [Profile](apps/studytrack-next/styles/profile.css), and [legacy base styles](apps/studytrack-next/public/assets/style.css) used by Next.js. Shared workspace values live in the [app stylesheet](apps/studytrack-next/styles/tailwind.css). Route-level variants keep their existing treatment.

## Typography

Use DM Sans for controls, labels, body, and most headings. Apply Instrument Serif selectively in italic editorial headings. Regular-to-medium weights establish hierarchy. Dashboard metadata uses 12–13 px with 14 px assignment titles. Use tabular numerals for timing and metrics where the component already does.

## Layout

Use 20–24 px between major workspace groups and 8–16 px for related controls. Use content-width queries where a sidebar changes available width, such as Dashboard and Focus at 720 px, Planner at 620/460/355 px, and Deadlines at 540 px. Their short-screen rules also consider an 850 px viewport height. The phone sidebar drawer uses 767 px, Calendar switches to an agenda at 850 px viewport width, and Profile stacks at 680 px. Breakpoints belong to their surfaces.

- **Dashboard and Planner:** Shorten overview rows on compact screens. Keep next steps and assignment controls near the top. Preserve the desktop progress ring and disclose checklist detail on demand.
- **Study routine:** Use a compact Monday–Sunday strip in Planner. In the editor, align weekday controls, time fields, and daily totals in one row on desktop. Stack each day's time fields below its label on phones. Keep the availability bars and weekly totals together, with Save and Cancel visible below the scrolling area.
- **Schedule recovery:** Show the suggestion inline, with a divided date-and-minutes list and a quiet dismissal action. Open the review only on request. Show each assignment's date changes in a scrollable list with a persistent Apply and Cancel footer.
- Group bell reminders by assignment and let the list scroll inside the popover. Keep the preferences and recovery links visible on short screens.
- **Focus:** Use a spacious template grid or a compact duration selector, with the timer and primary action together.
- **Deadlines and Calendar:** Lead with due timing and actionable assignments. Calendar pairs a month with a selected-day agenda on wider layouts and uses date groups on phones.
- **Profile:** Standalone brand and back link, 1040 px content measure, and one 35:65 editor. Stack identity and fields on phones, with a full-width save action.

## Elevation & Depth

Use subtle borders and small shifts in surface color for ordinary grouping. Reserve overlays and existing backdrop treatments for modal interaction. Avoid decorative gradients and shadows on workspace panels.

## Shapes

Use 12 px panels, 8 px compact controls, and pill actions where established. Keep the circular avatar. Use single surfaces and dividers before nested containers.

## Components

Reuse the [component inventory](docs/COMPONENTS.md). Pair Lucide icons with a visible or accessible label. Use 48 px floating-label text fields and Radix Select where established, with 44 px touch targets for primary and narrow-layout controls. Dialogs and popovers need keyboard dismissal, appropriate labels, and predictable focus return. Retain lightweight CSS motion or locally scoped component motion. Workspace navigation scrolls natively and shows actual loading state. Respect reduced motion and preserve visible focus, error messages, and reflow.

## Do's and Don'ts

- Lead with the task and use real student information or clearly labeled fixture content.
- Keep helper copy close to its control. Use stable filters and make status readable without color.
- Avoid repeated metrics, filler badges, oversized headings, nested cards, decorative gradients, and animations that delay work.
