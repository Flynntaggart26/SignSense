import type { Page } from '@playwright/test';

/** Installs deterministic worker responses for UI tests; never used by the application. */
export async function installTeaching(page: Page, outcomes: string[]): Promise<void> {
  await page.addInitScript((results) => {
    const NativeWorker = window.Worker;
    class TeachingWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;
      postMessage(message: { type: string; runId: number }) {
        const result = (results as string[]).shift();
        if (!result) return;
        const type = result === 'miss' ? 'miss' : result === 'ok' ? 'verified' : 'captured';
        queueMicrotask(() => this.onmessage?.({ data: { type, runId: message.runId } } as MessageEvent));
      }
      terminate() {}
    }
    (window as unknown as { Worker: typeof Worker }).Worker = TeachingWorker as unknown as typeof Worker;
    void NativeWorker;
  }, outcomes);
}
