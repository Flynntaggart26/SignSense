export type Kind = 'bell' | 'knock' | 'phone' | 'alarm' | 'personal';
export type Hit = {kind: Kind; at: number};
export type Detector = (scores: Float32Array, at: number, personal?: number) => Hit[];

const rules: Record<Exclude<Kind, 'personal'>, {ids: number[]; threshold: number; cooldown: number}> = {
  bell: {ids: [349, 350], threshold: 0.45, cooldown: 6000},
  knock: {ids: [353], threshold: 0.35, cooldown: 3000},
  phone: {ids: [384, 385], threshold: 0.45, cooldown: 8000},
  alarm: {ids: [393, 394], threshold: 0.40, cooldown: 10000},
};
const order: Kind[] = ['alarm', 'bell', 'knock', 'phone', 'personal'];

type State = {evidence: boolean[]; low: number; locked: boolean; lastHit: number; lastAt: number | null};

export function detector(enabled: Kind[]): Detector {
  const selected = new Set(enabled);
  const states = new Map<Kind, State>();
  for (const kind of order) states.set(kind, {evidence: [], low: 0, locked: false, lastHit: -Infinity, lastAt: null});

  return (scores, at, personal) => {
    if (!(scores instanceof Float32Array) || scores.length !== 521 || !Number.isFinite(at) ||
        Array.from(scores).some(v => !Number.isFinite(v) || v < 0 || v > 1)) return [];
    const all = [...states.values()];
    if (all.some(s => s.lastAt !== null && at <= s.lastAt)) return [];
    const lost = all.some(s => s.lastAt !== null && at - s.lastAt > 720);
    for (const s of all) {
      if (lost) { s.evidence = []; s.low = 0; }
      s.lastAt = at;
    }

    const hits: Hit[] = [];
    for (const kind of order) {
      if (!selected.has(kind)) continue;
      if (kind === 'personal') continue; // Personal matching is introduced in phase two.
      const rule = rules[kind];
      const state = states.get(kind)!;
      const score = Math.max(...rule.ids.map(id => scores[id]));
      if (state.locked) {
        state.low = score < rule.threshold * 0.6 ? state.low + 1 : 0;
        if (state.low >= 3) { state.locked = false; state.low = 0; state.evidence = []; }
        continue;
      }
      const above = score >= rule.threshold;
      state.evidence.push(above);
      if (state.evidence.length > 3) state.evidence.shift();
      const confirmed = (state.evidence.length >= 2 && state.evidence.filter(Boolean).length >= 2) ||
        (kind === 'knock' && score >= 0.80);
      if (confirmed && at - state.lastHit >= rule.cooldown) {
        hits.push({kind, at});
        state.lastHit = at;
        state.locked = true;
        state.low = 0;
        state.evidence = [];
      }
    }
    return hits;
  };
}
