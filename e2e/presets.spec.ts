import {test, expect} from '@playwright/test';

test('applies guided sound and visual settings and routes a bank frequency independently', async ({page}) => {
  await page.goto('/');
  await page.getByLabel('Guided composition').selectOption({label:'Fundamental and octave'});
  await page.getByRole('button',{name:'Apply preset'}).click();
  await expect(page.getByLabel('Motion pattern')).toHaveValue('strobe');
  await expect(page.getByLabel('Visual rhythm')).toHaveValue('2');
  await expect(page.locator('#number-beat_hz')).toHaveValue('1');
  await page.getByRole('link',{name:'Instrument',exact:true}).click();
  await page.getByText('Frequency bank and manual routing').click();
  await page.getByRole('combobox',{name:'Destination',exact:true}).selectOption('visual');
  await page.getByRole('combobox',{name:'Frequency bank',exact:true}).selectOption('0.03');
  await expect(page.getByLabel('Visual rhythm')).toHaveValue('free');
  await page.getByText('Display timing and hardware output').click();
  await expect(page.getByLabel('Independent visual Hz (0 = linked)')).toHaveValue('0.03');
  await expect(page.locator('#number-beat_hz')).toHaveValue('1');
  await page.getByRole('link',{name:'Experience',exact:true}).click();
  await page.getByText('My presets',{exact:true}).click();
  await page.getByRole('textbox',{name:'Preset name'}).fill('Slow split');
  await page.getByRole('button',{name:'Save my preset'}).click();
  await page.reload();
  await page.getByText('My presets',{exact:true}).click();
  await page.getByRole('combobox',{name:'Recall preset'}).selectOption('Slow split');
  await expect(page.getByLabel('Motion pattern')).toHaveValue('strobe');
  await page.getByRole('link',{name:'Settings'}).click();
  await page.getByLabel('rPPG method').selectOption('lgi');
  await expect(page.getByLabel('rPPG method')).toHaveValue('lgi');
  await page.getByRole('link',{name:'Instrument'}).click();
  await page.getByRole('button',{name:'Visual output'}).click();
  await page.getByRole('button',{name:'START',exact:true}).click();
  await expect(page.getByLabel('Pulse field',{exact:true})).toBeVisible({timeout:45000});
  await expect(page.getByText(/Visual 0.030 Hz · Frame/)).toBeVisible();
  await page.getByRole('button',{name:'STOP',exact:true}).click();
  await expect(page.getByLabel('Pulse field',{exact:true})).toHaveCount(0);
});

test('plays a local AudioStrobe track and renders the decoded stereo levels', async ({page}) => {
  const rate = 48000, samples = rate*4;
  const wav = Buffer.alloc(44 + samples*4);
  wav.write('RIFF',0); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*4,28); wav.writeUInt16LE(4,32);
  wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(samples*4,40);
  for (let i=0;i<samples;i++) wav.writeInt16LE(Math.round(1900*Math.sin(2*Math.PI*19200*i/rate)),44+i*4);
  await page.goto('/');
  await page.getByRole('button',{name:'Visual output'}).click();
  await page.getByText('Play an AudioStrobe recording',{exact:true}).click();
  await page.getByLabel('Local AudioStrobe recording').setInputFiles({name:'left.wav',mimeType:'audio/wav',buffer:wav});
  const audio = page.locator('audio[controls]');
  await expect(audio).toBeVisible();
  await audio.evaluate((el: HTMLAudioElement) => el.play());
  await expect.poll(() => page.getByLabel('Decoded stereo light channels').evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext('2d')!;
    return ctx.getImageData(50,20,1,1).data[0] - ctx.getImageData(200,20,1,1).data[0];
  })).toBeGreaterThan(40);
  await page.getByRole('link',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Pause recording'}).click();
  await expect.poll(()=>audio.evaluate((el:HTMLAudioElement)=>el.paused)).toBe(true);
});

test('renders a quarter-cycle stereo offset in the encoded worklet output', async ({page}) => {
  await page.goto('/');
  const transitions = await page.evaluate(async () => {
    const context = new AudioContext({sampleRate:48000});
    const path = '/src/synth/worklet.ts?worker&url';
    const {default:url} = await import(path);
    try {
      await context.audioWorklet.addModule(url);
      const synth = new AudioWorkletNode(context,'cymatyx-synth',{outputChannelCount:[2]});
      const decoder = new AudioWorkletNode(context,'cymatyx-light-decoder',{outputChannelCount:[2]});
      const mute = context.createGain();
      mute.gain.value = 0;
      synth.connect(decoder).connect(mute).connect(context.destination);
      const states: string[] = [];
      decoder.port.onmessage = ({data}: MessageEvent<number[]>) => {
        if (data.some(n => n > .05 && n < .9)) return;
        const state = data.map(n => Number(n >= .9)).join('');
        if (states.at(-1) !== state) states.push(state);
      };
      synth.port.postMessage({encode:1,independent:2,split:1,duty:.5,master_gain:0});
      await context.resume();
      await new Promise(resolve => setTimeout(resolve,1500));
      return states.join(' ');
    } finally { await context.close(); }
  });
  expect(transitions).toContain('11 10 00 01 11');
});
