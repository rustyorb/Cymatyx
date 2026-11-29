import {startTimeline} from './timeline';
import {capturePulseSample, finishPulseCapture} from '../sensor/pulseCapture';
import { useInstrumentSettings, cycleSeconds } from '../rules/breathingPatterns';
import { frequencies, useManualFrequency, type FrequencyAction } from '../synth/frequency';
import { bus } from '../bus/store';
import { createEngineClient, type EngineClient } from '../engine/client';
import { startCamera, type CameraHandle } from '../sensor/camera';
import { createSynth } from '../synth/graph';
import { modulate, type ParamPatch } from '../rules/modulate';
import { createCoach } from '../voice/coach';
import { probeTts, probeBrain } from '../voice/probe';
import { createSession } from './machine';
import type { BioFrame } from '../engine/types';

export const CALIBRATION_MS = 30_000;
export const CALIBRATION_MIN_READINGS = 5;
export const STALE_MS = 1500; // no engine frame for this long while live → the readouts go dark
const TICK_MS = 500;

const NO_READING = { bpm: null, hrv_rmssd: null, coherence: null, sqi: null, confidence: null, engine_method: null } as const;

/**
 * The loop, wired: camera → engine worker → bus ← rules (2 Hz) → synth. START is the user gesture
 * that unlocks audio, so the synth starts first; everything is torn down on END in reverse.
 * Every START is a generation; an END during startup bumps the generation, so the resumed start()
 * releases whatever it just acquired instead of reviving a session that already ended.
 */
export function createOrchestrator(workletUrl: string) {
  const session = createSession();
  const synth = createSynth(workletUrl, undefined, (e) => fail(e));
  const coach = createCoach({ changeFrequency });
  const DUCK = 0.35; // synth gain multiplier while the coach speaks
  let engine: EngineClient | null = null;
  let cam: CameraHandle | null = null;
  let prev: ParamPatch | null = null;
  let finishTimeline: ReturnType<typeof startTimeline> | null = null;
  let tick = 0;
  let calTimer = 0;
  let calBpm: number[] = [];
  let gen = 0;
  let ending: Promise<void> | null = null;
  let lastFrameAt = 0;
  let frameListener: (f: BioFrame) => void = () => {};

  let unsubscribeControls: (() => void) | undefined;
  function applyTuning() {
    if (!prev) return;
    const {pattern, volume} = useInstrumentSettings.getState();
    const out = { ...prev, ...useManualFrequency.getState(), breath_rate: cycleSeconds(pattern, prev.breath_rate), master_gain: prev.master_gain * volume * (bus.getState().signals.coach_speaking ? DUCK : 1) };
    synth.setParams(out);
    bus.getState().patch(out);
  }

  function changeFrequency(action: FrequencyAction): string {
    if (action.parameter === 'auto') {
      useManualFrequency.setState({}, true);
      applyTuning();
      return 'Adaptive tuning restored for both frequencies.';
    }
    const { label, min, max } = frequencies[action.parameter];
    if (!Number.isFinite(action.value) || action.value < min || action.value > max)
      return `The ${label.toLowerCase()} control accepts ${min} to ${max} hertz.`;
    useManualFrequency.setState({ [action.parameter]: action.value });
    applyTuning();
    return `${label} set to ${action.value} hertz${prev ? '.' : ' for session start.'}`;
  }

  const startCalibration = () => {
    calBpm = [];
    clearTimeout(calTimer);
    calTimer = window.setTimeout(() => {
      if (bus.getState().signals.session_state !== 'calibrating') return;
      // RSA baseline = HR swing over the guided-breath window; null when there is not enough evidence.
      const rsa = calBpm.length >= CALIBRATION_MIN_READINGS ? Math.round((Math.max(...calBpm) - Math.min(...calBpm)) * 10) / 10 : null;
      session.calibrated(rsa);
    }, CALIBRATION_MS);
  };

  const onFrame = (f: BioFrame) => {
    if (bus.getState().signals.cam_status === 'lost') return;
    lastFrameAt = Date.now();
    frameListener(f);
    bus.getState().patch({ bpm: f.bpm, hrv_rmssd: f.hrv, coherence: f.coherence, sqi: f.sqi, confidence: f.confidence, engine_method: f.method }, f.t);
    const s = bus.getState().signals;
    if (s.session_state === 'warming' && f.bpm !== null) {
      session.warmed();
      startCalibration(); // the 30 s starts when calibration starts, not when START was pressed
    } else if (s.session_state === 'calibrating' && f.bpm !== null) calBpm.push(f.bpm);
    else if (s.session_state === 'active') session.sample({ bpm: f.bpm, hrv: f.hrv, coherence: f.coherence });
  };

  const onStatus = (status: 'loading' | 'ready' | 'tracking' | 'lost') => {
    const s = bus.getState().signals;
    if (s.cam_status !== status) bus.getState().set('cam_status', status);
    // No face → the tracker cannot vouch for a reading: the tubes go dark until it is back.
    if (status === 'lost' && s.cam_status !== 'lost') bus.getState().patch({ ...NO_READING });
  };

  function fail(e: Error) {
    bus.getState().set('last_error', e.message);
    void end();
  }

  async function start() {
    const { goal, cam_device, session_state } = bus.getState().signals;
    if (session_state !== 'idle' && session_state !== 'summary') return;
    const my = ++gen;
    session.start(goal);
    finishTimeline = startTimeline();
    bus.getState().set('last_error', null);
    try {
      await synth.start();
      if (my !== gen) return; // ended while audio was starting (synth.stop already handled it)
      engine = createEngineClient(onFrame, fail);
      coach.start();
      const handle = await startCamera(cam_device, (sample) => {
        if (my !== gen) return;
        capturePulseSample(sample);
        engine?.push(sample, bus.getState().signals.method_select);
      }, onStatus, fail);
      if (my !== gen) {
        handle.stop(); // ended while the camera was opening: release it, do not revive the session
        return;
      }
      cam = handle;
      lastFrameAt = Date.now();
      bus.getState().set('cam_live', true);
      void probeTts(); // lamps light only if the servers answer
      void probeBrain();
    } catch (e) {
      if (my !== gen) return;
      finishTimeline?.();
      finishTimeline = null;
      await teardown();
      session.abort();
      bus.getState().set('last_error', e instanceof Error ? e.message : String(e));
      return;
    }
    unsubscribeControls = useInstrumentSettings.subscribe(applyTuning);
    prev = modulate({ bpm: null, coherence: null, goal }, null);
    applyTuning();
    tick = window.setInterval(() => {
      const s = bus.getState().signals;
      // watchdog: a live camera that stops producing frames must not leave the last reading lit
      if (s.cam_live && s.cam_status === 'tracking' && Date.now() - lastFrameAt > STALE_MS) onStatus('lost');
      else if (s.cam_live && s.bpm !== null && Date.now() - lastFrameAt > STALE_MS) bus.getState().patch({ ...NO_READING });
      if (s.session_state !== 'active' && s.session_state !== 'calibrating') return;
      prev = modulate({ bpm: s.bpm, coherence: s.coherence, goal: s.goal }, prev);
      applyTuning();
    }, TICK_MS);
  }

  async function teardown() {
    finishPulseCapture();
    unsubscribeControls?.();
    unsubscribeControls = undefined;
    clearInterval(tick);
    clearTimeout(calTimer);
    coach.stop(); // stops listening; a line already playing finishes
    cam?.stop();
    cam = null;
    engine?.terminate();
    engine = null;
    synth.stop();
    calBpm = [];
    prev = null;
    bus.getState().patch({ ...NO_READING, beat_hz: null, carrier_hz: null, pulse_depth: null, master_gain: null, breath_rate: null, cam_live: false, cam_status: 'off' });
  }

  function end(): Promise<void> {
    if (ending) return ending; // a second STOP while the first is still persisting is the same STOP
    gen++;
    ending = (async () => {
      const wasActive = bus.getState().signals.session_state === 'active';
      const hadCamera = !!cam;
      const timeline = finishTimeline?.();
      finishTimeline = null;
      await teardown();
      if (wasActive) {
        const rec = await session.end(timeline);
        void coach.sessionEnd(rec); // spoken from the record's numbers, after the live bus went dark
      } else if (hadCamera) await session.end(timeline,true);
      else session.abort();
    })().finally(() => {
      ending = null;
    });
    return ending;
  }

  return {
    start,
    end,
    ask: coach.ask,
    changeFrequency,
    dismiss: () => session.dismiss(),
    onFrame(fn: (f: BioFrame) => void) {
      frameListener = fn;
    },
    get regions() { return cam?.rects ?? null; },
    get video() {
      return cam?.video ?? null;
    },
    get stereo() { return synth.stereo; },
    get analyser() {
      return synth.analyser;
    },
  };
}
