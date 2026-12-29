// Kamon o'yinining muhiti: ikki minora, daryo, tepaliklar, o'rmon, o't va pechak. Bir marta quriladi.
// Devor o'lchamlari shared/archery.js dagi SILL, MERLON, SLOT dan olinadi: o'q nimaga tegsa, ko'z ham shuni ko'radi.
import { DIST, MERLON, SILL, SLOT, SLOTS } from '../../shared/archery.js';
import { Geo, rgb } from './archergl.js';
import { PALETTE } from './archerstyle.js';
import { MAT } from './archertex.js';

export const HALF = 26, BACK = 16, GROUND = -46;
export const POLES = [-HALF - 2, HALF + 2]; // minorachalar (va bayroqlar) x i
const GAP = 4.6; // ochiq joyning yarim eni (wallAt bilan bir xil)
const C = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, rgb(v)]));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 11.3) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a, b, v) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const bend = (x) => Math.sin(x / 60) * 9;

/** Yer balandligi: o'rtada vodiy va daryo, chetga qarab tepaliklar */
export function groundAt(x, y) {
  const r = Math.hypot(x, y * 0.95), river = Math.abs(y - bend(x));
  const hills = smooth(95, 330, r) * (46 + 17 * Math.sin(x * 0.014 + 1.1) * Math.cos(y * 0.012) + 9 * Math.sin(x * 0.031 + y * 0.022));
  const soft = (Math.sin(x * 0.07) * Math.cos(y * 0.06) + 1) * 1.1 * smooth(12, 30, river);
  return GROUND + (hills + soft) * smooth(9, 60, river) - 2.5 * (1 - smooth(8, 15, river));
}

function land(g) {
  const M = 72, at = (i) => { const t = i / M * 2 - 1; return Math.sign(t) * Math.abs(t) ** 1.45 * 470; };
  const point = (i, j) => { const x = at(i), y = at(j); return [x, y, groundAt(x, y)]; };
  const normal = ([x, y]) => {
    const n = [groundAt(x - 3, y) - groundAt(x + 3, y), groundAt(x, y - 3) - groundAt(x, y + 3), 6], l = Math.hypot(...n);
    return n.map((v) => v / l);
  };
  const colorAt = ([x, y, z]) => {
    const river = Math.abs(y - bend(x)), base = mix(C.grass, C.forest, smooth(80, 230, Math.hypot(x, y)) * 0.85);
    const sand = mix(base, C.stone, (1 - smooth(11, 17, river)) * 0.8);
    return mix(sand, C.gold, Math.max(0, Math.sin(x * 0.05 + 2) * Math.cos(y * 0.043)) * 0.18 * (z < 0 ? 1 : 0));
  };
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const q = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      g.paint(colorAt(q[k]), MAT.grass);
      g.v(...q[k], ...normal(q[k]), q[k][0] / 22, q[k][1] / 22);
    }
  }
  g.paint(C.river, MAT.water);
  for (let x = -460; x < 460; x += 20) {
    const z = GROUND - 0.9;
    g.quad([x, bend(x) - 13, z], [x + 20, bend(x + 20) - 13, z], [x + 20, bend(x + 20) + 13, z], [x, bend(x) + 13, z], [0, 0, 1]);
  }
}

function fir(g, x, y, k, seed) {
  const z = groundAt(x, y) - 1, tone = mix(C.forest, seed % 3 ? C.night : C.grass, 0.12 + hash(seed) * 0.22), far = Math.hypot(x, y) > 190, n = far ? 6 : 9;
  g.paint(C.leather, MAT.bark);
  g.lathe(x, y, [[z, 1.1 * k], [z + 9 * k, 0.7 * k]], 5, 2, 8);
  const tiers = far ? 3 : 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, r = (7.4 - t * 5.6) * k * (0.92 + hash(seed + i) * 0.16), z0 = z + (5 + t * 27) * k, tall = (30 / tiers + 6.5) * k;
    g.paint(mix(tone, C.night, 0.3 * (1 - t)), MAT.needles, { sway: 0.12 + t * 0.35 });
    g.lathe(x, y, [[z0 + 1.6 * k, r * 0.3], [z0, r], [z0 + tall * 0.4, r * 0.62], [z0 + tall, 0.05]], n, 5, 9);
  }
}

function oak(g, x, y, k, seed) {
  const z = groundAt(x, y) - 1;
  g.paint(C.leather, MAT.bark);
  g.lathe(x, y, [[z, 1.7 * k], [z + 14 * k, 1 * k]], 6, 2, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + seed, r = (6.2 - i * 0.7) * k, ox = x + Math.cos(a) * 3.8 * k, oy = y + Math.sin(a) * 3.8 * k, z0 = z + (10 + i * 3.4) * k;
    g.paint(mix(mix(C.ivy, C.gold, 0.12 + hash(seed + i) * 0.22), C.night, 0.14), MAT.needles, { sway: 0.4 });
    g.lathe(ox, oy, [[z0, 0.1], [z0 + r * 0.25, r * 0.75], [z0 + r * 0.8, r], [z0 + r * 1.35, r * 0.78], [z0 + r * 1.65, 0.1]], 9, 4, 8);
  }
}

/** Devordagi pechak: osilgan barg to'plamlari. face: devorning tashqi tomoni (y bo'yicha) */
function ivy(g, x, top, y, face, wide, tall, n, seed) {
  for (let i = 0; i < n; i++) {
    const t = hash(seed + i * 3.1), px = x + (hash(seed + i * 7.7) - 0.5) * wide * (1 - t * 0.65), pz = top - t * tall, r = 0.8 + hash(seed + i) * 0.9, a = (hash(i + seed * 2) - 0.5) * 1.4;
    const out = y + face * (0.25 + hash(i * 5 + seed) * 0.7), c = Math.cos(a) * r, s = Math.sin(a) * r;
    g.paint(mix(mix(C.ivy, C.forest, hash(i)), C.gold, hash(i * 3) * 0.22), MAT.leaves);
    g.card([px - c + s, out, pz - s - c], [px + c + s, out, pz + s - c], [px + c - s, out + face * 0.5, pz + s + c], [px - c - s, out + face * 0.5, pz - s + c], 0.12, [0.1, face * 0.6, 0.79]);
  }
}

function tuft(g, x, y, z, size, turn, color, sway = 0.22) {
  for (const a of [turn, turn + 1.57]) {
    const c = Math.cos(a) * size, s = Math.sin(a) * size;
    g.paint(color, MAT.tuft);
    g.card([x - c, y - s, z], [x + c, y + s, z], [x + c, y + s, z + size * 1.7], [x - c, y - s, z + size * 1.7], sway * size);
  }
}

/** k: 1 birinchi o'yinchi tomoni (y > 0), -1 ikkinchisi */
function tower(g, k) {
  const front = k * (DIST / 2 - 3), back = front + k * BACK, light = mix(C.stone, C.cream, 0.18), dark = mix(C.stone, C.haze, 0.2);
  g.ao = (x, y, z) => (z < -8 ? 0.62 + 0.38 * smooth(GROUND, -8, z) : z > -7.6 && z < -4.2 ? 0.72 : 1);
  g.paint(C.stone, MAT.stone);
  g.block(-HALF, HALF, front, back, GROUND - 2, -4.5, 0.4);
  g.block(-HALF, HALF, front, front + k * 1.8, -4.5, SILL - 0.7, 0.15);
  g.block(-HALF, HALF, back - k * 1.6, back, -4.5, 8.4, 0.15);
  g.paint(light, MAT.stone);
  g.block(-HALF - 0.2, HALF + 0.2, back - k * 1.9, back + k * 0.3, 8.4, 9, 0.12);
  // karniz va tirgaklar: yon tushgan nur soya chizsin
  g.block(-HALF - 0.4, HALF + 0.4, front - k * 0.7, front, -4.6, -3.6, 0.2);
  g.paint(dark, MAT.stone);
  for (let x = -HALF + 3; x < HALF; x += 4) g.block(x - 0.6, x + 0.6, front - k * 0.6, front, -6, -4.6, 0.15);
  for (const x of [-19.5, -6.5, 6.5, 19.5]) {
    g.paint(C.stone, MAT.stone);
    g.block(x - 1.7, x + 1.7, front - k * 1.5, front, GROUND - 2, -9, 0.25);
    g.paint(light, MAT.stone);
    g.block(x - 1.9, x + 1.9, front - k * 1.7, front, -9, -8.2, 0.25);
  }
  // pol
  g.paint(dark, MAT.cobble);
  g.quad([-HALF, front, 0], [HALF, front, 0], [HALF, back, 0], [-HALF, back, 0], [0, 0, 1], 12);

  // tokcha va tishlar: ochiq joylar aynan wallAt() dagidek
  g.paint(light, MAT.stone);
  for (let i = 0; i <= 16; i++) { // alohida plitalar: yashiringanda ko'z oldida turadi
    const x = Math.max(-HALF, -HALF + (i - 0.5) * 3.25), to = Math.min(HALF, -HALF + (i + 0.5) * 3.25), v = 0.86 + hash(i * 3 + k) * 0.18;
    g.paint(light.map((c) => c * v), MAT.stone);
    g.block(x + 0.01, to - 0.01, front - k * 0.4, front + k * 2.2, SILL - 0.7, SILL, 0.035, 5);
  }
  let from = -HALF;
  for (const c of [...Array.from({ length: SLOTS }, (_, i) => (i - (SLOTS - 1) / 2) * SLOT), HALF + GAP]) {
    const to = c - GAP, mid = (from + to) / 2;
    g.paint(C.stone, MAT.stone);
    g.block(from, to, front, front + k * 1.8, SILL, MERLON - 0.6, 0.2);
    g.paint(light, MAT.stone);
    g.block(from - 0.4, to + 0.4, front - k * 0.4, front + k * 2.2, MERLON - 0.6, MERLON, 0.16);
    for (let i = 0; i < 3; i++) tuft(g, mid + (i - 1) * (to - from) * 0.3, front + k * 0.9, MERLON - 0.05, 0.55 + hash(i + mid) * 0.35, i + mid, mix(C.ivy, C.gold, 0.35));
    from = c + GAP;
  }
  for (let i = 0; i < SLOTS; i++) for (const s of [-1, 1]) { // tokcha burchaklarida o't: nishonni to'smaydi
    tuft(g, (i - 1) * SLOT + s * 4, front - k * 0.1, SILL - 0.05, 0.5 + hash(i * 2 + s) * 0.25, i + s, mix(C.ivy, C.gold, 0.45));
  }

  // devordagi mato: egasining rangida
  for (const x of [-13, 13]) {
    g.paint(C.leather, MAT.wood);
    g.block(x - 2.7, x + 2.7, front - k * 0.95, front - k * 0.65, -10.4, -10, 0.1, 5);
    g.paint([0.5, 0.5, 0.56], MAT.cloth, { tint: 1 });
    const y = front - k * 0.75, n = [0, -k, 0];
    g.quad([x - 2.3, y, -26], [x, y, -28.6], [x, y, -10.3], [x - 2.3, y, -10.3], n, 6);
    g.quad([x, y, -28.6], [x + 2.3, y, -26], [x + 2.3, y, -10.3], [x, y, -10.3], n, 6);
    g.paint(C.gold, MAT.cloth);
    g.quad([x - 1, y - k * 0.05, -17], [x, y - k * 0.05, -18.8], [x + 1, y - k * 0.05, -17], [x, y - k * 0.05, -15.2], n, 6);
  }

  // burchak minorachalari
  for (const x of POLES) {
    const y = front + k * 3;
    g.ao = (px, py, z) => (z < -8 ? 0.62 + 0.38 * smooth(GROUND, -8, z) : z > 13 && z < 15.4 ? 0.7 : 1);
    g.paint(C.stone, MAT.stone);
    g.lathe(x, y, [[GROUND - 2, 7], [GROUND + 6, 6.3], [-8, 6]], 24, 3);
    g.paint(light, MAT.stone);
    g.lathe(x, y, [[-8, 6], [-7, 6.9], [-6.2, 6.9], [-6.2, 6.4]], 24, 3);
    g.paint(C.stone, MAT.stone);
    g.lathe(x, y, [[-6.2, 6.4], [13.4, 6.4]], 24, 3);
    g.paint(light, MAT.stone);
    g.lathe(x, y, [[13.4, 6.4], [15.2, 7.5], [17, 7.5], [17, 6]], 24, 3);
    g.ao = null;
    g.paint(C.roof, MAT.roof);
    g.lathe(x, y, [[16.4, 9.1], [16.9, 9], [21, 5.7], [26, 2.7], [31.4, 0.35]], 24, 6, 7);
    g.paint(C.leather, MAT.wood);
    g.lathe(x, y, [[16.4, 6], [16.4, 9.1]], 24, 6, 7);
    g.paint(C.gold, MAT.plain);
    g.lathe(x, y, [[30.6, 0.5], [31.3, 0.8], [32, 0.5], [32.4, 0.25]], 10);
    g.paint(C.leather, MAT.wood);
    g.lathe(x, y, [[31, 0.24], [40.2, 0.18]], 6);
    g.paint(C.gold, MAT.plain);
    g.lathe(x, y, [[40, 0.1], [40.35, 0.42], [40.7, 0.42], [41.1, 0.05]], 8);
    for (const a of [-0.62, 0.62]) { // yoritilgan tor derazalar
      const nx = Math.sin(a), ny = -k * Math.cos(a), cx = x + nx * 6.38, cy = y + ny * 6.38, tx = -ny, ty = nx;
      const win = (w, z0, z1, d) => g.quad([cx - tx * w + nx * d, cy - ty * w + ny * d, z0], [cx + tx * w + nx * d, cy + ty * w + ny * d, z0], [cx + tx * w + nx * d, cy + ty * w + ny * d, z1], [cx - tx * w + nx * d, cy - ty * w + ny * d, z1], [nx, ny, 0]);
      g.paint(light, MAT.stone);
      win(1.25, 4.4, 11.4, 0.12);
      g.paint(C.gold, MAT.plain, { glow: 1.1 });
      win(0.72, 5, 10.7, 0.2);
      g.paint(C.ink, MAT.plain);
      win(0.09, 5, 10.7, 0.26);
    }
  }
}

/** { solid, plants }: qattiq narsalar va o'simliklar. amount: 0..1 o'simliklar soni */
export function buildWorld(amount) {
  const solid = new Geo(60000), plants = new Geo(60000);
  land(solid);
  for (const k of [-1, 1]) {
    tower(solid, k);
    const front = k * (DIST / 2 - 3);
    for (const [x, wide, tall, n] of [[-24, 9, 17, 80], [22.5, 11, 24, 110], [3, 5, 8, 26]]) ivy(plants, x, x === 3 ? -4 : 5.5, front, -k, wide, tall, Math.round(n * (0.4 + amount * 0.6)), x + k * 40);
    for (const x of POLES) ivy(plants, x + (x < 0 ? 2 : -2), -14, front - k * 3.1, -k, 6, 26, Math.round(40 * amount), x * 3 + k);
  }
  // o'rmon: yaqinda siyrak, tepaliklarda qalin
  const count = Math.round(110 + 230 * amount);
  for (let i = 0; i < count; i++) {
    const a = hash(i * 1.7) * Math.PI * 2, r = 74 + hash(i * 3.3) ** 0.75 * 300, x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (Math.abs(y - bend(x)) < 17 || (Math.abs(x) < 42 && Math.abs(y) < 62)) continue;
    if (i % 5) fir(plants, x, y, 0.8 + hash(i) * 0.65, i);
    else oak(plants, x, y, 0.9 + hash(i) * 0.5, i);
  }
  for (const [x, y, k] of [[-43, 19, 1.15], [46, -21, 1.2], [-52, -24, 1.3], [54, 25, 1.05], [-38, -17, 0.9], [39, 17, 0.95]]) fir(plants, x, y, k, x);
  for (let i = 0; i < 500 * amount; i++) { // vodiydagi o't
    const x = (hash(i * 2.1) - 0.5) * 190, y = (hash(i * 5.3) - 0.5) * 80;
    if (Math.abs(y - bend(x)) < 15) continue;
    tuft(plants, x, y, groundAt(x, y) - 0.2, 1.3 + hash(i) * 1.5, i, mix(C.grass, i % 3 ? C.forest : C.gold, 0.35), 0.3);
  }
  return { solid, plants };
}
