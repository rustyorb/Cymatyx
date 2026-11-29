import {it,expect,vi} from 'vitest';
import {instrumentConversation} from '../../src/voice/instrumentTools';
import {useProposal} from '../../src/composer/proposals';
import {useComposition} from '../../src/composer/state';
import {useShelf} from '../../src/composer/library';
import {example} from '../../src/composer/protocol';
import {db} from '../../src/session/db';
const cfg={baseUrl:'',model:'test'};
const call=(tool:string,args={})=>JSON.stringify({tool,args});

it('retrieves evidence and repairs invalid provider protocols before staging',async()=>{
  const p=example(),request=vi.fn().mockResolvedValueOnce(call('search_atlas',{query:'noise'}))
    .mockResolvedValueOnce(call('propose_protocol',{protocol:{version:5}})).mockResolvedValueOnce(call('propose_protocol',{protocol:p}));
  await instrumentConversation(cfg,[],'Draft a noise study',()=>true,request);
  const exchange=JSON.stringify(request.mock.calls.at(-1)![1]);
  expect(exchange).toContain('noise-null');expect(exchange).toContain('Expected a version 1');
  expect(JSON.parse(useProposal.getState().text).name).toBe(p.name);
  expect(useComposition.getState().armed).toBe(false);
});
it('saves a requested named copy and recalls it without changing transport',async()=>{
  const request=vi.fn().mockResolvedValueOnce(call('save_composition',{key:'library:Pulse Engraver',name:'My pulse'})).mockResolvedValueOnce(call('stage_score',{key:'saved:My pulse'}));
  await instrumentConversation(cfg,[],'Save Pulse Engraver as My pulse',()=>true,request);
  expect(useShelf.getState().entries['My pulse'].name).toBe('My pulse');
  await instrumentConversation(cfg,[],'Recall My pulse',()=>true,request);
  expect(JSON.parse(useProposal.getState().text).name).toBe('My pulse');
});
it('reads recorded session statistics from IndexedDB',async()=>{
  const id=await db.sessions.add({goal:'FOCUS',startedAt:12,duration:90,samples:12,avgBpm:72,avgHrv:null,peakCoherence:null,rsaBaseline:null,series:[]});
  await instrumentConversation(cfg,[],'Name my session Archive One',()=>true,vi.fn().mockResolvedValue(call('save_session',{id,name:'Archive One'})));
  expect((await db.sessions.get(id))?.name).toBe('Archive One');
  const request=vi.fn().mockResolvedValueOnce(call('read_session',{id})).mockResolvedValueOnce('Your recorded average was 72 BPM.');
  expect(await instrumentConversation(cfg,[],'What was my average?',()=>true,request)).toContain('72');
  expect(JSON.stringify(request.mock.calls.at(-1)![1])).toContain('avgBpm');
  await instrumentConversation(cfg,[],'Recall Archive One',()=>true,vi.fn().mockResolvedValue(call('recall_session',{id})));
  expect(location.hash).toBe('#experiments');
});
it('discards stale responses before they can write',async()=>{
  const before=useProposal.getState();
  await expect(instrumentConversation(cfg,[],'Recall A',()=>false,vi.fn().mockResolvedValue(call('stage_score',{key:'A'})))).rejects.toThrow('Session changed');
  expect(useProposal.getState()).toBe(before);
});
