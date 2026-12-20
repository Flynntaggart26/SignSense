YAMNet implementation source in tools/sound is from TensorFlow Models,
research/audioset/yamnet at revision
f761fcabed39e0bb8e7cf9110717b7bd022772ea (Apache License 2.0). Source files
are retained with their upstream copyright and license headers. The class map
is the upstream yamnet_class_map.csv at the same revision. The supplied YAMNet HDF5 weights
were provided locally from the official Kaggle YAMNet model listing, which
identifies the model as Apache-2.0. Their SHA-256 is
13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744.

The original weights are not redistributed here. Run tools/sound/export.py in
the isolated Python environment with the verified file at the expected local
path to regenerate yamnet.onnx and tests/fixtures/sound-reference.json.
