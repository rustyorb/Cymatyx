import { useState } from 'react';
import { SavedPresets } from './SavedPresets';
import { useSignal } from '../../bus/useSignal';
import { sweepHz, useFeedback, usePacer, type Pace } from '../../session/resonance';
import { frequencies, type FrequencyAction } from '../../synth/frequency';
import { useLight } from '../../synth/light';
import { rateBanks, recipes } from '../../synth/presets';

export function NumberSetting({label, value, min, max, change}: {
  label: string; value: number; min: number; max: number; change: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label>{label}<input type="number" min={min} max={max} step="any" value={draft ?? value}
    onBlur={() => setDraft(null)} onChange={e => {
      setDraft(e.target.value);
      if (e.target.validity.valid && Number.isFinite(e.target.valueAsNumber)) change(e.target.valueAsNumber);
    }}/></label>;
}

export function SessionDesign({change,technical}: { technical:boolean; change: (action: FrequencyAction) => string }) {
  const [recipe, select] = useState(0);
  const [destination, route] = useState<'beat_hz' | 'carrier_hz' | 'visual'>('beat_hz');
  const [notice, setNotice] = useState('');
  const config = useFeedback();
  const pacer = usePacer();
  const state = useSignal('session_state');
  const entry = recipes[recipe];
  const [applied,setApplied]=useState('');
  function apply() {
    change({parameter:'beat_hz', value:entry.beat});
    change({parameter:'carrier_hz', value:entry.carrier});
    useFeedback.setState({cardiac:!!entry.cardiac, gate:!!entry.gate, pace:entry.pace ?? 'standard',
      somatic:!!entry.somatic, drift:!!entry.drift, low:entry.drift?.[0] ?? 4, high:entry.drift?.[1] ?? 12});
    useLight.setState({pattern:entry.pattern, split:entry.pattern === 'split', independent:entry.visual, ratio:entry.ratio ?? 1,
      duty:0.5, widthMs:0, phase:0});
    setApplied(entry.name);
    setNotice(entry.name + ' applied. Start the instrument and switch Visuals on to see the pattern.');
  }
  return <section className="module session-design"><div hidden={technical}><h2>Session presets</h2>
    <div className="preset-shelf" aria-label="Browse presets">{recipes.map((r,i)=><button key={r.name} aria-pressed={recipe===i} onClick={()=>{select(i);setNotice('');}}><small>{r.pattern} · {r.beat} Hz</small>{r.name}</button>)}</div>
    <div className="design-grid"><label>Guided composition<select value={recipe} onChange={e => {select(+e.target.value); setNotice('');}}>
      {recipes.map((r,i) => <option key={r.name} value={i}>{r.name}</option>)}</select></label>
      <button className="btn-round" onClick={apply}>Apply preset</button></div>
    <p>{entry.guide}</p><p className="settings-note">Carrier {entry.carrier} Hz · Beat {entry.beat} Hz · Visual {entry.visual ? entry.visual + ' Hz' : (entry.ratio ?? 1) + ' × beat'} · {entry.pattern}</p>
    <p role="status">{notice}</p>
    <p className="settings-note">Last applied · {applied || 'Session settings'}</p>
    <SavedPresets onRecall={setApplied} change={change} report={setNotice}/>
    </div><div hidden={!technical}><h2>Feedback &amp; routing</h2><p className="settings-note">{config.cardiac?'Pulse envelope on':'Pulse envelope off'} · {config.gate?'Coherence gate at '+config.threshold+'%':'Gate open'} · {config.pace} pacing</p><p role="status">{notice}</p>
    <details><summary>Frequency bank and manual routing</summary>
      <p>Choose a destination and a frequency. Carrier sets pitch, beat sets the stereo difference and amplitude rhythm, and visual sets an independent rate. Band names describe frequencies. Individual effects are experimental.</p>
      <div className="design-grid"><label>Destination<select value={destination} onChange={e => route(e.target.value as typeof destination)}>
        <option value="beat_hz">Audio beat</option><option value="carrier_hz">Audio carrier</option><option value="visual">Visual rate</option>
      </select></label><label>Frequency bank<select value="" onChange={e => {
        const n = Number(e.target.value);
        if (destination === 'visual') useLight.setState({independent:n});
        else change({parameter:destination,value:n});
        setNotice((destination === 'visual' ? 'Visual' : frequencies[destination].label) + ' set to ' + n + ' Hz.');
      }}><option value="">Choose Hz…</option>{Object.entries(rateBanks).map(([group,ns]) => <optgroup key={group} label={group}>
        {ns.filter(n => destination === 'carrier_hz' || n <= 240).map(n => <option key={n} value={n}>{n} Hz</option>)}</optgroup>)}</select></label></div>
      <p>Very low and ultrasonic carriers depend on your sound device. Frequencies above half the audio sample rate cannot be reproduced. A display can alias fast visual rates into slower motion.</p>
    </details>
    <details><summary>Pulse feedback and resonance calibration</summary>
      <div className="design-grid">
      <label>Pacer<select value={config.pace} onChange={e => useFeedback.setState({pace:e.target.value as Pace})}>
        <option value="standard">Session breathing pattern</option><option value="baroreflex">0.10 Hz · 5 s feedback delay</option>
        <option value="vascular">0.03 Hz · 15 s feedback delay</option><option value="calibrated">Sweep peak · 0.10 Hz fallback</option></select></label>
      <label><input type="checkbox" checked={config.cardiac} onChange={e => useFeedback.setState({cardiac:e.target.checked})}/> Optical pulse envelope and luminance</label>
      <label><input type="checkbox" checked={config.gate} onChange={e => useFeedback.setState({gate:e.target.checked})}/> Coherence-gated upper harmonics</label>
      <NumberSetting label="Coherence threshold (%)" value={config.threshold} min={0} max={100} change={threshold => useFeedback.setState({threshold})}/>
      <label><input type="checkbox" checked={config.somatic} onChange={e => useFeedback.setState({somatic:e.target.checked})}/> Hand tension / release cues</label>
      <label><input type="checkbox" disabled={state !== 'idle' && state !== 'summary'} checked={config.sweep} onChange={e => useFeedback.setState({sweep:e.target.checked})}/> Seven-frequency sweep on next start</label>
      </div><p>For the sweep, follow the sinusoidal guide after pulse lock. Allow about six minutes. The table compares beat-derived heart rate with the displayed cue. Camera motion and missed beats can leave a stage unscored.</p>
      {pacer.stage >= 0 && <p>Collecting stage {pacer.stage+1} of 7 · {pacer.hz} Hz</p>}
      {pacer.response && <p>Last {pacer.response.delay/1000}-second response · HR change {pacer.response.bpmDelta.toFixed(1)} BPM · coherence change {pacer.response.coherenceDelta?.toFixed(0) ?? '—'} points</p>}
      {!!pacer.results.length && <><table><caption>Cue-to-heart-rate response</caption><thead><tr><th>Hz</th><th>Gain (BPM/unit)</th><th>Phase</th><th>Fit</th></tr></thead>
        <tbody>{pacer.results.map((r,i) => <tr key={i}><td>{sweepHz[i]}</td><td>{r?.amplitude.toFixed(2) ?? '—'}</td><td>{r ? r.phase.toFixed(0)+'°' : '—'}</td><td>{r ? Math.round(r.fit*100)+'%' : '—'}</td></tr>)}</tbody></table>
        <p>{pacer.peak ? 'Estimated peak: '+pacer.peak+' Hz' : 'No peak selected.'}</p>
        {pacer.peak && <button className="btn-round" onClick={() => {
          if (pacer.peak === null) return;
          change({parameter:'beat_hz',value:pacer.peak});
          useLight.setState({independent:0,ratio:2});
          setNotice('The audio beat follows the measured peak. Visuals run at twice that rate.');
        }}>Use peak for audio and 2× visual</button>}</>}
    </details>
    <details><summary>Generative frequency drift</summary><p>Move the audio beat smoothly within two rails. Linked visual patterns follow the same rhythm. You can also tell the coach “set drift rails from 4 to 8 Hz”.</p>
      <div className="design-grid"><label><input type="checkbox" checked={config.drift} onChange={e => useFeedback.setState({drift:e.target.checked})}/> Enable drift</label>
      <NumberSetting label="Lower rail (Hz)" value={config.low} min={0.01} max={config.high} change={low => useFeedback.setState({low})}/>
      <NumberSetting label="Upper rail (Hz)" value={config.high} min={config.low} max={240} change={high => useFeedback.setState({high})}/></div></details>
    </div></section>;
}
