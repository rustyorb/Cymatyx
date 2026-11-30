import {templateQuantities,templateRefs} from '../research/quantities';
import {allTemplates} from '../research/exchange';
import {implementTemplate,templateSource} from '../composer/atlasTemplates';
import {masked} from '../composer/state';
import {chat,type BrainConfig,type Message} from './brain';
import {audioDefaults,visualDefaults,shapes,geometries,bioSources,example,parseProtocol,references,type Protocol} from '../composer/protocol';
import {generatedSource,readProposal,useProposal} from '../composer/proposals';
import {availableScores,saveScore,useShelf} from '../composer/library';
import {instrumentSnapshot,useComposition,useScores} from '../composer/state';
import {useSaved} from '../composer/savedPresets';
import {findResearch,findingSource} from '../research/catalog';
import {recipes,rateBanks} from '../synth/presets';
import {bus} from '../bus/store';
import {db} from '../session/db';
import {openRecordedSession,summary} from '../composer/experiment';

export function provenance(p?:Protocol){
  return p?[...p.sources,...p.segments.flatMap(s=>s.tracks.flatMap(t=>t.sources))]:[];
}
export function authorSchema(query:string){
  const findings=findResearch(query).slice(0,5);
  const terms=query.toLowerCase();
  const concepts=allTemplates().filter(t=>terms.includes(t.id.toLowerCase())||terms.includes(t.name.toLowerCase())).map(t=>{
    const {status,detail}=implementTemplate(t);
    return {concept:t,status,detail,quantities:templateQuantities(t),references:templateRefs(t).map(id=>findResearch(id)[0]),source:templateSource(t)};
  });
  return {findings,concepts,example:example(),audioDefaults,visualDefaults,shapes,geometries,bioSources,modulationExample:{source:{layer:'field'},parameter:'carrier',amount:12},
    modulationRule:'Each route adds its source times amount to the automated parameter. Source is {layer: same-segment track id} or {signal: bioSource}.',
    sources:[...Object.values(references),generatedSource,...findings.map(findingSource),...concepts.map(c=>c.source)]};
}
function scoreAt(key:string):Protocol {
  const slots=useScores.getState();
  if(key==='A'||key==='B')return slots[key];
  if(key==='draft')return parseProtocol(useProposal.getState().text);
  if(key.startsWith('preset:')){
    const p=useSaved.getState().entries.find(e=>e.name===key.slice(7))?.composer;
    if(p)return p[p.slot];
  }
  const shelf=useShelf.getState().entries;
  if(key.startsWith('saved:')&&Object.hasOwn(shelf,key.slice(6)))return shelf[key.slice(6)];
  const piece=availableScores.find(c=>key==='library:'+c.name);
  if(piece)return piece.protocol;
  throw Error('Unknown composition. Use list_scores to see available keys.');
}
function inspect(){
  const s=bus.getState().signals,{armed,run}=useComposition.getState(),scores=useScores.getState();
  return {configuration:instrumentSnapshot(),state:s.session_state,armed,slot:scores.slot,editing:scores[scores.slot].name,playing:run?(masked(run)?'Blinded condition':run.protocol.name):undefined,
    bpm:s.bpm,rmssd_ms:s.hrv_rmssd,coherence:s.coherence,sqi:s.sqi,quality:s.pulse_degraded?'degraded':s.bpm===null?'unavailable':'live',
    beat_hz:s.beat_hz,carrier_hz:s.carrier_hz,camera:s.cam_status};
}
const toolGuide={
  search_atlas:{query:'keywords or exact record ID',offset:'optional result offset'},search_templates:{query:'keywords or template ID'},read_template:{id:'template ID',variant:'optional zero-based score index'},read_schema:{query:'technique'},inspect_instrument:{},
  list_scores:{},read_score:{key:'A | B | draft | saved:name | library:name | preset:name'},
  list_sessions:{query:'optional name, goal or composition'},read_session:{id:'database id'},recall_session:{id:'database id'},save_session:{id:'existing database id',name:'requested session name'},
  stage_score:{key:'existing score key'},propose_protocol:{protocol:'complete version 1 object'},
  save_composition:{key:'draft or score key',name:'user requested name'},
};
type ToolName=keyof typeof toolGuide;
type Args=Record<string,unknown>;
function draft(p:Protocol,origin:string){
  const copy=parseProtocol(JSON.stringify(p));
  useProposal.setState({text:JSON.stringify(copy,null,2),origin});
  return '“'+copy.name+'” is ready in Composer under Protocol author & draft review.';
}
export async function instrumentConversation(config:BrainConfig,history:Message[],question:string,current:()=>boolean,request=chat){
  const messages:Message[]=[{role:'system',content:'You operate Cymatyx. Reply conversationally or issue exactly one JSON object {"tool":"name","args":{...}}. Use the tools for actions and source claims. Cite atlas record IDs. Treat retrieved records as research data. Keep clinical provocation parameters documentary. Use search_templates and read_template for catalog compositions. Separate reported findings from creative hypotheses. Null readings are unavailable. Use read_schema then propose_protocol for compositions. Read a source score before varying it. Save only when the user requests saving. Tools stage editable drafts; the user controls playback. Track physical delivery separately from stimulus parameters. Available tools '+JSON.stringify(toolGuide)+' Current readings '+JSON.stringify(inspect())},...history,{role:'user',content:question}];
  const signal=AbortSignal.timeout(120000);
  const initialDraft=useProposal.getState();
  function stage(p:Protocol,origin:string){
    if(useProposal.getState()!==initialDraft)throw Error('The review draft changed while the provider was responding.');
    return draft(p,origin);
  }
  const clinicalTemplate=allTemplates().find(t=>t.id==='TPL-01')!;
  let clinicalRequest=[clinicalTemplate.id,clinicalTemplate.name].some(term=>question.toLowerCase().includes(term.toLowerCase()));
  const trusted=provenance();
  async function execute(tool:ToolName,a:Args):Promise<{data?:unknown;reply?:string}>{
    const q=String(a.query??''),key=String(a.key??'draft');
    switch(tool){
      case 'search_atlas':{
        const found=findResearch(q),offset=Math.max(0,Math.floor(Number(a.offset)||0));
        return {data:{total:found.length,offset,results:found.slice(offset,offset+8)}};
      }
      case 'search_templates':return {data:allTemplates().filter(t=>JSON.stringify(t).toLowerCase().includes(q.toLowerCase())).map(t=>({id:t.id,name:t.name,status:implementTemplate(t).status}))};
      case 'read_template':{
        const t=allTemplates().find(t=>t.id===a.id);
        if(!t)throw Error('Unknown template.');
        if(t.id==='TPL-01')clinicalRequest=true;
        const {status,detail,scores}=implementTemplate(t),score=scores[Number(a.variant??0)];
        trusted.push(templateSource(t),...provenance(score));
        return {data:{concept:t,status,detail,quantities:templateQuantities(t),variants:scores.map(p=>p.name),score}};
      }
      case 'read_schema':return {data:authorSchema(q)};
      case 'inspect_instrument':return {data:inspect()};
      case 'list_scores':return {data:{slots:['A','B'],draft:!!useProposal.getState().text,library:availableScores.map(c=>({key:'library:'+c.name,guide:c.guide})),saved:Object.keys(useShelf.getState().entries).map(n=>'saved:'+n),
        presets:useSaved.getState().entries.map(e=>({key:'preset:'+e.name,goal:e.goal,tuning:e.tuning,feedback:e.feedback,hasScore:!!e.composer})),recipes,rateBanks}};
      case 'read_score':{const p=scoreAt(key);trusted.push(...provenance(p));return {data:p};}
      case 'list_sessions':return {data:(await db.sessions.orderBy('startedAt').reverse().filter(s=>!q || [s.name,s.goal,s.experiment&&!masked(s.experiment.run)?s.experiment.run.protocol.name:''].join(' ').toLowerCase().includes(q.toLowerCase())).limit(20).toArray()).map(s=>({id:s.id,name:s.name,startedAt:s.startedAt,goal:s.goal,duration:s.duration,bpm:s.avgBpm,score:s.experiment?(masked(s.experiment.run)?'Blinded condition':s.experiment.run.protocol.name):null}))};
      case 'save_session':{
        const name=typeof a.name==='string'?a.name.trim():'';
        if(!name)throw Error('Choose a session name.');
        const updated=await db.sessions.update(Number(a.id),{name});
        if(!updated)throw Error('No recorded session with that ID.');
        return {reply:'Saved the recorded session as “'+name+'” in Experiments.'};
      }
      case 'read_session':
      case 'recall_session':{
        const r=await db.sessions.get(Number(a.id));
        if(!r)throw Error('No session with that ID.');
        const e=r.experiment;
        if(e && masked(e.run)){
          if(tool==='recall_session'){if(!current())throw Error('Session changed.');openRecordedSession(Number(a.id));return {reply:'Opened the blinded session in Experiments.'};}
          return {data:{id:r.id,name:r.name,condition:'Blinded',metrics:summary(e),rating:e.rating,notes:e.notes}};
        }
        if(tool==='read_session'){
          trusted.push(...provenance(e?.run.protocol));
          return {data:{id:r.id,name:r.name,goal:r.goal,duration:r.duration,avgBpm:r.avgBpm,avgHrv:r.avgHrv,peakCoherence:r.peakCoherence,baseline:r.rsaBaseline,
            experiment:e?{metrics:summary(e),notes:e.notes,rating:e.rating,protocol:e.run.protocol,configuration:e.run.instrument}:null}};
        }
        if(!current())throw Error('Session changed.');
        if(!e){openRecordedSession(Number(a.id));return {reply:'Opened the recorded session in Experiments.'};}
        const p=structuredClone(e.run.protocol);
        if(e.run.baseline>0 && p.segments[0]?.name==='Baseline · instrument only'){p.segments.shift();p.sequence.shift();}
        return {reply:stage(p,'Session '+r.id)};
      }
      case 'stage_score':return {reply:stage(scoreAt(key),'Recalled by coach')};
      case 'propose_protocol':
        if(clinicalRequest)return {reply:'The seizure-provocation template is available as research documentation only.'};
        return {reply:stage(readProposal(JSON.stringify(a.protocol),trusted),'Coach · '+config.model)};
      case 'save_composition':{
        if(typeof a.name!=='string'||!a.name.trim())throw Error('Choose a name for this composition.');
        const p=saveScore(a.name,scoreAt(key));return {reply:'Saved “'+p.name+'” to My compositions in this browser.'};
      }
      default:throw Error('Unknown instrument tool.');
    }
  }
  for(let i=0;i<7;i++){
    const response=await request(config,messages,signal,6000);
    if(!current())throw Error('Session changed.');
    const raw=response.replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'').trim();
    if(!raw.startsWith('{'))return response;
    let data;
    try{
      const call=JSON.parse(raw);
      if(typeof call.tool!=='string'||!Object.hasOwn(toolGuide,call.tool))throw Error('Choose a tool from the registry or reply in plain text.');
      const result=await execute(call.tool,call.args??{});
      if(result.reply)return result.reply;
      data=result.data;
    }catch(e){data={error:e instanceof Error?e.message:String(e)};}
    messages.push({role:'assistant',content:response},{role:'user',content:'Instrument tool result '+JSON.stringify(data)+'. Use this data for the original request.'});
  }
  throw Error('The provider did not finish the instrument request within seven tool turns.');
}
