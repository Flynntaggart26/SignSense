// A4 audio tap. Main-thread capture remains gated until a verified model is shipped.
class SignSenseCapture extends AudioWorkletProcessor {
  constructor() { super(); this.firstSample = 0; this.credits = 0; this.channel = undefined;
    this.port.onmessage = event => {
      if (event.data?.type === 'connect' && event.data.port) {
        this.channel = event.data.port;
        this.channel.onmessage = message => { if (message.data?.type === 'credit') this.credits += 1; };
        this.channel.start();
        this.credits = 1;
      }
    };
  }
  process(inputs, outputs) {
    for (const channel of outputs[0] || []) channel.fill(0);
    const input = inputs[0]?.[0];
    if (input && this.channel && this.credits > 0) {
      const samples = input.slice();
      const firstSample = this.firstSample;
      this.firstSample += samples.length;
      this.credits -= 1;
      this.channel.postMessage({ type: 'pcm', samples, firstSample }, [samples.buffer]);
    } else if (input) this.firstSample += input.length;
    return true;
  }
}
registerProcessor('signsense-capture', SignSenseCapture);
