import {test,expect} from '@playwright/test';
import {example} from '../src/composer/protocol';

test('navigate every workspace with live audio and stop from Settings',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Immersive view'}).click();
  await expect(page.getByRole('button',{name:'Exit immersive'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'Immersive view'})).toBeFocused();
  await page.getByRole('button',{name:'START',exact:true}).click();
  await expect(page.getByRole('status',{name:/camera live/i})).toBeVisible({timeout:45000});
  for(const name of ['Instrument','Composer','Experiments','Research','Experience','Settings']){
    await page.getByRole('link',{name,exact:true}).click();
    await expect(page.getByRole('button',{name:'STOP',exact:true})).toBeInViewport();
    await expect(page.getByRole('link',{name,exact:true})).toHaveAttribute('aria-current','page');
  }
  await expect.poll(()=>page.evaluate(()=>window.__cymatyx?.audioLevel()??0)).toBeGreaterThan(.01);
  await page.getByRole('button',{name:'STOP',exact:true}).click();
  await expect(page.getByTestId('session-state')).toHaveText(/idle|summary/);
  await page.getByRole('link',{name:'Experiments',exact:true}).click();
  await expect(page.getByRole('button',{name:'Export session JSON'})).toBeVisible();
});

test('stop during camera startup on every route and recover after a device failure',async({page})=>{
  await page.addInitScript(()=>{
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async c=>{
      if(c?.video){
        await new Promise<void>(resolve=>window.addEventListener('resume-test-camera',()=>resolve(),{once:true}));
        throw new DOMException('Camera unavailable during test','NotReadableError');
      }
      return get(c);
    };
  });
  await page.goto('/');
  for(const name of ['Experience','Instrument','Composer','Experiments','Research','Settings']){
    await page.getByRole('link',{name,exact:true}).click();
    await page.getByRole('button',{name:'START',exact:true}).click();
    await page.getByRole('button',{name:'STOP',exact:true}).click();
    await expect(page.getByTestId('session-state')).toHaveText('idle');
    await page.evaluate(()=>window.dispatchEvent(new Event('resume-test-camera')));
  }
  await page.getByRole('button',{name:'START',exact:true}).click();
  await expect.poll(async()=>{
    await page.evaluate(()=>window.dispatchEvent(new Event('resume-test-camera')));
    return page.getByTestId('session-state').textContent();
  }).toBe('idle');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('edit arrangement, automation and branching with the graphical and numeric controls',async({page})=>{
  await page.goto('/#composer');
  await page.getByText('Segment settings & transitions',{exact:true}).click();
  await page.getByRole('button',{name:'New segment',exact:true}).click();
  await page.getByRole('button',{name:'Append selected segment again'}).click();
  await expect(page.locator('.score-order li')).toHaveCount(3);
  await page.getByRole('combobox',{name:'Early transition'}).selectOption('coherence');
  await page.getByRole('combobox',{name:'Jump to segment'}).selectOption('opening');
  await page.getByRole('button',{name:'Add layer',exact:true}).click();
  const curve=page.getByRole('img',{name:'Automation curve for Gain',exact:true});
  const box=await curve.boundingBox();
  await curve.click({position:{x:box!.width*.35,y:box!.height*.3}});
  await page.getByRole('button',{name:'Set keyframe'}).click();
  await expect(page.getByTitle('Remove keyframe')).toHaveCount(1);
  await page.getByLabel('Gain dial',{exact:true}).fill('0.7');
  await expect(page.getByRole('spinbutton',{name:'Gain',exact:true})).toHaveValue('0.7');
  await page.getByRole('link',{name:'Research',exact:true}).click();
  await page.getByRole('link',{name:'Composer',exact:true}).click();
  await expect(page.getByRole('combobox',{name:'Jump to segment'})).toHaveValue('opening');
  await expect(page.getByTitle('Remove keyframe')).toHaveCount(1);
});

test('frequency bank transfers a reviewable unarmed draft, provider failure leaves it intact',async({page})=>{
  const p=example();p.name='Provider composition';
  let valid=false;
  await page.addInitScript(()=>localStorage.setItem('cymatyx-voice-settings',JSON.stringify({version:1,state:{brain:{mode:'llm',baseUrl:'http://localhost:3000/mock/v1',model:'test-model'}}})));
  await page.route('**/mock/v1/chat/completions',async route=>{
    expect(route.request().postDataJSON().messages.at(-1).content).toBe('A slow visual layer');
    await route.fulfill({json:{choices:[{message:{content:valid?JSON.stringify(p):'{"version":2}'}}]}});
  });
  await page.goto('/#research');
  await page.getByRole('searchbox').fill('0.03');
  await page.getByRole('button',{name:'Slow pacing 0.03 Hz',exact:true}).click();
  await page.getByRole('button',{name:'Review frequency draft'}).click();
  const review=page.getByLabel('Review and edit protocol JSON');
  await expect(review).toBeVisible();
  expect(JSON.parse(await review.inputValue()).segments[0].tracks[0].params.rate).toBe(.03);
  await page.getByLabel('Composition request').fill('A slow visual layer');
  await page.getByRole('button',{name:'Generate replacement proposal'}).click();
  await expect(page.getByText(/Expected a version 1 protocol/)).toBeVisible();
  expect(JSON.parse(await review.inputValue()).name).toBe('Slow pacing · 0.03 Hz');
  valid=true;
  await page.getByRole('button',{name:'Generate replacement proposal'}).click();
  await expect(review).toHaveValue(/Provider composition/);
  await page.getByRole('combobox',{name:'Edit score',exact:true}).selectOption('B');
  const edited=JSON.parse(await review.inputValue());edited.name='Reviewed proposal';
  await review.fill(JSON.stringify(edited));
  await page.getByRole('button',{name:'Replace slot B and leave unarmed'}).click();
  await expect(page.getByLabel('Score name',{exact:true})).toHaveValue('Reviewed proposal');
  await expect(page.getByLabel('Play score on session start')).not.toBeChecked();
  await expect(page.getByTestId('session-state')).toHaveText('idle');
});

test('older and partial records retain missing values, independent run selection and scrubbing',async({page})=>{
  await page.goto('/#experiments');
  await page.evaluate(async()=>{
    const path='/src/session/db.ts'; const {db}=await import(path);
    await db.sessions.bulkAdd([
      {goal:'Historical focus',startedAt:100000,duration:12,avgBpm:62,avgHrv:null,peakCoherence:null,samples:2,rsaBaseline:3,series:[{t:101000,bpm:61,hrv:null,coherence:null},{t:109000,bpm:63,hrv:null,coherence:null}]},
      {goal:'Partial warmup',startedAt:200000,duration:1,avgBpm:null,avgHrv:null,peakCoherence:null,samples:0,rsaBaseline:null,partial:true,series:[],timeline:[]}
    ]);
  });
  await page.getByRole('button',{name:/Historical focus/}).click();
  await expect(page.getByText(/Older session/)).toBeVisible();
  await page.getByLabel('Inspect timeline time').fill('1000');
  await expect(page.locator('.timeline-row').first()).toContainText('61 BPM');
  await expect(page.locator('.timeline-row').last()).toContainText('—');
  await page.getByRole('button',{name:/Partial warmup/}).click();
  await expect(page.getByText('No recorded timeline samples.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Export session JSON'})).toBeVisible();
});
