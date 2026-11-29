import records from './atlas.json';
import type {Source} from '../composer/protocol';

export const atlas=records;
export type Finding=typeof atlas[number];
export function findingSource(r:Finding):Source {
  return {document:r.document,reference:r.id+' · '+r.title,status:r.evidence+' · dossier attribution',url:r.sources[0]?.url};
}
const searchable=atlas.map(r=>[r.id,r.title,r.method,r.delivery,r.claim,r.evidence,r.parameters.join(' '),r.sources.map(s=>s.title).join(' ')].join(' ').toLowerCase());
// Preserve the source labels. A display refresh rate and a stimulation rate can use the same unit.
export function reportedHz(r:Finding){
  return [...new Set(r.parameters.flatMap(label=>{
    const match=/^(.*?)(k?Hz)$/i.exec(label.trim());
    if(!match)return [];
    const factor=match[2].toLowerCase()==='khz'?1000:1;
    return (match[1].match(/\d+(?:\.\d+)?/g)??[]).map(n=>Number(n)*factor);
  }))];
}
export function findResearch(query:string,method=''){
  const exact=atlas.find(r=>r.id===query.trim().toLowerCase() && (!method||r.method===method));
  if(exact)return [exact];
  const terms=query.toLowerCase().match(/[\p{L}\p{N}.]+/gu)??[];
  return atlas.map((r,i)=>({r,score:terms.reduce((n,t)=>n+(searchable[i].includes(t)?1:0)+(r.title.toLowerCase().includes(t)?2:0),0)}))
    .filter(({r,score})=>(!method||r.method===method)&&(!terms.length||score>0))
    .sort((a,b)=>b.score-a.score).map(v=>v.r);
}
