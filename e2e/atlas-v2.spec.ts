import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('imports atlas JSON, preserves records on reload and exports the actual inventory',async({page})=>{
  await page.goto('/#research');
  const research=page.locator('.research-page');
  await research.getByText('Atlas JSON exchange',{exact:true}).click();
  const exported=page.waitForEvent('download');await research.getByRole('button',{name:'Export atlas JSON'}).click();
  const data=JSON.parse(await readFile((await (await exported).path())!,'utf8'));
  expect(data._meta.total).toBe(348);expect(data.rows).toHaveLength(219);
  const item={...data.rows[0],id:'Example-local',eff:'Local import example'};
  await research.getByLabel('Import atlas JSON').setInputFiles({name:'atlas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,rows:[item]}))});
  await expect(research.getByText('1 new records imported.')).toBeVisible();
  await page.reload();await research.getByRole('searchbox').fill(item.id);
  await expect(research.getByRole('heading',{name:/Local import example/})).toBeVisible();
  await research.getByRole('searchbox').fill('K015');await expect(research.getByText('Clinical exposure documentation · research only.')).toBeVisible();
  await expect(research.getByText('Adapt to a synthesis layer')).toHaveCount(0);
  await research.getByText(/Atlas composition concepts/).click();
  await research.getByText('Composition template JSON exchange').click();
  const download=page.waitForEvent('download');await research.getByRole('button',{name:'Export compositions JSON'}).click();
  const pack=JSON.parse(await readFile((await (await download).path())!,'utf8'));
  expect(pack.templates.length).toBe(30);
  const copy={...pack.templates[2],id:'MY-TEMPLATE',name:'Local research template',rows:[item.id]};
  await research.getByLabel('Import compositions JSON').setInputFiles({name:'compositions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...pack,templates:[copy]}))});
  await research.getByLabel('Research template').selectOption(copy.id);
  await expect(research.getByRole('heading',{name:copy.name})).toBeVisible();
  await expect(research.getByText('Imported concept awaiting an explicit engine mapping.')).toBeVisible();
});
test('plays a randomized audio comparison with masked labels, saves annotations and reveals the assignment',async({page})=>{
  await page.goto('/#research');
  const research=page.locator('.research-page');
  await research.getByText(/Atlas composition concepts/).click();
  await research.getByLabel('Research template').selectOption('TPL-03');
  await research.getByRole('button',{name:'Replace A/B and arm blinded comparison'}).click();
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  await page.getByLabel('Instrument-only baseline (s)').fill('0');
  await page.getByLabel('Instrument-only baseline (s)').press('Enter');
  await page.getByRole('button',{name:'START',exact:true}).click();
  await expect(page.getByText(/^Running Blinded condition [0-9A-F]{8}$/)).toBeVisible({timeout:45000});
  await expect(page.locator('.composer-page').getByLabel('Score transport')).toContainText('Segment 1');
  await expect.poll(()=>page.evaluate(()=>window.__cymatyx?.audioLevel()??0)).toBeGreaterThan(.005);
  await page.getByRole('button',{name:'STOP',exact:true}).click();
  await page.getByRole('link',{name:'Experiments',exact:true}).click();
  await expect(page.getByRole('heading',{name:/^Blinded condition [0-9A-F]{8}$/})).toBeVisible();
  await page.getByLabel('Experience notes').fill('A blinded comparison observation.');
  await page.getByLabel('Subjective rating (1–10)').fill('5');
  await page.getByRole('button',{name:'Save experience'}).click();
  await expect(page.getByText('Experience saved.')).toBeVisible();
  await page.getByRole('button',{name:'Reveal recorded condition'}).click();
  await expect(page.getByRole('heading',{name:/Theta Hypnagogic/})).toBeVisible();
  const exported=page.waitForEvent('download');await page.getByRole('button',{name:'Export experiment JSON'}).click();
  const r=JSON.parse(await readFile((await (await exported).path())!,'utf8'));
  expect(r.experiment.rating).toBe(5);expect(r.experiment.run.revealed).toBe(true);
  expect(r.experiment.samples[0]).toHaveProperty('bpm');expect(r.experiment.notes).toContain('observation');
});
test('measures display cadence without a stimulus and verifies the uniform shader on an offscreen canvas',async({page})=>{
  await page.goto('/#research');
  const research=page.locator('.research-page');
  await research.getByText(/Atlas composition concepts/).click();
  await research.getByLabel('Research template').selectOption('TPL-24');
  await research.getByRole('button',{name:'Measure display cadence'}).click();
  await expect(research.getByText(/frames\/s · 40 Hz/)).toBeVisible();
  const values=await page.evaluate(async()=>{
    const fieldModule='/src/composer/field.ts',protocolModule='/src/composer/protocol.ts';
    const {createField}=await import(fieldModule),{track}=await import(protocolModule);
    const canvas=document.createElement('canvas'),field=createField(canvas),gl=canvas.getContext('webgl')!;
    const layer=track('visual','plane');layer.geometry='uniform';layer.color='#ffffff';
    const levels:number[]=[];
    for(const phase of [.25,.75]){
      field.begin();field.draw(layer,{id:'plane',phase,speed:0,gain:.4,depth:1,scale:1,movement:0,rotation:0},0,0);
      const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);levels.push(pixel[3]);
    }
    field.close();return levels;
  });
  expect(values[0]).toBeGreaterThan(90);expect(values[1]).toBeLessThan(2);
});
