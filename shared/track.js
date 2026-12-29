import { LANES, TRACK_LENGTH } from './constants.js';

// Seed bir xil bo'lsa, natija ham har doim bir xil bo'ladigan tasodifiy sonlar (mulberry32).
export function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TURN_SHIFT = 13; // burilishda yo'l necha metr yonga ketadi

/**
 * Yo'l: { turns: [{ from, to, side }], items, boxes, ramps: [{ id, d, lane }] }
 * side: -1 chapga, 1 o'ngga. Ichki yo'lak shu tomonda. items: ⚡ nitro; boxes: sirli quti; ramps: tramplin (d: uchi).
 */
export function buildTrack(seed) {
  const rnd = makeRandom(seed);
  const turns = [];
  for (let d = 220; d < TRACK_LENGTH - 260;) {
    const to = d + 110 + rnd() * 50;
    const side = rnd() < 0.5 ? -1 : 1;
    turns.push({ from: d, to, side });
    d = to + 150 + rnd() * 80; // to'g'ri yo'l: tezlik yig'ishga yetadi
  }
  const items = [];
  let lane = 1;
  for (let d = 100; d < TRACK_LENGTH - 60; d += 95 + rnd() * 50) {
    // Har safar boshqa yo'lak: joyida turib yig'ib bo'lmaydi.
    lane = (lane + 1 + Math.floor(rnd() * (LANES - 1))) % LANES;
    items.push({ id: items.length, d, lane });
  }
  // To'g'ri yo'llar navbat bilan: juftida tramplin, toqida ikkita sirli quti. Birinchisida ham quti.
  const boxes = [], ramps = [];
  const row = (d) => { const free = Math.floor(rnd() * LANES); for (let l = 0; l < LANES; l++) if (l !== free) boxes.push({ id: `b${boxes.length}`, d, lane: l }); };
  row(150);
  turns.forEach((t, i) => {
    if (i % 2) return row(t.to + 65);
    const d = t.to + 45, near = items.filter((n) => Math.abs(n.d - d) < 20).map((n) => n.lane);
    let l = Math.floor(rnd() * LANES);
    while (near.includes(l)) l = (l + 1) % LANES;
    ramps.push({ id: `r${i}`, d, lane: l });
  });
  return { turns, items, boxes, ramps };
}

export const turnAt = (track, d) => track.turns.find((t) => d >= t.from && d < t.to) ?? null;

/** Yo'l o'rtasining yon siljishi (metr): faqat chizish uchun. */
export function centerAt(track, d) {
  let x = 0;
  for (const t of track.turns) {
    if (d <= t.from) break;
    const k = Math.min(1, (d - t.from) / (t.to - t.from));
    x += t.side * TURN_SHIFT * k * k * (3 - 2 * k);
  }
  return x;
}
