// AudioWorklet global scope — these exist at runtime inside the worklet; declared here so the file stays import-free.
import { CARRIER, ENCODE_LEVEL, StereoDecoder, driftHz, pulseWindow } from './modulation';
import { ScorePlayer } from '../composer/synthesis';
import { SpectraEncoder, SpectraDecoder } from '../composer/spectra';
declare const sampleRate: number;
declare const currentTime: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

/**
 * Cymatyx synth: three harmonic binaural layers (L = carrier·k, R = (carrier + beat)·k) under an
 * isochronic amplitude pulse at beat_hz. Params glide per block so bus patches never click.
 */
const LAYERS = [1, 1.5, 2];
const GAINS = LAYERS.map((k) => 1 / (k * 2));

interface Params {
  beat_hz: number;
  carrier_hz: number;
  pulse_depth: number;
  master_gain: number;
  cardiac: number;
  ramp_ms: number;
  layer_gain: number;
  drift_low: number;
  drift_high: number;
  encode: number;
  phase: number;
  duty: number;
  widthMs: number;
  ratio: number;
  split: number;
  independent: number;
}

class CymatyxProcessor extends AudioWorkletProcessor {
  private phaseL = [0, 0, 0];
  private phaseR = [0, 0, 0];
  private pulsePhase = 0;
  private cycles = 0;
  private carrierPhase = 0;
  private lightCycles = 0;
  private cardiacGain = 0;
  private cardiacStep = 0;
  private rampLeft = 0;
  private expire = 0;
  private report = 0;
  private composition?: ScorePlayer;
  private metricsAt=-Infinity;
  private spectra?: SpectraEncoder;
  private p: Params = { beat_hz: 7.83, carrier_hz: 200, pulse_depth: 0.25, master_gain: 0,
    cardiac: 0, ramp_ms: 33, layer_gain: 1, drift_low: 0, drift_high: 12, encode: 0,
    phase: 0, duty: 0.5, widthMs: 0, ratio: 1/16, split: 0, independent: 0 };
  private target: Params = { ...this.p };

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<Partial<Params> & {metrics?:ScorePlayer['signals']}>) => {
      if ('protocol' in e.data) {
        this.composition=e.data.protocol ? new ScorePlayer(e.data.protocol as import('../composer/protocol').Protocol,sampleRate) : undefined;
        return;
      }
      if ('spectra' in e.data) { this.spectra=e.data.spectra?new SpectraEncoder(sampleRate):undefined;return; }
      if (e.data.metrics && this.composition) {
        this.composition.signals=e.data.metrics;this.metricsAt=currentTime;return;
      }
      for (const k of Object.keys(this.target) as (keyof Params)[]) {
        const v = e.data[k];
        if (typeof v === 'number' && Number.isFinite(v)) this.target[k] = v;
      }
      if (e.data.cardiac !== undefined) {
        this.rampLeft = Math.max(1, Math.round(sampleRate * this.target.ramp_ms / 1000));
        this.cardiacStep = (this.target.cardiac - this.cardiacGain) / this.rampLeft;
        this.expire = currentTime + 0.25;
      }
    };
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    if (!out || out.length < 2) return true;
    const L = out[0];
    const R = out[1];
    const n = L.length;
    const sr = sampleRate;
    for (const k of Object.keys(this.p) as (keyof Params)[]) this.p[k] += (this.target[k] - this.p[k]) * 0.05;
    const { carrier_hz, pulse_depth, master_gain } = this.p;
    const t = this.target;
    const beat_hz = t.drift_low > 0 ? driftHz(currentTime, t.drift_low, t.drift_high) : this.p.beat_hz;
    const lightHz = t.independent || beat_hz * t.ratio;
    const duty = t.widthMs ? Math.min(1, t.widthMs * lightHz / 1000) : t.duty;
    const twoPi = 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      const pulse = 1 - pulse_depth + pulse_depth * (0.5 + 0.5 * Math.sin(this.pulsePhase));
      this.pulsePhase += (twoPi * beat_hz) / sr;
      if (this.pulsePhase > twoPi) this.pulsePhase -= twoPi;
      let l = 0;
      let r = 0;
      if (this.rampLeft > 0) { this.cardiacGain += this.cardiacStep; this.rampLeft--; }
      else if (currentTime > this.expire) this.cardiacGain *= 0.998;
      for (let j = 0; j < LAYERS.length; j++) {
        const gain = GAINS[j] * (j === 0 ? 1 : this.p.layer_gain);
        if (carrier_hz * LAYERS[j] < sr / 2) l += gain * Math.sin(this.phaseL[j]);
        if (carrier_hz * LAYERS[j] + beat_hz < sr / 2) r += gain * Math.sin(this.phaseR[j]);
        this.phaseL[j] += (twoPi * carrier_hz * LAYERS[j]) / sr;
        this.phaseR[j] += (twoPi * (carrier_hz * LAYERS[j] + beat_hz)) / sr;
        if (this.phaseL[j] >= twoPi) this.phaseL[j] %= twoPi;
        if (this.phaseR[j] >= twoPi) this.phaseR[j] %= twoPi;
      }
      const g = pulse * master_gain * 0.5 * (1 + 0.35 * this.cardiacGain);
      L[i] = l * g;
      R[i] = r * g;
      if (t.encode && !(this.spectra && this.composition && this.composition.index>=0) && sampleRate > 2 * CARRIER) {
        const carrier = ENCODE_LEVEL * Math.sin(this.carrierPhase);
        const phase = (t.independent ? this.lightCycles : this.cycles * t.ratio) + t.phase / 360;
        L[i] += carrier * pulseWindow(phase, duty);
        R[i] += carrier * pulseWindow(phase + t.split * 0.25, duty);
        this.carrierPhase = (this.carrierPhase + twoPi * CARRIER / sr) % twoPi;
      }
      this.cycles += beat_hz / sr;
      this.lightCycles += lightHz / sr;
    }
    if(this.composition && this.metricsAt!==-Infinity && currentTime-this.metricsAt>1.5) {
      this.composition.signals={bpm:null,coherence:null,sqi:null};this.metricsAt=-Infinity;
    }
    this.composition?.render(L,R,master_gain,this.spectra);
    if ((this.report += n) >= sr / 50) {
      const time=currentTime+n/sr;
      this.port.postMessage({ time, hz: beat_hz, cycles: this.cycles, lightCycles: this.lightCycles,
        composition:this.composition?.snapshot(time),transitions:this.composition?.transitions.splice(0) });
      this.report = 0;
    }
    return true;
  }
}

registerProcessor('cymatyx-synth', CymatyxProcessor);

class LightDecoder extends AudioWorkletProcessor {
  private decoder = new StereoDecoder(sampleRate);
  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    const input = inputs[0], out = outputs[0];
    if (!input?.[0]) return true;
    for (let i = 0; i < input[0].length; i++) {
      const left = input[0][i], right = input[1]?.[i] ?? left;
      out[0][i] = left; out[1][i] = right;
      if (this.decoder.push(left, right)) this.port.postMessage(this.decoder.level);
    }
    return true;
  }
}
registerProcessor('cymatyx-light-decoder', LightDecoder);

class SpectraReader extends AudioWorkletProcessor {
  private decoder=new SpectraDecoder(sampleRate);
  process(inputs:Float32Array[][],outputs:Float32Array[][]) {
    const channels=inputs[0];
    if (!channels?.[0]) return true;
    for(let i=0;i<channels[0].length;i++) {
      const left=channels[0][i],right=channels[1]?.[i]??left;
      outputs[0][0][i]=left;outputs[0][1][i]=right;
      if(this.decoder.push(left,right)) this.port.postMessage({rgb:this.decoder.levels,locked:this.decoder.locked});
    }
    return true;
  }
}
registerProcessor('cymatyx-spectra-decoder',SpectraReader);
