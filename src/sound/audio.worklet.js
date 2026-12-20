// A4 audio tap. Main-thread capture remains gated until a verified model is shipped.
class SignSenseCapture extends AudioWorkletProcessor {
  constructor() { super(); this.firstSample = 0; }
  process(inputs, outputs) {
    for (const channel of outputs[0] || []) channel.fill(0);
    const input = inputs[0]?.[0];
    if (input) {
      const samples = input.slice();
      const firstSample = this.firstSample;
      this.firstSample += samples.length;
      this.port.postMessage({ type: 'pcm', samples, firstSample }, [samples.buffer]);
    }
    return true;
  }
}
registerProcessor('signsense-capture', SignSenseCapture);
