// On-device reading-position memory. Stores the last page and passage for each
// opened document so a student can return to the same place. Only active when
// the user opts in; nothing leaves the device.

export type ReadingPosition = {
  fileKey: string;
  page: number;
  lineIndex: number;
  updatedAt: string;
};

const STORAGE_KEY = 'signsense:reading-pos';
const PREF_KEY = 'signsense:resume-enabled';
const MAX_ENTRIES = 50;
const STALE_MS = 90 * 24 * 60 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readAll = (): Record<string, ReadingPosition> => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    return parsed as Record<string, ReadingPosition>;
  } catch {
    return {};
  }
};

const writeAll = (data: Record<string, ReadingPosition>): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    const entries = Object.entries(data).slice(-MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {}
};

export const isResumeEnabled = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(PREF_KEY) === 'true';
  } catch {
    return false;
  }
};

export const setResumeEnabled = (enabled: boolean): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) localStorage.setItem(PREF_KEY, 'true');
    else localStorage.removeItem(PREF_KEY);
  } catch {}
};

export const fileKeyFor = (file: File | string): string => {
  if (typeof file === 'string') return `url:${file}`;
  return `file:${file.name}|${file.size}|${file.lastModified}`;
};

export const savePosition = (fileKey: string, page: number, lineIndex: number): void => {
  if (!isResumeEnabled()) return;
  const data = readAll();
  data[fileKey] = { fileKey, page, lineIndex, updatedAt: new Date().toISOString() };
  writeAll(data);
};

export const getPosition = (fileKey: string): ReadingPosition | null => {
  const data = readAll();
  const pos = data[fileKey];
  if (!pos) return null;
  const age = Date.now() - Date.parse(pos.updatedAt);
  if (!Number.isFinite(age) || age > STALE_MS) return null;
  return pos;
};

export const forgetPosition = (fileKey: string): void => {
  const data = readAll();
  delete data[fileKey];
  writeAll(data);
};

export const clearAllPositions = (): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
};

// Reset only for isolated tests that mount the module repeatedly.
export const resetReadingPositionForTests = (): void => {
  clearAllPositions();
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(PREF_KEY);
  } catch {}
};
