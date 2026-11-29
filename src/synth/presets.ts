import type { Pace } from '../session/resonance';

export const rateBanks: Record<string, number[]> = {
  'Slow pacing': [0.01,0.025,0.03,0.04,0.05,0.075,0.1,0.125,0.15,0.2,0.25,0.5],
  'Delta-range rhythm': [0.75,1,1.5,2,2.5,3,3.5],
  'Theta-range rhythm': [4,4.5,5,5.5,6,6.5,7,7.5,7.83],
  'Alpha-range rhythm': [8,8.5,9,9.5,10,10.5,11,11.5,12],
  'Beta-range rhythm': [13,14,15,16,18,20,22,24,27,30],
  'Fast modulation': [32,35,40,45,50,55,60,72,80,90,100,120,144,160,200,240],
  'Schumann-inspired reference rates': [7.83,14.3,20.8,27.3,33.8],
  'Solfeggio pitch studies': [174,285,396,417,528,639,741,852,963],
  'Low and audible carriers': [8,16,20,32.7,55,65.4,110,128,174,200,220,240,256,285,396,417,432,440,528,639,741,852,963],
  'High and ultrasonic carriers': [1000,2000,4000,8000,12000,16000,18000,19200,20000,22000,24000,32000,40000],
};
interface Recipe {
  name: string; guide: string; beat: number; carrier: number; visual: number; pattern: string;
  pace?: Pace; cardiac?: boolean; gate?: boolean; somatic?: boolean; drift?: [number, number]; ratio?: number;
}
export const recipes: Recipe[] = [
  {name:'Wind down · slow delta', guide:'Listen to the slow amplitude swell and follow the expanding ring. Try a few cycles, then adjust the beat or visual speed to taste.', beat:1.5, carrier:110, visual:0.125, pattern:'radial'},
  {name:'Creative listening · theta', guide:'Keep your gaze soft on the bilateral sweep. Listen for the stereo pulse against a 220 Hz carrier.', beat:5.5, carrier:220, visual:0.25, pattern:'sweep'},
  {name:'Quiet attention · sensorimotor rhythm', guide:'Follow the orbit with your eyes while listening to a steady 13 Hz rhythm. Try 12 or 15 Hz from the bank for comparison.', beat:13, carrier:256, visual:0.3, pattern:'orbit'},
  {name:'Pitch comparison · 432 / 440', guide:'Start with this 432 Hz carrier. Route 440 Hz from the bank to Audio carrier to compare pitch while preserving the beat and field speed.', beat:8, carrier:432, visual:0.5, pattern:'field'},
  {name:'Solfeggio listening · 528', guide:'Listen to the sustained 528 Hz carrier. Explore the other named pitches under Solfeggio pitch studies while keeping the pulse constant.', beat:4, carrier:528, visual:0.25, pattern:'ganzfeld'},
  {name:'Schumann-inspired rhythm', guide:'Start with a 7.83 Hz beat. Route another reference rate to Audio beat and compare the linked field speed.', beat:7.83, carrier:196, visual:0, ratio:1/16, pattern:'field'},
  {name:'Pulse mirror', guide:'Face the camera and wait for pulse lock. Watch the field brighten and listen for the tone to swell with the optical pulse.', beat:4, carrier:128, visual:0.25, pattern:'field', cardiac:true},
  {name:'Coherence composition', guide:'Follow the ten-second guide. Upper harmonics fade in when your measured coherence reaches the threshold.', beat:7.83, carrier:200, visual:0.1, pattern:'radial', pace:'baroreflex', gate:true},
  {name:'Vascular tide', guide:'Breathe normally. Watch the guide cycle over about 33 seconds. Audio rules wait 15 seconds between response evaluations.', beat:0.03, carrier:110, visual:0.03, pattern:'ganzfeld', pace:'vascular'},
  {name:'Tension and release', guide:'Breathe normally. Gently tense your hand on the rising cue and release on the falling cue. A measured sweep peak sets the pace when available.', beat:6, carrier:174, visual:0.1, pattern:'radial', pace:'calibrated', somatic:true},
  {name:'Slow orbit', guide:'Follow the dot around its path. Compare the slow orbit with the two-hertz stereo beat.', beat:2, carrier:128, visual:0.125, pattern:'orbit'},
  {name:'Theta drift', guide:'Listen for the beat to wander between 4 and 8 Hz. The field follows one cycle per sixteen audio beats.', beat:6, carrier:220, visual:0, ratio:1/16, pattern:'field', drift:[4,8]},
  {name:'Alpha study', guide:'Compare a steady ten-hertz stereo beat with a slow bilateral sweep. Adjust either rate independently.', beat:10, carrier:240, visual:0.5, pattern:'sweep'},
  {name:'Focus / beta', guide:'Listen to the faster rhythm. The orbit completes one cycle per eight beats.', beat:16, carrier:256, visual:0, ratio:1/8, pattern:'orbit'},
  {name:'Gamma / forty', guide:'Listen for the texture of 40 Hz modulation. The field moves once per second.', beat:40, carrier:440, visual:1, pattern:'field'},
  {name:'Quadrature study', guide:'Compare the two halves of the field. The right side leads by a quarter cycle.', beat:4, carrier:200, visual:1, pattern:'split'},
  {name:'Fundamental and octave', guide:'Compare one audio pulse with two light pulses. Change the beat to move both together.', beat:1, carrier:220, visual:0, ratio:2, pattern:'strobe'},
  {name:'Red ramp', guide:'Watch a red field change rate between the two sweep endpoints. Adjust its ramp duration in Display timing.', beat:4, carrier:174, visual:0.25, pattern:'red'},
  {name:'Even field', guide:'Rest your gaze on a uniform field. Pulse feedback adds a luminance change after camera lock.', beat:0.1, carrier:110, visual:0.1, pattern:'ganzfeld', cardiac:true},
  {name:'Low carrier study', guide:'Compare an 8 Hz carrier with a higher carrier from the bank. What you hear depends on your headphones.', beat:1, carrier:8, visual:0.25, pattern:'field'},
];
