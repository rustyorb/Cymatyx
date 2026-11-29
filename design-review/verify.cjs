'use strict';
// Optional verification from the project root with its existing Playwright dependency.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium}=require('node:module').createRequire(path.join(process.cwd(),'package.json'))('playwright');
const root=process.env.CYMATYX_REVIEW_DIR || __dirname;
const evidence=path.join(root,'evidence');
const assets=['index.html','instrument.css','fixtures.js','views.js','app.js','assets/interference.png','assets/camera-fixture.png'];
const mime={html:'text/html',css:'text/css',js:'application/javascript',png:'image/png'};
(async()=>{
 await fs.mkdir(evidence,{recursive:true});
 const browser=await chromium.launch({channel:process.env.CYMATYX_BROWSER_CHANNEL||'chrome'});
 const report=[];
 try{
 for(const look of ['precision','field'])for(const [width,height] of [[1440,900],[1280,720]]){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 try{
 const page=await context.newPage(),errors=[],attempted=[];page.setDefaultTimeout(5000);
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1);
  if(u.host==='cymatyx.test'&&assets.includes(file)){await route.fulfill({contentType:mime[file.split('.').at(-1)],body:await fs.readFile(path.join(root,file))});}
  else{attempted.push(u.origin);await route.abort();}
 });
 await page.goto('http://cymatyx.test/index.html?look='+look);
 const btn=(name)=>page.getByRole('button',{name,exact:true});
 const action=(a,v)=>page.locator('[data-do="'+a+'"]'+(v==null?'':'[data-v="'+v+'"]'));
 const nav=x=>action('nav',x).first().click();
 const input=k=>page.locator('[data-set="'+k+'"]').first();
 const num=async(k,v)=>{await input(k).fill(String(v));await input(k).press('Enter');await input(k).blur();};
 async function shot(name){
 await page.waitForFunction(()=>!document.querySelector('#message').textContent);
 await page.locator('main').evaluate(e=>e.scrollTop=0);await page.evaluate(()=>document.fonts.ready);
 await page.locator('.transportBtn').waitFor();
 const dims=await page.locator('footer').boundingBox();assert(dims.y+dims.height<=height+1,'transport clipped');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
 await page.screenshot({path:path.join(evidence,look+'-'+width+'-'+name+'.png'),animations:'disabled'});
 }
 await shot('01-idle');await action('browse',1).click();
 assert.match(await page.locator('.recipe').innerText(),/BROWSING PRESET/);assert.match(await page.locator('.transportState').innerText(),/Pulse mirror/);
 await action('apply').click();assert.match(await page.locator('.transportState').innerText(),/Coherence composition/);
 // Ordinary session without arming a score.
 await action('start').click();await page.locator('#question').fill('What is the sample signal quality?');await page.locator('#coach button').click();
 assert.match(await page.locator('#reply').innerText(),/0.86/);await shot('02-active');
 await nav('Instrument');const carrier=page.getByLabel('Carrier value');await carrier.fill('432');await carrier.press('Tab');await action('routing').click();await page.locator('dialog[open]').waitFor();await btn('Close').click();
 await shot('03-instrument');assert.match(await page.locator('.routefoot').innerText(),/432 Hz/);
 await action('advanced').click();await num('threshold',70);await btn('Close').click();await action('auto').click();assert.equal(await carrier.inputValue(),'200');
 await nav('Settings');await shot('07-settings');assert(await input('method').isDisabled());await action('stop').click();assert(!await input('method').isDisabled());
 await nav('Composer');await input('draftName').fill('Review score');await input('draftName').press('Tab');
 await action('addTrack','Visual').click();await num('rate',.5);await action('addKey').click();await num('kv',.66);await action('save').click();await action('arm').click();
 assert.match(await page.locator('.draftHead').innerText(),/Saved in this browser/);
 await action('start').click();await input('draftName').fill('Next score');await input('draftName').press('Tab');await action('save').click();
 assert.match(await page.locator('footer').innerText(),/Review score/);await shot('04-composer');
 await nav('Experiments');await action('record','live').click();await action('record','study-3').click();await input('compare').selectOption('study-2');await input('note').fill('Sample comparison reviewed.');await action('annotate').click();await shot('05-notebook');
 for(const [kind,suffix] of [['csv','.csv'],['json','.json']]){const result=page.waitForEvent('download');await action('export',kind).click();const dl=await result;assert(dl.suggestedFilename().endsWith(suffix));const raw=await fs.readFile(await dl.path(),'utf8');if(kind==='json')assert.equal(JSON.parse(raw).illustrative,true);else assert(raw.includes('pulse_bpm'));}
 await nav('Research');await page.locator('#searchRefs').fill('somatic');assert.equal(await page.locator('#refs button').count(),1);await shot('06-research');await action('useStudy').click();
 assert.match(await page.locator('main').innerText(),/Vaschillo/);
 await action('ai').click();await page.locator('#ai textarea').fill('make a slow orbit');await page.locator('#ai button').click();await btn('Use proposed draft').click();assert.match(await input('draftName').inputValue(),/Slow orbit/);
 await nav('Settings');await action('stop').click();await nav('Experiments');assert.match(await page.locator('main').innerText(),/Review score/);assert.match(await page.locator('main').innerText(),/Partial/);
 await page.reload();await nav('Composer');assert.equal(await input('draftName').inputValue(),'Next score');
 await action('trial').click();await input('slot').selectOption('B');await num('baseline',4);await btn('Close').click();
 assert.equal(await input('draftName').inputValue(),'Uncoupled comparison');
 await action('addSegment').click();await action('earlier').click();await action('save').click();
 const exported=page.waitForEvent('download');await action('draftJson').click();const draftFile=await (await exported).path();
 await action('importDraft').click();await page.locator('#importFile').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:await fs.readFile(draftFile)});
 await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await input('draftName').inputValue(),'Uncoupled comparison');
 await nav('Experience');await action('look',look==='field'?'precision':'field').click();await action('look',look).click();
 await nav('Instrument');const roi=page.waitForEvent('download');await action('roiCsv').click();assert.match(await fs.readFile(await (await roi).path(),'utf8'),/forehead/);
 assert.deepEqual(errors,[]);assert.deepEqual(attempted,[]);report.push({look,width,height,verified:true,screenshots:7,blockedRequests:attempted,pageErrors:errors});
 console.log(look,width+'x'+height,'passed');
 }finally{await context.close();}
 }
 await fs.writeFile(path.join(evidence,'results.json'),JSON.stringify({browser:browser.version(),checks:report},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
