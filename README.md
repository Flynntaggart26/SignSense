# SignSense

**Live app:** https://signsense-rust.vercel.app

SignSense is a local study page for a PDF handout, geography flashcards, and a captioned lecture. Buttons and keyboard controls work without a camera. Optional hand tracking runs in a local worker; it requires explicit camera permission and uses video only. Camera frames are not recorded or stored.

## Run locally

```sh
npm ci
npm run prepare:vision
npm run prepare:tts
npm run prepare:ocr
npm run prepare:stt
npm run dev
```

Open the Vite URL shown in the terminal. Use PDF, Cards, and Lecture to switch workspaces. Keyboard shortcuts are Down/Up to move, F to flip or play/pause, H to highlight, F2 for the demo, and M to toggle graph mode. Local PDFs and videos can be opened through the file controls. The Access dialog contains reading preferences, a collapsible keyboard shortcut reference, and single-switch controls. The switch flow uses a held Space press to select the currently announced option; Escape pauses it.

The Start camera button requests permission only after it is pressed. Stop, hiding the tab, or closing the page stops the camera tracks. If permission is denied, buttons and keyboard controls remain available. The camera preview uses local MediaPipe Tasks Vision assets and requests no remote inference service.

## Scanned PDFs and lecture transcripts (OCR / STT)

Scanned (image-only) PDF pages show a **Recognize text** button. OCR runs Tesseract.js in a worker using the worker script, WASM core, and fast English/Turkish language data served from `public/ocr/`; nothing is fetched from a CDN. Recognized lines replace the image placeholder with regular readable, highlightable passages, and the page becomes available to the reading view, marks, cards, and search. The interface language selects the recognition language (`en` → `eng`, `tr` → `tur`). Empty pages report that no text was found. Once a page has been recognized, **Edit text** opens a dialog for correcting, removing, or adding lines. Unchanged and corrected lines keep their passage ids, so highlights, saved passages, source cards, and search results stay linked; deleted lines drop their highlights and new lines receive fresh ids.

For a local video without captions, the Lecture workspace shows **Generate transcript**. The video's own audio track is decoded to 16 kHz mono on the main thread and transcribed in a worker with the quantized multilingual Whisper tiny model (`Xenova/whisper-tiny`, ONNX) and onnxruntime-web WASM served from `public/stt/`. Progress is announced in the transcript status area. Each result becomes a timestamped, searchable cue in the transcript list; clicking a cue seeks the video without autoplaying, and the current cue follows playback. When the transcript is open, **Edit transcript** edits cue text for either generated transcripts or loaded VTT captions without changing cue times; saving refreshes the cue list, search matches, accessible labels, and active cue before seeking continues to work. Transcription never opens the microphone, records audio, or sends audio/text off the device. Very long videos take longer because recognition runs single-threaded on WASM.

`npm run prepare:ocr` and `npm run prepare:stt` (re)create the local assets; both are idempotent and skip files that are already present. `tests/ocr.spec.ts` covers scanned-page recognition and text correction in English and Turkish, `tests/stt.spec.ts` transcribes `tests/lecture-speech.webm` on device and checks cues, seek, search, editing, localization, and that no cross-origin request is made, and `tests/transcript.spec.ts` covers VTT cue correction, validation, cancellation, and search.

## Local collection and evaluation

Choose Collect trials to explicitly record one normalized 63-feature sample after a short countdown. Rows remain in memory until Download CSV; Clear and Close discard them. The CSV contains anonymous session/trial numbers, a label, and features, without images, timestamps, names, or device IDs. Follow [the collection guide](docs/collection.md) for five sessions of 75 trials.

Install the pinned Python tools in `training/requirements.txt`, place collected CSVs under `data/`, and run `training/compare.ipynb` from the `training/` directory. It reserves session 5 for final evaluation and writes model/parity JSON only after the real data meet the validation requirements. The current checkout has no collected samples, so no classifier weights are included and live gesture actions stay disabled. See [the training status](training/report.md) and [the benchmark protocol](docs/benchmark.md).

## Camera-free demo

Start demo runs a scripted walkthrough in an isolated sample workspace. It uses synthetic landmarks and labels, requests no camera, and shows a persistent Stop preview control. The original study workspace is restored when the preview ends.

For a reproducible accessibility walkthrough, see the [timed demo](docs/presentation/demo.md), [feedback protocol](docs/presentation/feedback.md), and [evidence and limitations](docs/presentation/evidence.md).

For the graph exploration walkthrough, keyboard controls, and evidence limits, see the [graph demo guide](docs/presentation/graph-guide.md).

## Windows desktop installer

```sh
npm run tauri build
```

This builds the NSIS installer at `src-tauri/target/release/bundle/nsis/SignSense_<version>_x64-setup.exe`. Because `createUpdaterArtifacts` is enabled, a successful release build with the signing key configured also emits `latest.json` and the per-installer `.sig` signature.

See [the release checklist and updater signing guide](docs/release-checklist.md) for key generation (`npx tauri signer generate`), replacing `UPDATE_PUBKEY_PLACEHOLDER` in `src-tauri/tauri.conf.json`, `TAURI_SIGNING_PRIVATE_KEY`/password handling, publishing `latest.json` to GitHub Releases, and the NSIS install checklist. The private key is never committed.

## Tests and static artifact

```sh
npm test
npm run build
npm run test:production
npx playwright test
```

- `tests/*.test.ts` — unit tests (vitest).
- `tests/*.spec.ts` — Playwright browser tests against the Vite dev server, including `ui-polish.spec.ts` (toast, empty states, motion/contrast, keyboard flow), `a11y-deep.spec.ts` (deep accessibility: lecture/TR labels, high-contrast text, skip link, graph empty state), and `visual-snapshot.spec.ts` (PDF/Cards/Lecture/Graph/TR/high-contrast/mobile screen snapshots to catch style regressions).
- `tests-production/*.spec.ts` — production smoke tests against the built `dist/` output. `npm run test:production` builds the app, starts a local production preview automatically (default port 4174, override with `PROD_PORT`), waits for the service worker, and verifies the shell, manifest, handout, lazy graph panel, and analysis worker work after reloading offline without external requests. CI runs the same suite with `npx playwright test --config=playwright.production.config.ts` after the build.

The manual GitHub Pages workflow checks tests/build/browser privacy and uploads only `dist/`. It does not deploy or publish the site. A real-data model, reference-laptop performance, and cross-user accuracy require collected trials and measurement before live commands can be enabled.

## Offline (PWA)

The production build registers a service worker (`dist/sw.js`, generated by `scripts/build-sw.mjs`) that precaches the app shell, lazy graph chunks, demo assets, and icons. Large on-demand models under `tts/`, `vision/`, `ocr/`, and `stt/` are intentionally excluded from the service worker and are never served cross-origin (OCR/STT features manage their own model requests to the same origin). A network-first strategy handles navigation, while hashed assets use cache-first. An "Update ready – Reload" button appears in the topbar when a new service worker is waiting; clicking it skips the waiting worker and reloads once. `npm run test:production` exercises this offline path end to end, including opening graph mode and evaluating a function after an offline reload.

## Interface feedback and keyboard access

- Reader loading: the first document load shows a slim progress bar and a two-page skeleton with `aria-busy` on the reader. Replacing a document keeps the current rendered page visible and adds only the progress bar; failed replacements leave the current document intact.
- Notifications: status messages use a non-blocking toast region in the bottom corner (at most three visible). Identical messages collapse into one, error toasts last 7 seconds and other toasts 4.5 seconds, hovering or focusing pauses dismissal, and every toast has a 44 px dismiss button. Switching the interface language clears visible toasts and relabels the region. Inline status slots stay in sync where tests or screen readers rely on them; graph errors keep the inline `role=alert` detail and add a non-announcing toast so the failure is not announced twice.
- Empty states: an empty flashcard deck and card search, no saved passages, and graph views without critical points use localized dashed empty-state messages. The graph panel also shows an "Updating graph…" chip with an `aria-busy` plot area while the local analyzer runs; a failed plot keeps the last valid plot.
- Motion and contrast: card turn animations run only when reduced motion is allowed, and forced-colors mode keeps toasts, the loading skeleton, empty states, graph loading feedback, and the offline update prompt legible with system colors. The offline "Update ready - Reload" prompt is a 44 px keyboard-focusable control in the topbar.
- Keyboard focus: interactive controls across PDF, Cards, Lecture, Graph, and Accessibility use a visible focus ring; the Accessibility panel language selector works with arrow keys and Escape returns focus to its toggle.

## Interface language

The UI language can be switched between English and Turkish from the Accessibility panel (`signsense:ui-lang` in localStorage). The default is English. Reader announcements, workspace labels, a11y panel controls, snapshot status text, graph voice status, and overview speech are all localized.

## Resume where I left off

The Accessibility panel includes a "Resume where I left off" / "Kaldığım yerden devam et" toggle. When enabled, the last page and passage position for each opened document are stored on this device only (`signsense:reading-pos` in localStorage, capped at 50 entries, entries older than 90 days are discarded). When the same document is reopened, a dialog offers to return to the saved position, start from the beginning, or forget the saved position. Nothing is sent off the device; the feature is opt-in and can be disabled at any time.

## Session export / import (snapshot)

The Accessibility panel sidebar includes Export session and Import session. Snapshots are versioned JSON (max 200 KB) containing marks, cards, reading position, graph settings, and UI preferences (language, auto-read, voice). Import validates the schema, reconciles marks to current passages by page+text, restores graph settings, applies preferences, and dispatches `signsense:a11y-change`. Malformed or oversized files are rejected without affecting the open session.

## Search

Find in handout (`#find-handout`), Find in saved passages (`#saved-filter`), and Find in my cards (`#card-find`) all support Turkish-aware text folding (`İ/I/ı→i` plus NFD diacritic stripping) and step through matches with Previous/Next. Matches are highlighted with `<mark class="search-hit">` (handout/cards) or `<mark class="saved-hit">` (saved).

## Graph voice and overview

Graph speech uses the scoped on-device voice (`speakScoped`). When on-device synthesis is unavailable, the graph voice select shows only "No local voice" and neural models are hidden. Graph Stop ends only graph speech, never reader or PDF narration. The graph overview button reads a TR/EN localized curve summary without starting the sweep. Default sweep duration is 3500 ms (options: 2000 / 3500 / 5000 ms), and the lowpass `BiquadFilterNode` soft style uses a 3000 Hz cutoff.

## License

SignSense is released under the [MIT License](LICENSE). Bundled third-party models and assets keep their own licenses, noted in the `NOTICE.md` files under `public/`.
