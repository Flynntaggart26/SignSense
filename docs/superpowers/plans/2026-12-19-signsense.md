# SignSense Hands-Free Study Controller Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a student operate a PDF, flashcards and lecture video with deliberate hand gestures.

**Architecture:** A Vite page routes buttons, keyboard and gated camera predictions through one command dispatcher. A worker runs landmark detection locally. A Python notebook learns from features exported by that same page and produces a static classifier.

**Tech Stack:** Vanilla TypeScript, MediaPipe Tasks Vision, PDF.js, Vitest, Playwright, Python, Jupyter, scikit-learn, GitHub Pages.

**Spec:** [Design brief](../specs/2026-12-19-signsense.md)

## Global Constraints

- Run entirely in the browser with zero cloud inference and zero API costs.
- No external runtime requests, analytics, recording or automatic storage of camera data.
- Camera starts only on explicit consent. Use video only.
- Process one hand using 21 3D landmarks. Target 30+ FPS on a named reference laptop at 640×480.
- Use five static labels in order neutral, point, fist, palm, pinch.
- Collect 75 independent trials per class across five sessions, including both hands, different distances and lighting.
- Offer a labeled 30-second camera-free replay using synthetic landmarks with scripted labels.

## Review Focus

1. Ordinary writing or a held pose must not repeatedly turn pages (T2, T6).
2. Losing tracking mid-gesture must require fresh neutral (T2).
3. Permission denial or a late camera grant must leave manual study available and camera off after stop (T3).
4. A scanned page must remain navigable with highlighting disabled (T1).
5. A mirrored hand or collapsed palm must produce equivalent features or no prediction (T2).

---

## File map and workflow

Start from the empty repository. T1 owns the reader and manual controls, T2 the pure input contract, T3 capture, T4 collection, T5 offline fitting, T6 live integration and T7 replay and release. Exact paths below are relative to the root. Each task leaves a usable increment. Use npm with a lockfile. In tests import named exports from the indicated modules. For each commit stage only the listed files. Keep local datasets out of Git from the start.

### Task 1: Manual study workspace

**Files**
- Create package.json, package-lock.json, tsconfig.json, vite.config.ts, playwright.config.ts, .gitignore, index.html, src/main.ts, src/study.ts, src/style.css, public/demo/notes.pdf, public/demo/lesson.mp4, public/demo/lesson.vtt, tests/scan.pdf
- Test: tests/study.spec.ts

**Interfaces**
- Consumes: DOM events and local files
- Produces: src/study.ts exports type Command = 'next'|'back'|'flip'|'mark' and mountStudy(root: HTMLElement): (command: Command) => void. main.ts holds the returned dispatch.

- [ ] **Setup.** Before the red run configure Vite with relative base, strict TypeScript, Vitest limited to *.test.ts and Playwright with Chromium, Vite webServer and baseURL http://127.0.0.1:5173/. Provide dev, test (vitest run) and build (tsc --noEmit && vite build) scripts. Install pdfjs-dist and test tools. Ignore node_modules, dist, .venv, data/, *.csv and test outputs.

- [ ] **Step 1. Write the failing tests** in `tests/study.spec.ts`.

```ts
test('study without camera', async ({page}) => {
  await page.goto('./')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('h')
  await expect(page.locator('mark')).toHaveCount(1)
  await page.getByText('Cards',{exact:true}).click()
  await page.keyboard.press('f')
  await expect(page.getByText('Ankara',{exact:true})).toBeVisible()
  await page.getByText('Lecture',{exact:true}).click()
  await page.keyboard.press('f')
  await expect(page.locator('video.lesson')).toHaveJSProperty('paused',false)
})
test('scan', async ({page}) => {
  await page.goto('./')
  await page.locator('input[accept=".pdf"]').setInputFiles('tests/scan.pdf')
  await expect(page.getByText('Image-only page')).toBeVisible()
  await expect(page.getByRole('button',{name:'Highlight'})).toBeDisabled()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#reader')).not.toHaveJSProperty('scrollTop',0)
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/study.spec.ts`. Expect missing workspace controls.


- [ ] **Step 3.** Create the brief’s fixtures on Turkish geography, starting with Türkiye’s capital. Use a tall image-only PDF for scan.pdf and a 35-second original slide video with captions.

- [ ] **Step 4.** Implement mountStudy in src/study.ts. Render PDF.js canvas and selectable text layer using a bundled worker. Group text by line, focus the first line initially, scroll and toggle mark by page and line. Step scans by 80% of viewport. Clamp at document and deck boundaries, reset card face on navigation and release old file URLs on replacement.

- [ ] **Step 5.** Mount in main.ts. Map Down/Up/F/H to next/back/flip/mark outside editable controls. Add labeled buttons, visible focus, active workspace tabs and accessible playback retry on play rejection.

- [ ] **Step 6. Confirm green** with `npx playwright test tests/study.spec.ts`. Expect all tests to pass. Run npm run build and expect dist/index.html.

- [ ] **Step 7. Commit**.

```sh
git add -- package.json package-lock.json tsconfig.json vite.config.ts playwright.config.ts .gitignore index.html src/main.ts src/study.ts src/style.css public/demo/notes.pdf public/demo/lesson.mp4 public/demo/lesson.vtt tests/scan.pdf tests/study.spec.ts
git commit -m "Build keyboard-accessible study tools"
```

### Task 2: Normalize and gate gestures

**Files**
- Create src/gesture.ts
- Test: tests/gesture.test.ts

**Interfaces**
- Consumes: Command from src/study.ts
- Produces: src/gesture.ts exports Point = {x:number,y:number,z:number}, Label (ordered spec literals), Prediction = {label:Label,score:number}, features(p:Point[]): number[]|null and gate(dwellMs=400,onProgress?:(fraction:number)=>void): (p:Prediction|null,ms:number)=>Command|null.

- [ ] **Step 1. Write the failing tests** in `tests/gesture.test.ts`.

```ts
it('normalizes reflection, translation and scale',()=>{
  const p=Array.from({length:21},(_,i)=>({x:i,y:i,z:i}))
  expect(features(p)).toHaveLength(63)
  expect(features(p.map(({x,y,z})=>({x:5-2*x,y:2*y,z:2*z})))).toEqual(features(p))
  expect(features(p.fill(p[0]))).toBeNull()
})
it('requires reset after loss and fires once',()=>{
  const g=gate(), n={label:'neutral',score:1} as const
  const a={label:'point',score:.9} as const
  const run=(v:Prediction|null,k:number)=>Array.from({length:k},()=>g(v,100*t++))
  let t=0
  expect(run(n,10).filter(Boolean)).toEqual([])
  run(a,3); run(null,1)
  expect(run(a,8).filter(Boolean)).toEqual([])
  run(n,4)
  expect(run(a,12).filter(Boolean)).toEqual(['next'])
})
```

- [ ] **Step 2. Confirm red** with `npm test -- tests/gesture.test.ts`. Expect missing gesture module.

- [ ] **Step 3.** Implement features in src/gesture.ts for wrist-relative world coordinates. Divide by distance 0→9, flip x when point 5 lies left of 17, flatten xyz in index order. Reject wrong length, nonfinite values and scale below 1e-6.

- [ ] **Step 4.** Implement gate in src/gesture.ts. Start disarmed. Arm after 250 ms continuous neutral, require uninterrupted dwell on one label, emit once then disarm. Clear on null, score below 0.8 or gaps over 150 ms. Report clamped action progress on each sample, zero on reset. Map point/fist/palm/pinch to next/back/flip/mark.

- [ ] **Step 5. Confirm green** with `npm test -- tests/gesture.test.ts`. Expect all tests to pass. 

- [ ] **Step 6. Commit**.

```sh
git add -- src/gesture.ts tests/gesture.test.ts
git commit -m "Normalize hand input and suppress repeated actions"
```

### Task 3: Private camera preview

**Files**
- Create src/camera.ts, src/vision.worker.ts, scripts/assets.mjs, public/vision/ and public/vision/NOTICE.md. Modify package.json, package-lock.json, src/main.ts, index.html
- Test: tests/camera.test.ts

**Interfaces**
- Consumes: Point from src/gesture.ts, browser MediaDevices
- Produces: src/camera.ts exports start(video:HTMLVideoElement, draw:(image:Point[],world:Point[],ms:number)=>void, media:MediaDevices=navigator.mediaDevices): {ready:Promise<void>,stop:()=>void}. Empty arrays mean no reliable hand.

- [ ] **Step 1. Write the failing tests** in `tests/camera.test.ts`.

```ts
// @vitest-environment jsdom
it('reports denial',async()=>{
  const media={getUserMedia:async()=>{throw new Error('denied')}} as unknown as MediaDevices
  await expect(start(document.createElement('video'),vi.fn(),media).ready).rejects.toThrow('denied')
})
it('releases late grant',async()=>{
  const stop=vi.fn()
  const media={getUserMedia:async()=>({getTracks:()=>[{stop}]})} as unknown as MediaDevices
  const c=start(document.createElement('video'),vi.fn(),media)
  c.stop()
  await c.ready
  expect(stop).toHaveBeenCalledOnce()
})
```

- [ ] **Step 2. Confirm red** with `npm test -- tests/camera.test.ts`. Expect missing camera module.

- [ ] **Step 3.** Install jsdom for the test environment before red. Pin @mediapipe/tasks-vision. In scripts/assets.mjs copy matching WASM loaders and binaries and fetch the official Hand Landmarker float16 v1 task at build preparation only. Record source, license and checksums in NOTICE.md. Run node scripts/assets.mjs.

- [ ] **Step 4.** Implement start in src/camera.ts with ideal 640×480, audio false. Create worker after grant, transfer one ImageBitmap at a time from requestVideoFrameCallback, skip busy frames. stop cancels callbacks, stops tracks and terminates worker even during startup. Resolve canceled startup and reject actual errors after cleanup.

- [ ] **Step 5.** In src/vision.worker.ts accept {base:string} for absolute local vision asset URL then {bitmap:ImageBitmap,ms:number}. Run VIDEO mode detectForVideo with numHands 2 to reject multiple hands. Return {image:Point[],world:Point[],ms:number} only for exactly one hand, otherwise empty arrays with timestamp. Close every bitmap in finally.

- [ ] **Step 6.** In main.ts wire Start camera, Stop, retry, visibilitychange and pagehide. Draw mirrored image points and MediaPipe hand connections over mirrored video with identical aspect ratio. Keep manual controls active on error.

- [ ] **Step 7. Confirm green** with `npm test -- tests/camera.test.ts`. Expect all tests to pass. Deny access in Chromium and repeat the manual card test. Verify Stop extinguishes the camera indicator.

- [ ] **Step 8. Commit**.

```sh
git add -- src/camera.ts src/vision.worker.ts scripts/assets.mjs public/vision/ package.json package-lock.json src/main.ts index.html tests/camera.test.ts
git commit -m "Add consent-based local hand tracking"
```

### Task 4: Collect independent trials

**Files**
- Create src/collect.ts, docs/collection.md. Modify src/main.ts, index.html
- Test: tests/collect.test.ts

**Interfaces**
- Consumes: Label and features from T2
- Produces: src/collect.ts exports csv(rows:Trial[]):string and Trial = {session:number,trial:number,label:Label,x:number[]}.

- [ ] **Step 1. Write the failing tests** in `tests/collect.test.ts`.

```ts
it('exports only metadata and 63 features',()=>{
  const row:Trial={session:1,trial:1,label:'neutral',x:Array(63).fill(0)}
  const lines=csv([row]).trim().split('\n')
  expect(lines[0].split(',')).toHaveLength(66)
  expect(lines[1].split(',').slice(0,3)).toEqual(['1','1','neutral'])
  expect(()=>csv([row,row])).toThrow()
})
```

- [ ] **Step 2. Confirm red** with `npm test -- tests/collect.test.ts`. Expect missing collect module.

- [ ] **Step 3.** Implement csv with header session,trial,label,f0 through f62. Reject duplicate session/trial pairs or malformed vectors.

- [ ] **Step 4.** In main.ts add opt-in Collect mode with commands disabled. After a countdown capture one valid frame per explicit trial, retry missing hands. Keep rows in memory, show counts and offer Download CSV and Clear. Clear on exit.

- [ ] **Step 5.** Document five separately seated sessions in docs/collection.md. Shuffle 15 repetitions per label each session, release between trials, number 1–75 within session. Vary hands, lighting and distance. Include handwriting in neutral. Save locally in data/.

- [ ] **Step 6. Confirm green** with `npm test -- tests/collect.test.ts`. Expect all tests to pass. Check a sample download contains no pixels, timestamps or identifiers.

- [ ] **Step 7. Commit**.

```sh
git add -- src/collect.ts docs/collection.md src/main.ts index.html tests/collect.test.ts
git commit -m "Export independent local training trials"
```

### Task 5: Fit and evaluate locally

**Files**
- Create training/requirements.txt, training/train.py, training/compare.ipynb, training/report.md, public/model.json, tests/parity.json
- Test: training/test_train.py

**Interfaces**
- Consumes: T4 CSV files, label order from T2
- Produces: training/train.py exposes split(df:pd.DataFrame)->tuple[pd.DataFrame,pd.DataFrame], fit(df:pd.DataFrame)->dict and LABELS:list[str]. JSON schema {version:1,labels:Label[],mean:number[],scale:number[],W:number[][],b:number[],kind:'softmax'|'ovr'} with W shaped 5×63.

- [ ] **Step 1. Write the failing tests** in `training/test_train.py`.

```python
import pandas as pd
from train import split, fit, LABELS

def test_holdout_and_export():
    df = pd.DataFrame([dict(session=s,trial=i+1,label=LABELS[i%5],
        **{f'f{j}':float(j==i%5) for j in range(63)})
        for s in range(1,6) for i in range(75)])
    dev, final = split(df)
    assert set(dev.session)=={1,2,3,4} and set(final.session)=={5}
    model=fit(dev)
    assert model['labels']==LABELS and len(model['W'])==5
    assert all(len(row)==63 for row in model['W'])
```

- [ ] **Step 2. Confirm red** with `python -m pytest training/test_train.py`. Expect missing train module after installing the Python dependencies.

- [ ] **Step 3.** Pin pandas, numpy, scikit-learn, pytest, jupyter and nbconvert in training/requirements.txt. Use a local venv and python -m pip install -r training/requirements.txt before red.

- [ ] **Step 4.** Implement split in training/train.py. Require five complete sessions with 15 finite examples per class per session and unique trial IDs. Reserve session 5 untouched.

- [ ] **Step 5.** Implement fit using StandardScaler and LogisticRegression(max_iter=2000) comparing C=0.1 and C=1 against SGDClassifier(loss='log_loss',random_state=42). Use LeaveOneGroupOut by session on development data with scaling inside each fold. Rank by mean macro F1, ties by listed order. Refit winner on development only. Encode labels by spec index. For SGD include kind:'ovr' for normalized sigmoid probabilities, otherwise kind:'softmax'.

- [ ] **Step 6.** In training/compare.ipynb concatenate ../data/*.csv, call split and fit, display fold scores via fit logging, final confusion matrix, macro F1 and per-class recall. Export model and parity fixture {x:number[],probs:number[]} using a synthetic vector x[j]=(j-31)/100 and predict_proba. Save the fixture to ../tests/parity.json and weights to ../public/model.json. Record metrics and limitations in training/report.md.

- [ ] **Step 7. Confirm green** with `python -m pytest training/test_train.py`. Expect all tests to pass. Run jupyter nbconvert --to notebook --execute training/compare.ipynb --stdout on 375 real trials. Require exit 0 and both JSON files. If samples are unavailable keep model-dependent release blocked and document missing evidence. Never ship synthetic weights.

- [ ] **Step 8. Commit**.

```sh
git add -- training/requirements.txt training/train.py training/compare.ipynb training/report.md public/model.json tests/parity.json training/test_train.py
git commit -m "Compare session-held-out classifiers and export weights"
```

### Task 6: Connect predictions and measure performance

**Files**
- Create src/predict.ts, docs/benchmark.md. Modify src/main.ts, index.html
- Test: tests/predict.test.ts

**Interfaces**
- Consumes: T5 JSON including kind, T2 gate, T3 draw and T1 dispatch
- Produces: src/predict.ts exports Model (T5 schema with required kind), probabilities(m:Model,x:number[]):number[] and predict(m:Model,x:number[]):Prediction.

- [ ] **Step 1. Write the failing tests** in `tests/predict.test.ts`.

```ts
import model from '../public/model.json'
import fixture from './parity.json'
it('matches Python',()=>{
  const p=probabilities(model as Model,fixture.x)
  expect(p).toHaveLength(5)
  p.forEach((v,i)=>expect(v).toBeCloseTo(fixture.probs[i],6))
})
```

- [ ] **Step 2. Confirm red** with `npm test -- tests/predict.test.ts`. Expect missing predictor.

- [ ] **Step 3.** In src/predict.ts standardize then multiply W by the vector and add b. Use max-shifted softmax or normalize per-class sigmoid by sum. Return highest label and probability. Reject incompatible schema, nonfinite data and nonpositive scales.

- [ ] **Step 4.** In main.ts load model from relative URL. For each draw run features, predict, gate and dispatch. Feed null on missing hands or results older than 150 ms. Recreate gate on pause, stop, workspace change and dwell adjustment (250–1000 ms). Display pose, confidence, dwell elapsed, camera status and pause control. Disable live commands on load error.

- [ ] **Step 5.** Instrument main.ts with completed results per second, skipped frames and p50/p95 capture-to-result latency. In docs/benchmark.md record hardware, browser, actual camera settings, 5 s warmup and three 60 s runs. Require ≥30 completed results/s per run to claim 30+ FPS. Log any shortfall.

- [ ] **Step 6. Confirm green** with `npm test -- tests/predict.test.ts`. Expect all tests to pass. Check two minutes writing with zero false actions, then 10 attempts per command. Record success counts, missed commands and duplicates. Revisit data if unintended actions occur.

- [ ] **Step 7. Commit**.

```sh
git add -- src/predict.ts docs/benchmark.md src/main.ts index.html tests/predict.test.ts
git commit -m "Run the classifier and benchmark live study actions"
```

### Task 7: Replay and static release

**Files**
- Create src/replay.ts, tests/privacy.spec.ts, README.md, .github/workflows/pages.yml. Modify src/main.ts, index.html
- Test: tests/replay.spec.ts

**Interfaces**
- Consumes: T1 dispatch, T2 gate, T3 overlay drawing
- Produces: src/replay.ts exports replay(emit:(pose:Label,points:Point[],ms:number)=>void,select:(tab:'PDF'|'Cards'|'Lecture')=>void):()=>void returning cancel.

- [ ] **Step 1. Write the failing tests** in `tests/replay.spec.ts`.

```ts
test('scripted session',async({page})=>{
  await page.clock.install()
  await page.goto('./')
  await page.getByText('Start demo').click()
  await page.clock.runFor(6000)
  await expect(page.locator('mark')).toHaveCount(1)
  await page.clock.runFor(10000)
  await expect(page.getByText('Ankara',{exact:true})).toBeVisible()
  await page.clock.runFor(14000)
  await expect(page.locator('video.lesson')).toHaveJSProperty('paused',true)
  await expect(page.getByText('Demo complete')).toBeVisible()
})
```

- [ ] **Step 2. Confirm red** with `npx playwright test tests/replay.spec.ts tests/privacy.spec.ts`. Expect missing demo button.

- [ ] **Step 3.** Add a privacy test in tests/privacy.spec.ts intercepting requests before navigation. Assert expect(external).toEqual([]) for off-origin HTTP(S) or non-GET requests and expect(cameraCalls).toBe(0) using a getUserMedia spy during replay. Also run live preview with Chromium fake camera and assert no external traffic after worker ready.

- [ ] **Step 4.** Implement replay with 50 ms ticks, synthetic 21-point poses and score 1 through a separate default gate. Select PDF/Cards/Lecture at 0/10/20 s. Hold point, pinch, palm, palm, palm for 1 s each starting at 1/4/12/21/26 s with neutral between. Start with fresh demo content. Label simulation throughout. Stop live camera first, expose cancel, end at 30 s. Prime lecture playback on Start demo click to allow later play and pause.

- [ ] **Step 5.** Document setup, collection, evaluation, consent and demo in README.md. Configure manual Pages workflow to run npm ci, npm test, npm run build and Playwright with installed Chromium, then upload only dist via Pages actions. Exclude training files, CSVs and fixtures. Use an approved public repository and trigger deployment only with permission.

- [ ] **Step 6. Confirm green** with `npx playwright test tests/replay.spec.ts tests/privacy.spec.ts`. Expect all tests to pass. Serve dist under a project subpath and repeat replay. Confirm video plays before pause, all model and WASM requests succeed and live controls work offline after initialization. After authorized deployment repeat on the HTTPS link.

- [ ] **Step 7. Commit**.

```sh
git add -- src/replay.ts tests/privacy.spec.ts README.md .github/workflows/pages.yml src/main.ts index.html tests/replay.spec.ts
git commit -m "Add camera-free walkthrough and static release checks"
```
