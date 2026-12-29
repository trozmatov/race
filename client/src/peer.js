import { MAX_SPEED } from '../../shared/constants.js';

const DELAY = 0.12; // soniya: ikki paket orasini silliqlash uchun zaxira
const MAX_GUESS = 0.3; // paket kechiksa, ko'pi bilan shuncha vaqt oldindan taxmin qilamiz

const mix = (a = 0, b = 0, k) => a + (b - a) * k;

/** Sherikning 15 Hz holatlaridan silliq harakat hosil qiladi (interpolatsiya). */
export class PeerMotion {
  constructor() {
    this.buffer = [];
    this.lastAt = 0;
  }

  push(s) {
    const last = this.buffer.at(-1);
    if (last && s.t <= last.t) return;
    this.buffer.push(s);
    this.lastAt = performance.now();
    if (this.buffer.length > 40) this.buffer.shift();
  }

  /** t: poyga vaqti (soniya). Natija: { d, lanePos, v, flags } yoki null */
  sample(t) {
    const { buffer } = this;
    if (!buffer.length) return null;
    const at = t - DELAY;
    let i = buffer.length - 1;
    while (i > 0 && buffer[i].t > at) i--;
    const a = buffer[i];
    const b = buffer[i + 1];
    if (b && at >= a.t) {
      const k = (at - a.t) / (b.t - a.t);
      const v = a.v + (b.v - a.v) * k;
      // Kechikish o'rnini tezlik bilan qoplaymiz, aks holda sherik doim orqada ko'rinadi.
      return { d: a.d + (b.d - a.d) * k + v * DELAY, lanePos: a.l + (b.l - a.l) * k, v, f: a.f, h: a.h, z: mix(a.z, b.z, k), r: Math.abs((b.r ?? 0) - (a.r ?? 0)) > 3 ? b.r : mix(a.r, b.r, k) };
    }
    const ahead = Math.max(0, Math.min(MAX_GUESS, at - a.t));
    return { d: a.d + Math.min(a.v, MAX_SPEED) * (ahead + DELAY), lanePos: a.l, v: a.v, f: a.f, h: a.h, z: a.z ?? 0, r: a.r ?? 0 };
  }
}
