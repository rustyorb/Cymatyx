import {useState} from 'react';
import {currentAtlas,findingSource,findResearch,reportedHz} from '../../research/catalog';
import {originalRows,useResearchAdditions} from '../../research/exchange';
import {clinicalRecord} from '../../research/quantities';
import {ResearchTransfer} from './ResearchTransfer';
import {track,parseProtocol} from '../../composer/protocol';
import {useProposal} from '../../composer/proposals';

export function EffectAtlas({query}:{query:string}){
  const extra=useResearchAdditions();
  const atlas=currentAtlas();
  const [method,filter]=useState(''),[id,pick]=useState(''),[entryValue,setEntryValue]=useState({id:'',hz:''}),[route,setRoute]=useState('rate');
  const found=findResearch(query,method),r=found.find(x=>x.id===id)??found[0];
  const frequency=entryValue.id===r?.id?entryValue.hz:'';
  function tune(hz:string){setEntryValue({id:r?.id??'',hz});}
  function stage(){
    if(!r||frequency.trim()===''||!Number.isFinite(+frequency))return;
    const t=track(route==='visual'?'visual':'audio','study'),param=route==='visual'?'rate':route;
    t.params[param]=+frequency;t.frequencyIds={[param]:r.id};t.sources=[findingSource(r)];
    const p=parseProtocol(JSON.stringify({version:1,name:r.title,sources:t.sources,sequence:['study'],segments:[{id:'study',duration:30,name:'Exploration',tracks:[t]}]}));
    useProposal.setState({origin:'Effect atlas',text:JSON.stringify(p,null,2)});location.hash='composer';
    requestAnimationFrame(()=>document.getElementById('protocol-author')?.scrollIntoView());
  }
  return <section className="precision-panel atlas-panel"><header className="panel-title"><h2>Frequency & effect atlas</h2><span className="unit-tag">{found.length} findings</span></header>
    <p>{atlas.length} total · {originalRows.length} supplied v2 rows · {atlas.length-originalRows.length-extra.rows.length-extra.legacy.length} earlier findings · {extra.rows.length+extra.legacy.length} local additions</p>
    <div className="atlas-columns"><div><label>Technique<select value={method} onChange={e=>filter(e.target.value)}><option value="">All techniques</option>{[...new Set(atlas.map(v=>v.method))].sort().map(m=><option key={m}>{m}</option>)}</select></label>
    <div className="atlas-index">{found.map(v=><button key={v.id} aria-pressed={r?.id===v.id} onClick={()=>{pick(v.id);tune('');}}>{v.title}</button>)}</div></div>
    {r?<article><small>{r.delivery} · {r.id}</small><h3>{r.title}</h3><p>{r.claim}</p><p><b>Reported parameters</b> · {r.parameters.join(' / ')||'No explicit Hz or timing value indexed'}</p><p><b>Evidence</b> · {r.evidence} · {r.document}</p>
    <div>{r.row && <><p>Contradictions and limitations · {r.row.con}</p><p>Provenance · {r.row.prov} / {r.row.orig} · Domain {r.row.dom} · Polarity {r.row.pol}</p><p>Safety notes · {r.row.safe.join(' / ')||'None supplied'}</p><details><summary>Complete source record</summary><pre>{JSON.stringify(r.row,null,2)}</pre></details></>}</div>
    <details><summary>Source trail ({r.sources.length})</summary>{r.sources.map(s=><p key={s.id}>{s.url?<a href={s.url} target="_blank" rel="noreferrer">{s.id} · {s.title} ↗</a>:s.title}</p>)}</details>
    {r.row && clinicalRecord(r.row)?<p>Clinical exposure documentation · research only.</p>:<details><summary>Adapt to a synthesis layer</summary><p>Choose your own Hz and destination. This creates an editable audio or screen interpretation. Equipment and outcomes described above belong to the source.</p>
    <div className="rate-keys" aria-label="Reported Hz values">{reportedHz(r).map(n=><button key={n} aria-pressed={frequency===String(n)} onClick={()=>tune(String(n))}>{n} Hz</button>)}</div>
    <div className="design-grid"><label>Study frequency (Hz)<input type="number" step="any" value={frequency} onChange={e=>tune(e.target.value)}/></label><label>Layer destination<select value={route} onChange={e=>setRoute(e.target.value)}><option value="rate">Audio modulation</option><option value="carrier">Carrier pitch</option><option value="binaural">Interaural offset</option><option value="visual">Screen modulation</option></select></label><button disabled={!frequency.trim()||!Number.isFinite(+frequency)} onClick={stage}>Review atlas draft</button></div></details>}</article>:<p>No matching findings.</p>}</div><ResearchTransfer kind="atlas"/></section>;
}
