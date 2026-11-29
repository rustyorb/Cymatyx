import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SOUNDSCAPES, buildSoundscapeChain } from './soundscapes';

interface Mix { master: number; levels: Record<string,number>; toneSolo: boolean }
export const useMix = create<Mix>()(persist((): Mix => ({master:0.5, levels:{}, toneSolo:false}), {name:'cymatyx-soundscapes'}));

export function connectMixer(ctx: AudioContext, destination: AudioNode) {
  const layers = new Map<string,{gain: GainNode; chain: ReturnType<typeof buildSoundscapeChain>}>();
  function apply() {
    const mix = useMix.getState();
    for (const {id} of SOUNDSCAPES) {
      const level = mix.toneSolo ? 0 : (mix.levels[id] ?? 0) * mix.master;
      let layer = layers.get(id);
      if (!layer && level > 0) {
        const chain = buildSoundscapeChain(ctx,id);
        const gain = ctx.createGain();
        gain.gain.value = 0;
        chain.output.connect(gain);
        gain.connect(destination);
        chain.source.start();
        chain.extras.forEach(node => node.start(ctx.currentTime));
        layer = {gain,chain};
        layers.set(id,layer);
      }
      layer?.gain.gain.setTargetAtTime(level * 0.25,ctx.currentTime,0.04);
    }
  }
  apply();
  const unsubscribe = useMix.subscribe(apply);
  return () => {
    unsubscribe();
    for (const {gain,chain} of layers.values()) {
      gain.gain.setTargetAtTime(0,ctx.currentTime,0.025);
      chain.source.stop(ctx.currentTime+0.15);
      chain.extras.forEach(node => node.stop(ctx.currentTime+0.15));
    }
  };
}
