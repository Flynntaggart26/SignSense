# SignSense • Independent study release

**Decision for GPT-6 Luna** — Ship one independently reviewable slice at a time. Start with the display and switch plans. A student should be able to recover from a missed action, find the right moment in a lecture and read a graph even when speech is unavailable. These are design hypotheses. No interviews or disability-specific validation have been performed for this plan.

## Priority and design intent

1. [Display and appearance](../plans/2026-12-22-signsense-display.md) · High reach. On the current dark desk, vivid buttons compete for attention. Add an optional Calm palette across the desk, graph and detector views. Show one clear primary action per tool group. Keep distinctive sound identities, a persistent focus outline and a visible selected state. Respect operating-system motion and color preferences. Never darken the actual PDF, video or graph by applying filters to the page.
2. [Switch timing](../plans/2026-12-22-signsense-switch-timing.md) · High impact when a missed scan forces a full cycle. Offer extra time on the first choice after launch and after actions. Pause safely when focus leaves the window. Keep existing one-switch controls usable.
3. [Find a lecture passage](../plans/2026-12-22-signsense-transcript.md) · A Deaf or hard-of-hearing learner can find a term and return to a timestamp without listening again. Keep every cue in its existing order and preserve playback intent. This assumes a captioned lesson or local WebVTT. No invented captions.
4. [Graph values without audio](../plans/2026-12-22-signsense-values.md) · A blind or deafblind learner can compare two curves using screen-reader table navigation or a braille display. Offer a bounded, static sample table with honest gaps beside the existing graph overview. Do not require speech, hearing, a pointer or a camera.

Each linked plan stands alone. Run sequentially to simplify review of shared shortcuts, CSS and focus. If only two fit, pilot 1 and 2 first and ask participants which remaining barrier has higher cost.

## Global Constraints

- Use the existing TypeScript, Vite, native DOM, Vitest and Playwright stack. Add no dependencies, remote resources or new permissions.
- English UI. Keep all new state in memory. Never store or transmit study content, sensor data, search text or accessibility choices.
- Preserve current defaults, public IDs, shortcut opt-out, switch scanning, head and eye navigation, local-only voices, and microphone and camera consent.
- No new global shortcuts, automatic media start, flashing effects or alarm guarantees. Preserve visible alert text, icons and dismissal in all themes.
- Use native controls, visible labels and focus, keyboard access, non-color state cues and targets at least 44 by 44 CSS pixels for new buttons. At 320 CSS pixels allow wrapping and vertical scroll, with no page-wide horizontal scroll.
- Keep existing tests intact. Run the shared release checks in the spec before handoff. A blocked or skipped check is never a pass.

## Visual acceptance

Preserve the recognizable rounded navigation and dark theme. Compare reader, cards, lecture, hand panel, head panel, graph, expanded graph controls, sound settings, test alert and Access dialog. Check default and Calm at 320×901, 390×844, 768×1024 and 1232×901 CSS pixels. Test 400% browser zoom from 1280px and 200% text enlargement separately. Focus must stay visible above sticky controls. Test long voice names, large numbers, empty lists and error messages. A screenshot alone cannot establish keyboard behavior.

Require at least 4.5:1 contrast for normal text, 3:1 for large text and 3:1 for control boundaries and state indicators against adjacent colors. Verify gradients at their weakest point and check selected, hover, focus and pressed states. The 44px target is a project choice. Report measurements and failures. Never claim WCAG conformance from an automated scan.

## GPT-6 Luna delivery contract

Read the selected plan and this spec before edits. Record branch, HEAD and git status. The current feature checkout may have uncommitted work. Preserve it. If necessary, reproduce that exact working tree in an isolated feature checkout for review. Never stage unrelated hunks or publish. Capture the failing behavior first. Run commands from the repository root with installed project tools. If Playwright cannot launch, record the actual error and have the controller run the same command before declaring verification. Avoid concurrent servers on the same port.

For each plan report files, before/after evidence, red and green results, remaining limitations and a rollback path. Omit private documents, captions and recordings from artifacts. Review the diff independently. If a test fails, reproduce it in isolation, fix the cause and rerun the affected suite. Never remove assertions or increase timeouts to obtain a pass. If a change makes the existing fallback inaccessible, hold that slice and revert only its isolated commit after review.

## Shared release checks

- Run `npm test` and `npm run build`. Expect no new failures, TypeScript errors or missing offline assets.
- Run `npx playwright test --workers=2` and then, in a fresh PowerShell session with port 5632 free, run `$env:SOUND_BASE="http://127.0.0.1:5632/signsense/"` followed by `npx playwright test --config=playwright.sound.config.ts --workers=1`. The config starts the preview itself. Inspect skip reasons and run production-only cases with the production config. Compare failures and skips to a baseline from the same checkout before changes.
- Verify the production subpath with `node scripts/preview-subpath.mjs 5395` and open `http://127.0.0.1:5395/signsense/`. Reuse a server only after confirming it serves the current build. Check console, denied permissions, offline reload after existing offline preparation, keyboard-only operation and no unsolicited requests. Use synthetic inputs for automation.
- Run the existing access audit and manually inspect forced colors, reduced motion, focus return, Space and Escape, and page transitions. Test Windows NVDA with Firefox or Chrome, Safari with VoiceOver, and an actual switch or equivalent assistive device. Test supported vibration with a consenting device owner. Mark unavailable combinations unverified.
- Before public release, arrange accessible, consent-based sessions with disabled students using their preferred devices. Offer written instructions, breaks and compensation. Use sample materials. No diagnosis or recording required. Include people using magnification, a switch, captions and a screen reader or braille display. Do not simulate disability as a substitute.
- Give tasks without coaching. Select Calm and restore defaults. Choose the first switch action after a pause. Find a repeated word and seek to its second occurrence. Compare two curves and identify a missing sample. Dismiss a test alert without relying on its color. Record independent completion, unwanted activations, loss of place, recovery and user-rated effort. Offer a private way to report barriers. Any trap, wrong seek or value, accidental activation, hidden alert or participant unable to finish a core task blocks that slice until fixed and retested. A small pilot informs iteration and cannot establish universal usability.

## Evidence and limits

Use [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for keyboard access, focus visibility, reflow, non-text contrast, target size and status messages. [WAI guidance on transcripts](https://www.w3.org/WAI/media/av/transcripts/) and [complex graphics](https://www.w3.org/WAI/tutorials/images/complex/) inform the searchable text and data alternative. Follow [WAI evaluation with users](https://www.w3.org/WAI/test-evaluate/involving-users/) alongside standards checks. Exact palette, delays, sample counts and task priorities are project proposals.

Defer new sound categories, emergency monitoring, background listening, generated caption claims and gesture-model expansion. These require separate evidence on real devices, data quality and reliability. The existing alarm remains simulation-only.
