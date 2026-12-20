"""Export the official TensorFlow YAMNet weights to a fixed-window ONNX model.

Run with the isolated tools/sound environment. The source model implementation
is the unmodified TensorFlow Models YAMNet implementation beside this file.
"""
import hashlib
import json
import argparse
import os
from pathlib import Path

import numpy as np
import tensorflow as tf
import tf2onnx
import yamnet
import params as yamnet_params

ROOT = Path(__file__).resolve().parents[2]
WEIGHTS = Path(os.environ.get("YAMNET_WEIGHTS", r"C:\Users\egecr\AppData\Local\Temp\signsense-yamnet.h5"))
EXPECTED = "13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744"
OUT = ROOT / "public" / "sound"


def make_samples():
    silence = np.zeros(15600, np.float32)
    impulse = silence.copy()
    impulse[7800] = 1.0
    sine = (0.2 * np.sin(2 * np.pi * 440 * np.arange(15600) / 16000)).astype(np.float32)
    return {"silence": silence, "impulse": impulse, "sine440": sine}


def main():
    global WEIGHTS
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=Path, help="path to the official YAMNet HDF5 weights")
    args = parser.parse_args()
    if args.weights:
        WEIGHTS = args.weights
    digest = hashlib.sha256(WEIGHTS.read_bytes()).hexdigest()
    if digest != EXPECTED:
        raise RuntimeError(f"Unexpected YAMNet weights SHA-256: {digest}")
    tf.keras.backend.clear_session()
    reference_model = yamnet.yamnet_frames_model(yamnet_params.Params())
    reference_model.load_weights(str(WEIGHTS))

    class FixedWindow(tf.keras.Model):
        def __init__(self):
            super().__init__()
            self.reference = reference_model

        @tf.function(input_signature=[tf.TensorSpec([1, 15600], tf.float32, name="pcm")])
        def call(self, pcm):
            scores, embedding, _ = self.reference(pcm[0])
            return scores, embedding

    wrapped = FixedWindow()
    wrapped(tf.zeros([1, 15600], tf.float32))
    OUT.mkdir(parents=True, exist_ok=True)
    wrapped.output_names = ["scores", "embedding"]
    model_proto, _ = tf2onnx.convert.from_keras(
        wrapped, input_signature=[tf.TensorSpec([1, 15600], tf.float32, name="pcm")],
        opset=15, output_path=str(OUT / "yamnet.onnx"))

    references = {"version": 1, "weightsSha256": digest, "cases": {}}
    for name, pcm in make_samples().items():
        scores, embedding, _ = reference_model(pcm)
        references["cases"][name] = {
            "input": name,
            "scores": scores[0].numpy().astype(float).tolist(),
            "embedding": embedding[0].numpy().astype(float).tolist(),
        }
    (ROOT / "tests" / "fixtures" / "sound-reference.json").write_text(
        json.dumps(references, separators=(",", ":")), encoding="utf-8")
    print(f"Exported {len(model_proto.graph.node)} ONNX nodes; weights SHA-256 {digest}")


if __name__ == "__main__":
    main()
