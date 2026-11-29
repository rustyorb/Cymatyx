import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { providerMiddleware } from '../../server/cloudProviders';
import type { CloudProvider } from '../../src/voice/providers';

async function call(provider: CloudProvider, action: string, body: object, cookie = '') {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), {
    url: `/api/providers/${provider}/${action}`, method:'POST',
    headers:{host:'localhost:3000',origin:'http://localhost:3000','x-cymatyx':'1','content-type':'application/json',cookie},
  });
  const headers = new Map<string,string>();
  let response = '';
  const res = { statusCode:200, setHeader:(k:string,v:string) => headers.set(k,v), end:(s:string) => {response=s;} };
  await providerMiddleware(req as unknown as IncomingMessage,res as unknown as ServerResponse,vi.fn());
  return { status:res.statusCode, data:JSON.parse(response), cookie:headers.get('Set-Cookie') };
}

describe('provider connection and chat', () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each(['openai','anthropic','openrouter','nanogpt'] as const)('loads, remembers and uses %s', async provider => {
    const model = provider === 'openai' ? 'gpt-test' : 'example-chat';
    const key = 'test-credential';
    const fetch = vi.fn(async (url:string, init:RequestInit) => {
      const headers = new Headers(init.headers);
      expect(headers.get(provider === 'anthropic' ? 'x-api-key' : 'Authorization'))
        .toBe(provider === 'anthropic' ? key : 'Bearer '+key);
      if (url.endsWith('/key')) return Response.json({});
      if (url.includes('/models')) return Response.json({data:[{id:model}]});
      const payload = JSON.parse(init.body as string);
      expect(payload.model).toBe(model);
      if (provider === 'anthropic') {
        expect(url).toMatch(/\/messages$/); expect(payload.system).toBe('coach');
        expect(payload.messages).toEqual([{role:'user',content:'hello'}]);
        return Response.json({content:[{type:'text',text:'reply'}]});
      }
      if (provider === 'openai') {
        expect(url).toMatch(/\/responses$/); expect(payload.store).toBe(false);
        return Response.json({output:[{content:[{type:'output_text',text:'reply'}]}]});
      }
      expect(url).toMatch(/\/chat\/completions$/);
      return Response.json({choices:[{message:{content:'reply'}}]});
    });
    vi.stubGlobal('fetch',fetch);
    const connect = await call(provider,'models',{key});
    expect(connect.data).toEqual({models:[model]});
    expect(connect.cookie).toContain('HttpOnly');
    expect(connect.cookie).not.toContain(key);
    const cookie = connect.cookie!.split(';')[0];
    expect((await call(provider,'status',{},cookie)).data.saved).toBe(true);
    const chat = await call(provider,'chat',{model,messages:[{role:'system',content:'coach'},{role:'user',content:'hello'}]},cookie);
    expect(chat.data).toEqual({text:'reply'});
    expect((await call(provider,'forget',{},cookie)).cookie).toContain('Max-Age=0');
  });
  it('keeps a rejected replacement from overwriting a saved key', async () => {
    vi.stubGlobal('fetch',vi.fn(async () => new Response(null,{status:401})));
    const res = await call('anthropic','models',{key:'bad-key'});
    expect(res.status).toBe(401);
    expect(res.cookie).toBeUndefined();
    expect(res.data.error).toContain('Check the API key');
  });
});
