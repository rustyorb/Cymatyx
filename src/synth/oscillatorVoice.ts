import type { SynthParams } from './graph';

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
    return { osc, ratio, channel };
  }));
  pulse.start();
  const params = { beat_hz: 7.83, carrier_hz: 200, pulse_depth: 0.25, master_gain: 0 };
  function update(patch: Partial<SynthParams>) {
    Object.assign(params, patch);
    const smooth = (param: AudioParam, value: number) => param.setTargetAtTime(value, c.currentTime, .05);
    layers.forEach(({ osc, ratio, channel }) => smooth(osc.frequency, params.carrier_hz * ratio + channel * params.beat_hz));
    smooth(pulse.frequency, params.beat_hz);
    smooth(envelope.gain, 1 - params.pulse_depth / 2);
    smooth(modulation.gain, params.pulse_depth / 2);
    smooth(master.gain, params.master_gain);
  }
  update({});
  return { update, disconnect() { layers.forEach(({ osc }) => osc.stop()); pulse.stop(); master.disconnect(); } };
}
