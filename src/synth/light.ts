import { create } from 'zustand';

export const useLight = create(() => ({
  encode: false, phase: 0, duty: 0.5, widthMs: 0, ratio: 1/16, split: false,
  holdMs: 0, scanMs: 0, independent: 0, pattern: 'field', redLow: 0.25, redHigh: 2, redSeconds: 30,
}));
export const audioClock = { time: 0, cycles: 0, hz: 0, lightCycles: 0 };
