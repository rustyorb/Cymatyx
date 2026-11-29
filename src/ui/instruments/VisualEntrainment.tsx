import { useEffect, useRef } from 'react';
import { bus } from '../../bus/store';
import { useSignal } from '../../bus/useSignal';

import { createField } from '../../composer/field';
import { drawWaveField } from './waveField';
import { GOALS } from '../../rules/goals';
import { useManualFrequency } from '../../synth/frequency';
import { audioClock, useLight } from '../../synth/light';
import { pulseAt, useFeedback } from '../../session/resonance';
import { LightTiming, paintLight } from './LightTiming';
import { AudioStrobePlayer } from './AudioStrobePlayer';
import {TransportMonitor} from './Composer';
import {ProtocolField} from './ProtocolField';

const methods = {
  field: 'Resonance field',
  sweep: 'Bilateral sweep',
  radial: 'Radial expansion',
  orbit: 'Orbital pursuit',
  strobe: 'Pulse field',
  split: 'Orthogonal phase · 90°',
  red: 'Red frequency ramp',
  ganzfeld: 'Ganzfeld · even field',
};
type Method = keyof typeof methods;

export function VisualEntrainment({ stereo, visible, precision, enabled, setEnabled, onPlayer }: { stereo: AnalyserNode[], visible: boolean, precision:boolean, enabled:boolean, setEnabled:(v:boolean)=>void, onPlayer:(player:HTMLAudioElement|null)=>void }) {
  const light = useLight();
  const method = light.pattern as Method;
  const flat = ['strobe','split','red','ganzfeld'].includes(method);
  const field = useRef<HTMLDivElement>(null);
  const timing = useRef<HTMLSpanElement>(null);
  const state = useSignal('session_state');
  const beat = useSignal('beat_hz');
  const gpuCanvas=useRef<HTMLCanvasElement>(null);
  const gpu=useRef<ReturnType<typeof createField>|null>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const goal = useSignal('goal');
  const carrier = useSignal('carrier_hz');
  const manual = useManualFrequency(s => s.carrier_hz);
  const manualBeat = useManualFrequency(s=>s.beat_hz);
  const tuning = manual ?? carrier ?? GOALS[goal].carrier_hz;
  const clock = stereo[0]?.context;
  const target = useRef<SVGGElement>(null);
  const phase = useRef(0);
  const active = enabled && !!clock && beat !== null && state !== 'idle' && state !== 'summary';

  useEffect(()=>{
    const canvas=gpuCanvas.current;
    if(!canvas || !visible || precision || method!=='field')return;
    try{gpu.current=createField(canvas);}catch{gpu.current=null;}
    const lost=()=>{gpu.current=null;surface.current && drawWaveField(surface.current,phase.current,tuning);};
    canvas.addEventListener('webglcontextlost',lost);
    return ()=>{canvas.removeEventListener('webglcontextlost',lost);gpu.current?.close();gpu.current=null;};
  },[method,precision,visible]);

  function renderField(canvas:HTMLCanvasElement,angle:number) {
    if(gpu.current){gpu.current.begin();gpu.current.resonance(angle,tuning);}
    else drawWaveField(canvas,angle,tuning,precision);
  }
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas || !visible || method !== 'field') return;
    const paint = () => renderField(canvas, active?phase.current:0);
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    paint();
    return () => observer.disconnect();
  }, [visible, method, tuning, active, precision]);

  useEffect(() => {
    if (!active) phase.current = 0;
    if (!active || !clock || !visible) return;
    let previous = clock.currentTime;
    let frame = 0;
    let lastPaint = -1;
    let frameMs = 1000/60;
    let lastReport = -1;
    const started = previous;
    let redCycles = 0;
    function draw() {
      if (!clock) return;
      const now = clock.currentTime;
      const dt = Math.max(0, now - previous);
      if (dt > 0 && dt < .1) frameMs += .1 * (dt * 1000 - frameMs);
      const hz = audioClock.hz || bus.getState().signals.beat_hz || 0;
      let rate = light.independent || hz * light.ratio;
      const elapsed = now - audioClock.time;
      if (method === 'red') {
        const ramp = 1 - Math.abs(1 - ((now-started)/light.redSeconds)%2);
        rate = light.redLow + (light.redHigh-light.redLow) * ramp;
        redCycles += dt * rate;
        phase.current = redCycles % 1;
      } else if (audioClock.hz) {
        const cycles = light.independent ? audioClock.lightCycles : audioClock.cycles * light.ratio;
        phase.current = (cycles + elapsed * rate) % 1;
      } else phase.current = (phase.current + dt * rate) % 1;
      if (field.current) field.current.style.filter = useFeedback.getState().cardiac
        ? 'brightness('+(1+0.35*pulseAt(performance.now()))+')' : '';
      if (timing.current && now - lastReport > .3) {
        timing.current.textContent = 'Audio '+hz.toFixed(2)+' Hz · Visual '+rate.toFixed(3)+' Hz · Frame '+frameMs.toFixed(1)+' ms'
          + (rate > 500/frameMs ? ' · Above display Nyquist rate' : '');
        lastReport = now;
      }
      previous = now;
      if (flat && surface.current) {
        paintLight(surface.current, method, phase.current, rate, frameMs);
        frame = requestAnimationFrame(draw);
        return;
      }
      if (method === 'field' && surface.current) {
        if (now - lastPaint >= 1/30) {
          renderField(surface.current, phase.current);
          lastPaint = now;
        }
        frame = requestAnimationFrame(draw);
        return;
      }
      const angle = phase.current * 2 * Math.PI;
      const x = Math.sin(angle);
      const transform = method === 'sweep' ? `translate(${x * 175} 0)`
        : method === 'orbit' ? `translate(${x * 145} ${-Math.cos(angle) * 46})`
        : `scale(${0.73 - 0.25 * Math.cos(angle)})`;
      target.current?.setAttribute('transform', transform);
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => { cancelAnimationFrame(frame); if (field.current) field.current.style.filter = ''; };
  }, [active, clock, light, method, flat, visible, tuning, precision]);

  return <section className="module visual-entrainment" aria-label="Visual entrainment">
    <div className="panel-title"><h2>{precision?'Oscillator field':'Resonance field'}</h2>
      <button type="button" className="btn-round" aria-label="Visual output" aria-pressed={enabled}
        onClick={() => setEnabled(!enabled)}>Visuals {enabled ? 'on' : 'off'}</button>
    </div>
    <div className="field-register"><span>Carrier <b>{tuning} Hz</b></span><span>Beat <b>{beat ?? manualBeat ?? GOALS[goal].beat_hz} Hz</b></span><span>Pattern <b>{methods[method]}</b></span></div>
    <div className="visual-controls">
      <label>Motion pattern<select className="jack-select" value={method}
        onChange={e => useLight.setState({pattern:e.target.value, split:e.target.value === 'split'})}>
        {Object.entries(methods).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
      <label>Visual rhythm<select className="jack-select" value={light.independent ? 'free' : light.ratio}
        onChange={e => e.target.value === 'free' ? useLight.setState({independent:1}) : useLight.setState({ratio:+e.target.value, independent:0})}>
        <option value="free">Independent Hz</option>
        {[1/64,1/32,1/16,1/8,1/4,1/2,1,2].map(n => <option key={n} value={n}>{n < 1 ? 'One per '+1/n+' beats' : n+' × audio beat'}</option>)}
      </select></label>
    </div>
    <div className="visual-field" ref={field}>
      <ProtocolField visible={visible && active}/>
      {flat && active ? <canvas ref={surface} width={600} height={180} aria-label={methods[method]}/> : method === 'field' ? <>
        <canvas ref={surface} aria-label="Carrier interference geometry" />
        {!precision && <canvas ref={gpuCanvas} aria-hidden="true"/>}
        {!active && <span className="field-caption">{enabled ? 'Armed · waiting for session audio' : 'Static preview · visuals off'}</span>}
      </> : active ? <svg viewBox="-210 -65 420 130" role="img" aria-label={methods[method]}>
        <g fill="none" stroke="currentColor" opacity=".18">
          {method === 'sweep' && <path d="M-175 0H175"/>}
          {method === 'orbit' && <ellipse rx="145" ry="46"/>}
        </g>
        <g key={method} ref={target} fill="currentColor">
          {method === 'radial' ? [23, 42, 60].map(r =>
            <circle key={r} r={r} fill="none" stroke="currentColor" strokeWidth="2.5"/>)
            : <circle r="8"/>}
        </g>
      </svg> : <span>{enabled ? 'Armed · waiting for session audio' : 'Visual output off'}</span>}
    </div>
    {active && <div className="screen-foot"><span ref={timing}/></div>}
    <TransportMonitor/>
    <LightTiming/>
    <AudioStrobePlayer onPlayer={onPlayer} visible={visible && enabled}/>
  </section>;
}
