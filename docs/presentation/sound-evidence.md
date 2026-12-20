# Sound alert evidence and evaluation

## What the prototype establishes

The event detector uses YAMNet class scores for generic bell, knock, phone, and alarm-like sounds. A locally taught personal profile compares a YAMNet embedding with three user-approved examples and a background embedding. Personal matching is an experimental aid; it does not establish that a sound is safe, urgent, or correctly identified.

The merge unit test is a deterministic software check: with synthetic score arrays and a supplied personal score, it checks that a bell-like event produces one alert, the personal bell label takes precedence, and an alarm event remains independent. It also checks the personal event's two-positive confirmation and three-low-frame reset. This does not measure recognition accuracy in a room.

## Evaluation still required

No accuracy, sensitivity, false alarm rate, or robustness claim is made. There is no user audio dataset, and no real student audio or saved personal profiles are included in the test corpus. The unit tests do not represent microphones, rooms, distance, reverberation, competing voices, or device variation.

A responsible evaluation should compare generic and personalized bell detection using consented, held-out recordings from another day or room. For kettle profiles, include human whistling, music, classroom speech, and similar pitched signals as negative examples. Report the number and conditions of trials, misses, and false alerts. A successful fourth teaching example alone is not an accuracy result.

## Safety and privacy limits

Sound alerts are supplementary and experimental. They are not emergency detection, a wake-up system, or a safety guarantee. Keep camera and microphone permissions independent. Audio, embeddings, and event history stay on-device; do not upload them for evaluation. Do not use real student recordings in a shared test repository.
