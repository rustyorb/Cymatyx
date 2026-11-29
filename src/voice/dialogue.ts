import type { BusSignals } from '../bus/types';

export function answerReading(question: string, s: BusSignals): string {
  const q = question.toLowerCase();
  const value = (name: string, v: number | null, unit: string) =>
    v === null ? `I don't have a ${name} reading yet.` : `Your ${name} is ${Math.round(v * 10) / 10} ${unit}.`;
  if (/hrv|variability|rmssd/.test(q)) return value('heart rate variability', s.hrv_rmssd, 'milliseconds');
  if (/coherence/.test(q)) return value('coherence', s.coherence, 'out of 100');
  if (/heart|pulse|bpm/.test(q)) return value('heart rate', s.bpm, 'beats per minute');
  if (/breath/.test(q)) return s.breath_rate === null ? 'The breathing guide starts during calibration.' : `The guide is set to one breath every ${s.breath_rate.toFixed(1)} seconds.`;
  if (/sound|beat|frequency|tone|audio/.test(q)) return s.beat_hz === null || s.carrier_hz === null ? 'The synth is idle. Start a session to hear the current preset.' : `The carrier is ${s.carrier_hz.toFixed(1)} hertz and the binaural beat is ${s.beat_hz.toFixed(1)} hertz.`;
  if (/camera|signal|tracking/.test(q)) return `Camera status is ${s.cam_status}. ` + value('signal quality', s.sqi === null ? null : 100 * s.sqi, 'percent');
  if (/status|session|goal|mode/.test(q)) return `The session is ${s.session_state}. The selected goal is ${s.goal.toLowerCase()}.`;
  return 'I can read your pulse, variability, coherence, breathing pace, camera status or synth frequencies. Select LLM in routing for an open conversation.';
}
