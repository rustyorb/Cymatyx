import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {example,track} from '../src/composer/protocol';
import type {SessionRecord} from '../src/session/db';

test('recalls a pre-composer preset and retains the current draft after a bad import',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('cymatyx-user-presets',JSON.stringify({version:0,state:{entries:[
    {name:'Original tuning',goal:'FOCUS',tuning:{beat_hz:9,carrier_hz:432},feedback:{cardiac:true},
      instrument:{pattern:'adaptive',volume:.7},light:{pattern:'orbit',ratio:.25}}
  ]}})));
  await page.goto('/');
  await page.getByText('My presets',{exact:true}).click();
  await page.getByRole('combobox',{name:'Recall preset'}).selectOption('Original tuning');
  await expect(page.locator('#number-carrier_hz')).toHaveValue('432');
  await expect(page.getByLabel('Motion pattern')).toHaveValue('orbit');
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  const before=await page.getByLabel('Score name',{exact:true}).inputValue();
  await page.getByLabel('Import protocol JSON').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":97}')});
  await expect(page.getByText(/Expected a version 1 protocol/)).toBeVisible();
  await expect(page.getByLabel('Score name',{exact:true})).toHaveValue(before);
  await expect(page.getByLabel('Play score on session start')).not.toBeChecked();
});

test('authors, reopens and plays a layered score and exports its measured run', async({page})=>{
  await page.goto('/');
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  const score=example();
  score.name='Stereo geometry test';
  const v=track('visual','right');v.geometry='fractal';v.eye='right';v.color='#30de79';
  v.params.rate=180;v.params.gain=.8;
  score.segments[0].tracks.push(v);
  await page.getByLabel('Import protocol JSON').setInputFiles({name:'score.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(score))});
  await expect(page.getByLabel('Score name',{exact:true})).toHaveValue(score.name);
  await page.getByLabel('Layer template').selectOption({label:'Noise packets'});
  await page.getByRole('button',{name:'Add layer',exact:true}).click();
  await page.getByLabel('Keyframe time (s)',{exact:true}).fill('5');
  await page.getByLabel('Keyframe value',{exact:true}).fill('.2');
  await page.getByRole('button',{name:'Set keyframe'}).click();
  const exporting=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export protocol JSON'}).click();
  const authored=JSON.parse(await readFile((await (await exporting).path())!,'utf8'));
  expect(authored.segments[0].tracks.at(-1).automation.gain).toEqual([{at:5,value:.2}]);
  await page.reload();
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  await expect(page.getByLabel('Score name',{exact:true})).toHaveValue(score.name);
  await page.getByLabel('Instrument-only baseline (s)').fill('0.25');
  await page.getByLabel('Play score on session start').check();
  await page.getByLabel('Encode SpectraStrobe RGB from score').check();
  await page.getByRole('link',{name:'Experience',exact:true}).click();
  await page.getByRole('button',{name:'Visual output'}).click();
  await page.getByRole('button',{name:'START',exact:true}).click();
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  await page.getByLabel('Score name',{exact:true}).fill('Next session revision');
  await page.getByRole('link',{name:'Experience',exact:true}).click();
  await expect(page.getByLabel('Composed visual layers')).toBeVisible({timeout:45000});
  await expect(page.locator('.visual-entrainment').getByLabel('Score transport')).toContainText('Opening');
  await expect.poll(()=>page.evaluate(async()=>{
    const path='/src/composer/state.ts';
    return (await import(path)).displayClock.light;
  })).toBeGreaterThan(.005);
  await expect(page.locator('.visual-entrainment').getByLabel('Score transport')).toContainText('exceeds half the frame rate');
  await page.getByRole('button',{name:'STOP',exact:true}).click();
  await page.getByRole('link',{name:'Experiments',exact:true}).click();
  await page.getByLabel('Experience notes').fill('Pattern was visible.');
  await page.getByLabel('Subjective rating (1–10)').fill('6');
  await page.getByRole('button',{name:'Save experience'}).click();
  await expect(page.getByText('Experience saved.')).toBeVisible();
  const exportingRun=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export experiment JSON'}).click();
  const saved:SessionRecord=JSON.parse(await readFile((await (await exportingRun).path())!,'utf8'));
  expect(saved.experiment?.run.protocol.name).toBe(score.name);
  expect(saved.experiment?.notes).toBe('Pattern was visible.');
  expect(saved.experiment?.rating).toBe(6);
  expect(saved.experiment?.events.map(e=>e.segment)).toContain('opening');
  expect(saved.experiment?.events.at(1)?.ms).toBeCloseTo(250,1);
  expect(saved.experiment?.samples.some(s=>s.frameMs!==null && s.visualAliasing)).toBe(true);
  expect(saved.experiment?.run.protocol.segments.at(-1)?.tracks).toEqual(authored.segments[0].tracks);
});

test('plays a SpectraStrobe fixture with separate red and green eyes and reference lock',async({page})=>{
  const sr=48000,n=sr*4;
  const wav=Buffer.alloc(44+n*4);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(sr,24);
  wav.writeUInt32LE(sr*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*4,40);
  for(let i=0;i<n;i++)for(let ear=0;ear<2;ear++){
    const t=i/sr,ref=((10*t+ear*.5)%1<.125?.25:0)*Math.sin(2*Math.PI*18200*t);
    const program=.8*Math.sin(2*Math.PI*(ear?19200:18700)*t);
    wav.writeInt16LE(Math.round(32767*.0631*(program+ref)),44+4*i+ear*2);
  }
  await page.goto('/');
  await page.getByRole('button',{name:'Visual output'}).click();
  await page.getByText('Play an AudioStrobe recording',{exact:true}).click();
  await page.getByLabel('Recording format').selectOption('spectra');
  await page.getByLabel('Local AudioStrobe recording').setInputFiles({name:'rgb.wav',mimeType:'audio/wav',buffer:wav});
  await page.locator('audio[controls]').evaluate((el:HTMLAudioElement)=>el.play());
  await expect(page.getByText('18.2 kHz reference present')).toBeVisible();
  await expect.poll(()=>page.getByLabel('Decoded stereo light channels').evaluate((el:HTMLCanvasElement)=>{
    const ctx=el.getContext('2d')!,l=ctx.getImageData(10,10,1,1).data,r=ctx.getImageData(160,10,1,1).data;
    return Math.min(l[0]-l[1],r[1]-r[0]);
  })).toBeGreaterThan(40);
});
