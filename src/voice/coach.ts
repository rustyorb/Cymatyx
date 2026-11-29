import { frequencyCommand, type FrequencyAction } from '../synth/frequency';
import { useFeedback, usePacer } from '../session/resonance';
import { answerReading } from './dialogue';
import { chat, type Message } from './brain';
import { bus } from '../bus/store';
import type { BusSignals, SessionState } from '../bus/types';
import { settings, type VoiceSettings } from './settings';
import { templateLine, validateLine, type Band, type Moment, type Trend, type CoachEvent } from './lines';
import { generateLine as brainGenerate } from './brain';
import { synthesize as ttsSynthesize } from './tts';
import { createPlayer, type Player } from './player';
import type { SessionRecord } from '../session/db';

export const MIN_GAP_MS = 40_000;
export const BRAIN_TIMEOUT_MS = 8_000;
export const TTS_TIMEOUT_MS = 15_000;
const BAND_LOW = 40;
const BAND_HIGH = 70;
const HYST = 5;

export interface CoachDeps {
  settings?: () => VoiceSettings;
  brain?: (m: Moment, signal: AbortSignal) => Promise<string>;
  tts?: (text: string, signal: AbortSignal) => Promise<Blob>;
  player?: Player;
  changeFrequency?: (action: FrequencyAction) => string;
  now?: () => number;
  variant?: () => number;
}

/** The listener. Reads the bus, never modulates audio params; speaks only about bus values. */
export function createCoach(deps: CoachDeps = {}) {
  const getSettings = deps.settings ?? (() => settings.getState());
  const now = deps.now ?? Date.now;
  const player = deps.player ?? createPlayer();
  const brain = deps.brain ?? ((m, signal) => brainGenerate(getSettings().brain, m, signal));
  const tts = deps.tts ?? ((text, signal) => ttsSynthesize(getSettings().tts, text, signal));
  let conversation: Message[] = [];
  let turn = 0;
  let answering = false;
  let variantCounter = 0;
  const variant = deps.variant ?? (() => variantCounter++);

  let unsub: (() => void) | null = null;
  let checkin = 0;
  let startedAt: number | null = null;
  let lastSpokeAt = -Infinity;
  let lastCoherence: number | null = null;
  let band: Band | null = null;
  let locked = false;
  let busy = false;
  let cueTimer = 0;
  let lastCue = '';
  const cueAudio = new Map<string,Blob>();
  let cueController: AbortController | undefined;
  let cueLoading = false;
  let retryCueAfter = 0;
  let cuePlayer: Player | undefined;
  function cueHand() {
    const {hz, epoch} = usePacer.getState();
    const s = bus.getState().signals;
    const config = getSettings();
    if (!useFeedback.getState().somatic || !hz || (s.session_state !== 'calibrating' && s.session_state !== 'active') ||
        !s.coach_enabled || !config.coach.enabled || !config.tts.enabled || answering || s.coach_listening || s.coach_speaking) {
      lastCue = '';
      cuePlayer?.stop();
      return;
    }
    const angle = (performance.now() - epoch) * hz * Math.PI / 500;
    const cue = Math.cos(angle) >= 0 ? 'Tense gently.' : 'Release.';
    const key = JSON.stringify(config.tts) + cue;
    const cached = cueAudio.get(key);
    if (!cached) {
      if (!cueLoading && now() >= retryCueAfter) {
        cueLoading = true;
        const controller = new AbortController();
        cueController = controller;
        void tts(cue,controller.signal).then(blob => {
          if (!controller.signal.aborted) cueAudio.set(key, blob);
        }).catch(() => { if (!controller.signal.aborted) {
          retryCueAfter = now() + 15000;
          bus.getState().set('tts_status','error');
        } })
          .finally(() => { if (cueController === controller) cueLoading = false; });
      }
      lastCue = cue;
      return;
    }
    if (lastCue === cue) return;
    lastCue = cue;
    cuePlayer ??= createPlayer();
    bus.getState().set('coach_last_line', cue);
    void cuePlayer.play(cached).catch(() => bus.getState().set('tts_status','error'));
  }
  let pending: { moment: Moment; force: boolean } | null = null;

  const bandOf = (c: number | null, prev: Band | null): Band | null => {
    if (c === null) return prev;
    if (prev === 'high') return c < BAND_HIGH - HYST ? (c < BAND_LOW ? 'low' : 'mid') : 'high';
    if (prev === 'low') return c >= BAND_LOW + HYST ? (c >= BAND_HIGH ? 'high' : 'mid') : 'low';
    if (prev === 'mid') return c >= BAND_HIGH + HYST ? 'high' : c < BAND_LOW - HYST ? 'low' : 'mid';
    return c >= BAND_HIGH ? 'high' : c >= BAND_LOW ? 'mid' : 'low';
  };

  const moment = (event: CoachEvent, extra: Partial<Moment> = {}): Moment => {
    const s = bus.getState().signals;
    const trend: Trend =
      s.coherence === null || lastCoherence === null ? 'unknown' : s.coherence - lastCoherence > 5 ? 'rising' : lastCoherence - s.coherence > 5 ? 'falling' : 'flat';
    return {
      event,
      goal: s.goal,
      minutes: startedAt === null ? 0 : (now() - startedAt) / 60_000,
      bpm: s.bpm,
      hrv: s.hrv_rmssd,
      coherence: s.coherence,
      breath_rate: s.breath_rate,
      rsa_baseline: s.rsa_baseline,
      band,
      trend,
      ...extra,
    };
  };

  async function compose(m: Moment): Promise<string | null> {
    const mode = getSettings().brain.mode;
    if (mode === 'off') return null;
    if (mode === 'llm') {
      try {
        const line = await brain(m, AbortSignal.timeout(BRAIN_TIMEOUT_MS));
        if (validateLine(line, m)) return line;
      } catch {
        /* fall through to the template */
      }
    }
    return templateLine(m, variant());
  }

  async function speak(text: string): Promise<void> {
    bus.getState().set('coach_last_line', text);
    const generation = turn;
    const s = getSettings().tts;
    if (!s.enabled) return;
    try {
      const blob = await tts(text, AbortSignal.timeout(s.output === 'local' ? 240000 : TTS_TIMEOUT_MS));
      if (generation !== turn || !getSettings().tts.enabled || bus.getState().signals.coach_listening) return;
      bus.getState().set('coach_speaking', true);
      await player.play(blob);
      bus.getState().set('tts_status', 'ok');
      if (bus.getState().signals.last_error?.startsWith('Voice jack:')) bus.getState().set('last_error', null);
    } catch (e) {
      bus.getState().patch({ tts_status: 'error', last_error: `Voice jack: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      bus.getState().set('coach_speaking', false);
    }
  }

  /** Rate-limited entry point for events. A newer pending moment replaces an older one; nothing interrupts a line in progress. */
  async function say(m: Moment, force = false): Promise<void> {
    if ((useFeedback.getState().somatic || useFeedback.getState().pace === 'vascular') && m.event !== 'session_end' && m.event !== 'test') return;
    if (!bus.getState().signals.coach_enabled || !getSettings().coach.enabled) return;
    if (!force && now() - lastSpokeAt < MIN_GAP_MS) return;
    if (answering || bus.getState().signals.coach_listening) return;
    if (busy) {
      pending = { moment: m, force };
      return;
    }
    busy = true;
    const generation = turn;
    try {
      const line = await compose(m);
      if (line && generation === turn && !bus.getState().signals.coach_listening && bus.getState().signals.coach_enabled && getSettings().coach.enabled) {
        lastSpokeAt = now();
        if (m.coherence !== null) lastCoherence = m.coherence;
        await speak(line);
      }
    } finally {
      busy = false;
      const next = pending;
      pending = null;
      if (next) void say(next.moment, next.force);
    }
  }

  function onBus(s: BusSignals, prev: BusSignals) {
    const state: SessionState = s.session_state;
    if (state !== prev.session_state) {
      if (state === 'calibrating') void say(moment('calibration_start'), true);
      if (state === 'active') {
        void say(moment('active_start'), true);
        clearInterval(checkin);
        checkin = window.setInterval(() => void say(moment('checkin')), Math.max(15, getSettings().coach.intervalS) * 1000);
      }
      if (state !== 'active') {
        clearInterval(checkin);
        checkin = 0;
      }
    }
    if (!locked && s.bpm !== null && (state === 'calibrating' || state === 'active')) {
      locked = true;
      void say(moment('first_lock'), true);
    }
    const nb = bandOf(s.coherence, band);
    if (nb !== band) {
      const had = band !== null;
      band = nb;
      if (had && state === 'active') void say(moment('band_change'));
    }
  }

  return {
    async ask(question: string): Promise<string> {
      if (busy || answering) throw new Error('Let the current line finish, then ask again.');
      const id = ++turn;
      answering = true;
      try {
        const signals = bus.getState().signals;
        const config = getSettings();
        const rails = /^\s*(?:please\s+)?set (?:the )?drift rails (?:to |from )?(\d+(?:\.\d+)?)\s*(?:hz\s*)?(?:to|and|-)\s*(\d+(?:\.\d+)?)\s*(?:hz|hertz)?[.!]?\s*$/i.exec(question);
        let driftReply: string | null = null;
        if (rails) {
          const low = Number(rails[1]), high = Number(rails[2]);
          if (low >= 0.01 && high <= 240 && low <= high) {
            useFeedback.setState({drift:true, low, high});
            driftReply = 'Drift is enabled from '+low+' to '+high+' hertz.';
          } else driftReply = 'Choose increasing drift rails between 0.01 and 240 hertz.';
        }
        const command = driftReply ?? frequencyCommand(question);
        let reply = typeof command === 'string' ? command : command && deps.changeFrequency
          ? deps.changeFrequency(command) : answerReading(question, signals);
        if (!command && config.brain.mode === 'llm') {
          const prompt = 'You are the conversational voice of Cymatyx. Answer the user briefly. Use the following current instrument readings. Null means unavailable. Pulse is estimated optically from color changes in the forehead and cheeks. The microphone is for spoken questions only. The user can say “set the beat to 10 Hz”, “set the carrier to 240 Hz”, or “resume adaptive tuning”. These commands also exist under Synth tuning. If asked to adjust without a clear setting, ask for the control and target Hz. Never claim a change from this discussion. ' + JSON.stringify({
            state: signals.session_state, goal: signals.goal, bpm: signals.bpm, rmssd_ms: signals.hrv_rmssd, coherence: signals.coherence,
            beat_hz: signals.beat_hz, carrier_hz: signals.carrier_hz, seconds_per_breath: signals.breath_rate, camera: signals.cam_status,
          });
          try {
            reply = await chat(config.brain, [{ role: 'system', content: prompt }, ...conversation, { role: 'user', content: question }], AbortSignal.timeout(20000), 180);
          } catch {
            reply = 'The conversation server is unavailable. ' + reply;
          }
        }
        if (turn !== id) throw new Error('The session changed. Ask again for the current readings.');
        conversation = [...conversation, { role: 'user' as const, content: question }, { role: 'assistant' as const, content: reply }].slice(-8);
        await speak(reply);
        return reply;
      } finally {
        answering = false;
      }
    },
    start() {
      retryCueAfter = 0;
      clearInterval(cueTimer);
      cueTimer = window.setInterval(cueHand, 50);
      conversation = [];
      turn++;
      startedAt = now();
      lastSpokeAt = -Infinity;
      lastCoherence = null;
      band = null;
      locked = false;
      pending = null;
      unsub?.();
      let prev = bus.getState().signals;
      unsub = bus.subscribe((st) => {
        const cur = st.signals;
        if (cur !== prev) {
          const p = prev;
          prev = cur;
          onBus(cur, p);
        }
      });
    },
    stop() {
      clearInterval(cueTimer);
      cueController?.abort();
      cueController = undefined;
      cueLoading = false;
      cueAudio.clear();
      cuePlayer?.stop();
      lastCue = '';
      turn++;
      conversation = [];
      unsub?.();
      unsub = null;
      clearInterval(checkin);
      checkin = 0;
      pending = null;
    },
    /** Spoken after the record exists; uses the record's numbers, not the (now dark) live bus. */
    sessionEnd(rec: SessionRecord) {
      return say(moment('session_end', { avgBpm: rec.avgBpm, peakCoherence: rec.peakCoherence, minutes: rec.duration / 60 }), true);
    },
    test: () => say(moment('test'), true),
    say,
    get player() {
      return player;
    },
  };
}
export type Coach = ReturnType<typeof createCoach>;
