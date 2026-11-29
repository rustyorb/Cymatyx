import type { SynthParams } from './graph';
import { driftHz } from './modulation';
import { audioClock, useLight } from './light';

/** Equivalent Web Audio oscillator graph for browsers without AudioWorklet. */
export function oscillatorVoice(c: AudioContext, destination: AudioNode) {
  const stereo = c.createChannelMerger(2);
  const envelope = c.createGain();
  const master = c.createGain();
  const modulation = c.createGain();
  const pulse = c.createOscillator();
  master.gain.value = 0;
  pulse.connect(modulation).connect(envelope.gain);
  stereo.connect(envelope).connect(master).connect(destination);
  const layers = [1, 1.5, 2].flatMap(ratio => [0, 1].map(channel => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    gain.gain.value = 0.25 / ratio;
    osc.connect(gain).connect(stereo, 0, channel);
    osc.start();
    return { osc, gain, ratio, channel };
  }));
  pulse.start();
  const params = { beat_hz: 7.83, carrier_hz: 200, pulse_depth: 0.25, master_gain: 0, cardiac: 0, layer_gain: 1, drift_low:0, drift_high:12 };
  let previousTime = c.currentTime;
  let cycles = 0, lightCycles = 0;
  function update(patch: Partial<SynthParams>) {
    Object.assign(params, patch);
    const now = c.currentTime;
    const hz = params.drift_low ? driftHz(now, params.drift_low, params.drift_high) : params.beat_hz;
    const light = useLight.getState();
    cycles += (now - previousTime) * hz;
    lightCycles += (now - previousTime) * (light.independent || hz * light.ratio);
    previousTime = now;
    Object.assign(audioClock, {hz, cycles, lightCycles, time:now});
    const smooth = (param: AudioParam, value: number) => param.setTargetAtTime(value, c.currentTime, .05);
    layers.forEach(({ osc, gain, ratio, channel }) => {
      smooth(osc.frequency, params.carrier_hz * ratio + channel * hz);
      const available = params.carrier_hz * ratio + channel * hz < c.sampleRate / 2;
      smooth(gain.gain, available ? 0.25 / ratio * (ratio === 1 ? 1 : params.layer_gain) : 0);
    });
    smooth(pulse.frequency, hz);
    smooth(envelope.gain, 1 - params.pulse_depth / 2);
    smooth(modulation.gain, params.pulse_depth / 2);
    smooth(master.gain, params.master_gain * (1 + 0.35 * params.cardiac));
  }
  update({});
  const timer = window.setInterval(() => update({}), 50);
  return { update, stopClock() {clearInterval(timer);}, disconnect() { clearInterval(timer); layers.forEach(({ osc }) => osc.stop()); pulse.stop(); master.disconnect(); } };
}
