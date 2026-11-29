import { useLight } from '../../synth/light';
import { NumberSetting } from './SessionDesign';

// Average the requested square wave over the modeled hold interval.
export function exposure(cycles: number, duty: number, span: number) {
  const area = (x: number) => Math.floor(x) * duty + Math.min(x - Math.floor(x), duty);
  return span > 1e-8 ? (area(cycles + span) - area(cycles)) / span : Number(cycles - Math.floor(cycles) < duty);
}
export function paintLight(canvas: HTMLCanvasElement, pattern: string, cycles: number, hz: number, frameMs: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const light = useLight.getState();
  const duty = light.widthMs ? Math.min(1, light.widthMs * hz / 1000) : light.duty;
  const bands = light.scanMs ? 24 : 1;
  const split = light.split || pattern === 'split';
  const hold = (light.holdMs || frameMs) * hz / 1000;
  for (let y = 0; y < bands; y++) {
    for (let x = 0; x < (split ? 2 : 1); x++) {
      const phase = cycles + light.phase / 360 + x / 4 + (y + 0.5) / bands * light.scanMs * hz / 1000;
      const level = pattern === 'ganzfeld' ? 0.55 : pattern === 'red' ? (1 + Math.sin(2*Math.PI*phase))/2 : exposure(phase, duty, hold);
      const shade = Math.round(32 + 70 * level);
      ctx.fillStyle = pattern === 'red' ? 'rgb('+shade+',0,0)' : 'rgb('+shade+','+Math.round(shade*.88)+','+Math.round(shade*.76)+')';
      const w = canvas.width / (split ? 2 : 1), h = canvas.height / bands;
      ctx.fillRect(x*w, y*h, w, Math.ceil(h));
    }
  }
}

export function LightTiming() {
  const l = useLight();
  return <details className="light-settings"><summary>Display timing and hardware output</summary>
    <p>Flashing light, especially red flicker, can trigger photosensitive seizures. Use the even field for a steady surface. Visuals on/off controls the screen. Hardware output has its own switch.</p>
    <div className="design-grid"><NumberSetting label="Independent visual Hz (0 = linked)" value={l.independent} min={0} max={240} change={independent => useLight.setState({independent})}/>
      <NumberSetting label="Strobe phase (degrees)" value={l.phase} min={0} max={360} change={phase => useLight.setState({phase})}/>
      <label>Duty cycle<select value={l.duty} onChange={e => useLight.setState({duty:+e.target.value, widthMs:0})}>
        {[0.1,0.25,0.5,0.75,1].map(v => <option key={v} value={v}>{v*100}%</option>)}</select></label>
      <NumberSetting label="Pulse width ms (0 = duty)" value={l.widthMs} min={0} max={10000} change={widthMs => useLight.setState({widthMs})}/>
      <NumberSetting label="Panel hold / MPRT model ms (0 = frame)" value={l.holdMs} min={0} max={100} change={holdMs => useLight.setState({holdMs})}/>
      <NumberSetting label="Top-to-bottom scan model (ms)" value={l.scanMs} min={0} max={100} change={scanMs => useLight.setState({scanMs})}/>
      <NumberSetting label="Red sweep from (Hz)" value={l.redLow} min={0.01} max={240} change={redLow => useLight.setState({redLow})}/>
      <NumberSetting label="Red sweep to (Hz)" value={l.redHigh} min={0.01} max={240} change={redHigh => useLight.setState({redHigh})}/>
      <NumberSetting label="One-way sweep (seconds)" value={l.redSeconds} min={1} max={600} change={redSeconds => useLight.setState({redSeconds})}/>
      <label><input type="checkbox" checked={l.encode} onChange={e => useLight.setState({encode:e.target.checked})}/> AudioStrobe output · 19.2 kHz stereo</label>
    </div><p>Hardware output uses AudioWorklet and a sample rate above 38.4 kHz. Connect a compatible decoder. Keep a normal listening level even if you cannot hear the carrier. Hold time and scan-out preview how a panel can blend phases across rows. Actual light timing requires a photodiode measurement.</p>
  </details>;
}
