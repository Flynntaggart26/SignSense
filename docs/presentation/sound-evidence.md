# Sound alert evidence and evaluation

## Current evidence

The app now runs the genuine local YAMNet graph in a browser worker. Its browser outputs were checked against independent original TensorFlow fixture outputs. Automated capture and teaching tests use oscillator-generated streams, not a real microphone. The offline check prepares the production cache, reloads the page offline, and verifies the local worker can listen. These checks validate software wiring and model parity; they do not establish acoustic recognition accuracy or performance on real microphones, rooms, people, distance, reverberation, or competing sounds.

There is no consented audio evaluation dataset in this checkout. No precision, recall, false-alert rate, latency, or real-world robustness result is reported. No real microphone or camera was used during these checks.

No raw recordings or evaluation reports are committed. The evaluation helper accepts timestamped reference intervals and event predictions. It matches each positive reference to at most one same-kind event from the reference start through 1.5 seconds after its end. Unmatched predictions count as false positives and unmatched references as misses. False alerts per hour use only events overlapping reference rows marked `negative: true`; the supplied duration must represent the separate negative stream.

## Release criteria

Each category needs at least 30 positive events and 10 hours of separate negative stream, with precision ≥0.90, recall ≥0.85, false alerts/hour ≤0.2, and p95 alert latency ≤2500 ms. `eligible()` rejects missing, non-finite, or failing metrics. These are project targets, not achieved results. All catalog categories are currently marked ineligible for live release. Non-alarm categories can only be started through an explicit, unvalidated development trial. Alarm-like alerts are simulation-only pending separate evidence review and approval.

## Safety and privacy

Sound alerts are supplementary and experimental. They are not emergency detection, a wake-up system, or a safety guarantee. Keep camera and microphone permissions independent. Audio, embeddings, and event history must stay on-device; do not upload them for evaluation. Do not collect or commit real student recordings.
