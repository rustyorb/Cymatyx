import { getPreview, subscribePreview, stopPreview, SAMPLE_WIDTH, SAMPLE_HEIGHT, type CameraHandle } from '../../sensor/camera';
import type { BioFrame } from '../../engine/types';
import { CameraFeed } from './CameraFeed';
import { useSyncExternalStore } from 'react';
import { TallyLamp } from './TallyLamp';
import { useSignal } from '../../bus/useSignal';

/** The camera is never invisible: whenever it samples, it is on the rack, with its tally lit. */
export function SubjectMonitor({ video, regions, frame }: {
  video: HTMLVideoElement | null; regions?: CameraHandle['rects']; frame?: BioFrame | null;
}) {
  const status = useSignal('cam_status');
  const captions = { motion:'Face motion · waiting for a steady window', degraded:'Tracking with reduced support', collecting: 'Collecting pulse samples', weak: 'Weak pulse signal', disagreement: 'Waiting for regions to agree', settling: 'Stabilizing pulse', locked: 'Pulse locked' };
  const caption = status === 'tracking' ? captions[frame?.acquisition ?? 'collecting']
    : status === 'lost' || status === 'ready' ? 'Looking for face' : null;
  const preview = useSyncExternalStore(subscribePreview, getPreview);
  const state = useSignal('session_state');
  const source = preview?.video ?? video;
  return (
    <div className="camera-unit">
      <div className="flex justify-between items-center">
        <span className="tape">Camera</span>
        <TallyLamp />
      </div>
      <div className="glass aspect-4/3 overflow-hidden relative">
        <div className="absolute inset-0">{source && <CameraFeed source={source} />}</div>
        {source && status === 'tracking' && regions && source.videoWidth > 0 && (
          <svg className="tracking-overlay" aria-label="Forehead and cheek sampling regions"
            viewBox={`0 0 ${source.videoWidth} ${source.videoHeight}`} preserveAspectRatio="xMidYMid meet">
            <g transform={`scale(${source.videoWidth/SAMPLE_WIDTH} ${source.videoHeight/SAMPLE_HEIGHT})`}>
              {Object.entries(regions).map(([name,r]) => <rect key={name} x={r.x} y={r.y} width={r.w} height={r.h} vectorEffect="non-scaling-stroke" />)}
            </g>
          </svg>
        )}
        {source && caption && <div className="tracking-caption">
          <div>{caption}</div>
          {status === 'tracking' && frame?.lighting && <div>Lighting · {frame.lighting}</div>}
          {status === 'tracking' && frame?.confidence != null && <div>Pulse confidence · {Math.round(frame.confidence * 100)}%</div>}
        </div>}
        {!source && (
          <span className="absolute inset-0 flex items-center justify-center label" style={{ color: 'var(--color-nixie-dim)' }}>
            Camera offline
          </span>
        )}
      </div>
      {frame?.regions && <details className="roi-diagnostics"><summary>Optical diagnostics · {frame.fps} fps</summary>
        <p>{caption} · {frame.method?.toUpperCase()} · spectral prominence {frame.prominence?.toFixed(1)}</p>
        {frame.regions.map(r=><div key={r.name}>{r.name} · {r.bpm?r.bpm.toFixed(1)+' BPM':'—'} · SQI {r.sqi.toFixed(2)} · weight {Math.round(r.weight*100)}%</div>)}
        <small>Pulse rate uses the spectrum. Variability and coherence need resolved beat intervals.</small>
      </details>}
      {preview && (state === 'idle' || state === 'summary') && <button type="button" className="btn-round" onClick={stopPreview}>Turn camera off</button>}
    </div>
  );
}
