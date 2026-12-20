## YAMNet model

The implementation and class map in `tools/sound` are from TensorFlow Models,
`research/audioset/yamnet`, revision
`f761fcabed39e0bb8e7cf9110717b7bd022772ea`. The upstream YAMNet model page
identifies YAMNet version 1 as Apache 2.0:
https://www.kaggle.com/models/google/yamnet/tensorFlow2/yamnet/1

The source HDF5 was retrieved from the official URL
https://storage.googleapis.com/audioset/yamnet.h5. Its SHA-256 is
`13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744`.
The HDF5 source file is not redistributed. The converted ONNX file is derived
from those weights. The full Apache 2.0 license text is in `licenses/APACHE-2.0.txt`.

The browser runtime uses ONNX Runtime Web 1.20.1 under its MIT license; see
`licenses/ONNXRUNTIME-MIT.txt`.

To regenerate the ONNX file and independent TensorFlow references, create the
isolated environment described in `tools/sound/requirements.txt`, obtain the
source HDF5 from the URL above, and run
`python tools/sound/export.py --weights <path-to-yamnet.h5>`. The export checks
the source digest before writing outputs.
