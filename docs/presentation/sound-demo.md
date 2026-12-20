# Sound alert demonstration notes

## 60-second run-through

- **0–10 seconds:** Show sound monitoring off. Explain that microphone permission is separate from camera permission, requires a visible user action, and audio remains local.
- **10–30 seconds:** Choose **Try an alert** to show the synthetic possible-doorbell example. State that it is a UI simulation; it does not play or classify environmental audio.
- **30–45 seconds:** Use single-switch **More choices → Sound alerts → Close sound alerts**. Show that sound controls return to the study scan and the page still works without microphone permission.
- **45–60 seconds:** Distinguish the simulated example from an unvalidated live development trial. State the evidence limits below and show the evidence table. Do not present live recognition as validated.

## Üniversite sunumu için 60 saniyelik Türkçe metin

- **0–10 saniye:** “Kamera ve mikrofon izinleri birbirinden ayrıdır. Ses izleme kapalı başlar; yalnızca görünür sayfada siz başlatırsanız mikrofon izni istenir. Ses cihazda işlenir.”
- **10–30 saniye:** “Şimdi ‘Try an alert’ ile zil örneğini gösteriyorum. Bu, arayüzün görsel simülasyonudur; ortamdan ses almıyor ve zil tanımıyor.”
- **30–45 saniye:** Tek anahtar için “More choices” → “Sound alerts” → “Close sound alerts” yolunu gösterin. “Denetimden çıkıp ders taramasına geri dönebilirim. Dinlemeyi başlatmadım.”
- **45–60 saniye:** “Model ve worker bağlantısı yerel testlerle doğrulandı; otomatik mikrofon testleri sentetik osilatör akışı kullandı. Gerçek ortamlardan izinli bir değerlendirme kümesi yok. Bu nedenle canlı denemeler doğrulanmamış geliştirme denemeleridir; doğruluk oranı söylemiyoruz. Alarm benzeri sesler yalnız simülasyonda.”

## Evidence and limits

The genuine local YAMNet graph runs in a browser worker. Browser outputs were checked against original TensorFlow fixture outputs. Production capture, profile teaching and live-match integration were tested with oscillator-generated streams, not a real microphone. The production offline check prepared the local cache, reloaded the app offline and verified worker startup. These checks validate model parity and software wiring; they do not measure recognition in real environments.

There is no consented audio evaluation dataset in this checkout. No precision, recall, false alerts per hour, real-world latency, device-performance or room-robustness result is reported. No real microphone or camera was used during verification.

Each category needs at least 30 positive events and 10 hours of separate negative stream, with precision ≥0.90, recall ≥0.85, false alerts/hour ≤0.2, and p95 alert latency ≤2500 ms. These are project targets, not achieved results. All catalog categories are ineligible for production live release. Non-alarm live trials require explicit development opt-in and remain unvalidated. Alarm-like alerts remain simulation-only pending separate evidence review.

Sound alerts are supplementary. They are not emergency detection, a wake-up system, or a safety guarantee. The app cannot reliably distinguish sounds it produces from similar external sounds without evaluation.
