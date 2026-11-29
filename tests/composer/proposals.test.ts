import {describe,expect,it} from 'vitest';
import {bankProposal,generatedSource,readProposal} from '../../src/composer/proposals';
import {example,parseProtocol} from '../../src/composer/protocol';

describe('review drafts',()=>{
  it('routes a bank frequency into each v1 destination and retains its provenance',()=>{
    for(const dest of ['visual','carrier','binaural'] as const){
      const p=bankProposal('Slow pacing',.03,dest);
      const layer=parseProtocol(JSON.stringify(p)).segments[0].tracks[0];
      expect(layer.params[dest==='visual'?'rate':dest]).toBe(.03);
      expect(layer.kind).toBe(dest==='visual'?'visual':'audio');
      expect(layer.sources[0].reference).toBe('Slow pacing');
    }
    expect(()=>bankProposal('Slow pacing',999,'visual')).toThrow(/Unknown frequency/);
  });
  it('accepts a verified v1 reply with provenance and rejects invented metadata and parameters',()=>{
    const p=example();
    expect(readProposal(JSON.stringify(p)).sources).toContainEqual(generatedSource);
    p.segments[0].tracks[0].params.unknown=7;
    expect(()=>readProposal(JSON.stringify(p))).toThrow(/track parameter/);
    delete p.segments[0].tracks[0].params.unknown;
    p.sources=[{...p.sources[0],url:'https://example.invalid'}];
    expect(()=>readProposal(JSON.stringify(p))).toThrow(/Unrecognized source/);
  });
});
