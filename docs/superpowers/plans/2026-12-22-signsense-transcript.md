# Find a lecture passage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Find spoken terms in existing captions, navigate occurrences and seek only on an explicit action.

**Architecture:** Add an in-memory search module to the lecture tool. It indexes text from the same ordered cues that create transcript buttons and reuses their click handler.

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

- R1 — Typing a term must not seek, autoplay or steal focus.
- R2 — Mixed case and decomposed Unicode find the same word.
- R3 — Repeated terms navigate by cue with wraparound.
- R4 — Empty queries and literal punctuation cannot become regular expressions or markup.
- R5 — Replacing a caption track invalidates the result and leaves no previously searchable text.

---

## File map

- src/transcriptSearch.ts — Pure matching and scoped search controls.
- src/lecture.ts — Track lifecycle and transcript visibility.
- src/workspaces.css — Wrapping, matching cue outline and focus.
- tests/transcript-search.test.ts — Literal search and indexing.
- tests/transcript-search.spec.ts — Seeking and source replacement.

### Task 1: Find a lecture passage

**Files:**
- Create: src/transcriptSearch.ts
- Modify: src/lecture.ts, src/workspaces.css
- Test: tests/transcript-search.test.ts, tests/transcript-search.spec.ts

**Interfaces:**
- Consumes: mountLecture(video: HTMLVideoElement, host: HTMLElement), #transcript, #transcript-toggle, #transcript-cue-N (one-based), VTTCue.text and the existing token-guarded cue handlers.
- Produces: matchCues(texts: readonly string[], query: string): number[] returns zero-based indices. mountTranscriptSearch(list: HTMLOListElement): {setCues(texts: readonly string[]): void, setOpen(open: boolean): void}.

- [x] **Step 1: Add the failing regression cases**

Put the pure cases in tests/transcript-search.test.ts.

```ts
import {test,expect} from 'vitest'
import {matchCues} from '../src/transcriptSearch'
test('R2–R4 cue indices, accents and literal matching',()=>{
  const t=['CAFÉ café','x.y','cafe\u0301','<b>','xyz']
  expect(matchCues(t,' Café ')).toEqual([0,2])
  expect(matchCues(t,'.')).toEqual([1])
  expect(matchCues(t,'<b>')).toEqual([3])
  expect(matchCues(t,' ')).toEqual([])
})
```

Put the browser case in tests/transcript-search.spec.ts.

```ts
import {test,expect} from '@playwright/test'
test('R1 R3 R5 deliberate seek and source reset', async({page})=>{
  await page.goto('./')
  await page.click('#workspace-lecture')
  await page.click('#transcript-toggle')
  const track='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nHill\n\n00:00:08.000 --> 00:00:10.000\nHill again\n'
  await page.locator('#caption-file').setInputFiles({name:'two.vtt',mimeType:'text/vtt',buffer:Buffer.from(track)})
  await expect(page.locator('#transcript button')).toHaveCount(2)
  const field=page.getByLabel('Find in transcript')
  await field.fill('hill')
  await expect(field).toBeFocused()
  const video=page.locator('video.lesson')
  await expect(video).toHaveJSProperty('currentTime',0)
  await page.click('#find-prev')
  await expect(page.locator('#find-count')).toHaveText('2 of 2')
  await page.click('#find-next')
  await expect(page.locator('#find-count')).toHaveText('1 of 2')
  await page.click('#find-next')
  await page.click('#find-seek')
  await expect(video).toHaveJSProperty('currentTime',8)
  await expect(video).toHaveJSProperty('paused',true)
  await page.locator('#caption-file').setInputFiles({name:'new.vtt',mimeType:'text/vtt',buffer:Buffer.from(track.replaceAll('Hill','Bay'))})
  await expect(page.locator('#transcript')).toContainText('Bay')
  await expect(field).toHaveValue('')
  await expect(page.locator('#find-seek')).toBeDisabled()
})
```

- [x] **Step 2: Confirm the expected failure**

Run `npx vitest run tests/transcript-search.test.ts && npx playwright test tests/transcript-search.spec.ts tests/transcript.spec.ts tests/workspace-layout.spec.ts --workers=1`. Expect missing transcriptSearch module and, independently, missing Find in transcript label. Resolve setup failures separately.

- [x] **Step 3: Match without interpreting text**

Implement matchCues in src/transcriptSearch.ts. Trim the query, normalize both sides to NFC, lowercase with toLowerCase and use includes. Return one index per matching cue in source order. Treat whitespace-only as empty.

- [x] **Step 4: Make searching distinct from seeking**

Create a labelled search input with maxlength 120 and autocomplete off, buttons #find-prev “Previous match”, #find-next “Next match”, #find-seek “Jump to match” and polite #find-count before the list. Show “No matches”, “1 of N” or blank for an empty query. Disable stepping below two results and seeking below one. Start at first hit. Wrap both ways. Indicate the candidate with a visible “Match” marker and border separate from aria-current on the playing cue. Never rewrite caption HTML. Only Jump activates the connected indexed cue via its existing button.click() then focuses it. Do not toggle playback.

- [x] **Step 5: Connect lifecycle and layout**

In src/lecture.ts mount once after controls exist. Call setCues([]) on clear and before every render, then pass cue texts when buttons are ready. Reset value, markers and index atomically. Mirror the transcript toggle with setOpen and hide controls when empty. Do not hide nonmatching cues or change switch pagination. In src/workspaces.css wrap the search row, constrain the input, and keep a visible focus indicator.

- [x] **Step 6: Verify the slice**

Run `npx vitest run tests/transcript-search.test.ts && npx playwright test tests/transcript-search.spec.ts tests/transcript.spec.ts tests/workspace-layout.spec.ts --workers=1`. Expect all named cases to pass. Also load a local video with no VTT using the fixture pattern in tests/transcript.spec.ts. Verify “No captions available”, hidden search and no stale results. Search while playing and verify playback continues. Run the shared release checks from the spec and attach evidence for R1–R5.

- [x] **Step 7: Commit the isolated change**

Inspect the diff. Use the following only when all edits to the listed files belong to this task. Otherwise stage only the reviewed hunks with git add -p and add new files explicitly.

```bash
git add -- src/transcriptSearch.ts src/lecture.ts src/workspaces.css tests/transcript-search.test.ts tests/transcript-search.spec.ts
git diff --cached --check
git commit -m "Find caption cues without interrupting lecture playback"
```

