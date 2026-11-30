import {masked,runLabel} from '../../composer/state';
import {useEffect,useState} from 'react';
import {liveQuery} from 'dexie';
import {db,type SessionRecord} from '../../session/db';
import {SessionTimeline} from './SessionTimeline';
import {useTimeline,elapsed} from '../../session/timeline';
import {biometricCSV,summary,useNotebookRequest,type Experiment} from '../../composer/experiment';

export function download(filename:string,text:string,type:string) {
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');
  a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function QualityTrace({experiment}:{experiment:Experiment}){
  const points=experiment.samples, end=points.at(-1)?.ms??0;
  let active=false;
  const path=points.map(p=>{
    if(p.sqi==null){active=false;return '';}
    const command=active?'L':'M';active=true;
    return command+(1000*p.ms/Math.max(1,end)).toFixed(2)+' '+(39-37*p.sqi).toFixed(2);
  }).join(' ');
  const valid=points.filter(p=>p.sqi!=null).length;
  return <div className="quality-trace"><div className="panel-title"><strong>Optical signal quality</strong><output>{valid} / {points.length} observations</output></div>
    <svg viewBox="0 0 1000 42" preserveAspectRatio="none" role="img" aria-label="Recorded SQI from zero to one"><path d={path} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/></svg>
    <div className="screen-foot"><span>0–1 SQI</span><span>{(end/1000).toFixed(1)} s</span></div></div>;
}
export function ExperimentLog() {
  const [rows,setRows]=useState<SessionRecord[]>([]),[id,pick]=useState<number|null>(null),[other,compare]=useState(0);
  const [title,setTitle]=useState('');
  const [notes,note]=useState(''),[rating,rate]=useState(''),[message,report]=useState('');
  useEffect(()=>{const sub=liveQuery(()=>db.sessions.orderBy('startedAt').reverse().toArray()).subscribe({
    next:setRows,error:e=>report(String(e))});return ()=>sub.unsubscribe();},[]);
  const requested=useNotebookRequest();
  const running=useTimeline(s=>s.running);
  const start=useTimeline(s=>s.start);
  useEffect(()=>{if(running)pick(0);else pick(null);},[running,start]);
  useEffect(()=>{if(requested.sequence)pick(requested.id);},[requested]);
  const row=id===0?undefined:rows.find(r=>r.id===id)??rows[0],e=row?.experiment;
  useEffect(()=>setTitle(row?.name??''),[row?.id,row?.name]);
  const comparison=rows.find(r=>r.id===other)?.experiment;
  useEffect(()=>{note(e?.notes??'');rate(e?.rating?.toString()??'');},[row?.id,e?.notes,e?.rating]);
  const options=rows.filter(r=>r.experiment).map(r=><option key={r.id} value={r.id}>{new Date(r.startedAt).toLocaleString()} · {runLabel(r.experiment!.run)}</option>);
  const show=(n:number|null)=>n===null?'—':n.toFixed(2);
  return <div className="notebook">
    <aside className="run-index precision-panel"><header className="panel-title"><h2>Run index</h2><span className="unit-tag">{rows.length} saved</span></header>
    <button aria-pressed={!row} onClick={()=>pick(0)}><strong>{running?'Live session':'Current session'}</strong><small>{running?'Acquiring':'Instrument timeline'}</small></button>
    {rows.map(r=><button key={r.id} aria-pressed={r.id===row?.id} onClick={()=>{pick(r.id!);report('');}}><strong>{r.name??(r.experiment?runLabel(r.experiment.run):r.goal)}</strong>
      <small>{new Date(r.startedAt).toLocaleString()} · {r.partial?'Partial':r.timeline?'Recorded':'Legacy'}</small></button>)}</aside>
    <div className="run-detail"><div className="precision-panel run-summary"><span className="unit-tag">{row?.partial?'Partial run':row?'Saved run':running?'Acquiring':'Standby'}</span>
    <h2>{row?.name??(e?runLabel(e.run):row?.goal??'Current session')}</h2>
    <dl>{[['Duration',row?elapsed(row.duration*1000):'—'],['Average pulse',row?.avgBpm==null?'—':row.avgBpm.toFixed(1)+' BPM'],['RSA swing',row?.rsaBaseline==null?'—':row.rsaBaseline.toFixed(1)+' BPM'],['Score baseline',e?e.run.baseline+' s':'—']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
    {row?.id && <div className="design-grid precision-panel"><label>Recorded session name<input value={title} onChange={e=>setTitle(e.target.value)}/></label><button disabled={!title.trim()||title.trim()===row.name} onClick={async()=>{try{await db.sessions.update(row.id!,{name:title.trim()});report('Session name saved.');}catch(e){report(String(e));}}}>Save session name</button></div>}
    <SessionTimeline record={row}/>
    <section className="score-panel analysis"><h2>Experiment analysis</h2>
    {!e?<><p>{row?'This instrument run has no assigned score.':'Select a recorded score to compare its baseline and active intervals.'}</p>
    {row && <button onClick={()=>download('cymatyx-run-'+row!.id+'.json',JSON.stringify(row,null,2),'application/json')}>Export session JSON</button>}</>:<>
    <QualityTrace experiment={e}/>
    {masked(e.run) && <p>Assignment is hidden while you record impressions. Raw JSON includes the assignment. <button onClick={async()=>{try{await db.sessions.update(row.id!,{'experiment.run.revealed':true});}catch(err){report(String(err));}}}>Reveal recorded condition</button></p>}
    <p>Score baseline uses instrument-only time before the first scored segment. RSA swing comes from paced calibration.</p>
    <div className="design-grid"><label>Compare with<select value={other} onChange={v=>compare(+v.target.value)}><option value={0}>Choose another run</option>{options.filter(v=>v.props.value!==row.id)}</select></label></div>
    <div className="analysis-table"><table><thead><tr><th>Run</th><th>Baseline BPM</th><th>Score BPM</th><th>Δ BPM</th><th>Mean SQI</th><th>Valid fraction</th><th>Mean |light r|</th></tr></thead>
      <tbody>{[e,...(comparison && comparison!==e?[comparison]:[])].map((v,i)=>{
        const s=summary(v);return <tr key={i}><th>{runLabel(v.run)}</th>{[s.baselineBpm,s.activeBpm,s.delta,s.sqi,s.coverage,s.correlation].map((n,k)=><td key={k}>{show(n)}</td>)}</tr>;
      })}</tbody></table></div>
    <p>{e.samples.length} observations · {e.sampleRate} Hz audio · output latency {e.outputLatency==null?'unreported':Math.round(e.outputLatency*1000)+' ms'} · {e.events.length} segment events</p>
    <p>{e.samples.some(s=>s.outOfBand)?'One or more score carriers exceeded the output frequency range. ':''}
      {e.samples.some(s=>s.peak!==null && s.peak>1)?'The digital synth mix exceeded full scale. ':''}
      {e.samples.some(s=>s.visualAliasing)?'Observed frame cadence undersampled visual modulation.':''}</p>
    <details><summary>Segment events · {e.events.length}</summary>{e.events.map((v,i)=><div className="event-row" key={i}><time>{(v.ms/1000).toFixed(3)} s</time> {masked(e.run)?(v.index<0?'Score finished':'Segment '+(v.index+1)):e.run.protocol.segments.find(s=>s.id===v.segment)?.name??'Score finished'}</div>)}</details>
    <p>Light r compares the rendered score overlay with forehead-camera brightness. Shared periodic motion or lighting can affect both. Missing observations stay blank in the export.</p>
    <div className="design-grid"><label>Experience notes<textarea value={notes} onChange={v=>note(v.target.value)}/></label>
      <label>Subjective rating (1–10)<input type="number" min="1" max="10" value={rating} onChange={v=>rate(v.target.value)}/></label>
      <button onClick={async()=>{
        if(rating && !(Number(rating)>=1 && Number(rating)<=10)){report('Enter a rating from 1 to 10.');return;}
        try{await db.sessions.update(row.id!,{'experiment.notes':notes,'experiment.rating':rating?Number(rating):null});report('Experience saved.');}catch(err){report(String(err));}
      }}>Save experience</button>
      <button onClick={()=>download('cymatyx-'+row.id+'.csv',biometricCSV(e),'text/csv')}>Export biometrics CSV</button>
      <button onClick={()=>download('cymatyx-run-'+row.id+'.json',JSON.stringify(row,null,2),'application/json')}>Export experiment JSON</button>
    </div></>}<output>{message}</output></section></div></div>;
}
