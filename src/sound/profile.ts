export interface Trial {
  id: number;
  v: Float32Array;
  rmsDb: number;
  clipped: number;
}

export interface Profile {
  center: Float32Array;
  background: Float32Array;
  threshold: number;
}

const DIMENSIONS = 1024;
const MIN_SIMILARITY = 0.70;
const BACKGROUND_MARGIN = 0.10;

function normalized(vector: Float32Array): Float32Array {
  if (!(vector instanceof Float32Array) || vector.length !== DIMENSIONS) {
    throw new Error('Sound vector must contain 1024 values');
  }
  let squared = 0;
  for (const value of vector) {
    if (!Number.isFinite(value)) throw new Error('Sound vector must be finite');
    squared += value * value;
  }
  const norm = Math.sqrt(squared);
  if (!Number.isFinite(norm) || norm === 0) throw new Error('Sound vector must have nonzero norm');
  return Float32Array.from(vector, value => value / norm);
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < DIMENSIONS; i++) dot += a[i] * b[i];
  return dot;
}

function normalizedMean(vectors: Float32Array[]): Float32Array {
  const mean = new Float32Array(DIMENSIONS);
  for (const vector of vectors) for (let i = 0; i < DIMENSIONS; i++) mean[i] += vector[i] / vectors.length;
  return normalized(mean);
}

export function fit(trials: Trial[], bg: Float32Array): Profile {
  if (!Array.isArray(trials) || trials.length !== 3) throw new Error('Exactly three examples are required');
  const ids = new Set<number>();
  const vectors = trials.map(trial => {
    if (!trial || !Number.isFinite(trial.id) || ids.has(trial.id)) throw new Error('Examples must have distinct capture IDs');
    ids.add(trial.id);
    if (!Number.isFinite(trial.rmsDb) || trial.rmsDb < -50) throw new Error('Example is too quiet');
    if (!Number.isFinite(trial.clipped) || trial.clipped < 0 || trial.clipped >= 0.01) throw new Error('Example is clipped');
    return normalized(trial.v);
  });
  const background = normalized(bg);
  const similarities = vectors.map((vector, index) => {
    const others = vectors.filter((_, otherIndex) => otherIndex !== index);
    return cosine(vector, normalizedMean(others));
  });
  const minimum = Math.min(...similarities);
  if (minimum < MIN_SIMILARITY) throw new Error('Examples are not sufficiently similar');
  const center = normalizedMean(vectors);
  const backgroundSimilarity = cosine(center, background);
  const threshold = Math.max(MIN_SIMILARITY, minimum - 0.05, backgroundSimilarity + BACKGROUND_MARGIN);
  if (threshold > minimum) throw new Error('Examples are too close to the background');
  return { center, background, threshold };
}

export function match(profile: Profile, vector: Float32Array): number {
  const candidate = normalized(vector);
  if (!profile || !(profile.center instanceof Float32Array) || profile.center.length !== DIMENSIONS ||
      !(profile.background instanceof Float32Array) || profile.background.length !== DIMENSIONS ||
      !Number.isFinite(profile.threshold)) return 0;
  const center = normalized(profile.center);
  const background = normalized(profile.background);
  const score = cosine(center, candidate);
  if (score < profile.threshold || score - cosine(background, candidate) < BACKGROUND_MARGIN) return 0;
  return Math.max(0, Math.min(1, score));
}
