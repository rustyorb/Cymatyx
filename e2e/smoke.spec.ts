import { test, expect } from '@playwright/test';

// Point both jacks at the dev server's fake providers before the app boots.
const MOCK = 'http://localhost:3000/mock/v1';
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ mock }) => {
      localStorage.setItem(
        'cymatyx-voice-settings',
        JSON.stringify({
          state: {
            tts: { enabled: true, baseUrl: mock, model: 'kokoro', voice: 'af_sky' },
            brain: { mode: 'llm', baseUrl: mock, model: 'mock-model' },
            coach: { enabled: true, intervalS: 90 },
          },
          version: 0,
        }),
      );
    },
    { mock: MOCK },
  );
});

test('rack boots honest, START opens the loop and lights the jacks, STOP closes it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('status', { name: /voice off/i })).toBeVisible();
  await page.getByRole('link', { name: 'Instrument' }).click();
  // Honest at rest: no readings, camera off, START armed, jacks dark, coach strip empty.
  await expect(page.getByRole('status', { name: /heart rate: no reading/i })).toContainText('--');
  await expect(page.getByRole('status', { name: /camera off/i })).toBeVisible();
  await expect(page.getByTestId('session-state')).toHaveText('idle');
  await expect(page.getByTestId('coach-strip')).toHaveText('--');

  await page.getByRole('button', { name: 'START' }).click();
  // Fake video device: camera comes live (model + wasm load), state leaves idle.
  await expect(page.getByRole('status', { name: /camera live/i })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('session-state')).toHaveText(/warming|calibrating/);
  // Rules ran: the patch bay carries the goal preset, not dashes.
  await expect(page.getByRole('region', {name:'Patch bay'}).getByText('Beat Hz', {exact:true}).locator('..')).not.toContainText('--');
  // Synth ran: the analyser sees real samples (the first patch sets master gain 0.6; the worklet glides to it per block).
  await expect.poll(() => page.evaluate(() => window.__cymatyx?.audioLevel() ?? 0), { timeout: 10_000 }).toBeGreaterThan(0.01);
  await page.getByRole('link', { name: 'Settings' }).click();
  // Jacks were probed on START and the fake servers answered.
  await expect(page.getByRole('status', { name: /voice ok/i })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('status', { name: /brain ok/i })).toBeVisible({ timeout: 10_000 });

  await page.getByRole('link', { name: 'Instrument' }).click();
  await page.getByRole('button', { name: 'STOP' }).click();
  await expect(page.getByRole('status', { name: /camera off/i })).toBeVisible();
  await expect(page.getByTestId('session-state')).toHaveText('idle');
});

test('voice and brain jack Test buttons speak and compose through the fake providers', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings' }).click();
  // Voice jack: Test speaks the fixed test line through the TTS jack and plays it (0.3 s fake WAV).
  await page.getByRole('region', { name: 'Voice jack' }).getByRole('button', { name: 'Test' }).click();
  await expect(page.getByTestId('coach-strip')).toContainText('Voice jack test', { timeout: 10_000 });
  await expect(page.getByRole('status', { name: /voice ok/i })).toBeVisible();
  await expect.poll(() => page.getByTestId('coach-strip').getAttribute('data-speaking'), { timeout: 10_000 }).toBe('false');
  // Brain jack: Fetch lists the fake models; Test composes one line and shows it.
  const brain = page.getByRole('region', { name: 'Brain jack' });
  await brain.getByRole('button', { name: 'Fetch' }).click();
  await expect(page.getByRole('status', { name: /brain ok/i })).toBeVisible({ timeout: 10_000 });
  await brain.getByRole('button', { name: 'Test' }).click();
  await expect(page.getByTestId('brain-test-result')).toContainText('Mock brain', { timeout: 10_000 });
});


test('a dictated question and typed follow-up share context and use the configured voice', async ({ page }) => {
  const questions: unknown[][] = [];
  await page.route('**/mock/v1/chat/completions', async (route) => {
    questions.push(route.request().postDataJSON().messages);
    await route.fulfill({ json: { choices: [{ message: { content: 'No pulse reading yet.' } }] } });
  });
  await page.route('**/speech/v1/audio/transcriptions', async route => {
    expect(route.request().postDataBuffer()?.length).toBeGreaterThan(0);
    await route.fulfill({ json: { text: 'What is my heart rate?' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Talk to Cymatyx' }).click();
  const finish = page.getByRole('button', { name: 'Finish speaking' });
  await expect(finish).toBeVisible();
  await page.waitForTimeout(400); // collect real encoded frames from Chromium's fake microphone
  await finish.click();
  await expect(page.getByText('Last question · What is my heart rate?')).toBeVisible();
  await page.getByLabel('Ask the instrument').fill('Why is it missing?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByText('Last question · Why is it missing?')).toBeVisible();
  expect(questions[1]).toHaveLength(4);
  expect(questions[1][2]).toEqual({ role: 'assistant', content: 'No pulse reading yet.' });
  await expect(page.getByTestId('coach-strip')).toHaveText('No pulse reading yet.');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
