import {useEffect,useMemo,useRef,useState} from 'react';
import {implementTemplate} from '../../composer/atlasTemplates';
import {allTemplates,useResearchAdditions} from '../../research/exchange';
import {templateRefs,templateQuantities} from '../../research/quantities';
import {useProposal} from '../../composer/proposals';
import {useScores,useComposition} from '../../composer/state';
import {ResearchTransfer} from './ResearchTransfer';

function CadenceTest(){
  const [text,report]=useState(''),handle=useRef(0);
  useEffect(()=>()=>cancelAnimationFrame(handle.current),[]);
  function measure(){
    cancelAnimationFrame(handle.current);report('Sampling displayed frames…');let first=0,frames=0;
    function tick(now:number){
      if(!first)first=now;else frames++;
      if(now-first<2000)handle.current=requestAnimationFrame(tick);
      else {const hz=frames*1000/(now-first);report(hz.toFixed(1)+' frames/s · '+[40,80,90].map(f=>f+' Hz '+(2*f<hz?'within sampling band':'undersampled')).join(' / '));}
    }
    handle.current=requestAnimationFrame(tick);
  }
  return <><button onClick={measure}>Measure display cadence</button><output>{text}</output></>;
}
export function TemplateBrowser(){
  const extras=useResearchAdditions(s=>s.templates);
  const templates=useMemo(()=>allTemplates(),[extras]);
  const [query,search]=useState(''),[id,choose]=useState('TPL-03'),[armA,setA]=useState(0),[armB,setB]=useState(1),[message,report]=useState('');
  const found=templates.filter(t=>JSON.stringify(t).toLowerCase().includes(query.trim().toLowerCase()));
  const t=found.find(t=>t.id===id)??found[0];
  const result=useMemo(()=>t?implementTemplate(t):null,[t]);
  const scores=result?.scores??[],a=scores[armA]??scores[0],b=scores[armB]??scores[1];
  return <details className="precision-panel atlas-panel"><summary>Atlas composition concepts · {templates.length} templates</summary>
    <div className="design-grid"><label>Search template concepts<input value={query} onChange={e=>{search(e.target.value);report('');}}/></label>
    <label>Research template<select value={t?.id??''} onChange={e=>{choose(e.target.value);setA(0);setB(1);report('');}}>{found.map(v=><option key={v.id} value={v.id}>{v.id} · {v.name}</option>)}</select></label></div>
    {t && result?<article><h3>{t.name}</h3><p><strong>{result.status}</strong> · {t.hw} · {t.sec} s declared · grade {t.ev}</p><p>{result.detail}</p>
      <div className="design-grid">{(['research','app'] as const).map(key=><section key={key}><h4>{key==='research'?'Research parameters':'Supplied app parameters'}</h4><pre>{JSON.stringify(t[key],null,2)}</pre></section>)}</div>
      {Object.entries(t).filter(([k])=>!['research','app','rows','id','name','hw','sec','ev'].includes(k)).map(([k,v])=><p key={k}><b>{k}</b> · {Array.isArray(v)?v.join(' / '):String(v)}</p>)}
      <details><summary>Mapped physical quantities</summary>{templateQuantities(t).map((q,i)=><p key={i}>{q.field} · {q.value} {q.unit}</p>)}</details>
      <p>Atlas references · {templateRefs(t).join(', ')||'None specified'}</p>
      {result.displayTest && <CadenceTest/>}
      {a && <><label>Score variant<select value={a.name} onChange={e=>setA(scores.findIndex(p=>p.name===e.target.value))}>{scores.map(p=><option key={p.name}>{p.name}</option>)}</select></label>
      <button onClick={()=>{useProposal.setState({origin:t.id,text:JSON.stringify(a,null,2)});location.hash='composer';requestAnimationFrame(()=>document.getElementById('protocol-author')?.scrollIntoView());}}>Review template score</button></>}
      {scores.length>1 && <><label>Comparison variant<select value={b.name} onChange={e=>setB(scores.findIndex(p=>p.name===e.target.value))}>{scores.map(p=><option key={p.name}>{p.name}</option>)}</select></label>
      <button disabled={a===b} onClick={()=>{useScores.setState({A:structuredClone(a),B:structuredClone(b),randomize:true,blind:true});useComposition.setState({armed:true});report('Replaced slots A and B. Randomized blinded comparison armed for next START.');}}>Replace A/B and arm blinded comparison</button></>}
    </article>:<p>No matching templates.</p>}<output role="status">{message}</output><ResearchTransfer kind="compositions"/></details>;
}
