import type { Page } from '@playwright/test';

/** Test-only worker replies and oscillator stream; the app's production worker is never replaced outside this fixture. */
export async function installTeaching(page: Page, outcomes: string[]): Promise<void> {
  await page.addInitScript((results) => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    class FakeContext extends EventTarget {
      sampleRate=16000; state='running'; destination={}; audioWorklet={addModule:async()=>{}};
      async resume(){} async close(){this.state='closed';}
      createMediaStreamSource(){return {connect(){},disconnect(){}};}
    }
    class FakeNode { port={postMessage(){},close(){}}; connect(){} disconnect(){} }
    (window as unknown as {AudioContext:typeof AudioContext}).AudioContext=FakeContext as unknown as typeof AudioContext;
    (window as unknown as {AudioWorkletNode:typeof AudioWorkletNode}).AudioWorkletNode=FakeNode as unknown as typeof AudioWorkletNode;
    class TeachingWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;
      examples = 0;
      postMessage(message: { type: string; runId: number; trialId?: number; port?: MessagePort }) {
        if (message.type === 'init') { queueMicrotask(() => this.onmessage?.({ data: { type: 'ready', runId: message.runId } } as MessageEvent)); return; }
        if (message.type !== 'capture-port' && message.type !== 'verify-port') return;
        const outcome = (results as string[]).shift() ?? 'miss';
        if (message.type === 'capture-port') this.examples += message.trialId ? 1 : 0;
        const type = message.type === 'verify-port' ? (outcome === 'miss' ? 'miss' : 'verified') : 'captured';
        queueMicrotask(() => {
          this.onmessage?.({ data: { type: 'audio-complete', runId: message.runId } } as MessageEvent);
          setTimeout(() => this.onmessage?.({ data: { type, runId: message.runId, count: message.trialId ? this.examples : undefined } } as MessageEvent), 10);
        });
      }
      terminate() {}
    }
    (window as unknown as { Worker: typeof Worker }).Worker = TeachingWorker as unknown as typeof Worker;
  }, outcomes);
}
