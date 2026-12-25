# Calm display and visible focus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let a student reduce visual competition without hiding selected actions, navigation or alerts.

**Architecture:** Extend the existing Access dialog and apply one attribute on the app root. Load scoped CSS after the existing styles and let high contrast and system colors take precedence.

**Tech Stack:** TypeScript, native DOM, CSS, Vite, Playwright and Vitest.

**Spec:** [Independent study design and release gates](../specs/2026-12-22-signsense-independent-study.md)

## Global Constraints

- Use the existing TypeScript, Vite, native DOM, Vitest and Playwright stack. Add no dependencies, remote resources or new permissions.
- English UI. Keep all new state in memory. Never store or transmit study content, sensor data, search text or accessibility choices.
- Preserve current defaults, public IDs, shortcut opt-out, switch scanning, head and eye navigation, local-only voices, and microphone and camera consent.
- No new global shortcuts, automatic media start, flashing effects or alarm guarantees. Preserve visible alert text, icons and dismissal in all themes.
- Use native controls, visible labels and focus, keyboard access, non-color state cues and targets at least 44 by 44 CSS pixels for new buttons. At 320 CSS pixels allow wrapping and vertical scroll, with no page-wide horizontal scroll.
- Keep existing tests intact. Run the shared release checks in the spec before handoff. A blocked or skipped check is never a pass.

## Review Focus

- R1 — A new session opens in the existing theme.
- R2 — A theme switch must not move keyboard focus.
- R3 — High contrast overrides Calm and deselecting it restores Calm.
- R4 — A narrow screen with large text and forced colors still exposes Close and focus.
- R5 — Restore defaults resets both visual choices and existing shortcuts.

---

## File map

- src/display.css — Calm tokens, component states, system preference rules.
- src/access.ts — Picker and reset logic.
- src/main.ts — Final static style import.
- tests/display.spec.ts — Keyboard, preference and reflow checks.

### Task 1: Calm display and visible focus

**Files:**
- Create: src/display.css
- Modify: src/access.ts, src/main.ts
- Test: tests/display.spec.ts

**Interfaces:**
- Consumes: mountAccess(root: HTMLElement): {shortcuts: () => boolean}, #study-contrast, #access-reset and root.high-contrast.
- Produces: select#display-style labelled “Display style” with values standard and calm. root.dataset.displayStyle is standard or calm. Do not alter mountAccess return type.

- [x] **Step 1: Add the failing regression cases**

Create tests/display.spec.ts with the Playwright imports below.

```ts
import {test, expect} from '@playwright/test'
test('R1–R3 and R5 appearance is reversible', async ({page}) => {
  await page.goto('./')
  const root = page.locator('#app')
  await page.getByRole('button',{name:'Access',exact:true}).click()
  const style = page.getByLabel('Display style')
  await expect(style).toHaveValue('standard')
  await style.focus()
  await style.selectOption('calm')
  await expect(style).toBeFocused()
  const bg = () => root.evaluate(el=>getComputedStyle(el).getPropertyValue('--calm-bg').trim())
  expect(await bg()).toBe('#101820')
  await page.check('#study-contrast')
  expect(await bg()).toBe('')
  await page.uncheck('#study-contrast')
  expect(await bg()).toBe('#101820')
  await page.uncheck('#study-shortcuts')
  await page.check('#study-contrast')
  await page.click('#access-reset')
  await expect(style).toHaveValue('standard')
  await expect(page.locator('#study-shortcuts')).toBeChecked()
  await expect(page.locator('#study-contrast')).not.toBeChecked()
})
test('R4 narrow forced colors', async ({page})=>{
  await page.setViewportSize({width:320,height:600})
  await page.emulateMedia({forcedColors:'active', reducedMotion:'reduce'})
  await page.goto('./')
  await page.getByRole('button',{name:'Access',exact:true}).click()
  await page.getByLabel('Display style').selectOption('calm')
  await page.addStyleTag({content:'html { font-size:200% }'})
  const close=page.getByRole('dialog').getByRole('button',{name:'Close',exact:true})
  await close.focus()
  await expect(close).toBeInViewport()
  await expect(close).toBeFocused()
  expect(await close.evaluate(e=>getComputedStyle(e).outlineStyle)).not.toBe('none')
  expect(await page.locator('dialog[open]').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
})
```

- [x] **Step 2: Confirm the expected failure**

Run `npx playwright test tests/display.spec.ts tests/access.spec.ts tests/access-audit.spec.ts --workers=1`. Expect missing Display style picker. Resolve setup failures separately.

- [x] **Step 3: Add the selector**

In src/access.ts insert Standard and Calm before Restore defaults. Sync root.dataset.displayStyle from the select on change and once at mount. Extend the existing reset handler. Keep high contrast independent. Closing Access returns focus to its opener.

- [x] **Step 4: Set the visual hierarchy**

Import ./display.css last in src/main.ts. Under #app[data-display-style="calm"]:not(.high-contrast) use --calm-bg #101820, surface #1b2834, text #f5f8fa, secondary #c6d5de and boundaries #859bad. Use flat surfaces on .workspace, .sidebar-section, .plot-area, .plot-options and .lecture-tools. Remove decorative glows. Keep primary actions #next, #graph-play and #sound-start teal #76e4cf with #10202b text when enabled. Use outlined secondary buttons, retain existing selected markers and add a 3px inset border on aria-pressed=true or aria-current=page. Keep alert cards, active warnings, real content, disabled states and graph line styles distinct. Do not override hidden, native checkbox or switch styling.

- [x] **Step 5: Respect system settings**

Use :focus-visible with a two-tone 3px white ring and dark outer keyline on buttons, summary, links and inputs. In forced colors use Highlight outline and CanvasText borders, with auto color adjustment. Constrain the Access dialog to viewport minus 24px with internal vertical scroll, wrapped labels and min-width:0. Under prefers-reduced-motion: reduce remove cosmetic animation, transitions and smooth scrolling. Preserve scan timing, audio and functional markers.

- [x] **Step 6: Verify the slice**

Run `npx playwright test tests/display.spec.ts tests/access.spec.ts tests/access-audit.spec.ts --workers=1`. Expect all named cases to pass. Compare the full screenshot matrix and measure actual rendered contrast, especially active navigation and disabled alert controls. Run the shared release checks from the spec and attach evidence for R1–R5.

- [x] **Step 7: Commit the isolated change**

Inspect the diff. Use the following only when all edits to the listed files belong to this task. Otherwise stage only the reviewed hunks with git add -p and add new files explicitly.

```bash
git add -- src/display.css src/access.ts src/main.ts tests/display.spec.ts
git diff --cached --check
git commit -m "Add reversible Calm display and system focus styles"
```

