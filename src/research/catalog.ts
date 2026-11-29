import records from './atlas.json';
import type {Source} from '../composer/protocol';

export const atlas=records;
export type Finding=typeof atlas[number];
export function findingSource(r:Finding):Source {
  return {document:r.document,reference:r.id+' · '+r.title,status:r.evidence+' · dossier attribution',url:r.sources[0]?.url};
}
const searchable=atlas.map(r=>[r.title,r.method,r.delivery,r.claim,r.evidence,r.parameters.join(' '),r.sources.map(s=>s.title).join(' ')].join(' ').toLowerCase());
export function findResearch(query:string,method=''){
  const terms=query.toLowerCase().match(/[\p{L}\p{N}.]+/gu)??[];
  return atlas.map((r,i)=>({r,score:terms.reduce((n,t)=>n+(searchable[i].includes(t)?1:0)+(r.title.toLowerCase().includes(t)?2:0),0)}))
    .filter(({r,score})=>(!method||r.method===method)&&(!terms.length||score>0))
    .sort((a,b)=>b.score-a.score).map(v=>v.r);
}
