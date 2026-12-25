# Local neural voices

The files in this directory provide optional on-device neural speech synthesis (Piper).

- `ort-wasm-simd.wasm`, `ort-wasm-simd-threaded.wasm` and `ort-wasm.wasm` are copied from onnxruntime-web 1.18.0 (MIT License, Microsoft).
- `piper_phonemize.wasm`, `piper_phonemize.data` and `piper_phonemize.js` are copied from @diffusionstudio/piper-wasm 1.0.0 (MIT License), a WebAssembly build of Rhasspy Piper.
- `voices/tr_TR-fahrettin-medium.onnx` and its config are bundled from https://huggingface.co/diffusionstudio/piper-voices (voice: fahrettin, CC0 dataset from NabuCasa/voice-datasets; trained by the Piper community).

Additional voices are downloaded on first use from https://huggingface.co/diffusionstudio/piper-voices and cached in the browser. Each model card names the dataset and license:

| Voice | Language | Dataset license |
| --- | --- | --- |
| Fettah | Turkish (tr_TR) | CC0 |
| Bryce | English (en_US) | public domain |
| LJ Speech | English (en_US) | public domain |
| Kristin | English (en_US) | public domain |
| Joe | English (en_US) | CC0 |
| Kathleen | English (en_US) | CC0 |
| Cori | English (en_GB) | public domain |
| Thorsten | German (de_DE) | CC0 |
| Kerstin | German (de_DE) | CC0 |
| DaveFX | Spanish (es_ES) | CC0 |
| ALD | Spanish (es_MX) | Unlicense (public domain) |
| Carlfm | Spanish (es_ES) | public domain |
| Gilles | French (fr_FR) | CC0 |
| Faber | Portuguese (pt_BR) | CC0 |
| Denis | Russian (ru_RU) | CC0 |
| Dmitri | Russian (ru_RU) | CC0 |
| Ukrainian TTS | Ukrainian (uk_UA) | CC0 |
| Gosia | Polish (pl_PL) | CC0 |
| Darkman | Polish (pl_PL) | CC0 |
| Nathalie | Dutch (nl_BE) | CC0 |
| Jirka | Czech (cs_CZ) | CC0 |
| Lili | Slovak (sk_SK) | CC0 |
| Anna | Hungarian (hu_HU) | CC0 |
| Imre | Hungarian (hu_HU) | CC0 |
| NST | Swedish (sv_SE) | CC0 |
| Talesyntese | Norwegian (no_NO) | CC0 |
| Talesyntese | Danish (da_DK) | CC0 |
| Harri | Finnish (fi_FI) | CC0 |
| Mihai | Romanian (ro_RO) | CC0 |
| Rapunzelina | Greek (el_GR) | CC0 |

SHA-256 of bundled voices:
- tr_TR-fahrettin-medium.onnx: 39081c47270180e8a0dfac69b07bf329fb6d039fcc1279dbe26c2daf2848b190
