import {useEffect,useState} from 'react';
import { useSignal, fmt } from '../../bus/useSignal';
import type { BusSignals } from '../../bus/types';

type NumericKey = { [K in keyof BusSignals]: BusSignals[K] extends number | null ? K : never }[keyof BusSignals];

/** A nixie tube can only show a bus signal. null → dark tube reading "--". */
export function Nixie({ signal, label, digits = 0, unit }: { signal: NumericKey; label: string; digits?: number; unit?: string }) {
  const live = useSignal(signal),last=useSignal('last_pulse'),degraded=useSignal('pulse_degraded');
  const [now,tick]=useState(Date.now);
  const holding=signal==='bpm' && live===null && !!last;
  useEffect(()=>{if(!holding)return;tick(Date.now());const id=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(id);},[holding]);
  const age=last?Math.max(0,Math.floor((now-last.at)/1000)):0;
  const held=holding && age<8;
  const v=held?last.bpm:live;
  const quality=signal!=='bpm'?'':held?'Last valid · '+age+' s ago':live===null?'Unavailable':degraded?'Degraded':'Live';
  return (
    <div className="glass px-4 py-2 text-center" role="status" aria-label={`${label}: ${v === null ? 'no reading' : fmt(v, digits)+(quality?' · '+quality:'')}`}>
      <div className={`nixie ${v === null ? 'nixie-off' : ''}`}>{fmt(v, digits)}</div>
      <div className="label" style={{ color: 'var(--color-nixie-dim)' }}>
        {label}
        {unit ? ' · '+unit : ''}{quality && <small className="pulse-quality">{quality}</small>}
      </div>
    </div>
  );
}
