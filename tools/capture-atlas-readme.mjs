import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';

const destination = 'docs/readme/hybrid';
const source = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
});
try {
  const { originalTemplates } = await source.ssrLoadModule('/src/research/exchange.ts');
  const { implementTemplate } = await source.ssrLoadModule('/src/composer/atlasTemplates.ts');
  const { ScorePlayer } = await source.ssrLoadModule('/src/composer/synthesis.ts');
  const { scores } = implementTemplate(originalTemplates.find(t => t.id === 'TPL-03'));
  const rate = 48000, bucket = 40, columns = 480;
  const panels = scores.map((score, i) => {
    const left = new Float32Array(columns * bucket), right = left.slice();
    new ScorePlayer(score, rate).render(left, right, 1);
    const x = 48 + i * 560;
    const traces = [left, right].map((samples, channel) => {
      const baseline = 156 + 81 * channel;
      const spans = Array.from({ length: columns }, (_, j) => {
        const slice = samples.subarray(j * bucket, (j + 1) * bucket);
        return 'M' + (x + j) + ' ' + (baseline - Math.max(...slice) * 75).toFixed(1)
          + 'V' + (baseline - Math.min(...slice) * 75).toFixed(1);
      }).join('');
      return '<text x="' + x + '" y="' + (baseline - 35) + '" class="scale">' + (channel ? 'RIGHT' : 'LEFT')
        + '</text><path d="' + spans + '" fill="none" stroke="' + (channel ? '#ffb785' : '#cc9bff') + '"/>';
    }).join('');
    return '<text x="' + x + '" y="69" class="title">' + (i ? 'Monaural' : 'Binaural') + '</text>'
      + '<rect x="' + x + '" y="127" width="480" height="141" fill="url(#grid)"/>'
      + traces + '<text class="scale" x="' + x + '" y="302">0 ms</text><text class="scale" text-anchor="end" x="'
      + (x + columns) + '" y="302">400 ms</text>';
  });
  await writeFile(destination + '/atlas-stereo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1136 330" role="img" aria-labelledby="title desc">
<title id="title">Theta Hypnagogic stereo comparison</title>
<desc id="desc">First 400 milliseconds from both production scores. Each vertical stroke spans forty samples. The binaural pair maintains amplitude in each ear. The monaural pair has recurring amplitude minima in both ears.</desc>
<defs><linearGradient id="face" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#292032"/><stop offset=".52" stop-color="#15121c"/><stop offset="1" stop-color="#221b23"/></linearGradient><pattern id="grid" width="60" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H60" fill="none" stroke="#40354b" stroke-width="1"/></pattern></defs>
<style>.title{font:600 36px system-ui,sans-serif;fill:#f6effb}.scale{font:15px monospace;fill:#c8bace}.meta{font:14px monospace;letter-spacing:2px;fill:#dfb9ec}</style>
<rect x="1" y="1" width="1134" height="328" rx="18" fill="url(#face)" stroke="#53445e"/><path d="M568 23V306" stroke="#514252"/>
<text x="48" y="31" class="meta">TPL-03 / STEREO OUTPUT</text><text x="608" y="31" class="meta">48 kHz / PEAK ENVELOPE</text>
${panels.join('')}</svg>\n`);
} finally {
  await source.close();
}

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0, open: false } });
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1320, height: 1100 }, deviceScaleFactor: 1.5 });
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/#research');
    const research = page.locator('.research-page');
    await research.getByRole('searchbox').fill('binaural');
    await research.getByRole('button', { name: 'binaural beat · theta claim', exact: true }).click();
    await research.getByText('Source trail (1)', { exact: true }).click();
    const atlas = research.locator('section').filter({ has: page.getByRole('heading', { name: 'Frequency & effect atlas' }) }).first();
    const templates = research.locator('details.atlas-panel');
    await templates.locator('summary').first().click();
    await templates.getByLabel('Research template').selectOption('TPL-03');
    await page.evaluate(() => document.fonts.ready);
    for (const [panel, filename] of [[atlas, 'atlas-finding'], [templates, 'atlas-template']]) {
      const png = await panel.screenshot({ animations: 'disabled' });
      const result = spawnSync('python', ['-c', 'from PIL import Image; import io,sys; Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB").save(sys.argv[1],quality=90)', destination + '/' + filename + '.webp'], { input: png });
      if (result.status !== 0) throw Error(result.stderr?.toString() || 'WebP conversion failed');
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
