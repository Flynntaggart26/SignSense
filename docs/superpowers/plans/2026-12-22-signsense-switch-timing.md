# Extra time for switch users Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Give students a predictable extra interval to orient after a scan starts or a choice is made.

**Architecture:** Extend cycle with one optional argument. Use the existing Access dialog and existing pause, release and resume paths. Keep scanning opt-in.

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

- R1 — Existing calls retain their exact cadence.
- R2 — The extra delay applies once per launch and release, never every tick.
- R3 — Holding the switch cannot fire a second action.
- R4 — A late keyup after blur must not restart scanning.
- R5 — The delay resets with Restore defaults and changing it never requests camera access.

---

## File map

- src/switch.ts — Optional timing input, scanner state and lifecycle.
- tests/switch-timing.test.ts — Fake-clock timing and interruption cases.
- tests/switch-timing.spec.ts — Dialog, reset and consent checks.

### Task 1: Extra time for switch users

**Files:**
- Modify: src/switch.ts
- Test: tests/switch-timing.test.ts, tests/switch-timing.spec.ts

**Interfaces:**
- Consumes: Action from src/actions.ts and the existing cycle(actions: Action[], ms: number, show: (action: Action) => void) return object. #switch-interval remains 1000, 2000, 3000 or 5000 ms.
- Produces: cycle(actions: Action[], ms: number, show: (action: Action) => void, extraMs = 0), unchanged return type. #switch-extra offers values 0, 1000 and 2000.

- [x] **Step 1: Add the failing regression cases**

In tests/switch-timing.test.ts use a jsdom environment.

```ts
// @vitest-environment jsdom
import {test,expect,vi,afterEach} from 'vitest'
import {cycle} from '../src/switch'
afterEach(()=>{vi.useRealTimers()})
test('R1–R4 first scan, hold, release and lost focus',()=>{
  vi.useFakeTimers()
  const run=vi.fn(), seen:string[]=[]
  const list=['a','b'].map(id=>({id,label:id,element:document.createElement('button'),run}))
  const start=(extra=0)=>cycle(list,2000,a=>seen.push(a.id),extra)
  const base=start()
  vi.advanceTimersByTime(2000)
  expect(seen).toEqual(['a','b'])
  base.stop()
  seen.length=0
  const scan=start(1000)
  vi.advanceTimersByTime(2999)
  expect(seen).toEqual(['a'])
  vi.advanceTimersByTime(2001)
  expect(seen).toEqual(['a','b','a'])
  scan.press()
  scan.press()
  vi.advanceTimersByTime(8000)
  expect(run).toHaveBeenCalledTimes(1)
  scan.release(list)
  vi.advanceTimersByTime(2999)
  expect(seen.at(-1)).toBe('a')
  vi.advanceTimersByTime(1)
  expect(seen.at(-1)).toBe('b')
  scan.press()
  scan.pause()
  const count=seen.length
  scan.release(list)
  vi.advanceTimersByTime(9000)
  expect(seen).toHaveLength(count)
  scan.stop()
})
```

In tests/switch-timing.spec.ts use the browser.

```ts
import {test,expect} from '@playwright/test'
test('R5 timing is reversible without capture',async({page})=>{
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{
    document.documentElement.dataset.capture='yes'
    throw new Error('unexpected capture')
  }})
  await page.goto('./')
  await page.getByRole('button',{name:'Access',exact:true}).click()
  const delay=page.getByLabel('Extra time after a choice')
  await expect(delay).toHaveValue('0')
  await delay.selectOption('2000')
  await page.click('#access-reset')
  await expect(delay).toHaveValue('0')
  await expect(page.locator('html')).not.toHaveAttribute('data-capture','yes')
})
```

- [x] **Step 2: Confirm the expected failure**

Run `npx vitest run tests/switch-timing.test.ts tests/switch.test.ts && npx playwright test tests/switch-timing.spec.ts tests/switch.spec.ts tests/graph-switch.spec.ts --workers=1`. Expect the first timer advances too soon, and running the browser command separately shows a missing delay selector. Resolve setup failures separately.

- [x] **Step 3: Adjust only the first timeout**

In src/switch.ts extend schedule(ticket: number, extra = 0) to wait ms + extra. Pass the validated extraMs at initial scheduling and after a held action releases. Use zero on recursive ticks. Keep update semantics unchanged. Show the candidate immediately. Accept only 1000 or 2000 as nonzero extras.

- [x] **Step 4: Handle interrupted presses**

On pause clear held and timeout and invalidate outstanding callbacks using generation. Ignore release while paused or stopped. In launch stop the previous scanner before creating a new one. Keep the existing blur, hidden tab, Escape and Tab listeners. Only explicit Resume starts another cycle.

- [x] **Step 5: Expose a plain-language preference**

Add the labelled select beside #switch-interval with Off, 1 second and 2 seconds in value order. Include “Also applies when scanning starts. Changes take effect on start or resume.” Read Number(extra.value) in launch. Use addEventListener on #access-reset so the existing reset handler still runs. Do not reset unrelated fields.

- [x] **Step 6: Verify the slice**

Run `npx vitest run tests/switch-timing.test.ts tests/switch.test.ts && npx playwright test tests/switch-timing.spec.ts tests/switch.spec.ts tests/graph-switch.spec.ts --workers=1`. Expect all named cases to pass. With the switch held, change windows, release and return. Confirm no selection fires until a fresh press after Resume. Verify the first and second delays with a real switch. Run the shared release checks from the spec and attach evidence for R1–R5.

- [x] **Step 7: Commit the isolated change**

Inspect the diff. Use the following only when all edits to the listed files belong to this task. Otherwise stage only the reviewed hunks with git add -p and add new files explicitly.

```bash
git add -- src/switch.ts tests/switch-timing.test.ts tests/switch-timing.spec.ts
git diff --cached --check
git commit -m "Give switch users optional orientation time after each choice"
```

