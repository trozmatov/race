// Zarralar hovuzi: hammasi oldindan ajratilgan joyda yashaydi, o'yin paytida yangi obyekt yaratilmaydi.
import { FX_MAX, SHAPE } from './stage.js';

const N = FX_MAX - 60, F = 16; // x y z vx vy vz hayot umr o'lcham burilish aylanish shakl nur r g b
export const rnd = (a, b) => a + Math.random() * (b - a);

export class Sparks {
  constructor() {
    this.p = new Float32Array(N * F);
    this.next = 0;
  }

  clear() {
    this.p.fill(0);
  }

  /** speed: har tomonga sochilishi; up: tepaga turtki; shape: SHAPE; add: 0..1 nur; c: [r, g, b] */
  spawn(x, y, z, speed, up, life, size, shape, add, c, spin = 0) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(rnd(-1, 1)), v = speed * rnd(0.35, 1), o = this.next * F, { p } = this;
    this.next = (this.next + 1) % N;
    p[o] = x; p[o + 1] = y; p[o + 2] = z;
    p[o + 3] = Math.cos(a) * Math.sin(b) * v; p[o + 4] = Math.sin(a) * Math.sin(b) * v; p[o + 5] = Math.cos(b) * v + up;
    p[o + 6] = p[o + 7] = life * rnd(0.6, 1); p[o + 8] = size * rnd(0.6, 1.3); p[o + 9] = Math.random() * 6; p[o + 10] = spin * rnd(-1, 1);
    p[o + 11] = shape; p[o + 12] = add; p[o + 13] = c[0]; p[o + 14] = c[1]; p[o + 15] = c[2];
  }

  /** d: soniya; wind: x bo'ylab; fall: og'irlik kuchi */
  flow(stage, d, wind = 0, fall = 13) {
    const { p } = this;
    for (let i = 0; i < N; i++) {
      const o = i * F;
      if (p[o + 6] <= 0) continue;
      p[o + 6] -= d;
      const k = Math.max(0, p[o + 6] / p[o + 7]), soft = p[o + 11] === SHAPE.soft, ring = p[o + 11] === SHAPE.ring, drag = Math.exp(-d * (soft ? 2.6 : 1.3));
      p[o + 3] = p[o + 3] * drag + wind * 0.35 * d;
      p[o + 4] *= drag;
      p[o + 5] = p[o + 5] * drag - (soft || ring ? 0 : fall) * d;
      for (let j = 0; j < 3; j++) p[o + j] += p[o + 3 + j] * d;
      p[o + 9] += p[o + 10] * d;
      const size = p[o + 8] * (soft ? 1.6 - k * 0.8 : ring ? 1 - k * k * 0.8 : 1);
      stage.particle(p[o], p[o + 1], p[o + 2], p[o], p[o + 1], p[o + 2], size, p[o + 9], p[o + 11], p[o + 12], p[o + 13], p[o + 14], p[o + 15], soft ? k * 0.45 : ring ? k * 0.5 : Math.min(1, k * 2.5));
    }
  }
}
