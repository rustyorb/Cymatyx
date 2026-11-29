import { useInstrumentSettings } from '../../rules/breathingPatterns';
import { useState } from 'react';
import { useSignal } from '../../bus/useSignal';
import { GOALS } from '../../rules/goals';
import { frequencies, useManualFrequency, type Frequency, type FrequencyAction } from '../../synth/frequency';

type Props = { change: (action: FrequencyAction) => string };
function Control({ name, change }: Props & { name: Frequency }) {
  const {label,min,max} = frequencies[name];
  const manual = useManualFrequency(s => s[name]);
  const live = useSignal(name);
  const goal = useSignal('goal');
  const value = manual ?? live ?? GOALS[goal][name];
  const [draft,setDraft] = useState<string|null>(null);
  return <div className="frequency-field">
    <label htmlFor={'number-'+name}>{label} <small>Hz · {manual === undefined ? 'Adaptive' : 'Manual'}</small></label>
    <div className="rotary" title={label+' · drag horizontally or use arrow keys'}>
      <span className="rotary-cap" aria-hidden="true"><i style={{transform:`rotate(${-135+270*Math.log(value/min)/Math.log(max/min)}deg)`}} /></span>
      <input type="range" min={0} max={1} step="0.0001" value={Math.log(value/min)/Math.log(max/min)} aria-label={label+' slider'} aria-valuetext={value+' Hz'}
      onChange={e => change({parameter:name,value:Number((min*(max/min)**e.target.valueAsNumber).toPrecision(5))})}/>
    </div>
    <input id={'number-'+name} type="number" step="any" min={min} max={max} value={draft ?? Number(value.toPrecision(7))}
      onChange={e => { setDraft(e.target.value); if(e.target.validity.valid && Number.isFinite(e.target.valueAsNumber)) change({parameter:name,value:e.target.valueAsNumber}); }}
      onBlur={() => setDraft(null)} onKeyDown={e => {if(e.key === 'Enter') e.currentTarget.blur();}} />
  </div>;
}
export function FrequencyControls({change}: Props) {
  const manual = useManualFrequency();
  const volume = useInstrumentSettings(s => s.volume);
  return <section className="module tuning" aria-label="Synth tuning"><h2>Synth tuning</h2>
    <Control name="carrier_hz" change={change}/><Control name="beat_hz" change={change}/>
    <label>Synth volume · {Math.round(volume*100)}%
      <input type="range" aria-label="Synth volume" min="0" max="1" step="0.01" value={volume}
        onChange={e => useInstrumentSettings.setState({volume:e.target.valueAsNumber})}/>
    </label>
    <button className="btn-round" disabled={!Object.keys(manual).length} onClick={() => change({parameter:'auto'})}>Resume adaptive tuning</button>
  </section>;
}
