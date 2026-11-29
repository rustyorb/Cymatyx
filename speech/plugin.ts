import { readFileSync } from 'node:fs';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';

type Kind = 'tts' | 'stt';
type Install = { tts: string; stt: string; backend: string };
type Reply = { text?: string; audio?: string; error?: string };

class SpeechWorker {
  private child?: ChildProcessWithoutNullStreams;
  private pending?: { resolve: (r: Reply) => void; reject: (e: Error) => void };
  constructor(private kind: Kind) {}

  start(cfg: Install) {
    if (!this.child) {
      const child = spawn(cfg[this.kind], ['-u', resolve('speech/worker.py'), this.kind, cfg.backend],
        { windowsHide: true, env: { ...process.env, HF_HUB_OFFLINE: '1', PYTHONIOENCODING: 'utf-8' } });
      this.child = child;
      child.stderr.on('data', chunk => process.stderr.write(chunk));
      const ended = (error: Error) => {
        if (this.child !== child) return;
        this.child = undefined;
        this.pending?.reject(error);
        this.pending = undefined;
      };
      child.on('error', ended);
      child.stdin.on('error', ended);
      child.once('close', () => ended(new Error('Local speech worker stopped.')));
      createInterface({ input: child.stdout }).on('line', line => {
        try {
          const reply: Reply = JSON.parse(line);
          if (reply.error) throw new Error(reply.error);
          this.pending?.resolve(reply);
        } catch (e) {
          this.pending?.reject(e instanceof Error ? e : new Error(String(e)));
        }
        this.pending = undefined;
      });
    }
    return this.child;
  }

  request(cfg: Install, payload: object): Promise<Reply> {
    if (this.pending) throw new Error('The speech engine is busy. Try again after the current turn.');
    const child = this.start(cfg);
    return new Promise<Reply>((ok, fail) => {
      const timer = setTimeout(() => child.kill(), 240000);
      this.pending = {
        resolve: r => { clearTimeout(timer); ok(r); },
        reject: e => { clearTimeout(timer); fail(e); },
      };
      child.stdin.write(JSON.stringify(payload) + '\n');
    });
  }

  close() { this.child?.kill(); }
}

function attach(server: ViteDevServer | PreviewServer) {
  const workers = { tts: new SpeechWorker('tts'), stt: new SpeechWorker('stt') };
  try {
    const cfg: Install = JSON.parse(readFileSync(resolve('.speech/installed.json'), 'utf8'));
    workers.tts.start(cfg);
    workers.stt.start(cfg);
  } catch { /* The app can still show setup status when started directly via Vite. */ }
  server.httpServer?.once('close', () => { workers.tts.close(); workers.stt.close(); });
  server.middlewares.use('/speech/v1', async (req, res) => {
    function json(code: number, body: object) {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    try {
      let cfg: Install;
      try { cfg = JSON.parse(readFileSync(resolve('.speech/installed.json'), 'utf8')); }
      catch { return json(503, { error: 'Local models are unavailable. Run npm run speech:install.' }); }
      if (req.method === 'GET' && req.url === '/models') return json(200, { data: [{ id: 'kokoro' }] });
      if (req.method === 'GET' && req.url === '/audio/voices') return json(200, { voices: ['af_heart'] });
      if (req.method !== 'POST' || !['/audio/speech', '/audio/transcriptions'].includes(req.url ?? '')) return json(404, {});
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return json(403, {});
      const tts = req.url === '/audio/speech';
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (tts ? 32768 : 4 * 1024 * 1024)) return json(413, { error: 'Speech turn is too long.' });
        chunks.push(Buffer.from(chunk));
      }
      const body = Buffer.concat(chunks);
      if (tts) {
        const { input } = JSON.parse(body.toString());
        if (typeof input !== 'string' || !input.trim() || input.length > 5000) return json(400, { error: 'Invalid speech text.' });
        const { audio } = await workers.tts.request(cfg, { text: input });
        if (!audio) throw new Error('Kokoro returned no audio.');
        res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
        res.end(Buffer.from(audio, 'base64'));
      } else {
        if (!body.length) return json(400, { error: 'Empty microphone recording.' });
        const { text } = await workers.stt.request(cfg, { audio: body.toString('base64') });
        json(200, { text });
      }
    } catch (e) { json(503, { error: e instanceof Error ? e.message : String(e) }); }
  });
}

export const localSpeech = (): Plugin => ({
  name: 'cymatyx-local-speech',
  configureServer: attach,
  configurePreviewServer: attach,
});
