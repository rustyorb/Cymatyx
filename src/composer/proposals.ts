import {allTemplates} from '../research/exchange';
import {templateSource} from './atlasTemplates';
import {clinicalRecord} from '../research/quantities';
import {currentAtlas,findingSource} from '../research/catalog';
import {create} from 'zustand';
import {parseProtocol,references,track,type Protocol,type Source} from './protocol';
import {rateBanks} from '../synth/presets';

export type Destination='carrier'|'binaural'|'visual';
export const generatedSource:Source={document:'Cymatyx protocol author',reference:'Generated composition',status:'Unvalidated session design'};
const knownSources:Source[]=[...Object.values(references),generatedSource];

export function readProposal(text:string,trusted:Source[]=[]) {
  const p=parseProtocol(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
  const findings=currentAtlas();
  const known=[...knownSources,...findings.map(findingSource),...allTemplates().map(templateSource),...trusted];
  for(const source of [...p.sources,...p.segments.flatMap(s=>s.tracks.flatMap(t=>t.sources))]){
    if(source.reference.startsWith('TPL-01 ·') || findings.some(f=>f.row && clinicalRecord(f.row) && source.reference===findingSource(f).reference))throw Error('Clinical exposure record is documentation only.');
    if(!known.some(k=>k.document===source.document && k.reference===source.reference && k.status===source.status && k.url===source.url))
      throw new Error('Unrecognized source in provider proposal: '+source.reference);
  }
  if(!p.sources.some(s=>s.document===generatedSource.document))p.sources.push(generatedSource);
  return p;
}

export function bankProposal(group:string,hz:number,destination:Destination):Protocol {
  if(!rateBanks[group]?.includes(hz))throw new Error('Unknown frequency bank entry');
  const layer=track(destination==='visual'?'visual':'audio','bank-layer');
  const parameter=destination==='visual'?'rate':destination;
  const source={document:'Cymatyx built-in frequency bank',reference:group,status:'Frequency reference · physiological effects unvalidated'};
  layer.params[parameter]=hz;layer.sources=[source];layer.name=group;
  return parseProtocol(JSON.stringify({version:1,name:group+' · '+hz+' Hz',sources:[source],sequence:['study'],
    segments:[{id:'study',name:'Frequency study',duration:30,tracks:[layer]}]}));
}

// Proposal text is intentionally separate from both saved score slots and the assigned run.
export const useProposal=create(()=>({text:'',origin:''}));
