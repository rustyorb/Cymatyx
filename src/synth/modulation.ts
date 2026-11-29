export const CARRIER = 19200;
export const ENCODE_LEVEL = 0.06;

// Smooth, bounded value noise at three time scales. Evaluated per audio block.
function noise(time: number, seed: number) {
  const i = Math.floor(time);
  const hash = (k: number) => {
    const n = Math.sin((k + seed) * 127.1) * 43758.5453;
    return n - Math.floor(n);
  };
  const f = time - i;
  return hash(i) + (hash(i + 1) - hash(i)) * f * f * (3 - 2 * f);
}
export function driftHz(seconds: number, low: number, high: number) {
  return low + (high - low) * (0.6 * noise(seconds / 13, 3) + 0.3 * noise(seconds / 5, 11) + 0.1 * noise(seconds / 2, 19));
}
export function pulseWindow(cycles: number, duty: number) {
  return cycles - Math.floor(cycles) < duty ? 1 : 0;
}

/** Quadrature demodulation over a 5 ms window (96 carrier cycles). */
export class StereoDecoder {
  private i = [0, 0];
  private q = [0, 0];
  private count = 0;
  private angle = 0;
  constructor(private rate: number) {}
  level = [0, 0];
  push(left: number, right: number) {
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle);
    this.i[0] += left * cos; this.q[0] += left * sin;
    this.i[1] += right * cos; this.q[1] += right * sin;
    this.angle = (this.angle + 2 * Math.PI * CARRIER / this.rate) % (2 * Math.PI);
    if (++this.count < Math.round(this.rate * 0.005)) return false;
    for (let ch = 0; ch < 2; ch++) {
      this.level[ch] = Math.min(1, 2 * Math.hypot(this.i[ch], this.q[ch]) / (this.count * ENCODE_LEVEL));
      this.i[ch] = this.q[ch] = 0;
    }
    this.count = 0;
    return true;
  }
}
