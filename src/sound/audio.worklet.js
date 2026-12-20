// A4 audio tap. Main-thread capture remains gated until a verified model is shipped.
class SignSenseCapture extends AudioWorkletProcessor {
  process(inputs, outputs) {
    for (const channel of outputs[0] || []) channel.fill(0);
    const input = inputs[0]?.[0];
    if (input) {
      const samples = input.slice();
      this.port.postMessage({ type: 'pcm', samples }, [samples.buffer]);
    }
    return true;
  }
}
registerProcessor('signsense-capture', SignSenseCapture);
