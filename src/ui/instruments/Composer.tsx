import {TemplateBrowser} from './TemplateBrowser';
import {ScoreLibrary} from './ScoreLibrary';
import {useEffect,useMemo,useState} from 'react';
import {geometries,parseProtocol,references,shapes,track,type Kind,type Protocol,type Segment,type Signal,type Track} from '../../composer/protocol';
import {masked,runLabel,displayClock,useComposition,useScores,type Arm} from '../../composer/state';
import {ScorePlayer,waveform} from '../../composer/synthesis';
import {ModulationMatrix} from './ModulationMatrix';
import {ProtocolAuthor} from './ProtocolAuthor';
import {download} from './ExperimentLog';

const labels:Record<string,string>={rate:'Oscillator Hz',phase:'Initial phase °',coupling:'Coupling rad/s',evolution:'Evolution ±Hz',gain:'Gain',depth:'AM depth',
  carrier:'Carrier Hz',binaural:'Interaural offset Hz',monaural:'Within-ear offset Hz',rightRateOffset:'Right AM offset Hz',rightPhase:'Right AM phase °',carrierPhaseR:'Right carrier phase °',
  fm:'FM deviation Hz',noise:'Noise mix',chirp:'Chirp Hz/s',packetPulses:'Pulses per packet',packetRest:'Rest cycles',pan:'Stereo pan −1…1',orbit:'Pan orbit Hz',
  itd:'Far-ear delay µs (0–2000)',distance:'Distance factor (≥1)',lag:'Coupling phase lag °',
  scale:'Geometry scale',movement:'Movement cycles/s',rotation:'Rotation °/s'};
const templates=['Stereo voice','Harmonic Box X','AM/FM chirp','Noise packets','Orbiting voice','Cortical spiral','Julia fractal','Interference','Harmonic rosette'];
function newTrack(index:number) {
  const kind:Kind=index<5?'audio':'visual';
  const t=track(kind,crypto.randomUUID());
  t.name=templates[index];
  if(index===1){Object.assign(t.params,{monaural:12,binaural:6,depth:0});t.box=true;t.sources=[references.box];}
  if(index===2) {Object.assign(t.params,{fm:35,chirp:2,depth:.55,rightRateOffset:.25});t.sources=[references.mixed];}
  if(index===3) {Object.assign(t.params,{noise:.85,packetPulses:3,packetRest:2,rate:4});t.sources=[references.packet];}
  if(index===4) {Object.assign(t.params,{orbit:.1,itd:650});t.sources=[references.spatial];}
  if(kind==='visual'){t.geometry=geometries[index-5];t.sources=[references.geometry];}
  return t;
}
function Numeric({label,value,change,min}:{label:string;value:number;change:(v:number)=>void;min?:number}) {
  return <label>{label}<input type="number" step="any" min={min} defaultValue={value} key={value} onBlur={e=>{
    if(e.target.validity.valid && Number.isFinite(e.target.valueAsNumber))change(e.target.valueAsNumber);
    else e.target.value=String(value);
  }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></label>;
}
function LayerWaveform({layer}:{layer:Track}) {
  const {paths,peak}=useMemo(()=>{
    const segment={id:'preview',name:layer.name,duration:.048,tracks:[layer]};
    const player=new ScorePlayer({version:1,name:layer.name,sources:[],sequence:[segment.id],segments:[segment]},48000);
    const left=new Float32Array(2304),right=new Float32Array(2304);
    for(let offset=0;offset<left.length;offset+=128){
      player.render(left.subarray(offset,offset+128),right.subarray(offset,offset+128),1);
    }
    const peak=player.peak;
    const paths=[left,right].map((samples,index)=>{
      const center=index?39:14;
      const y=(v:number)=>center-11*v/(peak||1);
      const strokes=[];
      for(let x=0;x<192;x++){
        const block=samples.subarray(12*x,12*x+12);
        strokes.push('M'+x+','+y(Math.min(...block)).toFixed(2)+'V'+y(Math.max(...block)).toFixed(2));
      }
      return strokes.join('');
    });
    return {paths,peak};
  },[layer]);
  return <div className="mod-scope"><span>Isolated stereo · first 48 ms</span><output>Peak {peak.toFixed(3)}</output>
    <svg viewBox="0 0 192 53" preserveAspectRatio="none" aria-label="Offline render of the selected audio layer">
      {paths.map((d,i)=><path key={i} d={d} fill="none" stroke={i?'#f9c589':'#cd9df6'} strokeWidth=".9"/>)}</svg></div>;
}
function LayerMonitor({layer,change}:{layer:Track;change:(key:string,v:number)=>void}) {
  const phase=layer.params.phase/360;
  const points=Array.from({length:181},(_,i)=>i+','+(24-17*waveform(layer.shape,phase+i/180))).join(' ');
  const controls=[{key:'gain',max:1,step:.01},{key:'phase',max:360,step:1},{key:'depth',max:1,step:.01}];
  return <div className="layer-monitor">{layer.kind==='audio'?<LayerWaveform layer={layer}/>:<div className="mod-scope"><span>Modulation · one cycle</span>
    <svg viewBox="0 0 180 48" preserveAspectRatio="none" aria-label={layer.shape+' modulation shape'}><polyline points={points} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"/></svg>
    <output>{layer.params.rate} Hz</output></div>}<div className="layer-dials">{controls.map(({key,max,step})=><label key={key}>
    <span className="rotary"><span className="rotary-cap" aria-hidden="true"><i style={{transform:'rotate('+(-135+270*Math.min(1,Math.max(0,layer.params[key]/max)))+'deg)'}}/></span>
    <input type="range" min={0} max={max} step={step} value={layer.params[key]} aria-label={labels[key]+' dial'} onChange={e=>change(key,e.target.valueAsNumber)}/></span>
    <small>{labels[key]}</small><output>{layer.params[key]}</output></label>)}</div></div>;
}
function LaneEnvelope({layer,duration}:{layer:Track;duration:number}) {
  const param=Object.keys(layer.automation).find(k=>layer.automation[k].length)??'gain';
  const base=layer.params[param],keys=layer.automation[param]??[];
  const end=keys.at(-1)?.value??base, points=[{at:0,value:base},...keys,{at:duration,value:end}];
  const hi=Math.max(...points.map(p=>p.value)),lo=Math.min(...points.map(p=>p.value));
  const line=points.map(p=>(100*p.at/duration)+','+(hi===lo?12:22-20*(p.value-lo)/(hi-lo))).join(' ');
  return <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-label={param+' envelope'}>
    <polygon points={'0,24 '+line+' 100,24'} fill="currentColor" opacity=".1"/>
    <polyline points={line} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"/></svg>;
}
function AutomationCurve({layer,param,duration,cursor,pick}:{cursor:number;layer:Track;param:string;duration:number;pick:(at:number,value:number)=>void}) {
  const base=layer.params[param],keys=layer.automation[param]??[];
  const points=[...(keys[0]?.at===0?[]:[{at:0,value:base}]),...keys,{at:duration,value:keys.at(-1)?.value??base}];
  const min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value));
  const span=max===min?Math.max(1,Math.abs(base)):max-min;
  const floor=max===min?base-span/2:min;
  const y=(v:number)=>65-60*(v-floor)/span;
  return <svg viewBox="0 0 600 70" className="score-curve" role="img" aria-label={'Automation curve for '+labels[param]}
    onClick={e=>{
      const box=e.currentTarget.getBoundingClientRect();
      const t=Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))*duration;
      const fraction=Math.max(0,Math.min(1,(65-(e.clientY-box.top)/box.height*70)/60));
      pick(Number(t.toFixed(3)),Number((floor+fraction*span).toFixed(4)));
    }} preserveAspectRatio="none">
    <path d="M0 35H600" stroke="#57485b" strokeDasharray="3 4"/>
    <polygon points={'0,70 '+points.map(p=>(p.at/duration*600)+','+y(p.value)).join(' ')+' 600,70'} fill="#b896f3" opacity=".13"/>
    <polyline fill="none" stroke="#d2acff" strokeWidth="2" points={points.map(p=>(p.at/duration*600)+','+y(p.value)).join(' ')}/>
    <line x1={600*cursor/duration} x2={600*cursor/duration} y1="0" y2="70" stroke="#f6bc75" strokeDasharray="2 2" vectorEffect="non-scaling-stroke"/>
    {keys.map(k=><circle key={k.at} cx={k.at/duration*600} cy={y(k.value)} r="3" fill="#f3c985"/>)}
  </svg>;
}
export function TransportMonitor(){
  const run=useComposition(s=>s.run);
  const [readout,setReadout]=useState('');
  const [position,setPosition]=useState(0);
  useEffect(()=>{
    setPosition(0);setReadout('Awaiting audio clock');
    if(!run)return;
    const timer=setInterval(()=>{
      const f=displayClock.frame;
      if(!f)return;
      const seg=run.protocol.segments.find(s=>s.id===run.protocol.sequence[f.index]);
      setPosition(seg?Math.min(100,100*f.seconds/seg.duration):0);
      const rendered=performance.now()-displayClock.renderedAt<150;
      const hz=rendered && displayClock.refreshMs?1000/displayClock.refreshMs:0;
      const warnings=[];
      if(f.outOfBand)warnings.push('carrier exceeded audio Nyquist');
      if(f.peak>1)warnings.push('mix exceeded digital full scale');
      if(hz && f.visuals.some(v=>Math.abs(v.speed)>hz/2)) warnings.push('visual modulation exceeds half the frame rate');
      setReadout([seg?(masked(run)?'Segment '+(f.index+1):seg.name)+' · '+f.seconds.toFixed(1)+' s':'Score finished', 'synchrony '+f.order.toFixed(2),
        hz?hz.toFixed(1)+' displayed frames/s':'overlay inactive',...warnings].join(' · '));
    },250);
    return ()=>clearInterval(timer);
  },[run]);
  return run?<div className="snapshot-display"><strong>Playing · {runLabel(run)}</strong><output aria-label="Score transport">{readout}</output><div className="playhead-track"><i style={{left:position+'%'}}/></div></div>:null;
}
export function Composer() {
  const settings=useScores();
  const {armed,run,spectra,notice}=useComposition();
  const score=settings[settings.slot];
  const [segId,selectSeg]=useState('');
  const seg=score.segments.find(s=>s.id===segId)??score.segments[0];
  const [trackId,selectTrack]=useState('');
  const layer=seg.tracks.find(t=>t.id===trackId)??seg.tracks[0];
  const [template,setTemplate]=useState(0);
  const [param,setParam]=useState('gain'),[at,setAt]=useState(0),[value,setValue]=useState(.5);
  const [message,report]=useState('');
  const [sourceDoc,setDoc]=useState(''),[reference,setRef]=useState(''),[evidence,setEvidence]=useState('Experimental composition');
  function update(fn:(p:Protocol,s:Segment,t:Track)=>void) {
    const copy=structuredClone(score),s=copy.segments.find(v=>v.id===seg.id)!;
    fn(copy,s,s.tracks.find(v=>v.id===layer?.id)!);
    try{const valid=parseProtocol(JSON.stringify(copy));useScores.setState({[settings.slot]:valid});report('');}
    catch(e){report(String(e));}
  }
  const key=layer && Object.hasOwn(layer.params,param)?param:'gain';
  function removeSequence(i:number){update(p=>{p.sequence.splice(i,1);});}
  return <section className="composer-page score-panel"><div className="score-toolbar"><h2>Score memory</h2>

    <div className="design-grid">
      <label>Edit score<select value={settings.slot} onChange={e=>{useScores.setState({slot:e.target.value as Arm});report('');}}><option>A</option><option>B</option></select></label>
      <label>Score name<input value={score.name} onChange={e=>update(p=>{p.name=e.target.value;})}/></label>
      <label><input type="checkbox" checked={armed} onChange={e=>useComposition.setState({armed:e.target.checked})}/>Play score on session start</label>
      <label><input type="checkbox" checked={settings.randomize} onChange={e=>useScores.setState({randomize:e.target.checked})}/>Randomize A/B on start</label>
      <label><input type="checkbox" disabled={!settings.randomize} checked={!!settings.blind} onChange={e=>useScores.setState({blind:e.target.checked})}/>Blind assigned condition labels</label>
      <Numeric label="Instrument-only baseline (s)" min={0} value={settings.baseline} change={baseline=>useScores.setState({baseline})}/>
      <label><input type="checkbox" checked={spectra} onChange={e=>useComposition.setState({spectra:e.target.checked})}/>Encode SpectraStrobe RGB from score</label>
    </div>
    <p>{run?'Session score: '+runLabel(run)+'. Edits apply next session.':notice || (armed?'Armed for next start':'Draft saved locally')}</p>
    </div><ScoreLibrary editor/><TemplateBrowser/><TransportMonitor/><div className="editor-console"><div className="arranger precision-panel"><header className="panel-title"><h2>Arrangement</h2><span className="unit-tag">Slot {settings.slot} · v{score.version}</span></header>
    <ol className="score-order">{score.sequence.map((id,i)=><li key={i}>
      <button aria-pressed={id===seg.id} onClick={()=>selectSeg(id)}>{score.segments.find(s=>s.id===id)?.name}</button>
      <button aria-label={'Move position '+(i+1)+' earlier'} disabled={!i} onClick={()=>update(p=>{[p.sequence[i-1],p.sequence[i]]=[p.sequence[i],p.sequence[i-1]];})}>←</button>
      <button aria-label={'Remove position '+(i+1)} disabled={score.sequence.length===1} onClick={()=>removeSequence(i)}>×</button>
    </li>)}</ol>
    <details className="segment-setup"><summary>Segment settings &amp; transitions</summary><div className="design-grid"><label>Segment library<select value={seg.id} onChange={e=>selectSeg(e.target.value)}>{score.segments.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <button onClick={()=>{const id=crypto.randomUUID();update(p=>{p.segments.push({id,name:'Segment '+(p.segments.length+1),duration:20,tracks:[]});p.sequence.push(id);});selectSeg(id);}}>New segment</button>
      <button onClick={()=>update(p=>{p.sequence.push(seg.id);})}>Append selected segment again</button>
      <label>Segment name<input value={seg.name} onChange={e=>update((_,s)=>{s.name=e.target.value;})}/></label>
      <Numeric label="Segment duration (s)" value={seg.duration} min={.001} change={n=>update((_,s)=>{s.duration=n;})}/>
    </div>
    <div className="design-grid"><label>Early transition<select value={seg.branch?.signal??''} onChange={e=>update((p,s)=>{
      if(e.target.value)s.branch={signal:e.target.value as Signal,above:60,after:Math.min(5,s.duration),target:p.sequence.at(-1)!};else delete s.branch;
    })}><option value="">Duration only</option>{['bpm','coherence','sqi'].map(v=><option key={v}>{v}</option>)}</select></label>
    {seg.branch && <><Numeric label="At or above" value={seg.branch.above} change={n=>update((_,s)=>{s.branch!.above=n;})}/>
      <Numeric label="After seconds" value={seg.branch.after} min={0} change={n=>update((_,s)=>{s.branch!.after=n;})}/>
      <label>Jump to segment<select value={seg.branch.target} onChange={e=>update((_,s)=>{s.branch!.target=e.target.value;})}>
        {[...new Set(score.sequence)].map(id=><option key={id} value={id}>{score.segments.find(s=>s.id===id)!.name}</option>)}</select></label></>}</div>
    </details>
    <header className="panel-title timeline-head"><h3>Track timeline</h3><span>{seg.tracks.length} layers · {seg.duration} s</span></header>
    <div className="time-ruler"><span>Time / s</span><div>{[0,1,2,3,4].map(n=><b key={n}>{Number((n*seg.duration/4).toFixed(2))}</b>)}</div></div>
    <div className="score-lanes">{seg.tracks.map(t=><button key={t.id} aria-pressed={t.id===layer?.id} onClick={()=>selectTrack(t.id)}>
      <span><small>{t.kind} · {t.shape}</small>{t.name}</span><i style={{borderColor:t.kind==='visual'?t.color:'#e3ae76'}}><LaneEnvelope layer={t} duration={seg.duration}/>{Object.entries(t.automation).flatMap(([k,ks])=>ks.map(point=><b key={k+point.at} title={k+' @ '+point.at+' s'} style={{left:(point.at/seg.duration*100)+'%'}}/>))}</i></button>)}</div>
    <div className="design-grid"><label>Layer template<select value={template} onChange={e=>setTemplate(+e.target.value)}>{templates.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label>
      <button onClick={()=>{const t=newTrack(template);update((_,s)=>{s.tracks.push(t);});selectTrack(t.id);}}>Add layer</button>
      {layer && <button onClick={()=>update((_,s)=>{s.tracks=s.tracks.filter(t=>t.id!==layer.id);for(const t of s.tracks)if(t.modulation)t.modulation=t.modulation.filter(r=>!('layer' in r.source)||r.source.layer!==layer.id);})}>Remove selected layer</button>}</div>
    {layer && <div className="automation-module"><header className="panel-title"><h3>Linear automation</h3><span className="unit-tag">{labels[key]} · {at} s</span></header>
      <AutomationCurve layer={layer} cursor={at} param={key} duration={seg.duration} pick={(t,v)=>{setAt(t);setValue(v);}}/>
      <div className="design-grid"><label>Automate<select value={key} onChange={e=>setParam(e.target.value)}>{Object.keys(layer.params).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
        <Numeric label="Keyframe time (s)" value={at} min={0} change={setAt}/><Numeric label="Keyframe value" value={value} change={setValue}/>
        <button onClick={()=>update((_,__,t)=>{t.automation[key]=[...(t.automation[key]??[]).filter(k=>k.at!==at),{at,value}].sort((a,b)=>a.at-b.at);})}>Set keyframe</button></div>
      {(layer.automation[key]??[]).map(k=><button key={k.at} title="Remove keyframe" onClick={()=>update((_,__,t)=>{t.automation[key]=t.automation[key].filter(v=>v.at!==k.at);})}>{k.at}s · {k.value} ×</button>)}
    </div>}
    </div>
    <aside className="inspector precision-panel"><header className="panel-title"><h2>Layer inspector</h2><span className="unit-tag">{layer?.kind}</span></header>{layer && <><LayerMonitor layer={layer} change={(k,v)=>update((_,__,t)=>{t.params[k]=v;})}/><div className="design-grid">
      <label>Layer name<input value={layer.name} onChange={e=>update((_,__,t)=>{t.name=e.target.value;})}/></label>
      {layer.kind==='audio' && <label><input type="checkbox" checked={!!layer.box} onChange={e=>update((_,__,t)=>{t.box=e.target.checked;})}/>Harmonic Box X · within-ear spacing = 2× interaural offset</label>}
      <label>Modulation waveform<select value={layer.shape} onChange={e=>update((_,__,t)=>{t.shape=e.target.value as Track['shape'];})}>{shapes.map(v=><option key={v}>{v}</option>)}</select></label>
      {layer.kind==='visual' && <><label>Geometry<select value={layer.geometry} onChange={e=>update((_,__,t)=>{t.geometry=e.target.value as Track['geometry'];})}>{geometries.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Visual channel<select value={layer.eye} onChange={e=>update((_,__,t)=>{t.eye=e.target.value as Track['eye'];})}>{['both','left','right'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Layer color<input type="color" value={layer.color} onChange={e=>update((_,__,t)=>{t.color=e.target.value;})}/></label></>}
      </div><ModulationMatrix key={layer.id} layer={layer} tracks={seg.tracks} labels={labels} save={routes=>update((_,__,t)=>{t.modulation=routes;})} tune={(k,v)=>update((_,__,t)=>{t.params[k]=v;})}/><div className="score-params">{Object.entries(layer.params).filter(([k])=>!(layer.box && k==='monaural')).map(([k,n])=><Numeric key={layer.id+k} label={labels[k]??k} value={n} change={v=>update((_,__,t)=>{t.params[k]=v;})}/>)}</div>
    </>}</aside></div>

    <details className="metadata"><summary>Research metadata</summary>{score.sources.map((s,i)=><p key={i}><strong>{s.reference}</strong> · {s.status}<br/>{s.document}</p>)}
      {layer?.sources.map((s,i)=><p key={i}>{layer.name} · {s.reference} · {s.status}</p>)}
      <div className="design-grid"><label>Source document<input value={sourceDoc} onChange={e=>setDoc(e.target.value)}/></label>
        <label>Source reference<input value={reference} onChange={e=>setRef(e.target.value)}/></label>
        <label>Evidence status<input value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
        <button disabled={!reference.trim() || !sourceDoc.trim()} onClick={()=>update((p,_,t)=>{(t??p).sources.push({document:sourceDoc,reference,status:evidence});})}>Attach source to {layer?'layer':'score'}</button>
        {layer && <label>Catalog ID for {labels[key]}<input value={layer.frequencyIds?.[key]??''} onChange={e=>update((_,__,t)=>{t.frequencyIds={...t.frequencyIds,[key]:e.target.value};})}/></label>}
      </div></details>
    <div className="design-grid score-files"><button onClick={()=>download(score.name+'.json',JSON.stringify(score,null,2),'application/json')}>Export protocol JSON</button>
      <label>Import protocol JSON<input type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0],slot=settings.slot;e.target.value='';if(!file)return;
        try{const p=parseProtocol(await file.text());useScores.setState({[slot]:p});selectSeg(p.sequence[0]);report('Imported '+p.name+' into '+slot+'.');}
        catch(err){report(String(err));}
      }}/></label></div><output>{message}</output>
    <ProtocolAuthor/></section>;
}
