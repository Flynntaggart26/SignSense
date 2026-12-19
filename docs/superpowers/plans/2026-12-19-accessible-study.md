# SignSense Accessible Study Session Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable a camera-free read, highlight, recall and lecture review session with direct keyboard access or a single switch after setup.

**Architecture:** Keep mountStudy and its four-command dispatcher compatible with the live and scripted inputs. Add a shared action registry for semantic controls and a separate switch timer that can select only available actions. Preserve the original study instance during simulation.

**Tech Stack:** Existing TypeScript, Vite, PDF.js, native HTML controls, WebVTT, Vitest, Playwright and development-only @axe-core/playwright.

**Spec:** [Accessible study session design brief](../specs/2026-12-19-accessible-study.md)

## Global Constraints

- Keep the existing Vite and TypeScript app static, local and account-free. No runtime third-party requests, telemetry, recording or new persistent storage.
- All study actions must work without a camera, model, mouse, timed gesture or simultaneous keypress.
- Keep the existing hand tracker opt-in. Preserve the missing-model guard, CSV consent flow and clearly labeled 30-second simulation.
- Target WCAG 2.2 AA for the study workflow. Do not claim conformance or user benefit from automated tests alone.
- No head tracking, video ingestion, new model training, OCR, deployment or participant recruitment in this release.

## Review Focus

1. A shortcut can interfere with the browser, a screen reader or text entry. Preserve modified, composing and native input events (T1).
2. Large text or a mixed PDF can hide the active passage. Preserve position and allow traversal in both directions (T2).
3. An invalid replacement file can erase a student's source and notes. Keep the previous session usable (T3).
4. A held switch or a stale timer can execute twice or after suspension. Require release and explicit resume (T6).
5. Canceling a tour during slow loading can reset the real desk or reopen capture. Preserve the original instance and reject late callbacks (T7).

---

## File map and review order

| Owner | Responsibility |
|---|---|
| T1 • src/access.ts, src/actions.ts | Preferences, keyboard policy, accessible actions and status |
| T2 • src/reader.ts | Page and passage identity, view and scan navigation |
| T3 • src/marks.ts | Saved passages, undo and safe replacement |
| T4 • src/cards.ts | Session recall deck, editor and source return |
| T5 • src/lecture.ts | Captions, transcript and media lifecycle |
| T6 • src/switch.ts | Timed selection, pause and cancellation |
| T7 • src/tour.ts | Separate preview instance and cleanup |
| T8 • tests/access-audit.spec.ts, docs/presentation/ | Release checks, user evaluation and talk |

Keep src/study.ts as the workspace coordinator. src/main.ts owns camera, collection and preview lifecycle. Extract only the behavior owned by each task. Preserve existing coverage. In tests/study.spec.ts adapt the mixed scan assertion to step through tall scans before expecting the next text page and assert Play then Pause for the changing media label. Stage tests/study.spec.ts in T2 and T5 respectively. Preserve relative asset URLs and HTML identifiers used by tests. Check the baseline at fd2dbfe. Work on a new codex/ branch. Run npm ci, npm test and npm run build first. Use a fresh Playwright server on 5181 in T1 to avoid testing a stale preview on 5180. Keep the existing fake-camera flags. Do not access a physical webcam.

**Priority** • T1–T5 deliver the untimed study workflow. T6 is the signature university demonstration. T7 protects the real session. T8 gates presentation claims. Head movement is a separate later project. If time is short, demonstrate only verified flows.

**Test convention** • Each browser block goes in the named new spec with test and expect from @playwright/test. Add test.beforeEach(async ({page}) => { await page.goto('./'); await expect(page.locator('#reader canvas.pdf-page[data-rendered=true]').first()).toBeVisible() }) including the tour test, which delays only the second load. Use the accessible names in assertions as UI copy. Use native buttons. For each task the red run should fail on the named missing behavior, never on an unrelated setup error. Run the full existing suite after changes to shared input routing.

### Task 1: Make commands predictable and optional

**Files**
- Create: src/access.ts src/actions.ts
- Modify: src/main.ts src/study.ts src/style.css playwright.config.ts
- Test: tests/access.spec.ts

Before testing change Playwright baseURL, webServer.url and command to port 5181 with --strictPort and reuseExistingServer:false. Preserve localhost proxy exclusions.

**Interfaces**
- Consumes: mountStudy(root:HTMLElement):(command:Command)=>void, existing Command, #app and #demo-start.
- Produces: src/actions.ts exports Action={id:string,label:string,run:()=>void}, available(root:HTMLElement):Action[] and announce(root:HTMLElement,text:string):void. src/access.ts exports mountAccess(root:HTMLElement):{shortcuts:()=>boolean} and shortcut(e:KeyboardEvent,enabled:boolean):Command|'demo'|null.

- [ ] **Step 1. Write the failing test** in `tests/access.spec.ts`.

```ts
test('browser shortcuts and opt-out', async ({page})=>{
  const canceled = await page.evaluate(()=>[
    {ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{repeat:true}
  ].map(init=>!document.body.dispatchEvent(new KeyboardEvent('keydown',
    {key:'h',bubbles:true,cancelable:true,...init}))))
  expect(canceled).toEqual([false,false,false,false,false])
  const open=page.getByRole('button',{name:'Access',exact:true})
  await open.click()
  await page.getByLabel('Study shortcuts').uncheck()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await page.keyboard.press('h')
  await expect(page.locator('#reader mark')).toHaveCount(0)
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/access.spec.ts`. Expect modified H is consumed or Access is absent.


- [ ] **Step 3.** Build the native Access dialog and skip link in src/access.ts. Apply in-memory contrast and shortcut preferences, restore defaults, focus the opener on close and preserve native Escape. Provide a single polite atomic study status in #app. Avoid duplicating camera status.

- [ ] **Step 4.** Replace the study key listener with shortcut. Map unmodified Up, Down, F, H and F2 to back, next, flip, mark and demo. Ignore prevented, modified, composing, repeat, dialog, editable, native media and form inputs. Require enabled and visible action before preventDefault. Disallow dispatch in collection or scripted playback. Reserve Space for native controls outside switch mode.

- [ ] **Step 5.** In src/actions.ts derive available from visible enabled buttons with data-action and unique IDs, scoped to the active workspace or dialog. Use each button’s click handler as the shared path and recheck availability on execution. Exclude destructive, file, camera, collection and demo commands from switch choices.

- [ ] **Step 6.** Style the spec's control sizes, visible focus, high contrast, forced colors, scroll margins and reduced motion in src/style.css. Keep the original field guide palette for normal mode.

- [ ] **Step 7. Verify** with `npx playwright test tests/access.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Run npx playwright test tests/study.spec.ts tests/replay.spec.ts and expect all green.

- [ ] **Step 8. Commit** the verified change.

```sh
git add -- src/access.ts src/actions.ts src/main.ts src/study.ts src/style.css playwright.config.ts tests/access.spec.ts
git commit -m "Protect keyboard shortcuts and expose access preferences"
```

### Task 2: Make the reader usable at large text sizes

**Files**
- Create: src/reader.ts
- Modify: src/study.ts src/access.ts src/style.css
- Test: tests/reading.spec.ts

**Interfaces**
- Consumes: T1 available and announce, existing PDF.js loader and tests/mixed.pdf.
- Produces: src/reader.ts exports Passage={id:string,page:number,text:string,scan:boolean}, Reader={current:()=>Passage|null,go:(id:string)=>boolean,move:(delta:1|-1)=>void,view:(mode:'original'|'reading')=>void}. mountReader(host:HTMLElement):Reader. Each current element exposes data-passage and aria-current=true.

- [ ] **Step 1. Write the failing test** in `tests/reading.spec.ts`.

```ts
test('reflow retains place and mixed pages',async({page})=>{
  await page.setViewportSize({width:320,height:640})
  const old=await page.locator('#reader [aria-current=true]').getAttribute('data-passage')
  await page.locator('#pdf-file').setInputFiles('tests/mixed.pdf')
  await expect(page.locator('#reader [aria-current=true]')).not.toHaveAttribute('data-passage',old!)
  const current=page.locator('#reader [aria-current=true]')
  await expect(current).toHaveAttribute('data-page','1')
  await page.getByRole('button',{name:'Reading view'}).click()
  const id=await current.getAttribute('data-passage')
  await page.getByLabel('Text size').selectOption('200')
  await expect(current).toHaveAttribute('data-passage',id!)
  expect(await page.locator('#reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
  for(const [key,target] of [['next','2'],['next','3'],['back','2'],['back','1']]){
    for(let i=0;i<50 && await current.getAttribute('data-page')!==target;i++)
      await page.locator('#'+key).click()
    await expect(current).toHaveAttribute('data-page',target)
    if(target==='2') await expect(page.locator('#mark')).toBeDisabled()
  }
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/reading.spec.ts`. Expect no current passage with page identity.

- [ ] **Step 3.** Move existing step navigation into mountReader. Assign document generation, 1-based page and 1-based ordinal as the passage ID. Preserve PDF.js cancelation, nearby rendering, existing pageshow restoration and #reader. Add data-page and roving tabindex. Do not move DOM focus on passive changes.

- [ ] **Step 4.** Render selectable extracted text once in Reading view. Use textContent, 1/1.25/1.5/2 rem with unitless line heights 1.5 or 2. Preserve ID on changes and expose position through announce. Treat original canvas as decorative only where an equivalent text rendering exists. Label image-only pages and state limitations.

- [ ] **Step 5.** Provide Original view, Reading view, Text size and Line spacing controls. Scroll a scan by 80% of the visible reader height, clamp to its boundaries before advancing and enter at the bottom when moving backward. Disable smooth motion when reduced motion is requested.

- [ ] **Step 6. Verify** with `npx playwright test tests/reading.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Re-run tests/study.spec.ts via npx playwright test tests/study.spec.ts. Confirm original appearance and cached navigation survive.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- src/reader.ts tests/study.spec.ts src/study.ts src/access.ts src/style.css tests/reading.spec.ts
git commit -m "Add reflow and stable passage navigation"
```

### Task 3: Keep a recoverable list of passages

**Files**
- Create: src/marks.ts
- Modify: src/reader.ts src/study.ts src/style.css
- Test: tests/marks.spec.ts

**Interfaces**
- Consumes: T2 Reader, Passage and T1 actions.
- Produces: src/marks.ts exports createMarks():{toggle:(p:Passage)=>void,list:()=>Passage[],undo:()=>void,clear:()=>void}. Reader gains replace(file:File|string):Promise<boolean> where string means pasted text.

- [ ] **Step 1. Write the failing test** in `tests/marks.spec.ts`.

```ts
test('bad replacement preserves marks',async({page})=>{
  await page.locator('#mark').click()
  await page.locator('#pdf-file').setInputFiles({
    name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')})
  await page.getByRole('button',{name:'Replace document'}).click()
  await expect(page.getByText('Could not open document',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Saved passages'}).click()
  await expect(page.locator('#saved-list li')).toHaveCount(1)
  await page.getByRole('button',{name:'Undo highlight change'}).click()
  await expect(page.locator('#saved-list li')).toHaveCount(0)
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/marks.spec.ts`. Expect replacement has no confirmation or loses state.

- [ ] **Step 3.** Use a Map keyed by passage ID and one reversible change. Ignore scans. Render marks from state across views, use aria-pressed on #mark, and include page, excerpt, Return to passage and Remove controls in #saved-list. Keep focus on the next item or list heading after removal.

- [ ] **Step 4.** Stage PDF parsing or trimmed nonempty pasted paragraphs separately. Confirm replacement for marked documents. Swap only the latest successful load, then clear marks and release old resources. Keep old state on cancel or error. Never execute pasted HTML. Show session lifetime and accessible extraction limitations.

- [ ] **Step 5.** Add Saved passages, Paste text and Undo highlight change controls. Show a labeled textarea with explicit Use text and Cancel. Return to the active passage when closing the list.

- [ ] **Step 6. Verify** with `npx playwright test tests/marks.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Check paste of literal <b>test</b> renders the brackets, and Cancel leaves the previous document unchanged.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- src/marks.ts src/reader.ts src/study.ts src/style.css tests/marks.spec.ts
git commit -m "Preserve study notes across reader changes and failed uploads"
```

### Task 4: Create recall cards without typing

**Files**
- Create: src/cards.ts
- Modify: src/study.ts src/style.css
- Test: tests/recall.spec.ts

**Interfaces**
- Consumes: T3 list(), T2 Reader.go and T1 announce.
- Produces: src/cards.ts exports Card={question:string,answer:string,sourceId:string|null}, fromPassage(p:Passage):Card and mountCards(host:HTMLElement,reader:Reader):{add:(card:Card)=>void,move:(cmd:Command)=>void,clearMine:()=>void}.

- [ ] **Step 1. Write the failing test** in `tests/recall.spec.ts`.

```ts
test('save, recall and return',async({page})=>{
  const active=page.locator('#reader [aria-current=true]')
  const id=await active.getAttribute('data-passage')
  const answer=await active.innerText()
  await page.locator('#mark').click()
  for(const name of ['Saved passages','Make card','Save card'])
    await page.getByRole('button',{name,exact:true}).click()
  await expect(page.locator('#card-text')).toContainText('page 1')
  await page.locator('#flip').click()
  await expect(page.locator('#card-text')).toHaveText(answer)
  await page.getByRole('button',{name:'Return to source'}).click()
  await expect(active).toHaveAttribute('data-passage',id!)
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/recall.spec.ts`. Expect Make card is missing.

- [ ] **Step 3.** Use the default question “What did you highlight on page N?” with the passage as answer. Offer labeled fields in a dialog. Reject blank values, preserve edits on validation errors and support cancel. Prevent duplicate saves from repeated activation.

- [ ] **Step 4.** Keep Sample and My cards separate. Select the new question on Save card. Expose Flip, Back, Next and Return to source where available. Announce side, position and content once. Reset side on navigation. Preserve the sample deck’s existing questions.

- [ ] **Step 5.** Extend replacement confirmation to include My cards even if the last mark was removed. Clear the source-bound deck on successful replacement only. Explain this in the dialog.

- [ ] **Step 6. Verify** with `npx playwright test tests/recall.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Check canceling the editor returns to Make card and switching decks never mixes sources.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- src/cards.ts src/study.ts src/style.css tests/recall.spec.ts
git commit -m "Turn saved passages into source-linked flashcards"
```

### Task 5: Make lecture content navigable without audio

**Files**
- Create: src/lecture.ts
- Modify: src/study.ts src/style.css
- Test: tests/transcript.spec.ts

**Interfaces**
- Consumes: Existing video.lesson, public/demo/lesson.vtt, T1 actions.
- Produces: src/lecture.ts exports mountLecture(video:HTMLVideoElement,host:HTMLElement):{leave:()=>void,load:(file:File,captions?:File)=>void,dispose:()=>void}.

- [ ] **Step 1. Write the failing test** in `tests/transcript.spec.ts`.

```ts
test('seek without autoplay',async({page})=>{
  await page.locator('[data-tab=Lecture]').click()
  await page.getByRole('button',{name:'Transcript'}).click()
  const cues=page.locator('#transcript button')
  await expect(cues).toHaveCount(4)
  await cues.nth(2).click()
  const video=page.locator('video.lesson')
  await expect(video).toHaveJSProperty('currentTime',16)
  await expect(video).toHaveJSProperty('paused',true)
  await page.locator('#flip').click()
  await expect(video).toHaveJSProperty('paused',false)
  await page.locator('[data-tab=Cards]').click()
  await expect(video).toHaveJSProperty('paused',true)
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/transcript.spec.ts`. Expect Transcript is absent.

- [ ] **Step 3.** Build timestamped buttons from the loaded text track in hidden or showing mode. Read cue text safely, seek to startTime, preserve paused state and set aria-current without moving focus or announcing every cue. Handle late loads using a source token.

- [ ] **Step 4.** Expose Captions, Transcript, Back 10 seconds and speed choices 0.75×, 1×, 1.25× and 1.5×. Preserve native controls. Keep #flip and its label synchronized with actual playback and rejection. Call leave on workspace exit.

- [ ] **Step 5.** On local replacement detach bundled captions, transcript and poster. Support a separate local .vtt picker, clear obsolete URLs on replacement or disposal and show “No captions available” on missing or invalid tracks.

- [ ] **Step 6. Verify** with `npx playwright test tests/transcript.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Verify a local copy of lesson.mp4 initially shows zero cues, then four after adding lesson.vtt. Run the replay spec to detect media regressions.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- src/lecture.ts tests/study.spec.ts src/study.ts src/style.css tests/transcript.spec.ts
git commit -m "Add synchronized transcript and local caption support"
```

### Task 6: Run a complete study loop with one switch

**Files**
- Create: src/switch.ts tests/switch.test.ts
- Modify: src/main.ts src/study.ts src/access.ts src/style.css
- Test: tests/switch.spec.ts

**Interfaces**
- Consumes: T1 available(root), T2–T5 visible controls, existing gesture pause and camera stop.
- Produces: src/switch.ts exports cycle(actions:Action[],ms:number,show:(a:Action)=>void):{press:()=>void,release:()=>void,stop:()=>void} and mountSwitch(root:HTMLElement):{pause:()=>void,active:()=>boolean}.

- [ ] **Step 1. Write the failing test** in `tests/switch.spec.ts`.

```ts
test('held space and background cannot repeat',async({page})=>{
  await page.clock.install()
  await page.getByRole('button',{name:'Start switch control',exact:true}).first().click()
  const choice=page.locator('#switch-choice')
  await expect(choice).toHaveText('Next')
  const active=page.locator('#reader [aria-current=true]')
  const before=await active.getAttribute('data-passage')
  await page.keyboard.down('Space')
  await expect(active).not.toHaveAttribute('data-passage',before!)
  const once=await active.getAttribute('data-passage')
  await page.keyboard.down('Space')
  await page.clock.runFor(6000)
  await page.keyboard.up('Space')
  await expect(active).toHaveAttribute('data-passage',once!)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.clock.runFor(10000)
  await expect(page.locator('#switch-choice')).toHaveText('Paused')
  await expect(active).toHaveAttribute('data-passage',once!)
})
```

Add this second case in the same file. Use “Saved item 1” as the compact scanning label for the first saved excerpt. Keep its full text available to assistive technology.

```ts
test('one key from passage to recall and back',async({page})=>{
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now()+3000))
  const active=page.locator('#reader [aria-current=true]')
  const id=await active.getAttribute('data-passage')
  const answer=await active.innerText()
  await page.getByRole('button',{name:'Start switch control',exact:true}).first().click()
  const choice=page.locator('#switch-choice')
  async function select(label:string){
    for(let i=0;i<6 && await choice.innerText()!==label;i++)
      await page.clock.runFor(2000)
    await expect(choice).toHaveText(label)
    await page.keyboard.press('Space')
  }
  for(const label of ['Highlight','Saved passages','Saved item 1','Make card','Save card','Flip'])
    await select(label)
  await expect(page.locator('#card-text')).toHaveText(answer)
  await select('Return to source')
  await expect(active).toHaveAttribute('data-passage',id!)
  await select('Pause')
  await expect(choice).toHaveText('Paused')
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/switch.spec.ts`. Expect switch start is absent.

- [ ] **Step 3.** In tests/switch.test.ts use vi.useFakeTimers with two spy actions. Assert first shown immediately, second only at 2000 ms, two press calls without release run it once and stop prevents further calls after 10000 ms. Run npm test -- tests/switch.test.ts before implementation and confirm missing module.

- [ ] **Step 4.** Implement cycle using one timeout. Freeze on keydown, suppress repeat and paired native Space click, rebuild on release from fresh actions. Cancel stale callbacks via a generation counter. Pause on empty list, blur, hidden page, Escape or lost focus. A held key cannot reactivate after focus returns.

- [ ] **Step 5.** Expose a first-focus Start switch control button and Access settings at 1000/2000/3000/5000 ms. Keep focus on a native selection button with #switch-choice text in the active scope, including dialogs. Show a high-contrast ring on the candidate. Tab exits scanning without trapping focus. Pause leaves Resume switch control focused for explicit Space activation on return without stealing focus from another app.

- [ ] **Step 6.** Use at most six choices per level. For the handout start with Next, Back, Highlight, Saved passages, Workspaces, Pause. Replace unavailable actions with nothing. Workspaces opens Handout, Cards, Lecture, Reading options, Return and Pause. Use nested lists with Back for overflow, saved item actions and transcript cues. Include Save card and Cancel inside the editor. Selectors must reach Flip, Return to source, Play / pause and Back 10 seconds. Never auto-select. Stop the camera and pause live gestures on entry. Block conflicting starts during collection or replay.

- [ ] **Step 7. Verify** with `npx playwright test tests/switch.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Run npm test -- tests/switch.test.ts and traverse the T4 sequence using Space alone after setup. Record every selection and missed cycle. Confirm Escape, Tab and visible Pause all work.

- [ ] **Step 8. Commit** the verified change.

```sh
git add -- src/switch.ts tests/switch.test.ts src/main.ts src/study.ts src/access.ts src/style.css tests/switch.spec.ts
git commit -m "Enable single-switch study with explicit pause and release guards"
```

### Task 7: Protect the desk during the guided preview

**Files**
- Create: src/tour.ts
- Modify: src/main.ts src/study.ts src/style.css tests/replay.spec.ts tests/privacy.spec.ts
- Test: tests/tour.spec.ts

**Interfaces**
- Consumes: T6 pause, mountStudy, resetStudy, existing replay and gate, camera stop and demo run ID.
- Produces: src/tour.ts exports openTour(root:HTMLElement):{ready:Promise<boolean>,close:()=>void}. mountStudy gains optional options:{preview?:boolean,signal?:AbortSignal} as its second argument.

- [ ] **Step 1. Write the failing test** in `tests/tour.spec.ts`.

```ts
test('cancel late restore without losing work',async({page})=>{
  await page.locator('#mark').click()
  const marked=await page.locator('#reader mark').innerText()
  let release!:()=>void
  const wait=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/demo/notes.pdf',async r=>{await wait; await r.continue()})
  const request=page.waitForRequest('**/demo/notes.pdf')
  await page.locator('#demo-start').click()
  await request
  await page.locator('#demo-stop').click()
  release()
  await expect(page.locator('#reader mark')).toHaveText(marked)
  await expect(page.locator('#demo-start')).toBeFocused()
  await expect(page.locator('#camera-start')).toBeEnabled()
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/tour.spec.ts`. Expect reset removes the original mark.

- [ ] **Step 3.** Detach the live study subtree into a DocumentFragment with its own listeners and object URLs intact. Preserve #app, global controls and status nodes. Insert a scoped sample workspace in its place. Avoid duplicate IDs and duplicate listeners. Scope selectors to their workspace and suppress keyboard registration for the sample. Do not call resetStudy on the real desk.

- [ ] **Step 4.** Keep demo-start and demo-stop outside the exchanged subtree. Stop capture and scanning, pause real media, refuse active collection. Gate scripted actions on a single successful sample load. Maintain current user-activation handling for sample media. Show “Simulated gestures · camera off” and a persistent Stop preview control.

- [ ] **Step 5.** On stop, Escape, failure, page hide or completion abort sample operations, invalidate callbacks, clean sample URLs and restore the same real nodes, scroll, source, marks, card face and lecture position. Return focus to the opener when visible. Do not restart inputs or media. Retain the existing 30-second timing and adapt replay tests to assert the sample during replay and real content afterward.

- [ ] **Step 6. Verify** with `npx playwright test tests/tour.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Run npx playwright test tests/replay.spec.ts tests/privacy.spec.ts tests/camera-runtime.spec.ts. Expect zero external traffic and zero camera calls during the tour. Verify cancel after loading a local file leaves its filename and marks intact.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- src/tour.ts src/main.ts src/study.ts src/style.css tests/replay.spec.ts tests/privacy.spec.ts tests/tour.spec.ts
git commit -m "Isolate the camera-free tour from student work"
```

### Task 8: Verify accessibility and rehearse a reproducible presentation

**Files**
- Create: docs/presentation/demo.md docs/presentation/evidence.md docs/presentation/feedback.md
- Modify: README.md package.json package-lock.json
- Test: tests/access-audit.spec.ts

**Interfaces**
- Consumes: T1–T7 actual UI and local fixtures. Install @axe-core/playwright as a development dependency with npm install -D @axe-core/playwright before the red run.
- Produces: An evidence table with build, date, OS, browser, input, task, expected and observed outcome, issue, retest and claim status. No runtime audit code.

- [ ] **Step 1. Write the failing test** in `tests/access-audit.spec.ts`.

```ts
import AxeBuilder from '@axe-core/playwright'
test('narrow desk audit',async({page})=>{
  await page.setViewportSize({width:320,height:640})
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const tab of ['PDF','Cards','Lecture']){
    await page.locator('[data-tab='+tab+']').click()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    const result=await new AxeBuilder({page}).withTags(
      ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
    expect(result.violations).toEqual([])
  }
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/access-audit.spec.ts`. Expect any genuine accessibility violation. If already green, verify the test detects a temporary unnamed button in the test DOM and remove the negative control.

- [ ] **Step 3.** Resolve audit failures in the owning T1–T7 modules, adding regression assertions for each. Never hide production controls from the accessibility tree to pass an audit. Check dialogs, reflow, paused switch and transcript states with the same audit. Stage only modules actually changed.

- [ ] **Step 4.** Write docs/presentation/evidence.md with rows for keyboard-only, NVDA with Chromium on Windows, VoiceOver with Safari when available, single Space emulation, hardware switch, forced colors, reduced motion, 200% text, 400% zoom and touch. Check visible focus, activation area, contrast, heading structure, duplicate speech, switch recovery and caption timing. Mark unavailable combinations untested.

- [ ] **Step 5.** In docs/presentation/feedback.md use the protocol below. In docs/presentation/demo.md provide the timed talk, setup, fallback and reset below. Link both and the evidence table from README.md. Include known limitations, consent, sample data scope and the separate future head-input boundary.

- [ ] **Step 6. Verify** with `npx playwright test tests/access-audit.spec.ts` and `npm run build`. Expect all cases and compilation to pass. Run npm test, npx playwright test and the Python training suite with python -m pytest training/test_train.py. Record counts and reasons for skips. Test dist mounted at /signsense/ with a local static server. Check the entire live sequence below after disconnecting the external network. No publishing.

- [ ] **Step 7. Commit** the verified change.

```sh
git add -- docs/presentation/demo.md docs/presentation/evidence.md docs/presentation/feedback.md README.md package.json package-lock.json tests/access-audit.spec.ts
git commit -m "Document and verify accessible presentation flows"
```

## Acceptance rehearsal and evidence

**Before presenting** • Use sample data in a fresh local session. Have the production build served locally, browser zoom checked on the projector, lecture muted and captions available. Test the switch key once. Keep a static screenshot of each verified step and a transcript as a fallback. Do not use personal study files.

| Time | Action | What the audience can verify |
|---|---|---|
| 0–15 s | “What if a student can press one key comfortably but cannot keep moving a pointer?” Show camera off and name the input. | Concrete access need, no invented user story |
| 15–40 s | Choose Reading view and increase text size. Demonstrate direct navigation and highlight one fact. | Reflow and visible position |
| 40–100 s | Start switch mode. Use only Space to choose Saved passages, the saved item, Make card, Save card and Flip. Return to source. | Highlight becomes usable study material without typing |
| 100–125 s | Pause scanning. Open Lecture, select the third transcript cue and show the paused position at 16 seconds. | Independent sound-off navigation |
| 125–150 s | Explain the shared command path and show one measured result with environment and limitations. | Engineering evidence and scope |
| Optional 30 s | Run the labeled simulation. Show the original mark afterward. | A preview separate from tested input |

Allow extra time or skip the optional tour. Never shorten a student's selected interval to hit the script. If scanning fails, pause and finish with native buttons. Say which input actually worked. Close the sample tab after rehearsal.

**Feedback protocol** • Start by asking which activity matters and what setup is comfortable. Invite a participant to choose a familiar input, save a fact, review it and return to its location. Offer the other input only if wanted. Ask “Where did you lose your place?” and “What would you change first?” Record independent, assisted, stopped or unattempted per task. Count unintended activations and missed selections separately. Record whether pause worked on the first attempt. Use elapsed time only by agreement. Report denominators and conditions, keep emulated and hardware results separate, and never interpret differences as a disability measure. Resolve loss of work, inaccessible exit, unrequested capture or unreachable core controls before presenting that path as successful.

**Release decision** • Require a clean production build, passing core tests, no unresolved critical study barriers on the demonstrated path and three consecutive successful rehearsals from a fresh session. Record manual checks separately. The existing missing-model parity skip is acceptable only when both exports are absent. Do not count it as passed. Report untested devices, PDF extraction limitations and unfinished head input explicitly. Do not claim universal access, live sign recognition, 30 FPS or clinical benefit.

**Coverage** • T1 covers preference and shortcut access, T2–T3 reading and recovery, T4 recall, T5 sound-off use, T6 single-switch access, T7 isolation, T8 verification. No video files or trained model are prerequisites.
