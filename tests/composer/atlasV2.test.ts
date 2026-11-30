import {it,expect,beforeEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {originalRows,originalTemplates,exportResearch,importResearch,useResearchAdditions} from '../../src/research/exchange';
import {currentAtlas,findResearch,reportedHz} from '../../src/research/catalog';
import {clinicalRecord,templateRefs,quantities,templateQuantities} from '../../src/research/quantities';
import {implementTemplate,templateSource} from '../../src/composer/atlasTemplates';
import {parseProtocol,automated} from '../../src/composer/protocol';
import {ScorePlayer} from '../../src/composer/synthesis';
import {readProposal} from '../../src/composer/proposals';
import {prepareRun,masked,runLabel,useScores,useComposition} from '../../src/composer/state';
import {authorSchema} from '../../src/voice/instrumentTools';

const tmpl=(id:string)=>originalTemplates.find(t=>t.id===id)!;
const score=(id:string,n=0)=>implementTemplate(tmpl(id)).scores[n];
beforeEach(()=>useResearchAdditions.setState({rows:[],templates:[],legacy:[]},true));
it('preserves the two exact supplied files and validates inventory including nested references',()=>{
  for(const [name,hash] of [['atlas','bf421aa62d86dd3f2c093c03aa1a698c582e36dea0050e61d2d900d43f42d43b'],['compositions','7a8c68aaa4e1d99b63009697ce89b8dd3d843fc6516bc2ceaf6a5cc89c91ac96']]){
    expect(createHash('sha256').update(readFileSync('src/research/assets/v2/'+name+'.json')).digest('hex')).toBe(hash);
  }
  expect(new Set(originalRows.map(r=>r.id)).size).toBe(219);expect(currentAtlas()).toHaveLength(348);
  expect(new Set(originalTemplates.map(t=>t.id)).size).toBe(30);
  const refs=originalTemplates.flatMap(templateRefs);expect(refs).toHaveLength(57);
  refs.forEach(id=>expect(findResearch(id)[0].id).toBe(id));
});
it('distinguishes frequencies, wavelengths, standards, dose, units of time and subjective scales',()=>{
  for(const [id,unit] of Object.entries({K660:'nm',K380:'nm',P003:'dBA',P006:'m/s²',P007:'mW/cm²',P010:'µT',N080:'log scale',K10000:'lx'})){
    const f=findResearch(id)[0];expect(quantities(f.row!).some(q=>q.unit===unit)).toBe(true);expect(reportedHz(f)).toEqual([]);
  }
  expect(reportedHz(findResearch('H001')[0])).toContain(4.53);
  expect(templateQuantities(tmpl('TPL-08'))).toContainEqual({field:'app.default_bpm',unit:'breaths/min',value:6,dimension:'respiratory rate'});
  expect(templateQuantities(tmpl('TPL-22'))).toContainEqual({field:'research.phases',unit:'°',value:180,dimension:'angle'});
  expect(authorSchema('TPL-11').concepts[0].references.map(r=>r.id)).toContain('D005');
});
it('round trips both inventories, adds custom records atomically and rejects conflicting IDs or unresolved references',()=>{
  for(const kind of ['atlas','compositions'] as const)expect(importResearch(JSON.stringify(exportResearch(kind)),kind)).toBe(0);
  const r={...originalRows[0],id:'User-1',eff:'My imported observation'};
  const put=(rows:unknown[])=>importResearch(JSON.stringify({_meta:{schema:'cymatyx.atlas/2.0',records:902},rows}),'atlas');
  expect(put([r])).toBe(1);expect(findResearch('User-1')[0].claim).toBe(r.eff);
  expect(()=>put([{...r,id:'not-written'},{...r,eff:'conflict'}])).toThrow(/Conflicting/);
  expect(currentAtlas().some(f=>f.id==='not-written')).toBe(false);
  expect(()=>importResearch(JSON.stringify({_meta:{schema:'cymatyx.compositions/1.0'},templates:[{...tmpl('TPL-12'),id:'custom',app:{carriers:['missing']}}]}),'compositions')).toThrow(/missing/);
});
it('compiles each executable adaptation with provenance and renders finite digital output',()=>{
  for(const t of originalTemplates){
    const m=implementTemplate(t);
    if(m.status!=='Executable'){expect(m.scores).toHaveLength(0);continue;}
    if(m.displayTest)continue;
    expect(m.scores.length).toBeGreaterThan(0);
    for(const raw of m.scores){
      const p=parseProtocol(JSON.stringify(raw));
      expect(readProposal(JSON.stringify(p)).sources).toContainEqual(templateSource(t));
      for(const s of p.segments){
        const synth=new ScorePlayer({...p,sequence:[s.id]},48000),l=new Float32Array(2048),r=l.slice();
        synth.render(l,r,1);expect(l.every(Number.isFinite)&&r.every(Number.isFinite)).toBe(true);
        if(s.tracks.some(t=>t.kind==='audio'))expect(l.some(x=>Math.abs(x)>.00001)).toBe(true);
        if(s.tracks.some(t=>t.kind==='visual'))expect(synth.snapshot(0).visuals).toHaveLength(1);
      }
    }
  }
  expect(implementTemplate(tmpl('TPL-01')).status).toBe('Research only');
  expect(clinicalRecord(findResearch('K015')[0].row!)).toBe(true);
  expect(()=>readProposal(JSON.stringify({...score('TPL-05'),sources:[templateSource(tmpl('TPL-01'))]}))).toThrow(/documentation/);
});
it('measures stereo frequencies, packet cadence, carrier phase, fade and duration in engine samples',()=>{
  const render=(id:string,n:number,length:number)=>{
    const p=new ScorePlayer(score(id,n),48000),l=new Float32Array(length),r=l.slice();p.render(l,r,1);return {l,r,p};
  };
  const {l,r}=render('TPL-03',0,48000);
  const rises=(a:Float32Array)=>a.reduce((sum,x,i)=>sum+Number(i>0&&x>0&&a[i-1]<=0),0);
  expect(Math.abs(rises(l)-300)).toBeLessThanOrEqual(1);expect(Math.abs(rises(r)-305)).toBeLessThanOrEqual(1);
  const x=render('TPL-22',0,1024),y=render('TPL-22',1,1024);
  expect(x.l).toEqual(y.l);expect(x.r[30]).toBeCloseTo(-y.r[30],5);
  const clicks=render('TPL-07',0,48000).l;expect(clicks.slice(3000,25000).every(x=>x===0)).toBe(true);expect(clicks.slice(26200,27100).some(x=>x!==0)).toBe(true);
  const sweep=score('TPL-21').segments[0].tracks[0];expect(automated(sweep.params.carrier,sweep.automation.carrier,900)).toBe(250);
  const fade=score('TPL-04').segments[0].tracks[0];expect(automated(fade.params.gain,fade.automation.gain,1800)).toBe(0);
  expect(score('TPL-12').segments.reduce((n,s)=>n+s.duration,0)).toBe(2160);
});
it('masks randomized conditions while preserving the recorded allocation',()=>{
  useScores.setState({A:score('TPL-03'),B:score('TPL-03',1),randomize:true,blind:true});
  useComposition.setState({armed:true});
  const a=prepareRun(()=>0)!,b=prepareRun(()=>.9)!;
  expect(a.arm).toBe('A');expect(b.arm).toBe('B');expect(runLabel(a)).toMatch(/^Blinded condition [0-9A-F]{8}$/);expect(runLabel(b)).not.toContain(b.protocol.name);expect(masked(a)).toBe(true);
  expect(runLabel({...a,revealed:true})).toContain('binaural');
});
