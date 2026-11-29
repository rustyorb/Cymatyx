import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Phase durations from the July v1 breathingPatterns catalog, in seconds.
export const patterns = {
  relax478: { name: '4·7·8 Relax', phases: [4, 7, 8, 0] },
  box: { name: 'Box 4·4·4·4', phases: [4, 4, 4, 4] },
  coherent: { name: 'Coherent 5.5', phases: [5.5, 0, 5.5, 0] },
  wimhof: { name: 'Power Breath', phases: [2, 0, 1.5, 0] },
};
export type PatternId = keyof typeof patterns | 'adaptive' | 'manual';
interface InstrumentSettings { pattern: PatternId; manualSeconds?:number; volume: number }
export const useInstrumentSettings = create<InstrumentSettings>()(
  persist(() => ({pattern:'adaptive' as PatternId, volume:1}), {name:'cymatyx-instrument-controls'})
);
export function cycleSeconds(pattern: PatternId, adaptive: number) {
  return pattern==='manual' ? useInstrumentSettings.getState().manualSeconds??10 : pattern === 'adaptive' ? adaptive : patterns[pattern].phases.reduce((a,b) => a+b,0);
}
export function breathPhase(pattern: PatternId, adaptive: number, elapsed: number) {
  if(pattern==='manual')adaptive=cycleSeconds(pattern,adaptive);
  const phases = pattern === 'adaptive' || pattern==='manual' ? [adaptive*0.4, adaptive*0.1, adaptive*0.5, 0] : patterns[pattern].phases;
  const names = ['inhale','hold','exhale','rest'] as const;
  let position = elapsed % cycleSeconds(pattern, adaptive);
  for (let i=0; i<phases.length; i++) {
    if (position < phases[i]) return {name:names[i],seconds:phases[i],progress:position/phases[i]};
    position -= phases[i];
  }
  return {name:names[0],seconds:phases[0],progress:0};
}
