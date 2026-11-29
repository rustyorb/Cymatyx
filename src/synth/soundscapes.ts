/**
 * @module soundscapes
 * Procedural ambient soundscapes generated entirely with the Web Audio API —
 * no audio asset files required. Each soundscape is built from a looping noise
 * buffer routed through filters (and, for some, a slow LFO) to evoke rain,
 * ocean waves, a wind bed, or warm brown noise.
 */

export type NoiseColor = 'white' | 'pink' | 'brown';

export interface SoundscapeDef {
  id: string;
  name: string;
  description: string;
  /** Accent color (hex) for the mixer UI */
  color: string;
  /** Base noise color used to synthesize the bed */
  noise: NoiseColor;
}

export const SOUNDSCAPES: SoundscapeDef[] = [
  { id: 'rain',  name: 'Rain',        description: 'Steady rainfall bed', color: '#38bdf8', noise: 'white' },
  { id: 'ocean', name: 'Ocean',       description: 'Slow rolling waves',  color: '#22d3ee', noise: 'brown' },
  { id: 'wind',  name: 'Wind',        description: 'Airy high-desert wind', color: '#a3a3a3', noise: 'pink' },
  { id: 'brown', name: 'Brown Noise', description: 'Deep warm masking',   color: '#d97706', noise: 'brown' },
];

export function getSoundscape(id: string): SoundscapeDef | undefined {
  return SOUNDSCAPES.find((s) => s.id === id);
}

/**
 * Generate a looping noise AudioBuffer of the given color.
 * White = flat spectrum, Pink ≈ -3dB/oct, Brown ≈ -6dB/oct (integrated white).
 */
export function makeNoiseBuffer(ctx: BaseAudioContext, color: NoiseColor, seconds = 3): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (color === 'white') {
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  } else if (color === 'brown') {
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  } else {
    // pink — Paul Kellet's economical filter
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  }
  // Clamp to [-1, 1] to avoid hard clipping when integrated/summed noise overshoots
  for (let i = 0; i < length; i++) {
    if (data[i] > 1) data[i] = 1; else if (data[i] < -1) data[i] = -1;
  }
  return buffer;
}

export interface SoundscapeChain {
  /** Looping source node (already started by the caller) */
  source: AudioBufferSourceNode;
  /** Final output node to connect into a per-layer gain */
  output: AudioNode;
  /** Extra nodes (e.g. LFOs) to start/stop alongside the source */
  extras: Array<{ start: (t: number) => void; stop: (t: number) => void }>;
  /** Every audio node created for this chain, for teardown/disconnect */
  nodes: AudioNode[];
}

/**
 * Build the audio graph for a given soundscape id. Returns the source (to be
 * started/stopped by the caller), the output node, and any extra timed nodes.
 */
export function buildSoundscapeChain(ctx: AudioContext, id: string): SoundscapeChain {
  const def = getSoundscape(id) ?? SOUNDSCAPES[0];
  const source = ctx.createBufferSource();
  source.buffer = makeNoiseBuffer(ctx, def.noise);
  source.loop = true;

  const extras: SoundscapeChain['extras'] = [];
  const nodes: AudioNode[] = [];
  let output: AudioNode = source;

  if (def.id === 'rain') {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 800;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 0.5;
    source.connect(hp).connect(bp);
    output = bp;
    nodes.push(hp, bp);
  } else if (def.id === 'ocean') {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    // Slow LFO on the cutoff to simulate waves swelling in and out
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 320;
    lfo.connect(lfoGain).connect(lp.frequency);
    source.connect(lp);
    output = lp;
    nodes.push(lp, lfo, lfoGain);
    extras.push({ start: (t) => lfo.start(t), stop: (t) => { try { lfo.stop(t); } catch { /* noop */ } } });
  } else if (def.id === 'wind') {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 1.2;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain).connect(bp.frequency);
    source.connect(bp);
    output = bp;
    nodes.push(bp, lfo, lfoGain);
    extras.push({ start: (t) => lfo.start(t), stop: (t) => { try { lfo.stop(t); } catch { /* noop */ } } });
  } else {
    // brown — gentle lowpass to warm it further
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    source.connect(lp);
    output = lp;
    nodes.push(lp);
  }

  nodes.push(source);
  return { source, output, extras, nodes };
}
