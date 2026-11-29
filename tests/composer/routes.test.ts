import {describe,expect,it} from 'vitest';
import {compositions,saveScore,useShelf} from '../../src/composer/library';
import {parseProtocol} from '../../src/composer/protocol';
import {ScorePlayer} from '../../src/composer/synthesis';

describe('authored scores',()=>{
  it('renders every authored segment with finite stereo output',()=>{
    for(const {protocol} of compositions){
      for(const s of protocol.segments){
        const p=new ScorePlayer({...protocol,sequence:[s.id]},48000);
        const l=new Float32Array(512),r=new Float32Array(512);
        p.render(l,r,1);expect([...l,...r].every(Number.isFinite)).toBe(true);
        expect(l.some(x=>Math.abs(x)>0)).toBe(true);
      }
    }
  });
  it('routes a fresh optical pulse and returns to the automated base when missing',()=>{
    const p=new ScorePlayer(compositions.find(c=>c.name==='Pulse Engraver')!.protocol,48000);
    const render=()=>p.render(new Float32Array(128),new Float32Array(128),1);
    p.signals.pulse=.5;render();expect(p.layers[0].p.carrier).toBe(268);expect(p.layers[1].p.scale).toBeCloseTo(5.7);
    p.signals.pulse=null;render();expect(p.layers[0].p.carrier).toBe(260);
  });
  it('routes the oscillator within each worklet block independent of track ordering',()=>{
    const score=structuredClone(compositions.find(c=>c.name==='Nested Index')!.protocol);
    function sample(){const p=new ScorePlayer(score,1000);p.render(new Float32Array(51),new Float32Array(51),1);return p.layers.find(l=>l.track.id==='fast')!.p.gain;}
    expect(sample()).toBeCloseTo(.30);score.segments[0].tracks.reverse();expect(sample()).toBeCloseTo(.30);
    score.segments[0].tracks.pop();expect(()=>parseProtocol(JSON.stringify(score))).toThrow(/route/);
  });
  it('saves independent editable copies under a chosen name',()=>{
    const p=compositions[0].protocol;saveScore('my edit',p);
    expect(useShelf.getState().entries['my edit'].segments).not.toBe(p.segments);
  });
});
