export type SoundMetrics = {
  events: number;
  hours: number;
  precision: number;
  recall: number;
  falsePerHour: number;
  p95ms: number;
};

/** True only when a category has enough measured, passing evaluation evidence. */
export function eligible(m: SoundMetrics | null): boolean {
  if (!m) return false;
  const values = [m.events, m.hours, m.precision, m.recall, m.falsePerHour, m.p95ms];
  if (!values.every(Number.isFinite)) return false;
  return Number.isInteger(m.events) && m.events >= 30 && m.hours >= 10 &&
    m.precision >= 0.90 && m.precision <= 1 && m.recall >= 0.85 && m.recall <= 1 &&
    m.falsePerHour >= 0 && m.falsePerHour <= 0.2 && m.p95ms >= 0 && m.p95ms <= 2500;
}
