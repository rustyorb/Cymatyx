import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RrPoint } from '../engine/beats';

export type Pace = 'standard' | 'baroreflex' | 'vascular' | 'calibrated';
export const useFeedback = create(() => ({
  cardiac: false, gate: false, threshold: 65, pace: 'standard' as Pace,
  sweep: false, somatic: false, drift: false, low: 4, high: 12,
}));

export interface Transfer { hz: number; amplitude: number; phase: number; fit: number }
export const sweepHz = [0.5, 0.25, 0.15, 0.1, 0.075, 0.05, 0.04];
interface Calibration { results: (Transfer | null)[]; peak: number | null }
export const calibration = create<Calibration>()(persist((): Calibration => ({results:[],peak:null}), {name:'cymatyx-last-sweep'}));
export const usePacer = create(() => ({
  hz: 0, epoch: 0, stage: -1, ...calibration.getState(),
  response: null as { delay: number; bpmDelta: number; coherenceDelta: number | null } | null,
}));

export class DelayBudget {
  private pending: { time: number; bpm: number; coherence: number | null } | null = null;
  clear() { this.pending = null; }
  evaluate(time: number, delay: number, bpm: number | null, coherence: number | null) {
    if (bpm === null) { this.clear(); return null; }
    const before = this.pending;
    if (before && time - before.time < delay) return null;
    this.pending = {time, bpm, coherence};
    if (!before || time - before.time > delay + 2000) return null;
    return {delay, bpmDelta:bpm-before.bpm, coherenceDelta:coherence !== null && before.coherence !== null ? coherence-before.coherence : null};
  }
}

// Ignore one settling cycle, then project three complete cycles of the
// beat-derived heart rate onto a unit sine cue. Reject gaps and undersampling.
export function transfer(hz: number, epoch: number, rr: RrPoint[]): Transfer | null {
  const period = 1000 / hz;
  const points = rr.filter(p => p.t >= epoch && p.rr > 0);
  const first = epoch + period;
  if (points.length < 5 || points[0].t > first || points.at(-1)!.t < epoch + 4 * period - 250) return null;
  const values: number[] = [];
  let cursor = 0;
  const count = Math.round(3 * period / 125);
  for (let i = 0; i < count; i++) {
    const t = first + 3 * period * i / count;
    while (cursor + 1 < points.length - 1 && points[cursor + 1].t < t) cursor++;
    const a = points[cursor], b = points[cursor + 1];
    const gap = b.t - a.t;
    if (gap <= 0 || gap > Math.min(2500, period / 2) || t > b.t) return null;
    const fraction = (t - a.t) / gap;
    values.push(60000 / a.rr + fraction * (60000 / b.rr - 60000 / a.rr));
  }
  const mean = values.reduce((a, b) => a + b, 0) / count;
  let sin = 0, cos = 0, power = 0;
  values.forEach((v, i) => {
    const angle = 6 * Math.PI * i / count;
    sin += (v - mean) * Math.sin(angle);
    cos += (v - mean) * Math.cos(angle);
    power += (v - mean) ** 2;
  });
  const amplitude = 2 * Math.hypot(sin, cos) / count;
  return { hz, amplitude, phase: Math.atan2(cos, sin) * 180 / Math.PI,
    fit: power > 1e-8 ? Math.min(1, amplitude ** 2 * count / (2 * power)) : 0 };
}

export function paceHz(pace: Pace, peak: number | null) {
  if (pace === 'vascular') return 0.03;
  if (pace === 'calibrated') return peak ?? 0.1;
  return pace === 'baroreflex' ? 0.1 : 0;
}

export const pulseRamp = { from: 0, to: 0, start: 0, ms: 33 };
export function pulseAt(t: number) {
  const age = t - pulseRamp.start;
  if (age > 250) return 0;
  return pulseRamp.from + (pulseRamp.to - pulseRamp.from) * Math.max(0, Math.min(1, age / pulseRamp.ms));
}
export function updatePulse(value: number, ms: number) {
  const now = performance.now();
  Object.assign(pulseRamp, { from: pulseAt(now), to: value, start: now, ms });
}
