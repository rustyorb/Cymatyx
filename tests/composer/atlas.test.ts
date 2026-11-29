import {it,expect} from 'vitest';
import {atlas,findingSource,findResearch} from '../../src/research/catalog';
it('preserves distinct dossier identities and attributable findings',()=>{
  expect(new Set(atlas.map(r=>r.id)).size).toBe(atlas.length);
  expect(new Set(atlas.map(r=>r.document)).size).toBeGreaterThan(3);
  for(const r of atlas){expect(r.sources.length).toBeGreaterThan(0);expect(r.claim).toBeTruthy();expect(findingSource(r).reference).toContain(r.id);}
  expect(findResearch('stochastic noise').some(r=>r.id==='noise-null')).toBe(true);
});
