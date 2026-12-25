# Local neural voices

The files in this directory provide optional on-device neural speech synthesis (Piper).

- `ort-wasm-simd.wasm` and `ort-wasm-simd-threaded.wasm` are copied from onnxruntime-web 1.18.0 (MIT License, Microsoft).
- `piper_phonemize.wasm`, `piper_phonemize.data` and `piper_phonemize.js` are copied from @diffusionstudio/piper-wasm 1.0.0 (MIT License), a WebAssembly build of Rhasspy Piper.
- `voices/tr_TR-fahrettin-medium.onnx` and its config are from https://huggingface.co/diffusionstudio/piper-voices (voice: fahrettin, CC0 dataset from NabuCasa/voice-datasets; trained by the Piper community).
- Additional voices are downloaded on first use from https://huggingface.co/diffusionstudio/piper-voices and cached in the browser: fettah (Turkish, CC0) and bryce (English, public domain).

SHA-256 of bundled voices:
- tr_TR-fahrettin-medium.onnx: 39081c47270180e8a0dfac69b07bf329fb6d039fcc1279dbe26c2daf2848b190
