import {create} from 'zustand';
import sourceAtlas from './assets/v2/atlas.json';
import sourceCompositions from './assets/v2/compositions.json';
import legacy from './atlas.json';
import {quantities,templateQuantities,templateRefs,type AtlasRow,type Template} from './quantities';

export type Legacy=typeof legacy[number];
export const originalRows:AtlasRow[]=sourceAtlas.rows as AtlasRow[];
export const originalTemplates:Template[]=sourceCompositions.templates;
interface Additions {rows:AtlasRow[];templates:Template[];legacy:Legacy[]}
const empty:Additions={rows:[],templates:[],legacy:[]};
const storageKey='cymatyx-research-additions-v2';
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const strings=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(s=>typeof s==='string');
function required(v:unknown,keys:string[]):v is Record<string,unknown>{
  return obj(v)&&keys.every(k=>typeof v[k]==='string')&&typeof v.id==='string'&&!!v.id.trim();
}
function row(v:unknown):v is AtlasRow{
  return required(v,['id','lbl','role','mod','eff','dom','pol','g','con','prov','orig'])&&Object.hasOwn(v,'f')&&
    ['f','lo','hi','car','beat','env','duty'].every(k=>v[k]==null||Number.isFinite(v[k]))&&
    strings(v.src)&&strings(v.safe)&&typeof v.meta==='boolean'&&obj(v.del)&&Object.values(v.del).every(x=>typeof x==='string')&&
    (v.exp==null||obj(v.exp)&&Object.values(v.exp).every(x=>x===null||typeof x==='string'||Number.isFinite(x)));
}
function template(v:unknown):v is Template{
  return required(v,['id','name','ev','pol','hw'])&&typeof v.sec==='number'&&Number.isFinite(v.sec)&&v.sec>0&&obj(v.app)&&
    (typeof v.research==='string'||obj(v.research))&&(v.rows===undefined||strings(v.rows))&&(v.app.carriers===undefined||strings(v.app.carriers));
}
function finding(v:unknown):v is Legacy{
  return required(v,['id','title','method','delivery','document','evidence','claim'])&&strings(v.parameters)&&Array.isArray(v.sources)&&
    v.sources.every(s=>required(s,['id','title','url'])&&(!s.url||/^https?:\/\//i.test(String(s.url))));
}
function list<T>(v:unknown,check:(x:unknown)=>x is T,label:string):T[]{
  if(!Array.isArray(v)||!v.every(check))throw Error('Invalid '+label+' data.');
  return v;
}
function canonical(value:unknown):string{
  return JSON.stringify(value,(_,v)=>obj(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
}
function additions<T extends {id:string}>(incoming:T[],existing:T[]):T[]{
  const known=new Map(existing.map(x=>[x.id,x])),fresh:T[]=[];
  for(const item of incoming){
    const prior=known.get(item.id);
    if(prior){if(canonical(prior)!==canonical(item))throw Error('Conflicting record '+item.id);continue;}
    known.set(item.id,item);fresh.push(item);
  }
  return fresh;
}
function merge(base:Additions,input:Additions):Additions{
  const rows=[...base.rows,...additions(input.rows,[...originalRows,...base.rows])];
  const old=[...base.legacy,...additions(input.legacy,[...legacy,...base.legacy])];
  const templates=[...base.templates,...additions(input.templates,[...originalTemplates,...base.templates])];
  const ids=new Set([...legacy,...old].map(r=>r.id));
  for(const r of [...originalRows,...rows]){
    if(ids.has(r.id))throw Error('Conflicting record '+r.id);
    ids.add(r.id);
  }
  for(const t of [...originalTemplates,...templates])for(const id of templateRefs(t))if(!ids.has(id))throw Error(t.id+' references missing '+id);
  return {rows,legacy:old,templates};
}
function restore():Additions{
  try{const raw=localStorage.getItem(storageKey);if(raw){const v=JSON.parse(raw);return merge(empty,{rows:list(v.rows,row,'atlas'),templates:list(v.templates,template,'template'),legacy:list(v.legacy,finding,'legacy atlas')});}}catch{/* Leave an unreadable saved file untouched. */}
  return empty;
}
export const useResearchAdditions=create<Additions>(()=>restore());
export function importResearch(text:string,kind:'atlas'|'compositions'){
  const raw=JSON.parse(text),before=useResearchAdditions.getState();
  const v=kind==='atlas' && Array.isArray(raw)?{_meta:{schema:'cymatyx.atlas/2.0'},rows:[],legacy:raw}:raw;
  const expected=kind==='atlas'?'cymatyx.atlas/2.0':'cymatyx.compositions/1.0';
  if(v?._meta?.schema!==expected)throw Error('Expected '+expected);
  const input=kind==='atlas'?{...empty,rows:list(v.rows,row,'atlas'),legacy:list(v.legacy??[],finding,'legacy atlas')}:{...empty,templates:list(v.templates,template,'template')};
  const after=merge(before,input);
  localStorage.setItem(storageKey,JSON.stringify(after));
  useResearchAdditions.setState(after,true);
  return after.rows.length+after.legacy.length+after.templates.length-before.rows.length-before.legacy.length-before.templates.length;
}
export function allTemplates(){return [...originalTemplates,...useResearchAdditions.getState().templates];}
export function exportResearch(kind:'atlas'|'compositions'){
  if(kind==='compositions'){
    const templates=allTemplates();return {_meta:{...sourceCompositions._meta,count:templates.length},templates,quantities:templates.map(t=>({id:t.id,values:templateQuantities(t)}))};
  }
  const extra=useResearchAdditions.getState(),rows=[...originalRows,...extra.rows],prior=[...legacy,...extra.legacy];
  const sectors:Record<string,number>={};
  for(const r of rows)sectors[r.id[0]]=(sectors[r.id[0]]??0)+1;
  return {_meta:{schema:sourceAtlas._meta.schema,records:rows.length,sectors,legacy_records:prior.length,total:rows.length+prior.length},source_metadata:sourceAtlas._meta,rows,quantities:rows.map(r=>({id:r.id,values:quantities(r)})),legacy:prior};
}
