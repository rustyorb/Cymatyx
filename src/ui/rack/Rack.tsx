import { VisualEntrainment } from '../instruments/VisualEntrainment';
import { SessionDesign } from '../instruments/SessionDesign';
import {Composer} from '../instruments/Composer';
import {ExperimentLog} from '../instruments/ExperimentLog';
import { usePacer } from '../../session/resonance';
import { StereoScope } from '../instruments/StereoScope';
import { Mixer } from '../instruments/Mixer';
import { SessionClock, SessionTimeline } from '../instruments/SessionTimeline';
import { PulseCapture } from '../instruments/PulseCapture';
import { FrequencyControls } from '../instruments/FrequencyControls';
import type { FrequencyAction } from '../../synth/frequency';
import { useState } from 'react';
import type { CameraHandle } from '../../sensor/camera';
import type { BioFrame } from '../../engine/types';
import { TalkPanel } from '../instruments/TalkPanel';
import { Nixie } from '../instruments/Nixie';
import { VuMeter } from '../instruments/VuMeter';
import { GoalSelector } from '../instruments/GoalSelector';
import { PowerSwitch } from '../instruments/PowerSwitch';
import { BreathingGuide } from '../instruments/BreathingGuide';
import { Scope, Spectrum } from '../instruments/Scope';
import { SubjectMonitor } from '../instruments/SubjectMonitor';
import { CoachStrip } from '../instruments/CoachStrip';
import { useSignal, fmt } from '../../bus/useSignal';

export interface RackProps {
  visible?: boolean;
  stereo: AnalyserNode[];
  changeFrequency: (action: FrequencyAction) => string;
  onAsk: (question: string) => Promise<string>;
  frame: BioFrame | null;
  regions?: CameraHandle['rects'];
  video: HTMLVideoElement | null;
  onStart: () => void;
  onEnd: () => void;
}

/** Front of the rack: three modules, every readout a bus signal. */
export function Rack({ visible = true, stereo, changeFrequency, onAsk, frame, video, regions, onStart, onEnd }: RackProps) {
  const method = useSignal('engine_method');
  const sqi = useSignal('sqi');
  const rsa = useSignal('rsa_baseline');
  const state = useSignal('session_state');
  const err = useSignal('last_error');
  const camera = useSignal('cam_status');
  const stage = usePacer(s => s.stage);
  const [view, setView] = useState<'waveform' | 'spectrum' | 'stereo phase'>('waveform');
  const hint = state === 'warming'
    ? camera === 'loading' ? 'Opening camera and face tracker.' : camera === 'lost' ? 'Face the camera to acquire a signal.' : 'Hold still while the pulse trace settles.'
    : state === 'calibrating' ? stage >= 0 ? 'Follow the sinusoidal sweep guide.' : 'Follow the guide for the 30-second baseline.'
    : state === 'active' ? 'Audio is adapting to your readings.'
    : state === 'summary' ? 'Session complete.' : 'Wear headphones and face the camera.';
  return (
    <main className="workbench">
      <section className="transport" aria-label="Session controller">
        <div className="transport-mode"><span className="legend">Session mode</span><GoalSelector /></div>
        <div className="transport-start"><SessionClock /><span className="state" data-testid="session-state">{state}</span><PowerSwitch onStart={onStart} onEnd={onEnd} /></div>
      </section>
      {err && <div className="fault" role="alert">{err}</div>}
      <div className="bench-grid">
        <section className="signal-panel" aria-label="Bio-telemetry">
          <div className="panel-title"><h2>Signal monitor</h2>
            <div className="view-switch" role="group" aria-label="Signal display">
              {(['waveform','spectrum','stereo phase'] as const).map(v => <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}
            </div>
          </div>
          <div className="screen">
            {view === 'stereo phase' ? <StereoScope channels={stereo}/> : view === 'waveform' ? <Scope waveform={frame?.waveform ?? []} label="Pulse waveform" /> : <Spectrum points={frame?.spectrum ?? []} />}
            {view !== 'stereo phase' && !(view === 'waveform' ? frame?.waveform.length : frame?.spectrum.length) && <div className="screen-idle">{state === 'idle' || state === 'summary' ? 'Awaiting session' : 'Acquiring signal'}</div>}
          </div>
          <div className="screen-foot"><span>rPPG / {method?.toUpperCase() ?? 'Standby'}</span><span>Signal quality {sqi === null ? '—' : `${Math.round(sqi * 100)}%`}</span></div>
          <div className="readout-bank">
            <Nixie signal="bpm" label="Heart rate" unit="BPM" />
            <Nixie signal="hrv_rmssd" label="HRV" unit="ms" />
            <div className="meter"><VuMeter /></div>
          </div>
        </section>
        <section className="input-panel" aria-label="Session input">
          <h2>Session input</h2>
          <SubjectMonitor video={video} regions={regions} frame={frame} />
          <p className="input-hint">{hint}</p>
          <PulseCapture />
          <BreathingGuide />
          <div className="baseline">RSA baseline <strong>{fmt(rsa, 1)} BPM</strong></div>
        </section>
      </div>
      <SessionDesign change={changeFrequency}/>
      <Composer/>
      <FrequencyControls change={changeFrequency} />
      <VisualEntrainment stereo={stereo} visible={visible} />
      <Mixer stereo={stereo}/>
      <SessionTimeline/>
      <ExperimentLog/>
      <section className="voice-console" aria-label="Session voice">
        <div className="voice-readback"><h2>Voice console</h2><CoachStrip /></div>
        <TalkPanel onAsk={onAsk} />
      </section>
    </main>
  );
}
