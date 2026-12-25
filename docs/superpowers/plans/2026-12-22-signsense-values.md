# Graph values without sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Expose nine labelled sample rows for keyboard, screen reader and braille comparison without enabling audio.

**Architecture:** Use the existing Plot and sample function to build an optional native table in Graph overview. Pass the actual second-curve flag from the plot owner. Render only when the committed plot changes.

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

- R1 — An off-screen value or discontinuity is never read as zero.
- R2 — Both endpoints are included exactly once.
- R3 — Two functions remain aligned by x even if one has no visible data.
- R4 — Invalid edits leave the last successful table clearly identified.
- R5 — Reading rows must not start sound, move the cursor or create repeated announcements.

---

## File map

- src/graph/valueTable.ts — Bounded sampled rows and table DOM.
- src/graph/valueTable.css — Readable numbers, narrow table wrapping.
- src/graph/overviewPanel.ts — Place the disclosure after overview points.
- src/graph/GraphModePanel.ts — Pass plottedG on both overview.update calls.
- tests/graph-values.test.ts — Endpoint, missing and two-curve semantics.
- tests/graph-values.spec.ts — Accessible names, invalid edits and stable interaction.

### Task 1: Graph values without sound

**Files:**
- Create: src/graph/valueTable.ts, src/graph/valueTable.css
- Modify: src/graph/overviewPanel.ts, src/graph/GraphModePanel.ts
- Test: tests/graph-values.test.ts, tests/graph-values.spec.ts

**Interfaces:**
- Consumes: Plot, Curve from src/graph/types.ts. sample(p: Plot, c: Curve, x: number): number | null from src/graph/mathAnalyzer.ts. mountOverview and its update method. Boolean plottedG from GraphModePanel.
- Produces: type ValueRow = {x:number, f:number|null, g?:number|null}. valueRows(plot: Plot, hasG: boolean): ValueRow[]. mountValueTable(host: HTMLElement): (plot: Plot, hasG: boolean) => void. Extend overview.update(plot: Plot, curve: Curve, hasG: boolean): void.

- [x] **Step 1: Add the failing regression cases**

In tests/graph-values.test.ts add the following.

```ts
import {test,expect} from 'vitest'
import {valueRows} from '../src/graph/valueTable'
import type {Plot} from '../src/graph/types'
test('R1–R3 endpoints and disconnected samples',()=>{
  const plot:Plot={bounds:{xMin:-4,xMax:4,yMin:-5,yMax:5},points:[],notes:[],
    segments:{f:[[{x:-4,y:0},{x:-1,y:3}],[{x:1,y:2},{x:4,y:5}]],g:[]}}
  const rows=valueRows(plot,true)
  expect(rows.map(r=>r.x)).toEqual([-4,-3,-2,-1,0,1,2,3,4])
  expect(rows[0]).toEqual({x:-4,f:0,g:null})
  expect(rows[4]).toEqual({x:0,f:null,g:null})
  expect(rows[8]).toEqual({x:4,f:5,g:null})
  expect(valueRows(plot,false)[0]).not.toHaveProperty('g')
})
```

In tests/graph-values.spec.ts add the following.

```ts
import {test,expect} from '@playwright/test'
test('R4 R5 static values survive an invalid edit',async({page})=>{
  await page.goto('./')
  await page.click('#graph-mode-toggle')
  await page.click('#overview-open')
  const x=page.locator('#graph-x')
  const before=await x.inputValue()
  await page.getByText('Sample values',{exact:true}).click()
  const table=page.getByRole('table',{name:'Last successful plot · Approximate visible samples'})
  await expect(table.getByRole('row')).toHaveCount(10)
  await expect(table.getByRole('columnheader')).toHaveText(['x','f(x)'])
  await expect(table.locator('tbody tr').nth(4).locator('td')).toHaveText('-4.000')
  await expect(x).toHaveValue(before)
  await expect(page.locator('#graph-stop')).toBeDisabled()
  expect(await table.evaluate(t=>t.closest('[aria-live]')===null)).toBe(true)
  const previous=await table.innerText()
  await page.fill('#graph-f','x +')
  await page.press('#graph-f','Enter')
  await expect(page.locator('#graph-error')).toBeVisible({timeout:18000})
  await expect(table).toBeVisible()
  expect(await table.innerText()).toBe(previous)
})
```

- [x] **Step 2: Confirm the expected failure**

Run `npx vitest run tests/graph-values.test.ts && npx playwright test tests/graph-values.spec.ts tests/graph-overview.spec.ts tests/graph-panel.spec.ts --workers=1`. Expect missing valueTable module and, independently, missing Sample values disclosure. Resolve setup failures separately.

- [x] **Step 3: Sample without crossing gaps**

In src/graph/valueTable.ts build nine rows at xMin + i × (xMax − xMin) / 8 for i = 0 through 8. Use xMax directly at i = 8. Call sample once per present curve for each x. Omit g only when hasG is false. Keep null distinct from zero. Never compute a new function or fill gaps.

- [x] **Step 4: Expose an accessible alternative**

Mount native details with summary “Sample values”, table caption “Last successful plot · Approximate visible samples”, thead with scope=col x, f(x) and optional g(x), and tbody with scope=row x headers. Use textContent. Display missing values as “Outside view or undefined”. Use three decimals, remove negative zero and show scientific notation with three fractional digits for nonzero magnitudes below 0.0005 or at least 1000000. If adjacent x labels collide, use String(x) for all x headers. No live region, buttons, cursor events or automatic speech. Import valueTable.css, use tabular numerals and wrap long cells within the viewport.

- [x] **Step 5: Update only on committed changes**

Mount once in #overview-body after .overview-points. Extend the update closure and pass plottedG on successful analysis and curve selection in GraphModePanel. Preserve disclosure state. Compare plot reference and hasG to skip rebuilding identical tables. Keep the table stable when moving the cursor or rejecting an edit. CSV uses one column of values.

- [x] **Step 6: Verify the slice**

Run `npx vitest run tests/graph-values.test.ts && npx playwright test tests/graph-values.spec.ts tests/graph-overview.spec.ts tests/graph-panel.spec.ts --workers=1`. Expect all named cases to pass. Compare the two-curve preset and then CSV with the original plotted samples. Verify row and column headers with a screen reader. Confirm moving X does not rebuild the table. Run the shared release checks from the spec and attach evidence for R1–R5.

- [x] **Step 7: Commit the isolated change**

Inspect the diff. Use the following only when all edits to the listed files belong to this task. Otherwise stage only the reviewed hunks with git add -p and add new files explicitly.

```bash
git add -- src/graph/valueTable.ts src/graph/valueTable.css src/graph/overviewPanel.ts src/graph/GraphModePanel.ts tests/graph-values.test.ts tests/graph-values.spec.ts
git diff --cached --check
git commit -m "Expose a bounded non-audio graph value table"
```

