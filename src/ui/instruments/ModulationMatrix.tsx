import {useState} from 'react';
import {bioSources,type BioSource,type ModRoute,type Track} from '../../composer/protocol';
import {rateBanks} from '../../synth/presets';
export function ModulationMatrix({layer,tracks,labels,save,tune}:{layer:Track;tracks:Track[];labels:Record<string,string>;save:(r:ModRoute[])=>void;tune:(param:string,value:number)=>void}){
  const [src,source]=useState('bio:pulse'),[dest,target]=useState('rate'),[amount,scale]=useState('1'),[freq,setFreq]=useState('');
  const key=Object.hasOwn(layer.params,dest)?dest:'rate',routes=layer.modulation??[];
  return <details className="matrix"><summary>Modulation matrix · {routes.length} routes</summary>
    <p>Each source adds its value × amount to the automated destination. Layer waves span −1…1. BPM, RMSSD (ms), coherence (0–100), SQI (0–1) and optical pulse (−1…1) use their native units. Missing measurements contribute zero.</p>
    <div className="design-grid"><label>Modulation source<select value={src} onChange={e=>source(e.target.value)}><optgroup label="Optical signals">{bioSources.map(v=><option key={v} value={'bio:'+v}>{v}</option>)}</optgroup><optgroup label="Layer oscillators">{tracks.map(t=><option key={t.id} value={'osc:'+t.id}>{t.name}</option>)}</optgroup></select></label>
    <label>Destination parameter<select value={key} onChange={e=>target(e.target.value)}>{Object.keys(layer.params).map(k=><option key={k} value={k}>{labels[k]??k}</option>)}</select></label>
    <label>Modulation amount<input type="number" step="any" value={amount} onChange={e=>scale(e.target.value)}/></label>
    <button disabled={!amount||!Number.isFinite(+amount)} onClick={()=>save([...routes,{source:src.startsWith('osc:')?{layer:src.slice(4)}:{signal:src.slice(4) as BioSource},parameter:key,amount:+amount}])}>Connect route</button></div>
    {routes.map((r,i)=><div className="event-row" key={i}>{'signal' in r.source?r.source.signal:tracks.find(t=>'layer' in r.source && t.id===r.source.layer)?.name} × {r.amount} → {labels[r.parameter]} <button onClick={()=>save(routes.filter((_,j)=>i!==j))}>Disconnect</button></div>)}
    {['rate','carrier','monaural','binaural','fm','orbit','evolution','rightRateOffset'].includes(key) && <label>Find or enter Hz<input list="layer-bank-values" type="number" step="any" value={freq} onChange={e=>setFreq(e.target.value)}/><datalist id="layer-bank-values">{[...new Set(Object.values(rateBanks).flat())].sort((a,b)=>a-b).map(v=><option key={v} value={v}/>)}</datalist><button disabled={!freq||!Number.isFinite(+freq)} onClick={()=>tune(key,+freq)}>Set base frequency</button></label>}
  </details>;
}
