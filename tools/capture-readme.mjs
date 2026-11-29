import { chromium } from 'playwright';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// Run npm run build, install Pillow in Python, then run node tools/capture-readme.mjs.
const tmp = await mkdtemp(join(tmpdir(), 'cymatyx-readme-'));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 });
  await page.route('http://localhost:3000/**', route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ path: resolve('dist', '.' + (path === '/' ? '/index.html' : path)) });
  });
  await page.goto('http://localhost:3000/');
  await page.locator('.visual-field canvas').waitFor();
  await page.screenshot({ path: join(tmp,'hero.png'), clip: { x:0, y:0, width:1280, height:548 } });
  for (const [selector,name] of [['.input-panel','camera'],['.tuning','controls'],['.mixer','channels']])
    await page.locator(selector).screenshot({path:'docs/readme/'+name+'.png'});
  await page.getByRole('link',{name:'Settings'}).click();
  await page.locator('.settings-page').screenshot({path:'docs/readme/configuration.png'});
  await page.getByRole('link',{name:'Instrument'}).click();
  for (let i=0; i<=36; i++) {
    await page.locator('#number-carrier_hz').fill(String(200+i*10));
    await page.locator('#number-carrier_hz').press('Enter');
    await page.locator('.visual-field').screenshot({path:join(tmp,'field-'+String(i).padStart(2,'0')+'.png')});
  }
  const result=spawnSync('python',['-c',`
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
src=Path(sys.argv[1]); dst=Path('docs/readme')
Image.open(src/'hero.png').convert('RGB').save(dst/'hero.webp',quality=88)
frames=[]
for i,f in enumerate(sorted(src.glob('field-*.png'))):
    im=Image.open(f).convert('RGB')
    im.thumbnail((660,250))
    frame=Image.new('RGB',(im.width,im.height+24),'#100e17')
    frame.paste(im);ImageDraw.Draw(frame).text((10,im.height+4),f'Carrier   {200+i*10} Hz',fill='#d9bbff')
    frames.append(frame)
palette=frames[0].quantize(colors=96)
frames=[f.quantize(palette=palette,dither=Image.Dither.NONE) for f in frames]
frames[0].save(dst/'timelapse.gif',save_all=True,append_images=frames[1:],duration=80,loop=0)
`,tmp],{stdio:'inherit'});
  if(result.status!==0) throw Error('Python/Pillow media composition failed');
} finally {
  await browser.close();
  await rm(tmp,{recursive:true,force:true});
}
