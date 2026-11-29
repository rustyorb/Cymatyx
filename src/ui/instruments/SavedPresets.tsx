import { useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { bus } from '../../bus/store';
import { useInstrumentSettings } from '../../rules/breathingPatterns';
import { useFeedback } from '../../session/resonance';
import { useManualFrequency, type FrequencyAction } from '../../synth/frequency';
import { useLight } from '../../synth/light';
import {useScores,useComposition} from '../../composer/state';

function snapshot(name: string) {
  const {encode: _output, ...light} = useLight.getState();
  return {name, composer:{...structuredClone(useScores.getState()),armed:useComposition.getState().armed},goal:bus.getState().signals.goal, tuning:{...useManualFrequency.getState()},
    feedback:{...useFeedback.getState()}, instrument:{...useInstrumentSettings.getState()}, light};
}
interface Saved { entries: ReturnType<typeof snapshot>[] }
const useSaved = create<Saved>()(persist((): Saved => ({entries:[]}), {name:'cymatyx-user-presets'}));

export function SavedPresets({change, report,onRecall}: {onRecall:(name:string)=>void; change:(action:FrequencyAction)=>string; report:(message:string)=>void}) {
  const [name, setName] = useState('');
  const saved = useSaved(s => s.entries);
  return <details><summary>My presets</summary>
    <p>Save the current goal, tuning, guide, drift and visual timing in this browser. Reuse a name to update it. Hardware output has its own switch.</p>
    <div className="design-grid"><label>Preset name<input value={name} onChange={e => setName(e.target.value)}/></label>
    <button className="btn-round" disabled={!name.trim()} onClick={() => {
      const item = snapshot(name.trim());
      useSaved.setState({entries:[...saved.filter(s => s.name !== item.name),item]});
      report('Saved '+item.name+' in this browser.');
    }}>Save my preset</button>
    <label>Recall preset<select value="" onChange={e => {
      const item = saved.find(s => s.name === e.target.value);
      if (!item) return;
      const current = bus.getState().signals;
      const canSetGoal = current.session_state === 'idle' || current.session_state === 'summary';
      if (canSetGoal) bus.getState().set('goal',item.goal);
      change({parameter:'auto'});
      for (const key of ['beat_hz','carrier_hz'] as const) {
        const value = item.tuning[key];
        if (value !== undefined) change({parameter:key,value});
      }
      useInstrumentSettings.setState(item.instrument);
      useFeedback.setState(item.feedback);
      useLight.setState(item.light);
      if(item.composer) {
        const {armed,...scores}=item.composer;useScores.setState(scores);useComposition.setState({armed});
      }
      setName(item.name); onRecall(item.name);
      report('Recalled '+item.name+'.'+(!canSetGoal && current.goal !== item.goal ? ' This running session keeps its '+current.goal.toLowerCase()+' goal.' : ''));
    }}><option value="">Choose saved preset…</option>{saved.map(s => <option key={s.name}>{s.name}</option>)}</select></label></div></details>;
}
