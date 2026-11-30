import {useState} from 'react';
import {availableScores,compositions,templateScores,saveScore,useShelf} from '../../composer/library';
import {useComposition,useScores} from '../../composer/state';
import {useProposal} from '../../composer/proposals';

function ScoreMap({protocol}:{protocol:import('../../composer/protocol').Protocol}){
  const sequence=protocol.sequence.map(id=>protocol.segments.find(s=>s.id===id)!);
  const tracks=Array.from(new Map(sequence.flatMap(s=>s.tracks.map(t=>[t.id,t] as const))).values());
  const total=sequence.reduce((n,s)=>n+s.duration,0);
  return <div className="library-map"><div className="screen-foot"><strong>Score map</strong><span>{total} s · {tracks.length} layers</span></div>
    {tracks.map(t=><div className="map-lane" key={t.id}><span title={t.name}>{t.name}</span><div>{sequence.map((s,i)=>{
      const voice=s.tracks.find(v=>v.id===t.id);
      return <i key={i} style={{flex:s.duration}} className={voice?t.kind:''} title={s.name+' · '+s.duration+' s'+(voice?' · '+voice.params.rate+' Hz':' · silent')}/>;
    })}</div></div>)}
    <dl>{tracks.map(t=><div key={t.id}><dt>{t.kind==='audio'?t.params.carrier+' Hz':t.geometry}</dt>
      <dd>{t.shape} · {t.params.rate} Hz{t.modulation?.map((r,i)=><small key={i}>{'signal' in r.source?r.source.signal:tracks.find(v=>'layer' in r.source && v.id===r.source.layer)?.name} → {r.parameter}</small>)}</dd></div>)}</dl>
  </div>;
}
export function ScoreLibrary({editor=false}:{editor?:boolean}){
  const [query,search]=useState(''),[selection,select]=useState(''),[name,setName]=useState(''),[message,report]=useState('');
  const entries=useShelf(s=>s.entries),slot=useScores(s=>s.slot);
  const choices=[...Object.entries(entries).map(([name,protocol])=>({name,protocol,family:'My compositions',guide:'Saved in this browser.'})),...availableScores]
    .filter(c=>(c.name+' '+c.family+' '+c.guide).toLowerCase().includes(query.toLowerCase()));
  const id=(c:typeof choices[number])=>c.family+' / '+c.name;
  const chosen=choices.find(c=>id(c)===selection)??choices[0];
  return <details className="score-library precision-panel"><summary>Composition library · {compositions.length} authored scores · {templateScores.length} template scores</summary>
    <div className="design-grid"><label>Search compositions<input value={query} onChange={e=>search(e.target.value)} placeholder="Spatial, cardiac, noise…"/></label>
    <label>Choose composition<select value={chosen?id(chosen):''} onChange={e=>select(e.target.value)}>{choices.map(c=><option key={id(c)}>{id(c)}</option>)}</select></label></div>
    {chosen?<><div className="library-display"><div><small>{chosen.family}</small><h3>{chosen.name}</h3><p>{chosen.guide}</p>
    <p>{chosen.protocol.segments.map(s=>s.name+' · '+s.duration+' s').join(' / ')}</p>
    <p>Creative score. Intended experiences are exploratory. Source evidence concerns the referenced method.</p>
    {chosen.protocol.sources.map(s=><small key={s.reference}>{s.reference} · {s.status}</small>)}</div><ScoreMap protocol={chosen.protocol}/></div>
    <button onClick={()=>{useProposal.setState({text:JSON.stringify(chosen.protocol,null,2),origin:'Composition library'});location.hash='composer';requestAnimationFrame(()=>document.getElementById('protocol-author')?.scrollIntoView());}}>Review editable copy</button>
    <button onClick={()=>{useScores.setState({[slot]:structuredClone(chosen.protocol),randomize:false});useComposition.setState({armed:true});report(chosen.name+' armed in '+slot+'. Press START to play. Enable the visual field for visual layers.');}}>Replace slot {slot} and arm for next start</button></>:<p>No matching compositions.</p>}
    {editor && <div className="design-grid"><label>Save edited score as<input value={name} onChange={e=>setName(e.target.value)} placeholder="Name your variation"/></label><button disabled={!name.trim()} onClick={()=>{const p=saveScore(name,useScores.getState()[slot]);select('My compositions / '+p.name);search('');report('Saved '+p.name+' in My compositions. Reusing a name updates that copy.');}}>Save slot {slot} to library</button></div>}
    <output role="status">{message}</output></details>;
}
