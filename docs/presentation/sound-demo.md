# Sound alert demonstration notes

## 60-second run-through

- **0–10 seconds:** Show sound monitoring off. Explain that microphone access is separate from camera access, requires a visible user action, and audio remains local.
- **10–30 seconds:** Choose **Try an alert** to show the synthetic possible-doorbell example. This is a UI simulation; it does not play or classify environmental audio.
- **30–45 seconds:** Dismiss the example with its visible control and show that the page remains usable without microphone permission.
- **45–60 seconds:** State the evidence limits below and show the evidence table. Do not demonstrate or claim live recognition as validated.

## Evidence and limits

There is no consented audio evaluation dataset in this checkout. Existing checks use synthetic score arrays and UI simulations only. They do not measure precision, recall, false alerts per hour, latency, device performance, or robustness across rooms. No accuracy percentage or success rate is available.

The synthetic example demonstrates presentation behavior, not recognition. Generic sound categories and personal profiles remain gated from live release until each category has at least 30 positive events, 10 hours of separate negative stream, precision of at least 0.90, recall of at least 0.85, no more than 0.2 false alerts/hour, and p95 alert latency no greater than 2500 ms. Alarm-like alerts also require separate approval and remain experimental.

Sound alerts are supplementary. They are not emergency detection, a wake-up system, or a safety guarantee. The app cannot distinguish sounds it produces from similar external sounds reliably without evaluation.
