# SignSense sound implementation ledger

Branch: `codex/sound-alerts-personal`  
Base: `5bb0da1`  
Plans: [sound alerts](plans/2026-12-20-sound-alerts.md) · [personal sounds](plans/2026-12-20-personal-sounds.md)

## Completed work

- A1–A7: genuine local YAMNet inference; event merge and reset behavior; accessible sound panel and haptics; bounded worklet-to-worker PCM; capture/lifecycle handling; opt-in offline cache; evidence-based live release gate.
- B1–B4: validated three-example profile fitting; independent worker-only verification; optional IndexedDB save, reload and forget; personal/general bell de-duplication and independent alarm event handling.
- Live monitoring remains gated. Every catalog category has `liveEligible: false`; users must explicitly enable a development trial for non-alarm categories. Alarm-like monitoring remains simulation-only. No acoustic accuracy claim is made.
- Personal profiles remain in RAM unless the user checks the explicit save option. Stored records contain only the normalized center/background vectors, threshold, model identity, kind and name. Forget serializes after any pending save and stops an active session.
- Teaching verification uses independent 7,680-sample-hop windows and requires two successful rolling live-rule checks. PCM travels from worklet to worker through a transferred `MessageChannel`.

## Verification

- `npm run build` — passed.
- `npm test` — 37 passed, 1 skipped.
- `python -m pytest tests/test_sound_metrics.py` with `.venv-sound` — 3 passed.
- Full SignSense dev Playwright regression suite — 52 passed, 2 skipped because offline-cache and sound-network tests require a production preview. Accessibility audit, single-switch, mobile layout, tour and privacy tests passed.
- Production preview sound Playwright suite — 9 passed, including offline reload, live oscillator stream, panel gate, privacy, positive teaching/profile match, save-denied fallback and teaching retry.
- Source-module browser checks — YAMNet parity against original TensorFlow fixtures and profile validation, reload/forget and storage denial passed. A one-off model parity browser context teardown was retried in isolation and passed.
- No real microphone or camera was used. Browser capture checks use oscillator streams only.

## Evidence boundary

No consented positive/negative acoustic evaluation dataset is present. Therefore A7's dataset acquisition and measured category thresholds remain intentionally incomplete, all categories remain ineligible for production live release, and no real-world accuracy, latency, false-alert or room-robustness result is claimed. The presentation demo uses a simulated alert for its public-facing example.
