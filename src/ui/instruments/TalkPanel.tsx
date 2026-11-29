import {useProposal} from '../../composer/proposals';
import { useEffect, useRef, useState } from 'react';
import { bus } from '../../bus/store';
import { useSignal } from '../../bus/useSignal';

export function TalkPanel({ onAsk }: { onAsk: (question: string) => Promise<string> }) {
  const proposal=useProposal(s=>s.origin);
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(false);
  const timer = useRef(0);
  const [phase, setPhase] = useState<'ready' | 'opening' | 'transcribing'>('ready');
  const speaking = useSignal('coach_speaking');
  const supported = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
      const mic = recorder.current;
      if (mic) {
        mic.onstop = null;
        if (mic.state !== 'inactive') mic.stop();
        mic.stream.getTracks().forEach(track => track.stop());
      }
      bus.getState().set('coach_listening', false);
    };
  }, []);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setError('');
    setBusy(true);
    setLastQuestion(question);
    try {
      await onAsk(question);
      setDraft('');
    } catch (e) {
      setDraft(question);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function talk() {
    if (recorder.current?.state === 'recording') {
      recorder.current.stop();
      return;
    }
    if (phase !== 'ready' || busy) return;
    setPhase('opening');
    setError('');
    bus.getState().set('coach_listening', true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } });
      if (!mounted.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const mic = new MediaRecorder(stream);
      recorder.current = mic;
      const chunks: Blob[] = [];
      mic.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      mic.onstop = async () => {
        clearTimeout(timer.current);
        mic.stream.getTracks().forEach(track => track.stop());
        recorder.current = null;
        setListening(false);
        setPhase('transcribing');
        let text = '';
        try {
          const res = await fetch('/speech/v1/audio/transcriptions', {
            method: 'POST', body: new Blob(chunks, { type: mic.mimeType }), signal: AbortSignal.timeout(240000),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error ?? 'Local Whisper failed.');
          text = result.text?.trim();
          if (!text) throw new Error('Whisper heard no speech. Try another turn.');
        } catch (e) {
          if (mounted.current) setError(e instanceof Error ? e.message : String(e));
        } finally {
          bus.getState().set('coach_listening', false);
          if (mounted.current) setPhase('ready');
        }
        if (mounted.current && text) void send(text);
      };
      mic.start();
      setPhase('ready');
      setListening(true);
      timer.current = window.setTimeout(() => { if (mic.state === 'recording') mic.stop(); }, 45000);
    } catch (e) {
      stream?.getTracks().forEach(track => track.stop());
      recorder.current = null;
      bus.getState().set('coach_listening', false);
      setPhase('ready');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return <form className="talk-panel" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
    <label className="label" htmlFor="coach-question">Ask the instrument</label>
    <div className="question-entry">
      <input id="coach-question" value={draft} disabled={phase !== 'ready' || busy || listening} placeholder="What’s the beat frequency?" onChange={(e) => setDraft(e.target.value)} />
      <button type="submit" disabled={phase !== 'ready' || !draft.trim() || busy || listening || speaking}>Ask</button>
    </div>
    {supported ? <>
      <button type="button" className="talk-key" onClick={talk} disabled={phase !== 'ready' || busy || (speaking && !listening)} aria-pressed={listening}>{listening ? 'Finish speaking' : phase === 'opening' ? 'Opening microphone…' : phase === 'transcribing' ? 'Transcribing…' : 'Talk to Cymatyx'}</button>
      <small>Local Whisper · Press again to finish.</small>
    </> : <small>Microphone recording is unavailable. Use localhost or HTTPS, or type a question.</small>}
    <small>With a model in Settings, ask for a score variation, an atlas finding, or a comparison with a saved session.</small>
    {proposal && <a href="#composer" onClick={()=>requestAnimationFrame(()=>document.getElementById('protocol-author')?.scrollIntoView())}>Review {proposal} draft in Composer</a>}
    {lastQuestion && <p className="turn-note">{busy ? 'Answering' : 'Last question'} · {lastQuestion}</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}
