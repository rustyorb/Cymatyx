import { useEffect, useRef, useState } from 'react';
import { bus } from '../../bus/store';
import { useSignal } from '../../bus/useSignal';

import { drawWaveField } from './waveField';
import { GOALS } from '../../rules/goals';
import { useManualFrequency } from '../../synth/frequency';

const methods = {
  field: 'Resonance field',
  sweep: 'Bilateral sweep',
  radial: 'Radial expansion',
  orbit: 'Orbital pursuit',
};
type Method = keyof typeof methods;

export function VisualEntrainment({ stereo, visible }: { stereo: AnalyserNode[], visible: boolean }) {
  const [enabled, setEnabled] = useState(false);
  const [method, setMethod] = useState<Method>('field');
  const [division, setDivision] = useState(16);
  const state = useSignal('session_state');
  const beat = useSignal('beat_hz');
  const surface = useRef<HTMLCanvasElement>(null);
  const goal = useSignal('goal');
  const carrier = useSignal('carrier_hz');
  const manual = useManualFrequency(s => s.carrier_hz);
  const tuning = manual ?? carrier ?? GOALS[goal].carrier_hz;
  const clock = stereo[0]?.context;
  const target = useRef<SVGGElement>(null);
  const phase = useRef(0);
  const active = enabled && !!clock && beat !== null && state !== 'idle' && state !== 'summary';

  useEffect(() => {
    const canvas = surface.current;
    if (!canvas || !visible || method !== 'field') return;
    const paint = () => drawWaveField(canvas, phase.current, tuning);
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    paint();
    return () => observer.disconnect();
  }, [visible, method, tuning, active]);

  useEffect(() => {
    if (!active) phase.current = 0;
    if (!active || !clock || !visible) return;
    let previous = clock.currentTime;
    let frame = 0;
    let lastPaint = -1;
    function draw() {
      if (!clock) return;
      const now = clock.currentTime;
      const hz = bus.getState().signals.beat_hz ?? 0;
      phase.current = (phase.current + (now - previous) * hz / division) % 1;
      previous = now;
      if (method === 'field' && surface.current) {
        if (now - lastPaint >= 1/30) {
          drawWaveField(surface.current, phase.current, tuning);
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
    return () => cancelAnimationFrame(frame);
  }, [active, clock, division, method, visible, tuning]);

  return <section className="module visual-entrainment" aria-label="Visual entrainment">
    <div className="panel-title"><h2>Visual entrainment</h2>
      <button type="button" className="btn-round" aria-label="Visual output" aria-pressed={enabled}
        onClick={() => setEnabled(!enabled)}>Visuals {enabled ? 'on' : 'off'}</button>
    </div>
    <div className="visual-controls">
      <label>Motion pattern<select className="jack-select" value={method}
        onChange={e => setMethod(e.target.value as Method)}>
        {Object.entries(methods).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
      <label>Beats per visual cycle<select className="jack-select" value={division}
        onChange={e => setDivision(Number(e.target.value))}>
        {[4, 8, 16, 32, 64].map(n => <option key={n}>{n}</option>)}
      </select></label>
    </div>
    <div className="visual-field">
      {method === 'field' ? <>
        <canvas ref={surface} aria-label="Simulated resonance field" />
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
    {active && <div className="screen-foot"><span>Audio beat {beat?.toFixed(2)} Hz</span>
      <span>Visual cycle {((beat ?? 0) / division).toFixed(2)} Hz</span></div>}
  </section>;
}
