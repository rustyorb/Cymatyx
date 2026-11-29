import { useEffect, useRef, useState } from 'react';
import workletUrl from '../../synth/worklet.ts?worker&url';
import { useSignal } from '../../bus/useSignal';
import { CARRIER } from '../../synth/modulation';

export function AudioStrobePlayer({visible,onPlayer}: {visible: boolean; onPlayer:(player:HTMLAudioElement|null)=>void}) {
  const [file, choose] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [format,setFormat]=useState<'audio'|'spectra'>('audio');
  const [reference,setReference]=useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<AudioContext | null>(null);
  const levels = useRef([0,0]);
  const session = useSignal('session_state');
  useEffect(() => {
    if (session === 'idle' || session === 'summary') audio.current?.pause();
  }, [session]);
  useEffect(() => {
    setReady(false); onPlayer(null);
    setReference(false);
    setError('');
    const player = audio.current;
    if (!file || !player) return;
    const context = new AudioContext();
    ctx.current = context;
    let disposed = false;
    const url = URL.createObjectURL(file);
    async function prepare() {
      if (context.sampleRate <= 2*(format==='audio'?CARRIER:19700)) throw new Error('The output sample rate cannot carry the selected light format.');
      await context.audioWorklet.addModule(workletUrl);
      if (disposed) return;
      const decoder = new AudioWorkletNode(context,format==='audio'?'cymatyx-light-decoder':'cymatyx-spectra-decoder',{outputChannelCount:[2]});
      decoder.port.onmessage = e => {
        if(format==='audio') levels.current=e.data;
        else {
          levels.current=e.data.rgb;
          setReference(e.data.locked);
        }
      };
      context.createMediaElementSource(player!).connect(decoder).connect(context.destination);
      player!.src = url;
      setReady(true);
    }
    void prepare().catch(e => { if (!disposed) setError(String(e)); });
    return () => {
      disposed = true;
      player.pause(); player.removeAttribute('src'); player.load();
      URL.revokeObjectURL(url);
      levels.current = [0,0];
      ctx.current = null;
      void context.close();
    };
  }, [file,format,onPlayer]);
  useEffect(() => {
    if (!ready || !visible || !canvas.current) return;
    const surface = canvas.current;
    const paint = surface.getContext('2d');
    if (!paint) return;
    let frame = 0;
    function draw() {
      [0,1].forEach(i => {
        const shades=[0,1,2].map(c=>audio.current?.paused?24:Math.round(24+78*(levels.current[format==='audio'?i:i*3+c]??0)));
        paint!.fillStyle = 'rgb('+shades.join(',')+')';
        paint!.fillRect(i*150,0,150,70);
      });
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [ready, visible,format]);
  return <details className="light-settings"><summary>Play an AudioStrobe recording</summary>
    <p>Choose a local stereo transfer of your disc, preferably WAV or FLAC. Play the track and turn Visuals on to view its left and right light channels. Playback works with the camera off.</p>
    <input type="file" accept="audio/*,.flac,.wav" aria-label="Local AudioStrobe recording" onChange={e => choose(e.target.files?.[0] ?? null)}/>
    <label>Recording format<select value={format} onChange={e=>setFormat(e.target.value as typeof format)}><option value="audio">AudioStrobe · stereo</option><option value="spectra">SpectraStrobe · stereo RGB</option></select></label>
    {format==='spectra' && ready && <small>18.2 kHz reference {reference?'present':'awaiting signal'}</small>}
    <audio key={format+(file ? file.name+'-'+file.lastModified+'-'+file.size : 'empty')} ref={audio} controls={ready} onPlaying={event=>onPlayer(event.currentTarget)} onPause={()=>onPlayer(null)} onEnded={()=>onPlayer(null)} onPlay={() => void ctx.current?.resume().catch(e => setError(String(e)))}
      onError={() => { if (audio.current?.getAttribute('src')) setError('This browser could not play that recording.'); }}/>
    {ready && visible && <canvas width={300} height={70} ref={canvas} aria-label="Decoded stereo light channels"/>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
