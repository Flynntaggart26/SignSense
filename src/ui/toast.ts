// Accessible, dependency-free toast notifications.
// Messages are ephemeral; nothing is stored or sent anywhere.
import { t, onUiLangChange } from './strings';

export type ToastTone = 'info' | 'success' | 'error';

type ToastOptions = {
  tone?: ToastTone;
  /** Lifetime in milliseconds. Hovering or focusing a toast pauses it. */
  duration?: number;
  /** Set to false when an inline alert already announces the same event. */
  announce?: boolean;
};

type ToastEntry = {
  el: HTMLElement;
  timer: number;
  remaining: number;
  started: number;
};

const MAX_VISIBLE = 3;
const entries = new Set<ToastEntry>();
let region: HTMLElement | null = null;
let languageHooked = false;

const reducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const ensureRegion = (): HTMLElement => {
  if (region?.isConnected) return region;
  const host = document.getElementById('app') ?? document.body;
  const el = document.createElement('div');
  el.className = 'toast-region';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', t('Notifications', 'Bildirimler'));
  host.append(el);
  region = el;
  if (!languageHooked) {
    languageHooked = true;
    onUiLangChange(() => {
      // Keep on-screen messages consistent with the language they were written in.
      for (const entry of [...entries]) removeEntry(entry, true);
      if (region) region.setAttribute('aria-label', t('Notifications', 'Bildirimler'));
    });
  }
  return el;
};

function removeEntry(entry: ToastEntry, immediate = false) {
  if (entry.timer) window.clearTimeout(entry.timer);
  entry.timer = 0;
  entries.delete(entry);
  if (immediate || reducedMotion()) {
    entry.el.remove();
    return;
  }
  entry.el.classList.add('is-leaving');
  window.setTimeout(() => entry.el.remove(), 180);
}

const startTimer = (entry: ToastEntry, duration: number) => {
  entry.remaining = duration;
  entry.started = Date.now();
  entry.timer = window.setTimeout(() => removeEntry(entry), duration);
};

const pauseTimer = (entry: ToastEntry) => {
  if (!entry.timer) return;
  window.clearTimeout(entry.timer);
  entry.timer = 0;
  entry.remaining = Math.max(0, entry.remaining - (Date.now() - entry.started));
};

const resumeTimer = (entry: ToastEntry) => {
  if (entry.timer || entry.remaining <= 0 || !entry.el.isConnected) return;
  entry.started = Date.now();
  entry.timer = window.setTimeout(() => removeEntry(entry), entry.remaining);
};

export function toast(message: string, options: ToastOptions = {}): void {
  const text = message.trim();
  if (!text) return;
  const container = ensureRegion();

  // Collapse an identical message that is still on screen.
  for (const entry of [...entries]) {
    if (entry.el.dataset.message === text) removeEntry(entry, true);
  }
  while (entries.size >= MAX_VISIBLE) {
    const oldest = entries.values().next().value as ToastEntry | undefined;
    if (!oldest) break;
    removeEntry(oldest, true);
  }

  const tone = options.tone ?? 'info';
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.tone = tone;
  el.dataset.message = text;

  const body = document.createElement('p');
  body.className = 'toast-message';
  if (options.announce !== false) {
    body.setAttribute('role', 'status');
    body.setAttribute('aria-live', 'polite');
  }
  body.textContent = text;

  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'toast-dismiss';
  dismiss.setAttribute('aria-label', t('Dismiss notification', 'Bildirimi kapat'));
  dismiss.textContent = '×';
  dismiss.addEventListener('click', () => removeEntry(entry));

  el.append(body, dismiss);
  container.append(el);

  const entry: ToastEntry = { el, timer: 0, remaining: 0, started: 0 };
  entries.add(entry);
  startTimer(entry, options.duration ?? (tone === 'error' ? 7000 : 4500));
  el.addEventListener('pointerenter', () => pauseTimer(entry));
  el.addEventListener('pointerleave', () => resumeTimer(entry));
  el.addEventListener('focusin', () => pauseTimer(entry));
  el.addEventListener('focusout', event => {
    if (!el.contains(event.relatedTarget as Node | null)) resumeTimer(entry);
  });
}
