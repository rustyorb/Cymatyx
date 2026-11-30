import {TemplateBrowser} from './TemplateBrowser';
import {EffectAtlas} from './EffectAtlas';
import {useState} from 'react';
import {rateBanks} from '../../synth/presets';
import {references} from '../../composer/protocol';
import {bankProposal,useProposal,type Destination} from '../../composer/proposals';

const banks=Object.entries(rateBanks);
export function Research(){
  const [search,setSearch]=useState(''),[bank,select]=useState(banks[0][0]),[hz,pick]=useState(banks[0][1][0]);
  const [destination,route]=useState<Destination>('visual');
  const hasProposal=useProposal(s=>!!s.origin);
  const query=search.trim().toLowerCase();
  const filtered=banks.map(([name,values])=>({name,values:values.filter(n=>name.toLowerCase().includes(query)||(n+' Hz').toLowerCase().includes(query))})).filter(b=>b.values.length);
  const sources=Object.values(references).filter(s=>(s.document+' '+s.reference+' '+s.status).toLowerCase().includes(query));
  function stage(){
    const p=bankProposal(bank,hz,destination);
    useProposal.setState({text:JSON.stringify(p,null,2),origin:'Frequency bank'});
    location.hash='composer';
    requestAnimationFrame(()=>document.querySelector<HTMLDetailsElement>('#protocol-author')?.scrollIntoView({block:'start'}));
  }
  return <main className="research-page"><label className="research-search">Search frequency banks and sources<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Frequency, bank, model or reference"/></label>
    <EffectAtlas query={search}/><TemplateBrowser/>
    <div className="research-console"><section className="precision-panel banks"><header className="panel-title"><h2>Frequency banks</h2><span className="unit-tag">{filtered.reduce((sum,b)=>sum+b.values.length,0)} entries</span></header>
    {filtered.map(b=><div key={b.name}><h3>{b.name}</h3><div className="rate-keys">{b.values.map(n=><button key={n} aria-label={b.name+' '+n+' Hz'} aria-pressed={b.name===bank&&n===hz} onClick={()=>{select(b.name);pick(n);}}>{n}</button>)}</div></div>)}
    {!filtered.length && <p>No matching frequencies.</p>}</section>
    <aside className="precision-panel bank-inspector"><h2>Selected frequency</h2><div className="frequency-register"><strong>{hz}</strong> Hz</div><h3>{bank}</h3><p>Built-in frequency reference. Physiological effects are unvalidated.</p>
    <label>Draft destination<select value={destination} onChange={e=>route(e.target.value as Destination)}><option value="visual">Visual oscillator rate</option><option value="carrier">Audio carrier pitch</option><option value="binaural">Stereo beat offset</option></select></label>
    <button onClick={stage}>{hasProposal?'Replace review draft with frequency':'Review frequency draft'}</button></aside></div>
    <section className="precision-panel source-library"><h2>Research provenance</h2>{sources.map(s=><article key={s.reference}><strong>{s.reference}</strong><span>{s.status}</span><small>{s.document}</small>{'url' in s && <a target="_blank" rel="noreferrer" href={s.url}>Source ↗</a>}</article>)}{!sources.length && <p>No matching references.</p>}</section></main>;
}
