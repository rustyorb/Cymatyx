import { describe, expect, it } from 'vitest';
import { DelayBudget, transfer } from '../../src/session/resonance';
import { driftHz, CARRIER, ENCODE_LEVEL, StereoDecoder } from '../../src/synth/modulation';
import { lgiTrace } from '../../src/engine/candidates';

describe('experimental session signals', () => {
  it('recovers gain and signed phase relative to a sinusoidal cue', () => {
    const hz = 0.1;
    const points = [];
    for (let t = 0; t <= 42000;) {
      const rr = 60000 / (75 + 6*Math.sin(t/1000*2*Math.PI*hz - Math.PI/3));
      points.push({t,rr}); t += rr;
    }
    const result = transfer(hz,0,points)!;
    expect(result.phase).toBeCloseTo(-60,0);
    expect(result.amplitude).toBeGreaterThan(5.7);
    expect(result.fit).toBeGreaterThan(.98);
    expect(transfer(hz,0,points.filter(p => p.t < 15000 || p.t > 25000))).toBeNull();
  });
  it('pairs readings across the selected delay and clears interrupted observations', () => {
    const delay = new DelayBudget();
    expect(delay.evaluate(0,15000,70,40)).toBeNull();
    expect(delay.evaluate(14999,15000,75,60)).toBeNull();
    expect(delay.evaluate(15000,15000,74,62)).toEqual({delay:15000,bpmDelta:4,coherenceDelta:22});
    delay.evaluate(16000,15000,null,null);
    expect(delay.evaluate(30000,15000,70,40)).toBeNull();
  });
  it('keeps multiscale drift inside the requested rails', () => {
    const hz = Array.from({length:500}, (_,i) => driftHz(i/4,4,8));
    expect(Math.min(...hz)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...hz)).toBeLessThanOrEqual(8);
    expect(Math.max(...hz)-Math.min(...hz)).toBeGreaterThan(1);
  });
  it('decodes unequal stereo carrier levels in the presence of program audio', () => {
    const dsp = new StereoDecoder(48000);
    for(let i=0;i<4800;i++) {
      const carrier = ENCODE_LEVEL*Math.sin(2*Math.PI*CARRIER*i/48000);
      const music = .2*Math.sin(2*Math.PI*400*i/48000);
      dsp.push(music+.8*carrier,music+.2*carrier);
    }
    expect(dsp.level[0]).toBeCloseTo(.8,4);
    expect(dsp.level[1]).toBeCloseTo(.2,4);
  });
  it('removes common lighting changes in LGI', () => {
    const residual = lgiTrace(Array.from({length:40}, (_,i) => [2*i,3*i,i]));
    expect(Math.max(...residual.map(Math.abs))).toBeLessThan(1e-9);
  });
});
