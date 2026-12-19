# Live benchmark record

## Method

Use the named reference laptop with the built static site in Chromium and a 640×480 camera stream. Warm up for 5 seconds, then record three 60-second runs. Count completed inference responses per second separately from display refresh. Record skipped busy frames and capture-to-result p50/p95 latency. Claim 30+ FPS only when every run averages at least 30 completed results/second.

After model training is available, verify two minutes of writing with zero false actions, then make 10 attempts for each command. Record successes, misses, and duplicates.

## Results

| Run | Hardware / browser | Camera | Completed results/s | Skipped frames | p50 / p95 latency | Status |
|---|---|---|---:|---:|---:|---|
| 1 | Pending reference hardware | 640×480 target | — | — | — | Not measured |
| 2 | Pending reference hardware | 640×480 target | — | — | — | Not measured |
| 3 | Pending reference hardware | 640×480 target | — | — | — | Not measured |

No real camera was used for this build. Browser fake-media tests verify local model startup, frame responses, and stop/restart only. Accuracy, false-action rate, and 30+ FPS remain unmeasured. Live gesture actions remain disabled until real collection data produce a validated model.
