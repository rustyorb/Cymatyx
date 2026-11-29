import { useEffect, useState } from 'react';
import { useSettings, settings, type BrainMode } from '../../voice/settings';
import { useSignal } from '../../bus/useSignal';
import { discoverModels, generateLine } from '../../voice/brain';
import { cloudRequest, providers, type Provider } from '../../voice/providers';
import { type Moment } from '../../voice/lines';
import { bus } from '../../bus/store';
import { Lamp, Field, inputClass, smallButton } from './jack';

const modes: { id: BrainMode; label: string }[] = [
  { id: 'off', label: 'OFF' }, { id: 'fixed', label: 'FIXED LINES' }, { id: 'llm', label: 'LLM' },
];
const testMoment: Moment = { event: 'checkin', goal: 'FOCUS', minutes: 2, bpm: 70, hrv: 45, coherence: 62, breath_rate: 6, rsa_baseline: null, band: 'mid', trend: 'rising' };

function saveModel(provider: Provider, model: string) {
  const brain = settings.getState().brain;
  if ((brain.provider ?? 'local') === provider)
    settings.getState().set({brain:{model, defaults:{...brain.defaults,[provider]:model}}});
}

function Connection({ provider }: { provider: Provider }) {
  const brain = useSettings(s => s.brain);
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(provider !== 'local');
  const [message, setMessage] = useState('');
  const local = provider === 'local';

  useEffect(() => {
    if (provider === 'local') return;
    const abort = new AbortController();
    (async () => {
      const status = await cloudRequest<{saved:boolean}>(provider,'status',{},abort.signal);
      if (abort.signal.aborted) return;
      setSaved(status.saved);
      if (status.saved) {
        setBusy(true);
        const list = await cloudRequest<{models:string[]}>(provider,'models',{},abort.signal);
        if (!abort.signal.aborted) setModels(list.models);
      }
    })().catch(e => { if (!abort.signal.aborted) setMessage(e.message); })
      .finally(() => { if (!abort.signal.aborted) setBusy(false); });
    return () => abort.abort();
  }, [provider]);

  async function run(action: 'connect' | 'forget' | 'test') {
    const current = () => (settings.getState().brain.provider ?? 'local') === provider && settings.getState().brain.mode === 'llm';
    setBusy(true);
    setMessage('');
    try {
      const signal = AbortSignal.timeout(35000);
      if (action === 'forget' && !local) {
        await cloudRequest(provider,'forget',{},signal);
        setSaved(false); setKey(''); setModels([]); saveModel(provider,'');
        if (current()) bus.getState().set('brain_status','off');
        setMessage('Saved key removed.');
      } else if (action === 'test') {
        const line = await generateLine(brain,testMoment,signal);
        setMessage(line);
        if (current()) bus.getState().set('brain_status','ok');
      } else {
        const list = local ? await discoverModels(brain.baseUrl,signal)
          : (await cloudRequest<{models:string[]}>(provider,'models',{key:key.trim()},signal)).models;
        setModels(list);
        if (!local) { setSaved(true); setKey(''); }
        const selected = settings.getState().brain.model;
        if (current() && !list.includes(selected)) saveModel(provider,list[0] ?? '');
        setMessage(list.length ? `${list.length} models available.` : 'This provider returned no chat models.');
        if (current()) bus.getState().set('brain_status',list.length ? 'ok' : 'off');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
      if (current()) bus.getState().set('brain_status','error');
    } finally { setBusy(false); }
  }

  return <>
    {local ? <Field label="Server (OpenAI-compatible /v1)">
      <input className={inputClass} value={brain.baseUrl} disabled={busy} onChange={e => {
        settings.getState().set({brain:{baseUrl:e.target.value}}); setModels([]); saveModel(provider,'');
      }} />
    </Field> : <Field label={saved ? 'API key · saved' : 'API key'}>
      <input className={inputClass} type="password" autoComplete="off" spellCheck={false} value={key}
        placeholder={saved ? 'Enter a replacement key' : 'Paste your API key'} disabled={busy}
        onChange={e => setKey(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && key.trim()) void run('connect'); }} />
    </Field>}
    <div className="flex gap-2 flex-wrap">
      <button className="btn-round" style={smallButton} disabled={busy || (!local && !saved && !key.trim())} onClick={() => void run('connect')}>
        {local ? 'Fetch' : key.trim() || !saved ? 'Save key & load models' : 'Refresh models'}
      </button>
      {saved && <button className="btn-round" style={smallButton} disabled={busy} onClick={() => void run('forget')}>Remove key</button>}
    </div>
    <Field label="Default model">
      <select className={inputClass} disabled={busy || !models.length} value={brain.model} onChange={e => saveModel(provider,e.target.value)}>
        {!brain.model && <option value="">Choose a model</option>}
        {[...new Set([brain.model,...models].filter(Boolean))].map(id => <option key={id}>{id}</option>)}
      </select>
    </Field>
    <button className="btn-round" style={smallButton} disabled={busy || !brain.model || (!local && !saved)} onClick={() => void run('test')}>Test</button>
    {(busy || message) && <p role="status" data-testid="brain-test-result">{busy ? 'Contacting provider…' : message}</p>}
  </>;
}

export function BrainJack() {
  const brain = useSettings(s => s.brain);
  const provider = brain.provider ?? 'local';
  const status = useSignal('brain_status');
  return <section className="module space-y-3" aria-label="Brain jack">
    <div className="flex justify-between items-center"><h3 className="tape">AI model</h3><Lamp status={status} label="brain" /></div>
    <div role="group" aria-label="Brain mode" className="flex gap-2">
      {modes.map(m => <button key={m.id} className="btn-round" style={smallButton} aria-pressed={brain.mode === m.id}
        onClick={() => {settings.getState().set({brain:{mode:m.id}}); bus.getState().set('brain_status','off');}}>{m.label}</button>)}
    </div>
    <Field label="AI provider">
      <select className={inputClass} value={brain.mode === 'llm' ? provider : ''} onChange={e => {
        const next = e.target.value as Provider;
        const defaults = {...brain.defaults,[provider]:brain.model};
        settings.getState().set({brain:{mode:'llm',provider:next,defaults,model:defaults[next] ?? ''}});
        bus.getState().set('brain_status','off');
      }}>
        <option value="" disabled>Choose a provider</option>
        {Object.entries(providers).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </Field>
    {brain.mode === 'llm' && <Connection key={provider} provider={provider} />}
  </section>;
}
