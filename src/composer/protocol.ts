export type Kind = 'audio' | 'visual';
export const shapes = ['sine','triangle','pulse','saw'] as const;
export const geometries = ['cortical','fractal','interference','harmonic','uniform'] as const;
export interface Source { document:string; reference:string; status:string; url?:string }
export interface Key { at:number; value:number }
export const bioSources=['bpm','coherence','sqi','pulse','rmssd'] as const;
export type BioSource=typeof bioSources[number];
export type ModRoute={source:{layer:string}|{signal:BioSource};parameter:string;amount:number};
export interface Track {
  modulation?:ModRoute[];
  minDisplayHz?:number;
  id:string; name:string; kind:Kind; shape:typeof shapes[number]; geometry:typeof geometries[number];
  color:string; eye:'both'|'left'|'right'; params:Record<string,number>;
  automation:Record<string,Key[]>; sources:Source[]; frequencyIds?:Record<string,string>; box?:boolean;
}
export type Signal = 'bpm'|'coherence'|'sqi';
export interface Segment {
  id:string; name:string; duration:number; tracks:Track[];
  branch?:{signal:Signal; above:number; after:number; target:string};
}
export interface Protocol {
  version:1; name:string; sources:Source[]; segments:Segment[]; sequence:string[];
}
export const references = {
  box:{document:'murmur-20261129-0536-qv9s.md',reference:'S402 · Harmonic Box X',status:'Published sound-design recipe',url:'https://www.restfultones.com/brainwave-entrainment/'},
  network:{document:'murmur-20261129-0039-r60f.md',reference:'A synchronization switch and order parameter',status:'Mathematical model adapted for synthesis'},
  visual:{document:'research.md',reference:'F21 · subject-rhythm modulation',status:'Creative adaptation; physiological effects unvalidated'},
  spectra:{document:'murmur-20261129-0039-r60f.md',reference:'S116 · SpectraStrobe',status:'Vendor technical description',url:'https://github.com/scottosx/Audacity-Mind-Machine-Suite'},
  geometry:{document:'murmur-20261129-0039-r60f.md',reference:'Bressloff and Cowan · cortical-instability model',status:'Mathematical inspiration for a GLSL pattern'},
  mixed:{document:'murmur-20261129-0039-r60f.md',reference:'S102 · mixed AM/FM and multifrequency ASSR stimuli',status:'Clinical stimulus design adapted for creative synthesis'},
  packet:{document:'murmur-20261129-0039-r60f.md',reference:'Pulse-packet model · pulses per packet and rest',status:'Timing pattern adapted to an audio envelope'},
  spatial:{document:'murmur-20261129-0536-qv9s.md',reference:'S377/S382 · interaural cues cartography',status:'Stereo delay and level approximation'},
};
// Defaults are also the numeric parameter registry for editors and database clients.
export const common = {rate:1, phase:0, coupling:0, lag:0, evolution:0, gain:0.25, depth:0.5};
export const audioDefaults = {...common, carrier:220, binaural:6, monaural:0, rightRateOffset:0, rightPhase:0, carrierPhaseR:0,
  fm:0, noise:0, chirp:0, packetPulses:0, packetRest:0, pan:0, orbit:0, itd:0, distance:1};
export const visualDefaults = {...common, scale:5, movement:0.12, rotation:0, gain:0.6};
export function track(kind:Kind, id:string):Track {
  return {kind,id,name:kind === 'audio'?'Stereo voice':'Visual layer',shape:'sine',geometry:'cortical',color:'#bc83e6',
    eye:'both',params:{...(kind === 'audio'?audioDefaults:visualDefaults)},automation:{},sources:[]};
}
export function example():Protocol {
  const voice = track('audio','box'), field = track('visual','field');
  Object.assign(voice,{name:'Harmonic Box X',box:true,sources:[references.box]});
  Object.assign(voice.params,{monaural:12,depth:0,rate:1});
  field.sources = [references.visual,references.geometry,references.network];
  field.params.coupling = 1.5;
  field.automation.scale = [{at:0,value:3},{at:20,value:7}];
  return {version:1,name:'Harmonic box and spiral',sources:[references.box,...field.sources],sequence:['opening'],
    segments:[{id:'opening',name:'Opening',duration:30,tracks:[voice,field]}]};
}
export function automated(base:number, keys:Key[]|undefined, t:number) {
  if (!keys?.length) return base;
  let at=0, value=base;
  for (const k of keys) {
    if (t < k.at) return value+(k.value-value)*(t-at)/(k.at-at);
    at=k.at; value=k.value;
  }
  return value;
}
export function parameters(t:Track, seconds:number, out:Record<string,number>={}) {
  for (const key of Object.keys(t.params)) out[key]=automated(t.params[key],t.automation[key],seconds);
  return out;
}
function sourcesValid(s:Source[]) {
  return Array.isArray(s) && s.every(v=>v && typeof v.document==='string' && typeof v.reference==='string' && typeof v.status==='string');
}
export function parseProtocol(json:string):Protocol {
  const p:Protocol=JSON.parse(json);
  if (p?.version!==1 || typeof p.name!=='string' || !sourcesValid(p.sources) || !Array.isArray(p.segments) || !Array.isArray(p.sequence) || !p.sequence.length)
    throw new Error('Expected a version 1 protocol with segments, sequence and source metadata.');
  const ids=new Set<string>();
  for (const s of p.segments) {
    if (!s || typeof s.id!=='string' || !s.id || ids.has(s.id) || typeof s.name!=='string' || !Number.isFinite(s.duration) || s.duration<=0 || !Array.isArray(s.tracks))
      throw new Error('Each segment needs a unique ID and a positive duration.');
    ids.add(s.id);
    const tracks=new Set<string>();
    for (const t of s.tracks) {
      if (!t || !['audio','visual'].includes(t.kind) || typeof t.id!=='string' || !t.id || tracks.has(t.id) ||
          typeof t.name!=='string' || !shapes.includes(t.shape) || !geometries.includes(t.geometry) || !/^#[0-9a-f]{6}$/i.test(t.color) ||
          !['left','right','both'].includes(t.eye) || !sourcesValid(t.sources) || !t.params || typeof t.params!=='object' || Array.isArray(t.params) ||
          !t.automation || typeof t.automation!=='object' || Array.isArray(t.automation))
        throw new Error('Invalid track identity, appearance or metadata.');
      if(t.minDisplayHz!==undefined && (t.kind!=='visual'||!Number.isFinite(t.minDisplayHz)||t.minDisplayHz<=0))throw Error('Invalid minimum display cadence.');
      tracks.add(t.id);
      const defaults = t.kind==='audio'?audioDefaults:visualDefaults;
      if(t.box!==undefined && typeof t.box!=='boolean') throw new Error('Harmonic Box pairing must be true or false.');
      if(t.frequencyIds!==undefined && (!t.frequencyIds || typeof t.frequencyIds!=='object' || Array.isArray(t.frequencyIds) ||
          Object.entries(t.frequencyIds).some(([k,v])=>!Object.hasOwn(defaults,k) || typeof v!=='string'))) throw new Error('Invalid frequency catalog reference.');
      if (Object.keys(t.params).some(k=>!Object.hasOwn(defaults,k) || !Number.isFinite(t.params[k]))) throw new Error('Invalid track parameter.');
      t.params={...defaults,...t.params};
      for (const [key,keys] of Object.entries(t.automation)) {
        if (!Object.hasOwn(defaults,key) || !Array.isArray(keys) || keys.some((v,i)=>!v || !Number.isFinite(v.at) || !Number.isFinite(v.value) || v.at<0 || v.at>s.duration || (i>0 && v.at<=keys[i-1].at)))
          throw new Error('Keyframes need increasing times inside the segment.');
      }
    }
  }
  for(const segment of p.segments){
    const ids=new Set(segment.tracks.map(t=>t.id));
    for(const t of segment.tracks){
      if(t.modulation===undefined)continue;
      if(!Array.isArray(t.modulation) || t.modulation.some(r=>{
        if(!r || !Object.hasOwn(t.params,r.parameter) || !Number.isFinite(r.amount) || !r.source || typeof r.source!=='object' || Object.keys(r.source).length!==1)return true;
        return 'layer' in r.source?!ids.has(r.source.layer):!bioSources.includes(r.source.signal);
      }))throw new Error('Invalid modulation route: choose a source in this segment and a registered parameter.');
    }
  }
  if (p.sequence.some(id=>!ids.has(id))) throw new Error('Sequence references an unknown segment.');
  for (const {branch:b,duration} of p.segments) if (b && (!['bpm','coherence','sqi'].includes(b.signal) || !Number.isFinite(b.above) || !Number.isFinite(b.after) || b.after<0 || b.after>duration || !p.sequence.includes(b.target)))
    throw new Error('Invalid conditional transition or destination.');
  return p;
}
