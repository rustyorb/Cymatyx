import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import {example, type Protocol} from './protocol';
import type {RenderFrame} from './synthesis';
import {bus} from '../bus/store';
import {useFeedback} from '../session/resonance';
import {useManualFrequency} from '../synth/frequency';
import {useInstrumentSettings} from '../rules/breathingPatterns';
import {useLight} from '../synth/light';
import {useMix} from '../synth/mixer';

export type Arm='A'|'B';
const a=example(), b=example();
b.name='Uncoupled comparison';
b.segments[0].tracks.forEach(t=>{t.params.coupling=0;if(t.kind==='audio'){t.params.monaural=0;t.box=false;t.name='Binaural comparison voice';}});
interface Scores {A:Protocol;B:Protocol;slot:Arm;randomize:boolean;blind?:boolean;baseline:number}
export const useScores=create<Scores>()(persist(():Scores => ({
  A:a,B:b,slot:'A' as Arm,randomize:false,baseline:10,
}),{name:'cymatyx-composer-v1'}));
export function instrumentSnapshot(){
  const s=bus.getState().signals;
  return structuredClone({goal:s.goal,method:s.method_select,carrier:s.carrier_hz,beat:s.beat_hz,
    coach:s.coach_enabled,manual:useManualFrequency.getState(),pacing:useInstrumentSettings.getState(),
    feedback:useFeedback.getState(),light:useLight.getState(),mix:useMix.getState(),spectra:useComposition.getState().spectra});
}
export interface Run {protocol:Protocol; arm:Arm; blinded?:boolean;blindCode?:string;revealed?:boolean; randomized:boolean; baseline:number; start:number;instrument?:ReturnType<typeof instrumentSnapshot>}
export function masked(run:Run){return !!run.blinded&&!run.revealed;}
export function runLabel(run:Run){return masked(run)?['Blinded condition',run.blindCode].filter(Boolean).join(' '):run.arm+' · '+run.protocol.name;}
export const useComposition=create(() => ({armed:false,spectra:false,run:null as Run|null,notice:''}));
export const displayClock={frame:null as RenderFrame|null,contextTime:()=>0, refreshMs:0, light:0, renderedAt:-Infinity,
  frames:[] as RenderFrame[],transitions:[] as {ms:number;index:number;segment:string|null}[]};
export function presentedFrame(time:number) {
  return displayClock.frames.findLast(f=>f.time<=time)??null;
}
export function prepareRun(random=Math.random):Run|null {
  if(!useComposition.getState().armed) return null;
  const settings=useScores.getState();
  const arm=settings.randomize?(random()<.5?'A':'B'):settings.slot;
  const protocol=structuredClone(settings[arm]);
  if(settings.baseline>0) {
    let id='baseline';
    while(protocol.segments.some(s=>s.id===id)) id+='_';
    protocol.segments.unshift({id,name:'Baseline · instrument only',duration:settings.baseline,tracks:[]});
    protocol.sequence.unshift(id);
  }
  const blinded=!!settings.blind&&settings.randomize;
  const blindCode=blinded?crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0').toUpperCase():undefined;
  return {arm,protocol,blinded,blindCode,baseline:settings.baseline,randomized:settings.randomize,start:performance.now(),instrument:instrumentSnapshot()};
}
