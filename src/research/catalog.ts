import {originalRows,useResearchAdditions,type Legacy} from './exchange';
import {quantities,quantityLabel,type Quantity,type AtlasRow} from './quantities';
import records from './atlas.json';
import type {Source} from '../composer/protocol';

export type Finding=Legacy & {row?:AtlasRow;quantities?:Quantity[]};
function normalize(row:AtlasRow):Finding{
  const physical=quantities(row);
  return {id:row.id,title:row.lbl+' · '+row.eff,method:row.mod,delivery:row.mod,claim:row.eff,evidence:row.g,
    document:'Atlas v2 · atlas.json',parameters:physical.map(quantityLabel),row,quantities:physical,
    sources:row.src.map((title,i)=>({id:row.id+'-'+(i+1),title,url:/^10\.\d{4,9}\/\S+$/.test(title)?'https://doi.org/'+title:/^https?:\/\//i.test(title)?title:''}))};
}
export const atlas:Finding[]=[...records,...originalRows.map(normalize)];
let previous:ReturnType<typeof useResearchAdditions.getState>|undefined;
let catalog=atlas;
let searchable:string[]=[];
export function currentAtlas(){
  const extra=useResearchAdditions.getState();
  if(extra!==previous){
    previous=extra;catalog=[...atlas,...extra.legacy,...extra.rows.map(normalize)];
    searchable=catalog.map(r=>JSON.stringify(r).toLowerCase());
  }
  return catalog;
}
export function findingSource(r:Finding):Source {
  return {document:r.document,reference:r.id+' · '+r.title,status:r.row?'Grade '+r.evidence+' · '+r.row.prov:r.evidence+' · dossier attribution',url:r.sources[0]?.url};
}

// Preserve the source labels. A display refresh rate and a stimulation rate can use the same unit.
export function reportedHz(r:Finding){
  if(r.quantities)return [...new Set(r.quantities.flatMap(q=>q.unit==='Hz'&&typeof q.value==='number'?[q.value]:[]))];
  return [...new Set(r.parameters.flatMap(label=>{
    const match=/^(.*?)(k?Hz)$/i.exec(label.trim());
    if(!match)return [];
    const factor=match[2].toLowerCase()==='khz'?1000:1;
    return (match[1].match(/\d+(?:\.\d+)?/g)??[]).map(n=>Number(n)*factor);
  }))];
}
export function findResearch(query:string,method=''){
  const atlas=currentAtlas();
  const exact=atlas.find(r=>r.id.toLowerCase()===query.trim().toLowerCase() && (!method||r.method===method));
  if(exact)return [exact];
  const terms=query.toLowerCase().match(/[\p{L}\p{N}.]+/gu)??[];
  const identifiers=new Set(query.toLowerCase().match(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu)??[]);
  return atlas.map((r,i)=>({r,score:(identifiers.has(r.id.toLowerCase())?10000:0)+terms.reduce((n,t)=>n+(searchable[i].includes(t)?1:0)+(r.title.toLowerCase().includes(t)?2:0),0)}))
    .filter(({r,score})=>(!method||r.method===method)&&(!terms.length||score>0))
    .sort((a,b)=>b.score-a.score).map(v=>v.r);
}
