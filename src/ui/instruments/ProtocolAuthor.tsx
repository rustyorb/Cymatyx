import {useEffect,useRef,useState} from 'react';
import {chat} from '../../voice/brain';
import {providers} from '../../voice/providers';
import {useSettings} from '../../voice/settings';
import {example,parseProtocol,references,shapes,geometries,audioDefaults,visualDefaults} from '../../composer/protocol';
import {generatedSource,readProposal,useProposal} from '../../composer/proposals';
import {useScores,useComposition} from '../../composer/state';

export function ProtocolAuthor(){
  const {text,origin}=useProposal(),brain=useSettings(s=>s.brain),slot=useScores(s=>s.slot);
  const [intent,setIntent]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const panel=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{if(origin && panel.current)panel.current.open=true;},[origin,text]);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const available=brain.mode==='llm' && !!brain.model;
  const provider=providers[brain.provider??'local'];
  async function propose(){
    const request=new AbortController(),before=useProposal.getState();
    controller.current=request;setBusy(true);setMessage('');
    try{
      const spec={example:example(),audioDefaults,visualDefaults,shapes,geometries,sources:[...Object.values(references),generatedSource]};
      const reply=await chat(brain,[{role:'system',content:'Compose one complete Cymatyx version 1 JSON protocol. Use only the listed parameter keys and source records verbatim, or empty sources. Return JSON only. All keyframe times must fit their segment. Schema example and registry: '+JSON.stringify(spec)},{role:'user',content:intent}],request.signal,5000);
      const p=readProposal(reply);
      if(request.signal.aborted)return;
      if(useProposal.getState()!==before){setMessage('The review draft changed during generation. Request a fresh proposal to replace it.');return;}
      useProposal.setState({text:JSON.stringify(p,null,2),origin:provider+' · '+brain.model});
      setMessage('Proposal ready for review.');
    }catch(e){setMessage(request.signal.aborted?'Request cancelled.':String(e));}
    finally{setBusy(false);controller.current=null;}
  }
  let candidate:ReturnType<typeof parseProtocol>|undefined;
  let problem='';
  try{if(text)candidate=parseProtocol(text);}catch(e){problem=String(e);}
  return <details className="author-panel precision-panel" id="protocol-author" ref={panel}>
    <summary>Protocol author &amp; draft review</summary>
    <label>Composition request<textarea rows={2} value={intent} onChange={e=>setIntent(e.target.value)} placeholder="Describe the layers, timing and transitions"/></label>
    <p>{available?'Send this request and the v1 registry to '+provider+' · '+brain.model+'.':<>Select a model in <a href="#settings">Settings</a> to request a proposal.</>}</p>
    <button disabled={busy||!available||!intent.trim()} onClick={()=>void propose()}>{origin?'Generate replacement proposal':'Generate proposal'}</button>
    {busy && <button onClick={()=>controller.current?.abort()}>Cancel request</button>}
    {origin && <><header className="panel-title"><h3>{candidate?.name??'Review draft'}</h3><span className="unit-tag">Unsaved · {origin}</span></header>
      {candidate && <p>{candidate.sequence.length} arrangement positions · {candidate.segments.map(s=>s.name+' ('+s.duration+' s, '+s.tracks.length+' layers)').join(' / ')}</p>}
      <label>Review and edit protocol JSON<textarea spellCheck={false} rows={9} value={text} onChange={e=>useProposal.setState({text:e.target.value})}/></label>
      {problem && <p role="alert">{problem}</p>}
      <button disabled={!candidate} onClick={()=>{
        if(!candidate)return;
        useScores.setState({[slot]:candidate});useComposition.setState({armed:false});
        useProposal.setState({text:'',origin:''});setMessage('Saved '+candidate.name+' to '+slot+'. Enable score playback to arm it for a future start.');
      }}>Replace slot {slot} and leave unarmed</button>
      <button onClick={()=>{useProposal.setState({text:'',origin:''});setMessage('Review draft discarded.');}}>Discard proposal</button></>}
    <output>{busy?'Waiting for provider…':message}</output>
  </details>;
}
