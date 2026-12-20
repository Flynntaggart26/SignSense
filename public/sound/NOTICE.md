# YAMNet asset status

This directory does not contain model weights, an ONNX export, class labels, or reference outputs. Live inference must remain unavailable until those artifacts have been obtained and verified.

## Upstream source

The TensorFlow Models YAMNet README identifies the upstream Keras weights at `https://storage.googleapis.com/audioset/yamnet.h5` and gives the download command. It describes YAMNet as a 521-class AudioSet model. The upstream source code files identify their code license as Apache License 2.0. The README does not establish a separate redistribution license for the weight file, so this project has not copied or redistributed it.

Official references:

- https://github.com/tensorflow/models/tree/master/research/audioset/yamnet
- https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/README.md
- https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/yamnet.py
- https://storage.googleapis.com/audioset/yamnet.h5

## Verification status

- Weight file: not obtained. The attempted direct request failed with `No such host is known` for `storage.googleapis.com` in this environment.
- Source revision and weight version: not pinned or verified.
- SHA-256: unavailable because the source file could not be retrieved.
- Independent official-model reference outputs: not generated.
- Export parity: not evaluated.
- Runtime/WASM assets: not installed or generated.

No placeholder model, synthetic reference fixture, or accuracy claim is provided. Revisit this notice after network access to the official source is available and the weight redistribution terms have been established.
