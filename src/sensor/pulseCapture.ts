import { create } from 'zustand';
import type { RoiSample } from '../engine/types';

type CaptureState = 'idle' | 'recording' | 'ready';
export const usePulseCapture = create<{state: CaptureState}>(() => ({state:'idle'}));
let samples: RoiSample[] = [];

export function startPulseCapture() {
  samples = [];
  usePulseCapture.setState({state:'recording'});
}

export function finishPulseCapture() {
  if (usePulseCapture.getState().state === 'recording')
    usePulseCapture.setState({state:samples.length ? 'ready' : 'idle'});
}

export function capturePulseSample(sample: RoiSample) {
  if (usePulseCapture.getState().state !== 'recording') return;
  samples.push(sample);
  if (sample.t - samples[0].t >= 60000) finishPulseCapture();
}

export function pulseCsv() {
  const lines = ['t_seconds,forehead_r,forehead_g,forehead_b,cheek1_r,cheek1_g,cheek1_b,cheek2_r,cheek2_g,cheek2_b'];
  for (const {t,rois} of samples) {
    const row = [(t - samples[0].t)/1000];
    for (const rgb of [rois.forehead,rois.cheekL,rois.cheekR]) row.push(rgb.r,rgb.g,rgb.b);
    lines.push(row.join(','));
  }
  return lines.join('\n');
}
