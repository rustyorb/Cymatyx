import {describe,it,expect} from 'vitest';
import {example,track} from '../../src/composer/protocol';
import {ScorePlayer} from '../../src/composer/synthesis';
import {SpectraDecoder} from '../../src/composer/spectra';
import {prepareRun,useComposition,useScores,displayClock,presentedFrame} from '../../src/composer/state';

function render(params:Record<string,number>,n=4000){
  const p=example(),v=track('audio','voice');
  Object.assign(v.params,{gain:1,depth:0,rate:1,carrier:100,binaural:0},params);
  p.segments[0].tracks=[v];
  const player=new ScorePlayer(p,4000),l=new Float32Array(n),r=new Float32Array(n);
  for(let i=0;i<n;i+=128)player.render(l.subarray(i,i+128),r.subarray(i,i+128),1);
  return {l,r};
}
const energy=(a:Float32Array)=>a.reduce((v,s)=>v+s*s,0)/a.length;
describe('composable audio primitives',()=>{
  it('uses independent AM phases in the left and right channels',()=>{
    const {l,r}=render({depth:1,rightPhase:180});
    expect(energy(l.slice(900,1100))).toBeGreaterThan(energy(r.slice(900,1100))*100);
  });
  it('gates packets and applies a fractional far-ear delay',()=>{
    const {l}=render({packetPulses:1,packetRest:1,rate:4});
    expect(energy(l.slice(100,900))).toBeGreaterThan(.1);
    expect(energy(l.slice(1100,1900))).toBe(0);
    const dry=render({pan:.5}),wet=render({pan:.5,itd:625});
    // 625 µs × half-pan × 4 kHz = 1.25 samples at the far ear.
    expect(wet.l[100]).toBeCloseTo(.75*dry.l[99]+.25*dry.l[98],6);
    expect(wet.r[100]).toBeCloseTo(dry.r[100],6);
  });
  it('increases instantaneous pitch during a chirp and separates noise from tone',()=>{
    const {l}=render({chirp:200,fm:8,depth:.1});
    const crossings=(a:Float32Array)=>a.reduce((n,v,i)=>n+Number(i>0 && a[i-1]<0 && v>=0),0);
    expect(crossings(l.slice(2000))).toBeGreaterThan(crossings(l.slice(0,2000))+30);
    expect(crossings(render({noise:1}).l)).toBeGreaterThan(500);
  });
  it('recovers an independently generated attenuated RGB fixture and rejects a continuous false reference',()=>{
    const sr=48000,decoder=new SpectraDecoder(sr),rgb=[.1,.4,.7,.2,.3,.6],level=10**(-24/20)*.5;
    for(let i=0;i<sr;i++){
      const t=i/sr;
      const side=(ch:number)=>{
        const ref=((10*t+ch*.5)%1<.125?1:0)*.25*Math.sin(2*Math.PI*18200*t);
        return level*([18700,19200,19700].reduce((a,f,c)=>a+rgb[ch*3+c]*Math.sin(2*Math.PI*f*t),ref));
      };
      decoder.push(side(0),side(1));
    }
    expect(decoder.locked).toBe(true);rgb.forEach((v,i)=>expect(decoder.levels[i]).toBeCloseTo(v,2));
    for(let i=0;i<sr/2;i++){const s=.03*Math.sin(2*Math.PI*18200*i/sr);decoder.push(s,s);}
    expect(decoder.locked).toBe(false);
  });
});
it('snapshots the assigned score with baseline and leaves both editable arms intact',()=>{
  const s=useScores.getState(),c=useComposition.getState();
  try{
    useComposition.setState({armed:true});useScores.setState({randomize:true,baseline:3});
    const a=prepareRun(()=>.2)!,b=prepareRun(()=>.8)!;
    expect([a.arm,b.arm]).toEqual(['A','B']);
    expect(a.protocol.segments[0].duration).toBe(3);
    expect(a.protocol.sequence.length).toBe(s.A.sequence.length+1);
    a.protocol.segments[1].tracks.length=0;expect(s.A.segments[0].tracks.length).toBeGreaterThan(0);
  }finally{useScores.setState(s);useComposition.setState(c);}
});
it('chooses the snapshot at the estimated presentation time across a segment boundary',()=>{
  const player=new ScorePlayer(example(),48000);
  const a=player.snapshot(1),b={...a,time:1.02,index:1};
  displayClock.frames=[a,b];
  expect(presentedFrame(.99)).toBeNull();
  expect(presentedFrame(1.015)?.index).toBe(0);
  expect(presentedFrame(1.021)?.index).toBe(1);
  displayClock.frames=[];
});
