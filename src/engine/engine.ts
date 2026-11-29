import { greenTrace, chromTrace, posTrace, lgiTrace, postProcess, type RgbRow } from './candidates';
import { powerSpectrum, analyzeSpectrum } from './spectrum';
import { detectPeaks, rmssd, peakTimes } from './peaks';
import { coherenceFromRR } from './coherence';
import { BeatTracker } from './beats';
import { EMPTY_FRAME, type BioFrame, type RoiName, type RoiSample, type RppgMethod, type SpectrumPoint } from './types';

const ROIS: RoiName[] = ['forehead', 'cheekL', 'cheekR'];
export const WINDOW = 240; // ~8 s @ 30 fps
export const MIN = 90; // ~3 s before the first reading
export const GAP_MS = 1000; // a hole this long in the sample stream is a discontinuity: start over

/** Initial lock uses spectral quality and sustained rate agreement. Tracking uses separate release criteria. */
export const SQI_FLOOR = 0.35; // share of band power within one native bin of the peak
export const PROMINENCE_FLOOR = 4; // peak power / mean band power
export const ROI_AGREE_BPM = 5; // a ROI "agrees" when its own peak is within this of the fused peak
export const ROI_AGREE_MIN = 2; // ROIs that must agree (of 3)
export const LOCK_FRAMES = 60; // ~2 s of gated estimates …
export const LOCK_MIN = 45; // … of which at least this many must exist …
export const LOCK_SPREAD_BPM = 8; // … and span no more than this
const SQI_FULL = 0.85; // confidence reaches 1 here
const SWITCH_MARGIN = 1.15; // AUTO only switches when a rival beats the incumbent's SQI by 15%
const ROI_KEEP = 0.5; // ROIs below half the best ROI's SQI are dropped from fusion

type Method = Exclude<RppgMethod, 'auto'>;
const TRACE: Record<Method, (rows: RgbRow[]) => number[]> = { green: greenTrace, chrom: chromTrace, pos: posTrace, lgi: lgiTrace };

interface Candidate {
  method: Method;
  waveform: number[];
  spectrum: SpectrumPoint[];
  bpm: number;
  sqi: number;
  maxPower: number;
  prominence: number;
  agree: number;
  regions: NonNullable<BioFrame['regions']>;
}

/** Sliding-window optical pulse estimation, with region consensus and independent beat qualification. */
export class HeartbeatEngine {
  private win: Record<RoiName, RgbRow[]> = { forehead: [], cheekL: [], cheekR: [] };
  private ts: number[] = [];
  private beats = new BeatTracker();
  private incumbent: Method | null = null;
  private lastPulse: {t:number;bpm:number}|null=null;
  private lastBeatSignal=-Infinity;
  private motion:number[]=[];
  private lock: (number | null)[] = []; // recent gated estimates (null = frame failed a gate)

  /** Frame rate measured from the timestamps actually in the window — webcams do not deliver a clean 30. */
  get fps(): number {
    const n = this.ts.length;
    const span = n > 1 ? (this.ts[n - 1] - this.ts[0]) / 1000 : 0;
    return span > 0 ? (n - 1) / span : 30;
  }

  process(sample: RoiSample, method: RppgMethod): BioFrame {
    const last = this.ts[this.ts.length - 1];
    if (last !== undefined && sample.t - last > GAP_MS) this.reset();
    this.ts.push(sample.t);
    this.motion.push(sample.motion??0);
    if(this.motion.length>30)this.motion.shift();
    for (const roi of ROIS) {
      const c = sample.rois[roi];
      this.win[roi].push([c.r, c.g, c.b]);
      if (this.win[roi].length > WINDOW) this.win[roi].shift();
    }
    if (this.ts.length > WINDOW) this.ts.shift();
    // July v1 classified exposure from the mean RGB of the tracked forehead.
    const { r, g, b } = sample.rois.forehead;
    const brightness = (r + g + b) / 3;
    const lighting: BioFrame['lighting'] = brightness < 40 ? 'Too dark' : brightness > 230 ? 'Overexposed' : 'Optimal';
    const initial = { ...EMPTY_FRAME(sample.t), lighting };
    if (this.ts.length < MIN) return initial;

    const fps = this.fps;
    const binBpm = (60 * fps) / this.ts.length; // one native FFT bin, in BPM
    const methods: Method[] = method === 'auto' ? ['pos', 'chrom', 'green'] : [method];
    const candidates = methods.map((m) => this.evaluate(m, fps, binBpm));
    const heavyMotion=this.motion.filter(n=>n>.045).length>4;
    const strong=(c:Candidate)=>c.sqi>=SQI_FLOOR && c.prominence>=PROMINENCE_FLOOR && (c.agree>=ROI_AGREE_MIN || (c.agree===1 && c.sqi>=.68 && c.prominence>=7 && sample.t-this.ts[0]>=5000));
    const follows=(c:Candidate)=>!!this.lastPulse && sample.t-this.lastPulse.t<3500 && Math.abs(c.bpm-this.lastPulse.bpm)<6 && c.agree>0 && c.sqi>=.31 && c.prominence>=3.4;
    const usable=candidates.filter(c=>!heavyMotion && c.bpm>0 && (strong(c)||follows(c)));
    const pool = usable.length ? usable : candidates;
    let best = pool.reduce((a, c) => (c.sqi > a.sqi ? c : a));
    if (method === 'auto' && this.incumbent) {
      const inc = pool.find((c) => c.method === this.incumbent);
      if (inc && inc.sqi * SWITCH_MARGIN >= best.sqi) best = inc;
    }
    this.incumbent = best.method;
    const sqi = Math.round(best.sqi * 100) / 100;
    const base: BioFrame = { ...initial, fps: Math.round(fps * 10) / 10, sqi, method: best.method, waveform: best.waveform, spectrum: best.spectrum, regions:best.regions, prominence:best.prominence };

    const frameOk = usable.length > 0;
    this.lock.push(frameOk ? best.bpm : null);
    if (this.lock.length > LOCK_FRAMES) this.lock.shift();
    if (!frameOk) return { ...base, acquisition: heavyMotion?'motion':best.prominence < PROMINENCE_FLOOR || best.sqi < SQI_FLOOR ? 'weak' : 'disagreement' };
    if (!follows(best) && !stablePulse(this.lock, best.bpm)) return { ...base, acquisition: 'settling' };

    const confidence = Math.max(0, Math.min(1, (best.sqi - SQI_FLOOR) / (SQI_FULL - SQI_FLOOR)));
    const prior=this.lastPulse;
    const bpm=prior && sample.t-prior.t<1500 && Math.abs(prior.bpm-best.bpm)<8
      ? prior.bpm+(best.bpm-prior.bpm)*(1-Math.exp(-(sample.t-prior.t)/500)):best.bpm;
    this.lastPulse={t:sample.t,bpm};
    const peaks = detectPeaks(best.waveform, fps,bpm);
    const times=peakTimes(peaks,this.ts);
    const expected=60000/bpm;
    let begin=times.length-1;
    while(begin>0 && Math.abs(times[begin]-times[begin-1]-expected)<expected*.25)begin--;
    const recent=times.slice(begin);
    const beatsValid=recent.length>=4 && sample.t-recent[recent.length-1]<expected*1.5 && strong(best);
    const hrv=beatsValid?rmssd(peaks.slice(begin),this.ts):null;
    if(sample.t-this.lastBeatSignal>2200)this.beats.reset();
    if(beatsValid){this.beats.add(recent);this.lastBeatSignal=sample.t;}

    const intervals = this.beats.rr();
    return {
      ...base,
      pulse: Math.tanh(best.waveform[best.waveform.length - 1] / 2),
      interval: beatsValid?intervals.at(-1):undefined,
      acquisition: strong(best) && best.agree>=2?'locked':'degraded',
      bpm: Math.round(bpm * 10) / 10,
      hrv: hrv!==null ? Math.round(hrv * 10) / 10 : null,
      coherence: beatsValid?coherenceFromRR(intervals):null,
      confidence: Math.round(confidence * 100) / 100,
    };
  }

  private evaluate(m: Method, fps: number, binBpm: number): Candidate {
    const perRoi = ROIS.map((roi) => {
      const proc = postProcess(TRACE[m](this.win[roi]));
      const { sqi, bpm } = analyzeSpectrum(powerSpectrum(proc, fps), binBpm);
      const rows=this.win[roi],rgb=rows[rows.length-1];
      const mean=(rgb[0]+rgb[1]+rgb[2])/3;
      const exposure=Math.max(0,Math.min(1,(mean-8)/28,(250-mean)/25));
      return { name:roi,proc,sqi,bpm,weight:bpm>0?sqi*sqi*exposure:0 };
    });
    // Find the strongest cluster before mixing. A covered cheek can otherwise pull the fused peak away from both good regions.
    const tolerance=Math.max(ROI_AGREE_BPM,Math.min(9,binBpm*.65));
    const support=(r:typeof perRoi[number])=>perRoi.reduce((v,q)=>v+(Math.abs(q.bpm-r.bpm)<=tolerance?q.weight:0),0);
    const anchor=perRoi.reduce((a,b)=>support(a)>=support(b)?a:b);
    const kept=perRoi.filter(r=>r.weight>0 && Math.abs(r.bpm-anchor.bpm)<=tolerance && r.weight>=anchor.weight*ROI_KEEP*.5);
    const wsum=kept.reduce((a,r)=>a+r.weight,0)||1;
    const len = this.ts.length;
    const fused = new Array<number>(len);
    for (let i = 0; i < len; i++) {
      let v = 0;
      for (const r of kept) v += (r.weight / wsum) * r.proc[i];
      fused[i] = v;
    }
    const waveform = postProcess(fused);
    const spectrum = powerSpectrum(waveform, fps);
    const { bpm, sqi, maxPower } = analyzeSpectrum(spectrum, binBpm);
    const mean = spectrum.reduce((a, p) => a + p.power, 0) / (spectrum.length || 1);
    const prominence = mean > 0 ? maxPower / mean : 0;
    const agree = kept.filter(r=>Math.abs(r.bpm-bpm)<=tolerance).length;
    const regions=perRoi.map(r=>({name:r.name,bpm:r.bpm,sqi:r.sqi,weight:kept.includes(r)?r.weight/wsum:0}));
    return { method: m, waveform, spectrum, bpm, sqi, maxPower, prominence, agree, regions };
  }

  private clearWindow() {
    this.win = { forehead: [], cheekL: [], cheekR: [] };
    this.ts = [];
    this.lock = [];
    this.motion=[];this.lastPulse=null;this.lastBeatSignal=-Infinity;
  }

  reset() {
    this.clearWindow();
    this.beats.reset();
    this.incumbent = null;
  }
}

/** Require a quorum in a narrow band that also contains the current estimate. */
export function stablePulse(history: (number | null)[], current: number): boolean {
  const sorted = history.filter((b): b is number => b !== null).sort((a,b) => a-b);
  for (let i = LOCK_MIN - 1; i < sorted.length; i++) {
    const low = sorted[i - LOCK_MIN + 1], high = sorted[i];
    if (low <= current && current <= high && high - low <= LOCK_SPREAD_BPM) return true;
  }
  return false;
}
