import { create } from 'zustand';
import { bus } from '../bus/store';
import type { BusSignals } from '../bus/types';

export interface TimelinePoint {
  ms:number; bpm:number|null; coherence:number|null; beat:number|null; carrier:number|null;
  camera:BusSignals['cam_status'] | null;
}
export const useTimeline = create<{start:number|null; points:TimelinePoint[]; running:boolean}>(()=>({start:null,points:[],running:false}));

export function startTimeline() {
  const start = Date.now();
  let points:TimelinePoint[] = [];
  function capture(s:BusSignals) {
    const ms = Math.max(points.at(-1)?.ms ?? 0,Date.now()-start);
    const point = {ms,bpm:s.bpm,coherence:s.coherence,beat:s.beat_hz,carrier:s.carrier_hz,camera:s.cam_status};
    if (ms === points.at(-1)?.ms) points = [...points.slice(0,-1),point];
    else points = [...points,point];
    useTimeline.setState({start,points,running:true});
  }
  capture(bus.getState().signals);
  const timer = window.setInterval(()=>capture(bus.getState().signals),1000);
  const unsubscribe = bus.subscribe(({signals:s},{signals:p}) => {
    if (s.cam_status !== p.cam_status || (s.bpm === null) !== (p.bpm === null) ||
        s.beat_hz !== p.beat_hz || s.carrier_hz !== p.carrier_hz) capture(s);
  });
  return () => {
    clearInterval(timer);
    unsubscribe();
    capture(bus.getState().signals);
    useTimeline.setState({running:false});
    return points;
  };
}
export function elapsed(ms:number) {
  const seconds = Math.floor(ms/1000);
  return Math.floor(seconds/60).toString().padStart(2,'0') + ':' + (seconds%60).toString().padStart(2,'0');
}
