import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { bus } from '../bus/store';
import { useInstrumentSettings } from '../rules/breathingPatterns';
import { useFeedback } from '../session/resonance';
import { useManualFrequency } from '../synth/frequency';
import { useLight } from '../synth/light';
import {useScores,useComposition} from './state';

export function snapshot(name: string) {
  const {encode: _output, ...light} = useLight.getState();
  return {name, composer:{...structuredClone(useScores.getState()),armed:useComposition.getState().armed},goal:bus.getState().signals.goal, tuning:{...useManualFrequency.getState()},
    feedback:{...useFeedback.getState()}, instrument:{...useInstrumentSettings.getState()}, light};
}
interface Saved { entries: ReturnType<typeof snapshot>[] }
export const useSaved = create<Saved>()(persist((): Saved => ({entries:[]}), {name:'cymatyx-user-presets'}));
