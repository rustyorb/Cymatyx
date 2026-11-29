import type { SpectrumPoint } from '../../engine/types';

/** Raw processed pulse trace from the last BioFrame (an engine artifact, passed as a prop, not a bus scalar). */
export function Scope({ waveform, label }: { waveform: number[]; label: string }) {
  const w = 300;
  const h = 80;
  const d =
    waveform.length > 1
      ? waveform.map((v, i) => `${i === 0 ? 'M' : 'L'} ${((i / (waveform.length - 1)) * w).toFixed(1)} ${(h / 2 - v * (h / 3.2)).toFixed(1)}`).join(' ')
      : '';
  return (
    <div className="glass trace-display p-1" role="img" aria-label={waveform.length ? label : `${label}: no samples`}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full block" preserveAspectRatio="none">
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="#3d3220" strokeWidth="0.5" />
        {d ? <path d={d} fill="none" stroke="#ffb648" strokeWidth="1.5" /> : null}
      </svg>
      <div className="label px-1" style={{ color: 'var(--color-nixie-dim)' }}>
        {label}
      </div>
    </div>
  );
}

export function Spectrum({ points }: { points: SpectrumPoint[] }) {
  const peak = Math.max(0, ...points.map((p) => p.power));
  const line = peak > 0 ? points.map((p) => `${(p.bpm - 45) * 2},${48 - (p.power / peak) * 44}`).join(' ') : '';
  return <figure className="glass spectrum-display" aria-label="Relative pulse spectrum from 45 to 180 BPM">
    <figcaption>Pulse spectrum · relative power</figcaption>
    <svg viewBox="0 0 270 50" preserveAspectRatio="none" aria-hidden="true">
      {line && <polyline points={line} fill="none" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
    <div className="spectrum-scale"><span>45</span><span>90</span><span>135</span><span>180 BPM</span></div>
  </figure>;
}
