import { useSignal } from '../../bus/useSignal';

export function VuMeter() {
  const coherence = useSignal('coherence');
  return <div className="coherence-display" role="img" aria-label={`Coherence ${coherence ?? 'no reading'}`}>
    <strong>{coherence ?? '--'}</strong>
    <span className="coherence-bars" aria-hidden="true">
      {Array.from({length:16}, (_, i) =>
        <i key={i} data-lit={coherence !== null && coherence > i * 100/16}/>)}
    </span>
    <span className="label">Coherence</span>
  </div>;
}
