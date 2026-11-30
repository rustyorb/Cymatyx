import {create} from 'zustand';
import type {BioFrame,RoiSample} from '../engine/types';
import {masked,displayClock,useComposition,type Run} from './state';
import {bus} from '../bus/store';
import type {RenderFrame} from './synthesis';

export const useNotebookRequest=create(()=>({id:0,sequence:0}));
export function openRecordedSession(id:number){
  useNotebookRequest.setState(s=>({id,sequence:s.sequence+1}));
  location.hash='experiments';
}

const lightHistory:{t:number;value:number}[]=[];
export function recordLight(t:number,value:number) {
  lightHistory.push({t,value});
  while(lightHistory.length && lightHistory[0].t<t-2500) lightHistory.shift();
  displayClock.renderedAt=t;displayClock.light=value;
}
export function correlation(pairs:readonly (readonly [number,number])[]) {
  if(pairs.length<20) return null;
  let x=0,y=0,xx=0,yy=0,xy=0;
  for(const [a,b] of pairs){x+=a;y+=b;xx+=a*a;yy+=b*b;xy+=a*b;}
  const n=pairs.length,den=Math.sqrt(Math.max(0,xx-x*x/n)*Math.max(0,yy-y*y/n));
  return den>1e-7?Math.max(-1,Math.min(1,(xy-x*y/n)/den)):null;
}
export interface Observation {
  ms:number;index:number|null;segment:string|null;bpm:number|null;rmssd:number|null;coherence:number|null;
  sqi:number|null;camera:string;screenCorrelation:number|null;cameraFps:number|null;frameMs:number|null;
  order:number|null;peak:number|null;outOfBand:boolean;snapshotAgeMs:number|null;
  visualAliasing:boolean|null;
  confidence:number|null;method:string|null;beatHz:number|null;carrierHz:number|null;spectra:boolean;
}
export interface Experiment {
  run:Run; samples:Observation[]; events:{ms:number;index:number;segment:string|null}[];
  notes:string;rating:number|null;sampleRate:number; outputLatency:number|null;
}
export class Recorder {
  data:Experiment;
  private pairs:{t:number;v:[number,number]}[]=[];
  private last:BioFrame|null=null;
  constructor(run:Run,rate:number,latency:number|null) {
    lightHistory.length=0;
    this.data={run,samples:[],events:[],notes:'',rating:null,sampleRate:rate,outputLatency:latency};
  }
  frame(frame:BioFrame) {this.last=frame;}
  camera(sample:RoiSample) {
    const shown=lightHistory.findLast(f=>f.t<=sample.t);
    if(!shown || sample.t-shown.t>100) return;
    const {r,g,b}=sample.rois.forehead;
    this.pairs.push({t:sample.t,v:[shown.value,(r+g+b)/3]});
    while(this.pairs.length && this.pairs[0].t<sample.t-5000) this.pairs.shift();
  }
  log(now:number,camera:string,render:RenderFrame|null) {
    const ms=Math.max(0,now-this.data.run.start);
    const f=camera==='tracking' && this.last && now-this.last.t<1500?this.last:null;
    const index=render?.index??null;
    const segment=index===null?null:this.data.run.protocol.sequence[index]??null;
    this.data.events.push(...displayClock.transitions.splice(0));
    const shown=now-displayClock.renderedAt<150;
    const signals=bus.getState().signals;
    this.data.samples.push({ms,index,segment,bpm:f?.bpm??null,rmssd:f?.hrv??null,coherence:f?.coherence??null,
      sqi:f?.sqi??null,camera,cameraFps:f?.fps??null,frameMs:shown?displayClock.refreshMs:null,
      screenCorrelation:shown && f?correlation(this.pairs.filter(p=>now-p.t<=5000).map(p=>p.v)):null,
      order:render?.order??null,peak:render?.peak??null,outOfBand:render?.outOfBand??false,
      snapshotAgeMs:render?(displayClock.contextTime()-render.time)*1000:null,
      visualAliasing:shown && render && displayClock.refreshMs>0?render.visuals.some(v=>Math.abs(v.speed)>500/displayClock.refreshMs):null,
      confidence:f?.confidence??null,method:f?.method??null,beatHz:signals.beat_hz,carrierHz:signals.carrier_hz,spectra:useComposition.getState().spectra});
  }
}
export function summary(e:Experiment) {
  const average=(arr:(number|null)[])=>{const v=arr.filter((n):n is number=>n!==null);return v.length?v.reduce((s,n)=>s+n,0)/v.length:null;};
  const baseline=e.samples.filter(s=>e.run.baseline>0 && s.index===0);
  const active=e.samples.filter(s=>s.index!==null && s.index>=(e.run.baseline>0?1:0));
  const pre=average(baseline.map(s=>s.bpm)),post=average(active.map(s=>s.bpm));
  return {baselineBpm:pre,activeBpm:post,delta:pre!==null && post!==null?post-pre:null,sqi:average(active.map(s=>s.sqi)),
    coverage:active.length?active.filter(s=>s.bpm!==null).length/active.length:null,
    correlation:average(active.map(s=>s.screenCorrelation===null?null:Math.abs(s.screenCorrelation)))};
}
export function biometricCSV(e:Experiment) {
  const keys:(keyof Observation)[]=['ms','index','segment','bpm','rmssd','coherence','sqi','confidence','method','camera','screenCorrelation','cameraFps','frameMs','order','peak','outOfBand','snapshotAgeMs','visualAliasing','beatHz','carrierHz','spectra'];
  const cell=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';
  return [keys.join(','),...e.samples.map(row=>keys.map(k=>cell(k==='segment' && masked(e.run) && row.index!==null?'Position '+(row.index+1):row[k])).join(','))].join('\r\n');
}
