# Sound alert evidence and evaluation

## Current evidence

There is no consented audio dataset in this checkout. Tests use synthetic model scores and simulated UI alerts. They confirm selected software behavior only; they do not establish acoustic recognition accuracy or performance on real microphones, rooms, people, distance, reverberation, or competing sounds. No precision, recall, false-alert rate, latency, or robustness result is reported.

No raw recordings or evaluation reports are committed. The evaluation helper accepts timestamped reference intervals and event predictions. It matches each positive reference to at most one same-kind event from the reference start through 1.5 seconds after its end. Unmatched predictions count as false positives and unmatched references as misses. False alerts per hour use only events overlapping reference rows marked `negative: true`; the supplied duration must represent the separate negative stream.

## Release criteria

Each category needs at least 30 positive events and 10 hours of separate negative stream, with precision ≥0.90, recall ≥0.85, false alerts/hour ≤0.2, and p95 alert latency ≤2500 ms. `eligible()` rejects missing, non-finite, or failing metrics. These are project targets, not achieved results. All catalog categories are currently marked ineligible for live release. Alarm-like alerts remain experimental and require separate approval even if they meet the numeric targets.

## Safety and privacy

Sound alerts are supplementary and experimental. They are not emergency detection, a wake-up system, or a safety guarantee. Keep camera and microphone permissions independent. Audio, embeddings, and event history must stay on-device; do not upload them for evaluation. Do not collect or commit real student recordings.
