import {it,expect} from 'vitest';
import {atlas,findingSource,findResearch,reportedHz} from '../../src/research/catalog';
it('preserves distinct dossier identities and attributable findings',()=>{
  expect(new Set(atlas.map(r=>r.id)).size).toBe(atlas.length);
  expect(new Set(atlas.map(r=>r.document)).size).toBeGreaterThan(3);
  for(const r of atlas){expect(r.sources.length).toBeGreaterThan(0);expect(r.claim).toBeTruthy();expect(findingSource(r).reference).toContain(r.id);}
  expect(findResearch('stochastic noise').some(r=>r.id==='noise-null')).toBe(true);
});
it('retains both reported endpoints and converts kHz without converting milliseconds to pitch',()=>{
  const r=atlas[0];
  expect(reportedHz({...r,parameters:['0.5–0.04 Hz','18.2 kHz','0.5 ms']})).toEqual([.5,.04,18200]);
  expect(findResearch('pulse-3')[0].id).toBe('pulse-3');
});
