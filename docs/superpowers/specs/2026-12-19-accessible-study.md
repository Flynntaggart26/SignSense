# SignSense • accessible study session

**Decision for the university presentation**

Build around a question that can be demonstrated live. Can a student who finds repeated pointing difficult read a passage, save it, check recall and revisit a captioned explanation with one switch? Start with a real interaction using a keyboard key as a switch. Offer ordinary keyboard, touch and screen reader paths. End with the separate simulated gesture preview only if time permits.

A switch here means a device configured to send one Space key. A laptop keyboard can demonstrate the software path. It cannot establish compatibility with a particular switch or the experience of a disabled person. Some students need predictable pacing, some need large reflowing text, and some need direct key access without a moving selection. Keep each adjustment independent. No diagnosis or personal profile is required.

## Boundaries

- Keep the existing Vite and TypeScript app static, local and account-free. No runtime third-party requests, telemetry, recording or new persistent storage.
- All study actions must work without a camera, model, mouse, timed gesture or simultaneous keypress.
- Keep the existing hand tracker opt-in. Preserve the missing-model guard, CSV consent flow and clearly labeled 30-second simulation.
- Target WCAG 2.2 AA for the study workflow. Do not claim conformance or user benefit from automated tests alone.
- No head tracking, video ingestion, new model training, OCR, deployment or participant recruitment in this release.

## Existing behavior and decisions

Baseline `fd2dbfe` has a two-page illustrated handout, a local PDF loader, three Türkiye cards, local video playback, four bundled caption cues, optional hand feature collection and a scripted preview. Keep the field-guide design and preserve the original PDF view. The four existing commands are a good input boundary. Today the document listener can consume modified keys, the reading steps are tied to DOM nodes, and the preview calls resetStudy. Prevent those implementation details from losing work or overriding assistive technology.

### 1. Choose how to study

Put a labeled Access button beside the workspace controls. Open a native dialog with large controls, plain explanations, current settings and a reset button. Return focus to its opener. Start with shortcuts enabled for compatibility, normal contrast, original document, no cycling and no camera. Explain each available shortcut and allow turning off the app’s shortcuts, including F2. Do not advertise a shortcut unless it works. Browser, assistive technology and native video commands take priority. Offer a skip link to the current activity. Avoid page-wide focus jumps, sticky controls hiding focus and live announcements on every camera frame.

Design for 320 CSS pixels, 200% text resizing and 400% desktop zoom. App controls should have 44 by 44 CSS pixel activation areas, including the compact layout. Use visible non-color indicators for selected, saved, paused and disabled states. Check normal text contrast of at least 4.5:1 and interactive boundaries and focus indicators at least 3:1. Respect forced colors and reduced motion. These are project targets, including our own larger control size. Use the [W3C WCAG 2.2 recommendation](https://www.w3.org/TR/WCAG22/) as the evaluation reference, especially 1.4.10, 2.1.4, 2.2.2, 2.4.11, 2.5.8 and 4.1.3.

### 2. Read at a comfortable size and recover your place

Offer Original and Reading view. Reading view renders extracted text once per passage at 100%, 125%, 150% or 200% with adjustable line spacing. Show page and passage position. Keep focus and highlights across views and workspace changes. One active passage is tabbable. The saved list lets a student return directly to a passage, unmark it or undo the last change. Keep the list in memory for the current document. Warn before replacing a marked local document. Discard state only on successful replacement. State plainly that closing the page loses work.

An image-only page has no invented text. Give a page label, show the original scan and make it navigable in viewport-sized increments even between text pages. Marking is unavailable there. Provide a plain-text paste alternative for an accessible copy. Mention that complex PDF layouts may extract out of order. Keep each page’s original layout available. Never assume an image of a page is an accessible transcription.

### 3. Close the learning loop

A learner can turn a marked passage into a session-only question and answer. Start with the passage as the answer. Offer a useful default question based on the preceding passage or page number so a switch user can save without typing. Permit editing before saving with a keyboard or dictation. Keep a separate My cards deck, preserve the sample deck for the tour, and support return to source. Track question versus answer and position. Announce the current side once. No scoring, artificial deadlines or claims of memory improvement.

Make the bundled lecture usable with sound off. Provide a keyboard-navigable transcript tied to the VTT file, caption control, playback speed, skip back ten seconds and a clear play or pause label. Selecting a cue seeks without forcing playback. Stop audio when leaving Lecture. Let local video owners supply their own local VTT. Do not show sample captions on a user file. Explain missing captions without blocking playback.

### 4. One-switch path

Support a switch configured to send Space. The first Tab stop is a visible-on-focus Start switch control button reachable through ordinary keyboard navigation. A helper may set up switch mode using the Access dialog or a pointer. Do not imply that a hardware switch can independently configure itself. After setup a student can complete the study sequence with repeated single presses. Offer 1, 2, 3 and 5 seconds per item, initially 2. Use an explicit, named selection surface and a visible current action. Keep keyboard focus stable. Use a short context-specific action list, including workspace changes and a direct Pause item. Highlighting a choice never activates it automatically. Pause on focus loss, visibility loss, dismiss or conflicting modes. Never resume automatically. The ordinary keyboard path remains available without timing requirements.

### 5. Present verifiable evidence

Keep the sample preview isolated from the student's session. A presenter can cancel during loading, playback or completion without losing a file, marks, card side or position. Leave the camera, switch timer and lecture paused afterward. Never discard a training session. Keep a direct exit visible. A reviewer should be able to repeat the demonstration with the network disconnected after the page and its required assets have loaded. Test a local production build under a project subpath. Distinguish offline operation after loading from first-load availability.

Document a repeatable evaluation with keyboard, screen reader, switch emulation and actual hardware when available. Ask disabled students to help define success before a formal study, subject to their preferences and school procedures. Participation is optional. Offer accessible written or spoken feedback and breaks. Do not ask for diagnoses, faces, recordings, identifying details or private documents. Use a sample handout and aggregated notes only with permission. Allow withdrawal and do not present planned sessions as completed.

### Later research boundary

When the owner supplies suitable, permission-cleared head-movement examples, write a separate feasibility plan. Agree on local handling and deletion first. Explore individual neutral position, comfortable range, alternate axes, a dead zone, stopping on lost tracking and an independent pause control. Never assume a nod means consent. Compare against direct keys and the switch path. Do not set thresholds, advertise recognition, ask for videos now or build a dormant camera mode in this release.
