export const providers = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  openrouter: 'OpenRouter',
  nanogpt: 'NanoGPT',
  local: 'Local / custom server',
} as const;
export type Provider = keyof typeof providers;
export type CloudProvider = Exclude<Provider, 'local'>;

export async function cloudRequest<T>(provider: CloudProvider, action: string, body: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/api/providers/${provider}/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cymatyx': '1' },
    body: JSON.stringify(body), signal,
  });
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Cloud connections require the Cymatyx app server. Start Cymatyx with npm run dev or npm run preview.');
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Provider returned HTTP ${res.status}.`);
  return data as T;
}
