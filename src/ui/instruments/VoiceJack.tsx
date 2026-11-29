import { useState } from 'react';
import { useSettings, settings } from '../../voice/settings';
import { useSignal } from '../../bus/useSignal';
import { probeTts } from '../../voice/probe';
import { synthesize } from '../../voice/tts';
import { createPlayer } from '../../voice/player';
import { templateLine } from '../../voice/lines';
import { bus } from '../../bus/store';
import { Lamp, Field, inputClass, smallButton } from './jack';

const player = createPlayer();
const uniq = (arr: string[]) => arr.filter((v, i, a) => v && a.indexOf(v) === i);

/** Back-of-rack TTS jack: one OpenAI-compatible server; models and voices fetched from it, never typed. */
export function VoiceJack() {
  const tts = useSettings((s) => s.tts);
  const status = useSignal('tts_status');
  const speaking = useSignal('coach_speaking');
  const listening = useSignal('coach_listening');
  const [lists, setLists] = useState<{ models: string[]; voices: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const [feedback, setFeedback] = useState('');
  const fetchLists = async () => {
    setBusy(true);
    setLists(await probeTts());
    setBusy(false);
  };
  const test = async () => {
    setBusy(true);
    setFeedback('Preparing voice preview…');
    try {
      const line = templateLine({ event: 'test', goal: 'RELAXATION', minutes: 0, bpm: null, hrv: null, coherence: null, breath_rate: null, rsa_baseline: null, band: null, trend: 'unknown' });
      bus.getState().set('coach_last_line', line);
      const blob = await synthesize(tts, line, AbortSignal.timeout(tts.output === 'local' ? 240000 : 15000));
      bus.getState().set('coach_speaking', true);
      await player.play(blob);
      setFeedback('Voice preview played.');
      bus.getState().set('tts_status', 'ok');
      if (bus.getState().signals.last_error?.startsWith('Voice jack:')) bus.getState().set('last_error', null);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : String(e));
      bus.getState().patch({ tts_status: 'error', last_error: `Voice jack: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      bus.getState().set('coach_speaking', false);
      setBusy(false);
    }
  };

  return (
    <section className="module space-y-3" aria-label="Voice jack">
      <div className="flex justify-between items-center">
        <h3 className="tape">Voice output</h3>
        <Lamp status={status} label="voice" />
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={tts.enabled}
          onChange={(e) => {
            settings.getState().set({ tts: { enabled: e.target.checked } });
            if (!e.target.checked) bus.getState().set('tts_status', 'off');
          }}
        />
        <span className="label">Enabled</span>
      </label>
      <Field label="Audio output">
        <select className={inputClass} disabled={busy} value={tts.output ?? 'server'} onChange={(e) => {
          settings.getState().set({ tts: { output: e.target.value as 'local' | 'server' } });
          bus.getState().set('tts_status', 'off');
        }}>
          <option value="local">Kokoro · Heart (local)</option>
          <option value="server">Voice server</option>
        </select>
      </Field>
      {tts.output !== 'local' && <>
      <Field label="Server (OpenAI-compatible /v1)">
        <input className={inputClass} value={tts.baseUrl} onChange={(e) => settings.getState().set({ tts: { baseUrl: e.target.value } })} onBlur={fetchLists} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Model">
          <input className={inputClass} list="speech-models" value={tts.model} onChange={(e) => settings.getState().set({ tts: { model: e.target.value } })} />
          <datalist id="speech-models">{uniq(lists?.models ?? []).map((m) => <option key={m} value={m} />)}</datalist>
        </Field>
        <Field label="Voice">
          <input className={inputClass} list="speech-voices" value={tts.voice} onChange={(e) => settings.getState().set({ tts: { voice: e.target.value } })} />
          <datalist id="speech-voices">{uniq(lists?.voices ?? []).map((v) => <option key={v} value={v} />)}</datalist>
        </Field>
      </div>
      </>}
      <div className="flex gap-3">
        {tts.output !== 'local' &&
        <button type="button" className="btn-round" style={smallButton} disabled={busy || !tts.enabled} onClick={fetchLists}>
          Fetch
        </button>}
        <button type="button" className="btn-round" style={smallButton} disabled={busy || speaking || listening || !tts.enabled} onClick={test}>
          {busy ? 'Working…' : 'Test'}
        </button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
