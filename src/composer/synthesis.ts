import { parameters, type BioSource, type ModRoute, type Protocol, type Segment, type Signal, type Track } from './protocol';
import type { SpectraEncoder } from './spectra';

const tau=2*Math.PI;
const wrap=(x:number)=>x-Math.floor(x);
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
export function waveform(shape:Track['shape'], phase:number) {
  const x=wrap(phase);
  switch(shape) {
    case 'sine':return Math.sin(tau*x);
    case 'triangle':return 1-4*Math.abs(x-.5);
    case 'pulse':return x<.5?1:-1;
    case 'saw':return 2*x-1;
  }
}
export class Layer {
  routes:{route:ModRoute; oscillator?:Layer}[]=[];
  routedBase:Record<string,number>={};
  modulationValue=0;
  p:Record<string,number>={};
  phase:number;
  speed=0;
  tones=[0,0,0,0];
  rightOffset=0;
  totalCycles=0;
  offset:number;
  history:Float32Array[];
  cursor=0;
  color:number[];
  constructor(readonly track:Track,rate=48000) {
    this.phase=track.params.phase/360;
    this.offset=this.phase;
    this.history=track.kind==='audio'?[new Float32Array(Math.ceil(rate*.002)+2),new Float32Array(Math.ceil(rate*.002)+2)]:[];
    this.color=[1,3,5].map(i=>parseInt(track.color.slice(i,i+2),16)/255);
  }
}
type Metrics=Partial<Record<BioSource,number|null>>;
export function network(layers:Layer[],time:number,signals:Metrics={},refresh=true) {
  let x=0,y=0;
  for (const l of layers) {
    x+=Math.cos(tau*l.phase);y+=Math.sin(tau*l.phase);
    l.modulationValue=waveform(l.track.shape,l.phase);
  }
  const n=layers.length || 1;
  for (const [i,l] of layers.entries()) {
    const p=l.p;
    if(refresh){
      parameters(l.track,time,p);
      for(const {route} of l.routes)l.routedBase[route.parameter]=p[route.parameter];
    }else{
      for(const {route} of l.routes)p[route.parameter]=l.routedBase[route.parameter];
    }
    for(const {route,oscillator} of l.routes){
      const value=oscillator?.modulationValue??('signal' in route.source?signals[route.source.signal]:null);
      if(value!=null)p[route.parameter]+=value*route.amount;
    }
    l.phase=wrap(l.phase+p.phase/360-l.offset);l.offset=p.phase/360;
    const angle=tau*(l.phase+p.lag/360);
    const pull=(y*Math.cos(angle)-x*Math.sin(angle))/n;
    l.speed=p.rate+p.coupling*pull/tau+p.evolution*Math.sin(time*.19+i*2.4);
  }
  return Math.hypot(x,y)/n;
}
export interface VisualFrame {id:string;phase:number;speed:number;gain:number;depth:number;scale:number;movement:number;rotation:number}
export interface RenderFrame {index:number;seconds:number;time:number;order:number;visuals:VisualFrame[];peak:number;outOfBand:boolean}
export class ScorePlayer {
  index=0;
  seconds=0;
  layers:Layer[]=[];
  segment:Segment;
  order=0;
  peak=0;
  outOfBand=false;
  rendered=0;
  transitions:{ms:number;index:number;segment:string|null}[]=[];
  lights=new Float64Array(6);
  private oscillatorRouting=false;
  signals:Record<Signal,number|null>&Metrics={bpm:null,coherence:null,sqi:null};
  private noiseState=127735;
  constructor(readonly score:Protocol, readonly sampleRate:number) {
    this.segment=score.segments[0];
    this.enter(0);
  }
  private enter(index:number) {
    this.index=index; this.seconds=0;
    this.segment=this.score.segments.find(s=>s.id===this.score.sequence[index])!;
    this.layers=this.segment.tracks.map(t=>new Layer(t,this.sampleRate));
    this.oscillatorRouting=false;
    const byId=new Map(this.layers.map(l=>[l.track.id,l]));
    for(const l of this.layers){
      l.routes=(l.track.modulation??[]).map(route=>({route,oscillator:'layer' in route.source?byId.get(route.source.layer):undefined}));
      if(l.routes.some(r=>r.oscillator))this.oscillatorRouting=true;
    }
    this.transitions.push({ms:this.rendered*1000/this.sampleRate,index,segment:this.segment.id});
  }
  snapshot(time:number):RenderFrame {
    return {time,index:this.index,seconds:this.seconds,order:this.order,peak:this.peak,outOfBand:this.outOfBand,
      visuals:this.layers.filter(l=>l.track.kind==='visual').map(({track:t,p,phase,speed})=>({
        id:t.id,phase,speed,gain:p.gain,depth:p.depth,scale:p.scale,movement:p.movement,rotation:p.rotation}))};
  }
  render(left:Float32Array,right:Float32Array,master:number,encoder?:SpectraEncoder) {
    const dt=1/this.sampleRate;
    let start=0;
    while(start<left.length && this.index>=0) {
      const branch=this.segment.branch;
      const metric=branch && this.signals[branch.signal];
      const jump=branch && this.seconds>=branch.after && metric!=null && metric>=branch.above;
      if (this.seconds>=this.segment.duration-1e-10 || jump) {
        const next=jump?this.score.sequence.indexOf(branch.target):this.index+1;
        if(next>=this.score.sequence.length) {
          this.index=-1;this.layers=[];this.lights.fill(0);
          this.transitions.push({ms:this.rendered*1000/this.sampleRate,index:-1,segment:null});break;
        }
        this.enter(next);
      }
      const count=Math.min(left.length-start, Math.max(1,Math.ceil((this.segment.duration-this.seconds)*this.sampleRate-1e-8)));
      this.order=network(this.layers,this.seconds,this.signals);
      for(let i=start;i<start+count;i++) {
        if(i>start && this.oscillatorRouting)this.order=network(this.layers,this.seconds,this.signals,false);
        this.lights.fill(0);
        let a=0,b=0;
        for(const l of this.layers) {
          const p=l.p;
          const mod=waveform(l.track.shape,l.phase);
          const depth=clamp(p.depth);
          const env=1-depth+depth*(1+mod)*.5;
          if(l.track.kind==='visual') {
            // A display-qualified layer belongs to the measured screen, not an unmeasured LED decoder.
            for(let c=0;!l.track.minDisplayHz && c<6;c++) if(l.track.eye==='both' || (c<3?'left':'right')===l.track.eye)
              this.lights[c]=clamp(this.lights[c]+env*p.gain*l.color[c%3]);
          } else {
            const rightMod=waveform(l.track.shape,l.phase+l.rightOffset+p.rightPhase/360);
            const pitch=p.carrier+p.chirp*this.seconds;
            const packet=Math.max(0,Math.round(p.packetPulses));
            const on=!packet || Math.floor(l.totalCycles)%(packet+Math.max(0,Math.round(p.packetRest)))<packet;
            const pan=Math.max(-1,Math.min(1,p.pan+Math.sin(tau*(this.seconds*p.orbit))*Number(p.orbit!==0)));
            this.noiseState^=this.noiseState<<13; this.noiseState^=this.noiseState>>>17; this.noiseState^=this.noiseState<<5;
            const noise=this.noiseState/2147483648;
            for(let ch=0;ch<2;ch++) {
              const base=pitch+ch*p.binaural+p.fm*(ch?rightMod:mod);
              let tone=0;
              const spacing=l.track.box?2*p.binaural:p.monaural;
              const voices=spacing===0?1:2;
              for(let j=0;j<voices;j++) {
                const hz=base+j*spacing, k=2*ch+j;
                if(Math.abs(hz)<this.sampleRate/2) tone+=Math.sin(tau*(l.tones[k]+(ch?(p.carrierPhaseR??0)/360:0)))/voices;
                else this.outOfBand=true;
                l.tones[k]=wrap(l.tones[k]+hz*dt);
              }
              const history=l.history[ch];
              const raw=(tone*(1-clamp(p.noise))+noise*clamp(p.noise))*p.gain*Number(on);
              history[l.cursor]=raw;
              const delay=Math.min(history.length-2,Math.max(0,p.itd)*.000001*this.sampleRate*Math.max(0,ch?-pan:pan));
              const whole=Math.floor(delay),idx=(l.cursor-whole+history.length)%history.length;
              const signal=(history[idx]+(delay-whole)*(history[(idx-1+history.length)%history.length]-history[idx]))/Math.max(1,p.distance);
              if(ch) b+=signal*(1-depth+depth*(1+rightMod)*.5)*Math.sqrt((1+pan)/2);
              else a+=signal*env*Math.sqrt((1-pan)/2);
            }
            l.rightOffset=wrap(l.rightOffset+p.rightRateOffset*dt);
            l.cursor=(l.cursor+1)%l.history[0].length;
          }
          l.phase=wrap(l.phase+l.speed*dt);
          l.totalCycles+=Math.abs(l.speed)*dt;
        }
        left[i]+=a*master; right[i]+=b*master;
        encoder?.write(left,right,i,this.lights);
        this.peak=Math.max(this.peak,Math.abs(left[i]),Math.abs(right[i]));
        this.seconds+=dt;
      }
      start+=count;
      this.rendered+=count;
    }
  }
}
