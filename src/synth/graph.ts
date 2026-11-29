import { connectMixer } from './mixer';
import { audioClock, useLight } from './light';
import { oscillatorVoice } from './oscillatorVoice';
import {displayClock,useComposition} from '../composer/state';
import type {Protocol,Signal} from '../composer/protocol';
export interface SynthParams {
  beat_hz: number;
  carrier_hz: number;
  pulse_depth: number;
  master_gain: number;
  cardiac?: number;
  ramp_ms?: number;
  layer_gain?: number;
  drift_low?: number;
  drift_high?: number;
}

export interface Synth {
  playProtocol(score:Protocol):boolean;
  metrics(s:Record<Signal,number|null>&{pulse?:number|null;rmssd?:number|null}):void;
  start(): Promise<void>;
  stop(): void;
  setParams(p: Partial<SynthParams>): void;
  readonly stereo: AnalyserNode[];
  readonly analyser: AnalyserNode | null;
  readonly running: boolean;
}

/**
 * AudioContext + worklet node + analyser. `workletUrl` comes from `?worker&url` at the call site.
 * stop() may be called while start() is still awaiting the worklet module: start() then abandons
 * the context it was building (stop() already scheduled its close) instead of wiring a dead one.
 */
export function createSynth(workletUrl: string, makeContext: () => AudioContext = () => new AudioContext(), onError?: (e: Error) => void): Synth {
  let ctx: AudioContext | null = null;
  let node: AudioWorkletNode | null = null;
  let fallback: ReturnType<typeof oscillatorVoice> | null = null;
  let analyser: AnalyserNode | null = null;
  let stereo: AnalyserNode[] = [];
  let stopMix: (()=>void) | undefined;
  let unsubscribeLight: (() => void) | undefined;
  let stopHardware:(()=>void)|undefined;
  const KEYS: (keyof SynthParams)[] = ['beat_hz', 'carrier_hz', 'pulse_depth', 'master_gain', 'cardiac', 'ramp_ms', 'layer_gain', 'drift_low', 'drift_high'];
  return {
    playProtocol(score) {
      if(!node || !ctx) return false;
      const c=ctx,n=node;
      displayClock.transitions=[];
      displayClock.frames=[];
      displayClock.contextTime=()=>{
        const stamp=c.getOutputTimestamp?.();
        return stamp?.performanceTime && stamp.contextTime!==undefined ? stamp.contextTime+(performance.now()-stamp.performanceTime)/1000 : c.currentTime;
      };
      const output=()=>n.port.postMessage({spectra:useComposition.getState().spectra});
      output();
      stopHardware=useComposition.subscribe((s,p)=>{if(s.spectra!==p.spectra) output();});
      n.port.postMessage({protocol:score});
      return true;
    },
    metrics(s) {node?.port.postMessage({metrics:s});},
    get analyser() {
      return analyser;
    },
    get stereo() { return stereo; },
    get running() {
      return ctx !== null;
    },
    async start() {
      if (ctx) return;
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        throw new Error('Session audio and camera need localhost or HTTPS. Open the local instrument link above.');
      }
      const c = makeContext();
      ctx = c;
      try {
        let useWorklet = typeof c.audioWorklet?.addModule === 'function' && typeof AudioWorkletNode !== 'undefined';
        if (useWorklet) {
          try { await c.audioWorklet.addModule(workletUrl); }
          catch { useWorklet = false; }
        }
        if (ctx !== c) return;
        const a = c.createAnalyser();
        a.fftSize = 512;
        if (useWorklet) {
          const n = new AudioWorkletNode(c, 'cymatyx-synth', { outputChannelCount: [2] });
          n.onprocessorerror = () => onError?.(new Error('Synth processor failed'));
          n.connect(a);
          n.port.onmessage = e => {
            const {composition,transitions,...clock}=e.data;
            if(transitions?.length) displayClock.transitions.push(...transitions);
            Object.assign(audioClock,clock);
            if(composition) {
              displayClock.frame=composition;displayClock.frames.push(composition);
              if(displayClock.frames.length>120)displayClock.frames.shift();
            }
          };
          const sendLight = (light: ReturnType<typeof useLight.getState>) => n.port.postMessage({
            ...light, encode: Number(light.encode), split: Number(light.split),
          });
          sendLight(useLight.getState());
          unsubscribeLight = useLight.subscribe(sendLight);
          node = n;
        } else fallback = oscillatorVoice(c, a);
        const split = c.createChannelSplitter(2);
        a.connect(split);
        stereo = [0,1].map(channel => {
          const meter = c.createAnalyser();
          meter.fftSize = 512;
          split.connect(meter,channel);
          return meter;
        });
        stopMix = connectMixer(c,a);
        a.connect(c.destination);
        analyser = a;
        if (c.state === 'suspended') await c.resume();
      } catch (error) {
        if (ctx === c) {
          unsubscribeLight?.();
          unsubscribeLight = undefined;
          stopMix?.();
          stopMix = undefined;
          stereo = [];
          ctx = null;
          node = null;
          fallback = null;
          analyser = null;
          await c.close().catch(() => {});
        }
        throw error;
      }
    },
    setParams(p) {
      if (!node && !fallback) return;
      const msg: Partial<SynthParams> = {};
      for (const k of KEYS) if (typeof p[k] === 'number') msg[k] = p[k];
      node?.port.postMessage(msg);
      fallback?.update(msg);
    },
    stop() {
      if(stopHardware) node?.port.postMessage({protocol:null});
      stopHardware?.(); stopHardware=undefined;
      displayClock.frame=null;displayClock.frames=[];displayClock.contextTime=()=>0;displayClock.renderedAt=-Infinity;
      unsubscribeLight?.();
      unsubscribeLight = undefined;
      if (node) node.port.onmessage = null;
      const c = ctx;
      const n = node;
      stopMix?.();
      stopMix = undefined;
      stereo = [];
      const native = fallback;
      native?.update({ master_gain: 0 });
      native?.stopClock();
      Object.assign(audioClock, {time: 0, hz: 0, cycles: 0, lightCycles: 0});
      fallback = null;
      n?.port.postMessage({ master_gain: 0, encode: 0 });
      ctx = null;
      node = null;
      analyser = null;
      setTimeout(() => {
        native?.disconnect();
        n?.disconnect();
        c?.close().catch(() => {});
      }, 600);
    },
  };
}
