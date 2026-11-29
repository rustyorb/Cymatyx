import {useEffect,useState} from 'react';
import {liveQuery} from 'dexie';
import {db,type SessionRecord} from '../../session/db';
import {biometricCSV,summary} from '../../composer/experiment';

export function download(filename:string,text:string,type:string) {
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');
  a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ExperimentLog() {
  const [rows,setRows]=useState<SessionRecord[]>([]),[id,pick]=useState(0),[other,compare]=useState(0);
  const [notes,note]=useState(''),[rating,rate]=useState(''),[message,report]=useState('');
  useEffect(()=>{const sub=liveQuery(()=>db.sessions.orderBy('startedAt').reverse().toArray()).subscribe({
    next:r=>setRows(r.filter(v=>v.experiment)),error:e=>report(String(e))});return ()=>sub.unsubscribe();},[]);
  const row=rows.find(r=>r.id===id)??rows[0],e=row?.experiment;
  const comparison=rows.find(r=>r.id===other)?.experiment;
  useEffect(()=>{note(e?.notes??'');rate(e?.rating?.toString()??'');},[row?.id,e?.notes,e?.rating]);
  const options=rows.map(r=><option key={r.id} value={r.id}>{new Date(r.startedAt).toLocaleString()} · {r.experiment!.run.arm} · {r.experiment!.run.protocol.name}</option>);
  const show=(n:number|null)=>n===null?'—':n.toFixed(2);
  return <section className="module score-panel"><details><summary>Experiment log</summary>
    {!e?<p>Enable a score in the composer, start a session, then stop it to inspect the run here.</p>:<>
    <div className="design-grid"><label>Recorded run<select value={row.id} onChange={v=>pick(+v.target.value)}>{options}</select></label>
      <label>Compare with<select value={other} onChange={v=>compare(+v.target.value)}><option value={0}>Choose another run</option>{options.filter(v=>v.props.value!==row.id)}</select></label></div>
    <table><thead><tr><th>Run</th><th>Baseline BPM</th><th>Score BPM</th><th>Δ BPM</th><th>Mean SQI</th><th>Valid fraction</th><th>Mean |light r|</th></tr></thead>
      <tbody>{[e,...(comparison && comparison!==e?[comparison]:[])].map((v,i)=>{
        const s=summary(v);return <tr key={i}><th>{v.run.arm} · {v.run.protocol.name}</th>{[s.baselineBpm,s.activeBpm,s.delta,s.sqi,s.coverage,s.correlation].map((n,k)=><td key={k}>{show(n)}</td>)}</tr>;
      })}</tbody></table>
    <p>{e.samples.length} observations · {e.sampleRate} Hz audio · output latency {e.outputLatency==null?'unreported':Math.round(e.outputLatency*1000)+' ms'} · {e.events.length} segment events</p>
    <p>{e.samples.some(s=>s.outOfBand)?'One or more score carriers exceeded the output frequency range. ':''}
      {e.samples.some(s=>s.peak!==null && s.peak>1)?'The digital synth mix exceeded full scale. ':''}
      {e.samples.some(s=>s.visualAliasing)?'Observed frame cadence undersampled visual modulation.':''}</p>
    <p>Light r compares the rendered score overlay with forehead-camera brightness. Shared periodic motion or lighting can affect both. Missing observations stay blank in the export.</p>
    <div className="design-grid"><label>Experience notes<textarea value={notes} onChange={v=>note(v.target.value)}/></label>
      <label>Subjective rating (1–10)<input type="number" min="1" max="10" value={rating} onChange={v=>rate(v.target.value)}/></label>
      <button onClick={async()=>{
        if(rating && !(Number(rating)>=1 && Number(rating)<=10)){report('Enter a rating from 1 to 10.');return;}
        try{await db.sessions.update(row.id!,{'experiment.notes':notes,'experiment.rating':rating?Number(rating):null});report('Experience saved.');}catch(err){report(String(err));}
      }}>Save experience</button>
      <button onClick={()=>download('cymatyx-'+row.id+'.csv',biometricCSV(e),'text/csv')}>Export biometrics CSV</button>
      <button onClick={()=>download('cymatyx-run-'+row.id+'.json',JSON.stringify(row,null,2),'application/json')}>Export experiment JSON</button>
    </div></>}<output>{message}</output></details></section>;
}
