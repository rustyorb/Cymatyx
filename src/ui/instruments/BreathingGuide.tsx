import { breathPhase, patterns, useInstrumentSettings, type PatternId } from '../../rules/breathingPatterns';
import { useEffect, useRef } from 'react';
import { bus } from '../../bus/store';
import { useSignal } from '../../bus/useSignal';
import { useFeedback, usePacer } from '../../session/resonance';

/**
 * Paced-breath ring. Runs a clock while calibrating/active and writes `breath_phase` to the bus;
 * the ring renders only what the bus says. The clock reads `breath_rate` through a ref, so a slewed
 * rate change bends the current breath instead of restarting it from "inhale" every tick.
 */
export function BreathingGuide() {
  const hz = usePacer(s => s.hz);
  const state = useSignal('session_state');
  return hz && (state === 'active' || state === 'calibrating') ? <ResonanceGuide/> : <StandardGuide/>;
}

function ResonanceGuide() {
  const {hz, epoch, stage} = usePacer();
  const {somatic, pace} = useFeedback();
  const bar = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    function paint() {
      const angle = (performance.now() - epoch) / 1000 * hz * Math.PI * 2;
      const rising = Math.cos(angle) >= 0;
      const label = somatic ? rising ? 'Tense gently' : 'Release' : pace === 'vascular' && stage < 0 ? 'Breathe normally' : rising ? 'Inhale' : 'Exhale';
      if (bar.current) bar.current.style.transform = 'scaleX('+ (0.52 + 0.48*Math.sin(angle)) +')';
      if (cue.current) cue.current.textContent = label;
      frame = requestAnimationFrame(paint);
    }
    paint();
    return () => cancelAnimationFrame(frame);
  }, [hz, epoch, somatic, pace, stage]);
  return <div className="breath-unit"><div className="breath-title"><span>{stage >= 0 ? 'Sweep '+(stage+1)+'/7' : somatic ? 'Hand pacer' : 'Resonance guide'} · {hz} Hz</span><strong ref={cue}/></div>
    <div className="breath-track"><div ref={bar} className="resonance-bar"/></div></div>;
}

function StandardGuide() {
  const pattern = useInstrumentSettings(s => s.pattern);
  const rate = useSignal('breath_rate');
  const phase = useSignal('breath_phase');
  const state = useSignal('session_state');
  const running = state === 'calibrating' || state === 'active';
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const clock = useRef(0);

  useEffect(() => {
    if (!running) {
      clock.current = 0;
      if (bus.getState().signals.breath_phase !== null) bus.getState().set('breath_phase', null);
      return;
    }
    clock.current = 0;
    let last = performance.now();
    bus.getState().set('breath_phase','inhale');
    const id = setInterval(() => {
      const r = rateRef.current;
      if (!r) return;
      const now = performance.now();
      clock.current += (now - last)/1000;
      last = now;
      const next = breathPhase(pattern,r,clock.current).name;
      if (bus.getState().signals.breath_phase !== next) bus.getState().set('breath_phase', next);
    }, 100);
    return () => clearInterval(id);
  }, [running,pattern]);

  const expanded = phase === 'inhale' || phase === 'hold';
  const seconds = rate ? breathPhase(pattern,rate,clock.current).seconds : 1;
  return <div className="breath-unit">
    <label>Breathing pattern
      <select className="jack-select" value={pattern} onChange={e => useInstrumentSettings.setState({pattern:e.target.value as PatternId})}>
        <option value="adaptive">Adaptive · session goal</option>
        {Object.entries(patterns).map(([id,p]) => <option key={id} value={id}>{p.name}</option>)}
      </select>
    </label>
    <div role="status" aria-live="polite" aria-label={phase ? `Breathe: ${phase}` : 'Breathing guide idle'}>
    <div className="breath-title"><span>Breathing guide</span><strong>{phase ?? 'Standby'}</strong></div>
    <div className="breath-track"><i style={{ transform: `scaleX(${phase ? expanded ? 1 : 0.04 : 0})`, transitionDuration: `${seconds}s` }} /></div>
    </div>
  </div>;
}
