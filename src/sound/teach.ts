/** Consent based teaching shell. Capture and model work stay in the local worker. */
export type TeachingSession = { cancel: () => void };

type TeachingMessage = { type: string; runId: number; trialId?: number; score?: number; error?: string };
let nextRunId = 1;

export function beginTeaching(root: HTMLElement): TeachingSession {
  const runId = nextRunId++;
  const worker = new Worker(new URL('./inference.worker.ts', import.meta.url), { type: 'module' });
  let trialId = 0;
  let disposed = false;
  const status = root.querySelector<HTMLElement>('#teach-status');
  const use = root.querySelector<HTMLButtonElement>('#use-profile');
  const setStatus = (message: string) => { if (!disposed && status) status.textContent = message; };
  const send = (type: string, id = trialId) => worker.postMessage({ type, runId, trialId: id });
  worker.onmessage = (event: MessageEvent<TeachingMessage>) => {
    const message = event.data;
    if (disposed || message.runId !== runId) return;
    if (message.type === 'unavailable') setStatus('Teaching is unavailable until the on-device sound model is ready.');
    else if (message.type === 'captured') setStatus('Capture complete. Microphone off.');
    else if (message.type === 'miss') { setStatus('Try again. This attempt did not change your sound profile.'); if (use) use.disabled = true; }
    else if (message.type === 'verified') { setStatus('Sound verified. Choose Use this sound to apply it.'); if (use) use.disabled = false; }
    else if (message.type === 'error') setStatus(message.error || 'Teaching stopped.');
  };
  worker.onerror = () => setStatus('Teaching stopped because the sound model could not start.');
  root.querySelector<HTMLButtonElement>('#teach-background')?.addEventListener('click', () => { trialId++; setStatus('Sampling background…'); send('background'); });
  root.querySelector<HTMLButtonElement>('#teach-example-1')?.addEventListener('click', () => { trialId++; setStatus('Capturing example 1 of 3…'); send('example', trialId); });
  root.querySelector<HTMLButtonElement>('#teach-example-2')?.addEventListener('click', () => { trialId++; setStatus('Capturing example 2 of 3…'); send('example', trialId); });
  root.querySelector<HTMLButtonElement>('#teach-example-3')?.addEventListener('click', () => { trialId++; setStatus('Capturing example 3 of 3…'); send('example', trialId); });
  root.querySelector<HTMLButtonElement>('#teach-verify')?.addEventListener('click', () => { trialId++; if (use) use.disabled = true; setStatus('Testing a separate sound…'); send('verify', trialId); });
  root.querySelector<HTMLButtonElement>('#use-profile')?.addEventListener('click', () => { send('accept'); setStatus('Sound profile active for this session.'); });
  const cancel = () => {
    if (disposed) return;
    send('cancel'); disposed = true; worker.terminate();
    if (use) use.disabled = true;
    const panel = root.querySelector<HTMLElement>('#sound-teach'); if (panel) panel.hidden = true;
    const soundState = root.querySelector<HTMLElement>('#sound-state'); if (soundState) soundState.textContent = 'Stopped';
  };
  root.querySelector<HTMLButtonElement>('#teach-cancel')?.addEventListener('click', cancel);
  const onVisibility = () => { if (document.hidden) cancel(); };
  document.addEventListener('visibilitychange', onVisibility, { once: true });
  return { cancel };
}
