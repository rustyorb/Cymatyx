import { memo, useEffect, useMemo, useState } from 'react';
import {liveQuery} from 'dexie';
import { db, type SessionRecord } from '../../session/db';
import {elapsed,useTimeline,type TimelinePoint} from '../../session/timeline';

const tracks = [
  {key:'bpm',label:'Pulse',unit:'BPM'}, {key:'coherence',label:'Coherence',unit:'/ 100'},
  {key:'beat',label:'Beat',unit:'Hz'}, {key:'carrier',label:'Carrier',unit:'Hz'}
] as const;

const Trace = memo(function Trace({points,metric,duration}:{points:TimelinePoint[];metric:typeof tracks[number]['key'];duration:number}) {
  const values = points.flatMap(p=>p[metric]===null ? [] : [p[metric]]);
  if (!values.length) return null;
  let low=Infinity,high=-Infinity;
  for(const v of values){low=Math.min(low,v);high=Math.max(high,v);}
  let drawing=false;
  const path=points.map(p=>{
    const v=p[metric];
    if(v===null){drawing=false;return '';}
    const y=high===low ? 13 : 23-20*(v-low)/(high-low);
    const x=p.ms/Math.max(duration,1)*1000;
    const step = drawing && (metric==='beat' || metric==='carrier');
    const command=drawing?'L':'M';
    drawing=true;
    return step ? 'H'+x.toFixed(2)+'V'+y.toFixed(2) : command+x.toFixed(2)+' '+y.toFixed(2);
  }).join(' ');
  return <path d={path} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>;
});

export function SessionClock() {
  const ms=useTimeline(s=>s.points.at(-1)?.ms??0);
  return <time className="rack-clock" aria-label="Session elapsed time">{elapsed(ms)}</time>;
}

export const SessionTimeline=memo(function SessionTimeline() {
  const live=useTimeline();
  const [sessions,setSessions]=useState<Pick<SessionRecord,'id'|'startedAt'|'goal'|'partial'>[]>([]);
  const [selected,select]=useState('');
  const [record,setRecord]=useState<SessionRecord>();
  const [error,setError]=useState('');
  const [cursor,setCursor]=useState<number|null>(null);
  useEffect(()=>{
    const subscription=liveQuery(()=>db.sessions.orderBy('startedAt').reverse().toArray()).subscribe({
      next:rows=>setSessions(rows.map(({id,startedAt,goal,partial})=>({id,startedAt,goal,partial}))),
      error:()=>setError('Saved sessions could not be loaded.')
    });
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    let active=true;
    setRecord(undefined); setCursor(null);
    if(selected) db.sessions.get(Number(selected)).then(r=>{if(active)setRecord(r);}).catch(()=>{if(active)setError('Session could not be opened.');});
    return ()=>{active=false;};
  },[selected]);
  useEffect(()=>{if(live.running){select('');setCursor(null);}},[live.start,live.running]);
  const points=useMemo(()=>{
    if(!selected) return live.points;
    if(record?.id!==Number(selected)) return [];
    return record.timeline??record.series.map(p=>({ms:p.t-record.startedAt,bpm:p.bpm,coherence:p.coherence,beat:null,carrier:null,camera:null}));
  },[live.points,selected,record]);
  const duration = selected && record ? Math.max(record.duration*1000,points.at(-1)?.ms??0) : points.at(-1)?.ms??0;
  const time=Math.min(duration,cursor??duration);
  const point=points.findLast(p=>p.ms<=time);
  return <section className="module history"><div className="panel-title"><h2>Session timeline</h2>
    <select aria-label="Inspect session" className="jack-select" value={selected} onChange={e=>select(e.target.value)}>
      <option value="">{live.running?'Live session':live.points.length?'Last run':'Current session'}</option>
      {sessions.map(s=><option key={s.id} value={s.id}>{new Date(s.startedAt).toLocaleString()} · {s.goal}{s.partial?' · partial':''}</option>)}
    </select></div>
    {error && <p role="alert">{error}</p>}
    {!points.length ? <p>{selected?'No recorded timeline samples.':'Start a session or choose a saved run.'}</p> : <>
      <div className="timeline-chart">{tracks.map(metric=>{
        const value=point?.[metric.key];
        return <div className="timeline-row" key={metric.key}><span>{metric.label}</span>
          <svg viewBox="0 0 1000 26" preserveAspectRatio="none" aria-label={metric.label+' history'}>
            <Trace points={points} metric={metric.key} duration={duration}/>
            <line x1={1000*time/(duration||1)} x2={1000*time/(duration||1)} y1="0" y2="26" stroke="#c8c8ac" vectorEffect="non-scaling-stroke"/>
          </svg><output>{value==null?'—':Number(value.toFixed(2))+' '+metric.unit}</output></div>;
      })}</div>
      <label className="timeline-scrub"><time>{elapsed(time)}</time>
        <input aria-label="Inspect timeline time" type="range" min="0" max={duration} step="1" value={time} onChange={e=>setCursor(e.target.valueAsNumber)}/>
        <time>{elapsed(duration)}</time></label>
      <div className="screen-foot"><span>{point?.bpm!=null?'Pulse locked':point?.camera==='lost'?'Face lost':point?.camera==='tracking'?'Face tracked · acquiring pulse':'No pulse reading'}</span>
      {cursor!==null && <button onClick={()=>setCursor(null)}>{!selected && live.running?'Follow live':'Jump to end'}</button>}</div>
      {selected && record && !record.timeline && <small>Older session · only stored biometric readings are available.</small>}
    </>}
  </section>;
});
