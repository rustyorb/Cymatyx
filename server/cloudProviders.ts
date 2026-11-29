import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import type { CloudProvider } from '../src/voice/providers';
import type { Message } from '../src/voice/brain';

const roots: Record<CloudProvider, string> = {
  openai: 'https://api.openai.com/v1', anthropic: 'https://api.anthropic.com/v1',
  openrouter: 'https://openrouter.ai/api/v1', nanogpt: 'https://api.nano-gpt.com/api/v1',
};

function cookieSecret() {
  const dir = resolve('.speech');
  const path = resolve(dir, 'provider-cookie.key');
  mkdirSync(dir, { recursive: true });
  try { writeFileSync(path, randomBytes(32), { flag: 'wx', mode: 0o600 }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
  return readFileSync(path);
}

function seal(provider: CloudProvider, key: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cookieSecret(), iv);
  cipher.setAAD(Buffer.from(provider));
  const ciphertext = Buffer.concat([cipher.update(key, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
}

function unseal(provider: CloudProvider, token?: string) {
  if (!token) return '';
  try {
    const bytes = Buffer.from(token, 'base64url');
    const cipher = createDecipheriv('aes-256-gcm', cookieSecret(), bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from(provider));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString();
  } catch { return ''; }
}

class ProviderError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function upstream(provider: CloudProvider, key: string, path: string, body?: object) {
  const auth: Record<string, string> = provider === 'anthropic'
    ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' } : { Authorization: 'Bearer ' + key };
  const res = await fetch(roots[provider] + path, {
    headers: { ...auth, 'Content-Type': 'application/json' }, redirect: 'error',
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const reason: Record<number,string> = {401:'Check the API key.',403:'Check key permissions and model access.',402:'Check the provider balance.',429:'Check provider quota or retry later.',400:'Check the selected model and its supported features.',404:'The model or endpoint is unavailable.'};
    throw new ProviderError(res.status, `Provider returned HTTP ${res.status}. ${reason[res.status] || 'Try again later.'}`);
  }
  return res.json();
}

type Model = { id: string; architecture?: { output_modalities?: string[] }; type?: string };
async function models(provider: CloudProvider, key: string) {
  const ids = new Set<string>();
  let path = provider === 'anthropic' ? '/models?limit=1000' : '/models';
  while (path) {
    const page = await upstream(provider,key,path);
    for (const m of (page.data ?? []) as Model[]) {
      if (typeof m.id !== 'string' || !m.id) continue;
      if (m.architecture?.output_modalities && !m.architecture.output_modalities.includes('text')) continue;
      if (provider === 'openai' && !/^(gpt-|chatgpt-|o\d|ft:)/.test(m.id)) continue;
      if (provider === 'openai' && /audio|realtime|transcribe|tts|image|embedding|search-preview|codex|deep-research|computer-use/.test(m.id)) continue;
      ids.add(m.id);
    }
    path = provider === 'anthropic' && page.has_more && page.last_id
      ? '/models?limit=1000&after_id=' + encodeURIComponent(page.last_id) : '';
  }
  return [...ids].sort();
}

async function reply(provider: CloudProvider, key: string, model: string, messages: Message[], budget: number) {
  if (provider === 'anthropic') {
    const data = await upstream(provider,key,'/messages',{
      model, max_tokens: budget, system: messages.filter(m => m.role === 'system').map(m => m.content).join('\n'),
      messages: messages.filter(m => m.role !== 'system'),
    });
    return data.content?.filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n');
  }
  if (provider === 'openai') {
    const data = await upstream(provider,key,'/responses',{model, input: messages, store:false, max_output_tokens: Math.max(1024,budget)});
    return data.output?.flatMap((item: {content?: {type:string;text:string}[]}) => item.content ?? [])
      .filter((part: {type:string}) => part.type === 'output_text').map((part: {text:string}) => part.text).join('\n');
  }
  const data = await upstream(provider,key,'/chat/completions',{model, messages, max_tokens:budget, stream:false});
  return data.choices?.[0]?.message?.content;
}

export const providerMiddleware: Connect.NextHandleFunction = async (req,res,next) => {
  const match = /^\/api\/providers\/(openai|anthropic|openrouter|nanogpt)\/(models|chat|forget|status)$/.exec(req.url ?? '');
  if (!match) return next();
  const provider = match[1] as CloudProvider, action = match[2];
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  try {
    if (req.method !== 'POST' || req.headers['x-cymatyx'] !== '1' || !req.headers['content-type']?.startsWith('application/json'))
      throw new ProviderError(403,'Invalid provider request.');
    const origin = new URL(req.headers.origin ?? 'about:blank');
    if (origin.host !== req.headers.host || !(origin.protocol === 'https:' || (origin.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(origin.hostname))))
      throw new ProviderError(403,'Open Cymatyx on localhost or HTTPS to use cloud credentials.');
    req.setEncoding('utf8');
    let raw = '';
    for await (const chunk of req) {
      raw += chunk.toString();
      if (Buffer.byteLength(raw) > 65536) throw new ProviderError(413,'Request too large.');
    }
    const body = JSON.parse(raw);
    const name = 'cymatyx_' + provider;
    const token = req.headers.cookie?.split('; ').find(c => c.startsWith(name+'='))?.slice(name.length+1);
    const saved = unseal(provider,token);
    const setCookie = (value:string, age:number) => res.setHeader('Set-Cookie',
      `${name}=${value}; Path=/api/providers/${provider}/; HttpOnly; SameSite=Strict; Max-Age=${age}${origin.protocol === 'https:' ? '; Secure' : ''}`);
    if (action === 'status') return res.end(JSON.stringify({ saved: !!saved }));
    if (action === 'forget') { setCookie('',0); return res.end('{}'); }
    const replacement = action === 'models' && typeof body.key === 'string' ? body.key.trim() : '';
    const key = replacement || saved;
    if (!key || key.length > 1800 || /[\s\x00-\x1F]/.test(key)) throw new ProviderError(400,'Enter a valid API key.');
    if (action === 'models') {
      if (provider === 'openrouter' && replacement) await upstream(provider,key,'/key');
      const list = await models(provider,key);
      if (replacement) setCookie(seal(provider,key),31536000);
      return res.end(JSON.stringify({models:list}));
    }
    if (typeof body.model !== 'string' || !body.model || !Array.isArray(body.messages) ||
        !body.messages.every((m:Message) => m && ['system','user','assistant'].includes(m.role) && typeof m.content === 'string'))
      throw new ProviderError(400,'Select a model and supply a message.');
    const text = await reply(provider,key,body.model,body.messages,Math.min(2048,Math.max(16,Number(body.maxTokens)||180)));
    if (typeof text !== 'string' || !text.trim()) throw new ProviderError(502,'The selected model returned no text.');
    res.end(JSON.stringify({text}));
  } catch (error) {
    res.statusCode = error instanceof ProviderError ? error.status : 502;
    res.end(JSON.stringify({error: error instanceof ProviderError ? error.message : 'Could not complete the provider request. Check connectivity and retry.'}));
  }
};

export function cloudProviders(): Plugin {
  return {name:'cymatyx-cloud-providers',
    configureServer(server) { server.middlewares.use(providerMiddleware); },
    configurePreviewServer(server) { server.middlewares.use(providerMiddleware); },
  };
}
