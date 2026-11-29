import {describe,it,expect} from 'vitest';
import {example,parseProtocol,automated,track} from '../../src/composer/protocol';
import {Layer,network,ScorePlayer} from '../../src/composer/synthesis';
import {SpectraEncoder,SpectraDecoder} from '../../src/composer/spectra';
import {Recorder,recordLight,summary,biometricCSV} from '../../src/composer/experiment';
import {displayClock} from '../../src/composer/state';
import {HeartbeatEngine} from '../../src/engine/engine';

describe('multitrack audio clock',()=>{
  it('preserves research and catalog metadata across JSON import/export',()=>{
    const p=example();p.segments[0].tracks[0].frequencyIds={carrier:'catalog:carrier-220'};
    expect(parseProtocol(JSON.stringify(p))).toEqual(p);
    p.sequence[0]='gone';expect(()=>parseProtocol(JSON.stringify(p))).toThrow('unknown segment');
  });
  it('interpolates from the initial value and holds the final key',()=>{
    const keys=[{at:2,value:4},{at:4,value:2}];
    expect([1,3,5].map(t=>automated(0,keys,t))).toEqual([2,3,2]);
  });
  it('places all four HBX carriers in the intended ears',()=>{
    const p=example(),sr=8000,t=p.segments[0].tracks[0];
    p.segments[0].tracks=[t];Object.assign(t.params,{carrier:200,binaural:6,gain:1});
    const player=new ScorePlayer(p,sr),l=new Float32Array(sr),r=new Float32Array(sr);
    player.render(l,r,1);
    function amplitude(data:Float32Array,hz:number) {
      let x=0,y=0;
      for(let i=0;i<sr;i++){x+=data[i]*Math.sin(2*Math.PI*hz*i/sr);y+=data[i]*Math.cos(2*Math.PI*hz*i/sr);}
      return 2*Math.hypot(x,y)/sr;
    }
    for(const hz of [200,212]){expect(amplitude(l,hz)).toBeCloseTo(.35355,4);expect(amplitude(r,hz)).toBeLessThan(1e-5);}
    for(const hz of [206,218]){expect(amplitude(r,hz)).toBeCloseTo(.35355,4);expect(amplitude(l,hz)).toBeLessThan(1e-5);}
  });
  it('omits carriers above Nyquist and reports the constraint',()=>{
    const p=example();p.segments[0].tracks[0].params.carrier=30000;
    const player=new ScorePlayer(p,44100),l=new Float32Array(128);
    player.render(l,new Float32Array(128),1);
    expect(l.every(n=>n===0)).toBe(true);expect(player.outOfBand).toBe(true);
  });
  it('synchronizes near-frequency oscillators and preserves free-running independent rates',()=>{
    const a=track('audio','a'),b=track('visual','b');b.params.rate=1.12;b.params.phase=150;
    const ls=[new Layer(a),new Layer(b)];
    network(ls,0);expect(ls.map(l=>l.speed)).toEqual([1,1.12]);
    a.params.coupling=b.params.coupling=5;
    for(let i=0;i<5000;i++){network(ls,i*.002);ls.forEach(l=>l.phase+=l.speed*.002);}
    expect(network(ls,10)).toBeGreaterThan(.99);expect(ls[0].speed).toBeCloseTo(ls[1].speed,4);
  });
  it('schedules repeated segments at sample boundaries inside a single quantum',()=>{
    const p=example();p.segments[0].duration=.005;p.sequence.push('opening');
    const player=new ScorePlayer(p,8000);player.render(new Float32Array(128),new Float32Array(128),1);
    expect(player.transitions.map(e=>[e.ms,e.index])).toEqual([[0,0],[5,1],[10,-1]]);
  });
  it('branches on a qualifying measured signal',()=>{
    const p=example();p.segments.push({...p.segments[0],id:'reward'});p.sequence.push('reward');
    p.segments[0].branch={signal:'coherence',above:70,after:0,target:'reward'};
    const player=new ScorePlayer(p,48000),a=new Float32Array(128),b=new Float32Array(128);
    player.render(a,b,1);expect(player.index).toBe(0);
    player.signals.coherence=75;player.render(a,b,1);expect(player.index).toBe(1);
  });
});
describe('stereo RGB transport',()=>{
  it.each([44100,48000])('recovers independent RGB and alternating reference at %i Hz',sr=>{
    const enc=new SpectraEncoder(sr),dec=new SpectraDecoder(sr),left=new Float32Array(sr),right=new Float32Array(sr);
    const rgb=[.08,.3,.9,.7,.12,.5];let refL=0,refR=0;
    for(let i=0;i<sr;i++){
      left[i]=right[i]=.15*Math.sin(2*Math.PI*800*i/sr);
      enc.write(left,right,i,rgb);
      if(dec.push(left[i],right[i])){
        if(dec.reference[0]>.15 && dec.reference[1]<.02)refL++;
        if(dec.reference[1]>.15 && dec.reference[0]<.02)refR++;
      }
    }
    expect(refL).toBeGreaterThan(5);expect(refR).toBeGreaterThan(5);
    rgb.forEach((v,i)=>expect(dec.levels[i]).toBeCloseTo(v,2));
  });
  it('does not alias unavailable hardware carriers into audible frequencies',()=>{
    const enc=new SpectraEncoder(32000),a=new Float32Array(10),b=new Float32Array(10);
    for(let i=0;i<10;i++)enc.write(a,b,i,[1,1,1,1,1,1]);
    expect(a.every(v=>v===0)&&b.every(v=>v===0)).toBe(true);
  });
});
it('detects screen-correlated optical acquisition without changing the pulse estimate',()=>{
  const p=example(),engine=new HeartbeatEngine();
  const rec=new Recorder({protocol:p,arm:'A',randomized:false,baseline:0,start:0},48000,.01);
  for(let i=0;i<220;i++){
    const t=i*1000/30,light=.5+.4*Math.sin(i*2*Math.PI*1.2/30);
    recordLight(t,light);
    const rgb={r:95+light*18,g:120+light*22,b:80+light*14};
    const sample={t,rois:{forehead:rgb,cheekL:rgb,cheekR:rgb}};
    rec.camera(sample);rec.frame(engine.process(sample,'green'));
    if(i%8===0)rec.log(t,'tracking',{time:t/1000,index:0,seconds:t/1000,visuals:[],peak:.5,outOfBand:false,order:1});
  }
  const last=rec.data.samples.at(-1)!;
  expect(last.screenCorrelation).toBeGreaterThan(.99);expect(last.bpm).toBeCloseTo(72,0);
  expect(summary(rec.data).baselineBpm).toBeNull();
  expect(biometricCSV(rec.data)).toContain('screenCorrelation');
  rec.log(9000,'lost',null);expect(rec.data.samples.at(-1)!.bpm).toBeNull();
  displayClock.renderedAt=-Infinity;
});
