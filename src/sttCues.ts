// Pure helpers for turning Whisper output into timestamped transcript cues.
export type SttCue = {start: number; end: number; text: string};
export type SttChunk = {timestamp?: [number | null, number | null] | null; text?: string};

export const formatCueTime = (seconds: number): string => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const total = Math.floor(safe);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const estimateEnd = (start: number, text: string): number =>
  start + Math.max(2, Math.min(12, text.length * 0.06));

export const cuesFromChunks = (
  chunks: readonly SttChunk[] | undefined,
  fullText: string,
  duration: number,
): SttCue[] => {
  const limit = Number.isFinite(duration) && duration > 0 ? duration : undefined;
  const cues: SttCue[] = [];
  let cursor = 0;

  for (const chunk of chunks ?? []) {
    const text = String(chunk.text ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const stamp = chunk.timestamp;
    const rawStart = stamp && typeof stamp[0] === 'number' ? stamp[0] : cursor;
    const start = Math.max(0, rawStart);
    let end = stamp && typeof stamp[1] === 'number' ? stamp[1] : estimateEnd(start, text);
    if (limit !== undefined) end = Math.min(end, limit);
    if (end <= start) end = limit !== undefined ? Math.min(limit, estimateEnd(start, text)) : estimateEnd(start, text);
    if (end <= start) end = start + 1;
    cues.push({start, end, text});
    cursor = end;
  }

  if (!cues.length) {
    const text = String(fullText ?? '').replace(/\s+/g, ' ').trim();
    if (text) cues.push({start: 0, end: limit ?? estimateEnd(0, text), text});
  }

  return cues;
};
