export const SKIPPED_VERSION_KEY = 'signsense:skipped_update_version';

type TauriLikeWindow = {
  isTauri?: unknown;
  __TAURI_INTERNALS__?: unknown;
};

/**
 * Tauri v2 marks the window with `isTauri` and exposes `__TAURI_INTERNALS__`.
 * Older prototypes checked `__TAURI__`, which is only present when
 * `app.withGlobalTauri` is enabled and is therefore not reliable.
 */
export function isTauriRuntime(win: unknown = typeof window !== 'undefined' ? window : undefined): boolean {
  if (!win || typeof win !== 'object') return false;
  const candidate = win as TauriLikeWindow;
  if (typeof candidate.isTauri === 'boolean') return candidate.isTauri;
  return typeof candidate.__TAURI_INTERNALS__ !== 'undefined';
}

export function isVersionSkipped(
  version: string,
  storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): boolean {
  if (!version || !storage) return false;
  try {
    return storage.getItem(SKIPPED_VERSION_KEY) === version;
  } catch {
    return false;
  }
}

export function markVersionSkipped(
  version: string,
  storage: Pick<Storage, 'setItem'> | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): void {
  if (!version || !storage) return;
  try {
    storage.setItem(SKIPPED_VERSION_KEY, version);
  } catch {
    // Storage may be unavailable (private mode, quota); skipping is best-effort.
  }
}

export function parseUpdateResult(result: string): {version: string; body: string} | null {
  if (typeof result !== 'string' || !result.startsWith('UPDATE_AVAILABLE|')) return null;
  const first = result.indexOf('|');
  const second = result.indexOf('|', first + 1);
  const version = (second === -1 ? result.slice(first + 1) : result.slice(first + 1, second)).trim();
  if (!version) return null;
  return {version, body: second === -1 ? '' : result.slice(second + 1)};
}
