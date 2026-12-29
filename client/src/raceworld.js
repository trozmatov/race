// Poyga dunyosi: egiladigan yo'l, yer va to'rt manzara (shahar, Qizilqum, qorli dovon, Samarqand).
// Dunyo o'qlari: x yonga, y = -masofa (oldinga qarab kamayadi), z tepaga; 1 birlik = 1 metr.
import { LANES, RAMP, TRACK_LENGTH } from '../../shared/constants.js';
import { centerAt } from '../../shared/track.js';
import { Geo, rgb } from './stage.js';
import { MAT } from './textures.js';

export const LANE = 9.4, HALF = LANE * LANES / 2;
const SEG = 5, CHUNK = 24; // bir bo'lakda shuncha qadam
const FROM = -80, TO = TRACK_LENGTH + 400;
const WHITE = [1, 1, 1], TINT = { tint: 1 };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const dim = (c, k) => c.map((v) => v * k);
export const hash = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const C = Object.fromEntries(Object.entries({
  bark: '#6b4a33', night: '#1c2440', steel: '#8d97a8', cream: '#f5ead2', brick: '#f3d3a4', mud: '#c9a878', turq: '#1fa5a8', blue: '#1d5fa0', gold: '#eab54e', red: '#d8413f', snow: '#eef4ff', fir: '#2f5a48', leaf: '#6f9446', olive: '#8d8a52', sand: '#e0b27a', rock: '#a57a58', wood: '#8a5b3a', black: '#15181f', white: '#f2f4f7',
}).map(([k, v]) => [k, rgb(v)]));

C.brick = [1.02, 1.24, 1.34]; // qizil g'isht rasmini Samarqandning somon rangiga keltiradi

// --- Yo'l chetidagi narsalar. Har biri (0, 0) da, yo'lga -x tomoni bilan qaraydi ---

const glow = (k) => ({ glow: k });
/** Ikkiga bo'lingan yozuvsiz neon ramka */
function neonFrame(g, x, y0, y1, z0, z1, c) {
  g.paint(c, MAT.plain, glow(2.4));
  for (const [a, b, p, q] of [[y0, y1, z0, z0 + 0.35], [y0, y1, z1 - 0.35, z1], [y0, y0 + 0.35, z0, z1], [y1 - 0.35, y1, z0, z1]]) g.block(x - 0.3, x, a, b, p, q, 0.05);
}
function building(seed, w, deep, tall, neon) {
  const g = new Geo(3000); // rasm: 4 qavat, 4 deraza (28 m)
  g.paint(mix([0.62, 0.66, 0.85], WHITE, hash(seed) * 0.4), MAT.windows, TINT);
  const levels = Math.max(1, Math.round((tall - 6) / 7)), top = 6 + levels * 7, off = Math.floor(hash(seed) * 4) / 4;
  const wall = (a, b, n, len) => {
    const cols = Math.max(1, Math.round(len / 7));
    for (const [p, u, v] of [[[...a, 6], 0, 0], [[...b, 6], cols / 4, 0], [[...b, top], cols / 4, levels / 4], [[...a, 6], 0, 0], [[...b, top], cols / 4, levels / 4], [[...a, top], 0, levels / 4]]) g.v(...p, ...n, u + off, -v + off);
  };
  wall([0, -w / 2], [0, w / 2], [-1, 0, 0], w);
  for (const k of [-1, 1]) wall([0, k * w / 2], [deep, k * w / 2], [0, k, 0], deep);
  // birinchi qavat: yorug' do'kon oynalari
  g.paint(C.black, MAT.concrete);
  g.block(-0.4, deep, -w / 2, w / 2, 0, 6, 0.1);
  g.paint(mix(neon, WHITE, 0.45), MAT.plain, glow(0.8));
  const bays = Math.max(2, Math.round(w / 7));
  for (let i = 0; i < bays; i++) { const y = -w / 2 + (i + 0.5) * w / bays; g.block(-0.55, -0.35, y - w / bays * 0.38, y + w / bays * 0.38, 0.9, 4.1, 0.05); }
  g.paint(neon, MAT.plain, glow(2.2));
  g.block(-1.1, -0.3, -w / 2 + 0.6, w / 2 - 0.6, 5.0, 5.7, 0.1);
  g.paint([0.32, 0.35, 0.48], MAT.concrete);
  g.block(-0.7, deep + 0.3, -w / 2 - 0.3, w / 2 + 0.3, top, top + 1.4, 0.15);
  // tom: idish, antenna yoki reklama
  if (seed % 3 === 0) {
    g.paint(C.steel, MAT.metal);
    g.lathe(deep * 0.4, 0, [[top + 1, 2.4], [top + 6, 2.4], [top + 7.4, 0.2]], 12);
  } else if (seed % 3 === 1) {
    g.paint(C.steel);
    g.tube([deep * 0.4, 0, top, 0.25, deep * 0.4, 0, top + 13, 0.1], 2, 5);
    g.paint(C.red, MAT.plain, glow(3));
    g.block(deep * 0.4 - 0.4, deep * 0.4 + 0.4, -0.4, 0.4, top + 12.6, top + 13.4, 0.1);
  } else {
    const b = Math.min(w * 0.36, 8);
    g.paint(dim(neon, 0.35), MAT.plain, glow(1));
    g.block(0.4, 1.2, -b, b, top + 2, top + 9, 0.1);
    neonFrame(g, 0.4, -b, b, top + 2, top + 9, neon);
    for (let i = 0; i < 3; i++) { g.paint(i === 1 ? WHITE : neon, MAT.plain, glow(2)); g.block(0.1, 0.4, -b * (0.75 - i * 0.18), b * (0.75 - i * 0.12), top + 6.8 - i * 1.8, top + 7.6 - i * 1.8, 0.05); }
  }
  // yon tomondagi tik neon
  if (seed % 2) { g.paint(neon, MAT.plain, glow(2.4)); g.block(-1.9, -0.4, w / 2 - 2.2, w / 2 - 1.8, 9, Math.min(top - 3, 24), 0.1); }
  return g;
}
export function streetLamp() {
  const g = new Geo(1500);
  g.paint(C.steel);
  g.lathe(0, 0, [[0, 0.5], [0.8, 0.45], [1, 0.22], [13.5, 0.16]], 8);
  g.tube([0, 0, 13.4, 0.16, -1.2, 0, 14.6, 0.14, -4.4, 0, 15, 0.12], 3, 6);
  g.paint(C.black);
  g.block(-6, -4, -0.45, 0.45, 14.85, 15.15, 0.1);
  g.paint([1, 0.86, 0.6], MAT.plain, glow(4));
  g.block(-5.9, -4.1, -0.38, 0.38, 14.7, 14.86, 0.03);
  return g;
}
export function roundTree(leaf, tall = 11, r = 4.2, soil = false) {
  const g = new Geo(6000);
  if (soil) { g.paint([0.5, 0.52, 0.6], MAT.concrete); g.block(-1.5, 1.5, -1.5, 1.5, 0, 0.8, 0.12); }
  g.paint(C.bark, MAT.bark);
  g.lathe(0, 0, [[-1, 0.6], [2, 0.42], [tall * 0.6, 0.34]], 7, 2, 6);
  for (const [x, y, z, k] of [[0, 0, 0.66, 1], [0.45, 0.35, 0.55, 0.72], [-0.5, 0.2, 0.6, 0.7], [0.05, -0.5, 0.58, 0.74], [0, 0.05, 0.86, 0.72]]) {
    const R = r * k, cx = x * r, cy = y * r, cz = z * tall;
    g.paint(mix(leaf, k < 0.9 ? C.gold : C.night, k < 0.9 ? 0.1 : 0.12), MAT.needles, { sway: 0.25 });
    g.lathe(cx, cy, [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((t) => [cz + t * R * 0.86, Math.sqrt(Math.max(0.0004, 1 - t * t)) * R]), 10, 4, 6);
  }
  for (let i = 0; i < 26; i++) { // chetidagi barg to'plamlari: shakl silliq ko'rinmasin
    const a = i * 2.4, h = hash(i + tall), z = tall * (0.45 + h * 0.5), R = r * (1.12 - Math.abs(h - 0.4) * 0.9), x = Math.cos(a) * R, y = Math.sin(a) * R, s = 1.3 + hash(i * 3) * 0.8, tx = -Math.sin(a) * s, ty = Math.cos(a) * s;
    g.paint(mix(leaf, C.gold, hash(i * 7) * 0.25), MAT.leaves);
    g.card([x - tx, y - ty, z - s], [x + tx, y + ty, z - s], [x + tx * 0.8, y + ty * 0.8, z + s], [x - tx * 0.8, y - ty * 0.8, z + s], 0.3, [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.7]);
  }
  return g;
}
export function fir(snowy, seed) {
  const g = new Geo(6000), tall = 17 + seed * 4;
  g.paint(C.bark, MAT.bark);
  g.lathe(0, 0, [[-1.5, 0.8], [4, 0.6]], 6, 2, 6);
  for (let i = 0; i < 6; i++) {
    const t = i / 6, r = (5.4 - t * 4.2) * (0.92 + hash(seed * 9 + i) * 0.16), z = 2.6 + t * tall * 0.8, h = tall / 6 + 2.4;
    g.paint(mix(C.fir, C.night, 0.28 * (1 - t)), MAT.needles, { sway: 0.1 + t * 0.25 });
    g.lathe(0, 0, [[z + 1.1, r * 0.3], [z, r], [z + h * 0.42, r * 0.6], [z + h, 0.05]], 11, 5, 6);
    if (!snowy) continue;
    g.paint(C.snow, MAT.snow, { sway: 0.1 + t * 0.25 });
    g.lathe(0, 0, [[z + 0.35, r * 0.97], [z + 0.55, r * 0.98], [z + h * 0.45, r * 0.63], [z + h * 0.72, r * 0.3]], 11, 2, 6);
  }
  return g;
}
const rockMesh = (color, mat, seed, r) => {
  const g = new Geo(2500);
  g.paint(color, mat);
  g.skin([[-0.4, 0.95], [0.25, 1.05], [0.75, 0.75], [1.05, 0.3]].map(([z, k], j) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283, q = r * k * (0.72 + hash(seed + i * 3 + j) * 0.5); return [Math.cos(a) * q, Math.sin(a) * q * 0.8, z * r * (0.8 + hash(seed + i) * 0.35)]; })), { reps: 3, tall: 7, sharp: 0.82 });
  return g;
};
export function snowRock() {
  const g = rockMesh([0.42, 0.46, 0.56], MAT.concrete, 5, 3.6);
  g.paint(C.snow, MAT.snow);
  g.lathe(0, 0, [[2.6, 2.5], [3.6, 2.3], [4.3, 0.1]], 10);
  return g;
}
export function snowman() {
  const g = new Geo(4000), ball = (z, r) => g.lathe(0, 0, [-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map((t) => [z + t * r, Math.sqrt(Math.max(0.0003, 1 - t * t)) * r]), 16);
  g.paint(C.snow, MAT.snow);
  ball(1.7, 2); ball(4.4, 1.5); ball(6.7, 1.1);
  g.paint(C.black);
  g.lathe(0, 0, [[7.5, 1.3], [7.65, 1.3], [7.66, 0.85], [9, 0.8], [9.02, 0.05]], 14);
  for (const k of [-1, 1]) g.block(-1.12, -0.95, k * 0.38 - 0.1, k * 0.38 + 0.1, 6.85, 7.05, 0.04);
  for (const z of [3.8, 4.5, 5.2]) g.block(-1.55, -1.3, -0.12, 0.12, z, z + 0.24, 0.05);
  g.paint(rgb('#ff8a2a'));
  g.tube([-0.95, 0, 6.6, 0.18, -2.1, 0, 6.5, 0.03], 2, 7);
  g.paint(C.red, MAT.cloth);
  g.lathe(0, 0, [[5.5, 1.02], [5.55, 1.25], [5.95, 1.2], [6, 0.9]], 14);
  g.block(-1.5, -1.2, 0.3, 0.8, 4.3, 5.7, 0.08);
  g.paint(C.bark, MAT.bark);
  for (const k of [-1, 1]) g.tube([0, k * 1.3, 4.8, 0.12, 0, k * 3.1, 5.9, 0.07], 2, 5);
  return g;
}
function cabin() {
  const g = new Geo(5000);
  g.paint(C.wood, MAT.log);
  g.block(0, 11, -6, 6, -1, 6.5, 0.1, 5);
  g.paint(C.snow, MAT.snow);
  for (const k of [-1, 1]) {
    g.quad([-1.4, k * 7.6, 5.5], [12.4, k * 7.6, 5.5], [12.4, 0, 11.6], [-1.4, 0, 11.6], [0, k * 0.62, 0.78]);
    g.quad([-1.4, k * 7.6, 4.9], [-1.4, 0, 11], [-1.4, 0, 11.6], [-1.4, k * 7.6, 5.5], [-1, 0, 0]);
  }
  g.paint(C.wood, MAT.log);
  g.quad([0, -6, 6.4], [0, 6, 6.4], [0, 0, 11.2], [0, 0, 11.2], [-1, 0, 0], 5);
  g.paint([1, 0.78, 0.42], MAT.plain, glow(1.8));
  for (const k of [-1, 1]) g.block(-0.15, 0.1, k * 3.6 - 1.1, k * 3.6 + 1.1, 2.2, 4.4, 0.05);
  g.paint(C.cream);
  for (const k of [-1, 1]) { g.block(-0.25, 0, k * 3.6 - 0.1, k * 3.6 + 0.1, 2.1, 4.5, 0.02); g.block(-0.25, 0, k * 3.6 - 1.2, k * 3.6 + 1.2, 3.2, 3.4, 0.02); }
  g.paint(rgb('#6a3b28'), MAT.wood);
  g.block(-0.2, 0.1, -1.1, 1.1, 0, 4.2, 0.06, 5);
  g.paint(C.rock, MAT.brick);
  g.block(6, 8, 2.4, 4.4, 7, 13.4, 0.1, 8);
  return g;
}
export function pole() { // qor yo'lidagi qizil-oq belgi
  const g = new Geo(700);
  for (let i = 0; i < 5; i++) { g.paint(i % 2 ? C.white : C.red); g.lathe(0, 0, [[i * 0.95 - 0.5, 0.2], [i * 0.95 + 0.45, 0.2]], 7); }
  g.lathe(0, 0, [[4.2, 0.2], [4.3, 0.01]], 7);
  return g;
}
function saxaul(seed) {
  const g = new Geo(5000);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + seed, r = 1.6 + hash(seed + i) * 2, h = 3 + hash(seed * 2 + i) * 3.4, x = Math.cos(a) * r, y = Math.sin(a) * r;
    g.paint(C.wood, MAT.bark);
    g.tube([0, 0, -0.5, 0.42, x * 0.4, y * 0.4, h * 0.4, 0.28, x * 0.7, y * 0.9, h * 0.7, 0.16, x * 1.2, y * 1.2, h, 0.05], 4, 5);
    for (let j = 0; j < 4; j++) {
      const t = 0.6 + j * 0.16, px = x * t * 1.1, py = y * t * 1.1, pz = h * t, s = 1.5 + hash(i + j) * 0.7;
      g.paint(mix(C.olive, C.leaf, hash(i * j + seed)), MAT.tuft);
      g.card([px - s, py, pz - 0.4], [px + s, py, pz - 0.4], [px + s, py + 0.4, pz + s * 1.3], [px - s, py - 0.4, pz + s * 1.3], 0.35);
      g.card([px, py - s, pz - 0.4], [px, py + s, pz - 0.4], [px + 0.4, py + s, pz + s * 1.3], [px - 0.4, py - s, pz + s * 1.3], 0.35);
    }
  }
  return g;
}
function bush(color) {
  const g = new Geo(500);
  for (const a of [0, 1.05, 2.1]) {
    const c = Math.cos(a) * 1.9, s = Math.sin(a) * 1.9;
    g.paint(color, MAT.tuft);
    g.card([-c, -s, -0.2], [c, s, -0.2], [c * 1.1, s * 1.1, 2.8], [-c * 1.1, -s * 1.1, 2.8], 0.35);
  }
  return g;
}
function mesa(seed) {
  const g = new Geo(3000), r = 15 + seed * 5;
  const ring = (z, k) => Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283, q = r * k * (0.78 + hash(seed * 7 + i) * 0.44); return [Math.cos(a) * q, Math.sin(a) * q, z]; });
  g.paint(mix(C.rock, C.sand, 0.25), MAT.concrete);
  g.skin([ring(-4, 1.35), ring(4, 1.05), ring(12, 0.82), ring(13, 0.9), ring(22 + seed * 4, 0.78), ring(23 + seed * 4, 0.6)], { reps: 5, tall: 26, sharp: 0.8 });
  return g;
}
function yurt() {
  const g = new Geo(5000);
  g.paint(C.cream, MAT.cloth);
  g.lathe(0, 0, [[-0.5, 6], [5, 6], [8.6, 2], [9, 1.4]], 22, 4, 6);
  g.paint(C.red, MAT.cloth);
  g.lathe(0, 0, [[3.9, 6.03], [3.95, 6.12], [4.9, 6.12], [4.95, 6.03]], 22, 4, 6);
  g.paint(C.gold, MAT.cloth);
  g.lathe(0, 0, [[4.2, 6.15], [4.6, 6.15]], 22, 4, 6);
  g.lathe(0, 0, [[8.9, 1.6], [9.2, 1.6], [9.5, 0.1]], 14);
  g.paint(rgb('#7a3a26'), MAT.wood);
  g.block(-6.3, -5.4, -1.3, 1.3, 0, 4.2, 0.1, 5);
  g.paint(C.gold);
  g.block(-6.4, -6.25, -0.9, 0.9, 0.5, 3.6, 0.1);
  g.paint(C.red);
  g.block(-6.46, -6.36, -0.5, 0.5, 1, 3.1, 0.05);
  return g;
}
function camel() {
  const g = new Geo(6000), wool = rgb('#b98250');
  g.paint(wool, MAT.cloth);
  const ring = (y, z, rx, rz) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283; return [Math.cos(a) * rx, y, z + Math.sin(a) * rz]; });
  g.skin([ring(-2.9, 5, 0.3, 0.4), ring(-2.4, 5, 1, 1.1), ring(-1.2, 5.3, 1.25, 1.6), ring(0, 5, 1.2, 1.25), ring(1.2, 5.3, 1.2, 1.6), ring(2.3, 5, 0.95, 1.1), ring(3, 5.2, 0.6, 0.8)], { reps: 3, tall: 5 });
  for (const y of [-1.2, 1.2]) g.lathe(0, y, [[6.2, 1], [7.2, 0.7], [8, 0.4], [8.3, 0.05]], 10);
  g.tube([0, 2.6, 5.2, 0.8, 0, 4, 4.9, 0.55, 0, 4.9, 6.2, 0.45, 0, 5.2, 7.9, 0.42], 4, 9);
  g.tube([0, 4.9, 8, 0.5, 0, 5.7, 8.1, 0.5, 0, 6.7, 7.6, 0.32], 3, 9);
  for (const k of [-1, 1]) {
    g.tube([k * 0.3, 5.1, 8.3, 0.12, k * 0.45, 4.9, 8.9, 0.06], 2, 5);
    for (const y of [-1.9, 1.9]) g.tube([k * 0.7, y, 4.6, 0.5, k * 0.72, y + 0.15, 2.4, 0.28, k * 0.72, y, 0.3, 0.2, k * 0.72, y + 0.1, 0, 0.34], 4, 8);
  }
  g.paint(C.red, MAT.cloth); // egar
  g.skin([ring(-0.55, 5.35, 1.3, 1.45), ring(0.55, 5.35, 1.3, 1.45)], { caps: false });
  g.paint(C.gold, MAT.cloth);
  g.skin([ring(-0.7, 5.35, 1.33, 1.48), ring(-0.5, 5.35, 1.33, 1.48)], { caps: false });
  g.skin([ring(0.5, 5.35, 1.33, 1.48), ring(0.7, 5.35, 1.33, 1.48)], { caps: false });
  return g;
}
const ribbed = (g, x, y, z, r, tall) => { // qovurg'ali feruza gumbaz
  const n = 28, rings = [[0, 0.93], [0.12, 1.02], [0.34, 1.05], [0.56, 0.94], [0.76, 0.7], [0.9, 0.4], [1, 0.05]];
  g.paint(C.turq);
  g.skin(rings.map(([t, k]) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = r * k * (i % 2 ? 0.95 : 1.02); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + t * tall]; })), { sharp: 0.55, caps: false });
  g.paint(C.gold);
  g.lathe(x, y, [[z + tall - 0.2, 0.25], [z + tall + 0.8, 0.5], [z + tall + 1.4, 0.2], [z + tall + 3, 0.05]], 8);
};
const drum = (g, x, y, z, r, tall) => {
  g.paint(WHITE, MAT.tiles);
  g.lathe(x, y, [[z, r], [z + tall, r]], 24, Math.round(r), 6);
  g.paint(C.blue);
  for (const h of [z, z + tall]) g.lathe(x, y, [[h - 0.3, r], [h - 0.25, r + 0.35], [h + 0.25, r + 0.35], [h + 0.3, r]], 24);
};
function minaret() {
  const g = new Geo(9000);
  g.paint(C.brick, MAT.brick);
  g.block(-3.4, 3.4, -3.4, 3.4, -1, 5, 0.2, 12);
  g.lathe(0, 0, [[5, 3], [36, 2.1]], 20, 3, 12);
  g.paint(WHITE, MAT.tiles);
  for (const [z, r] of [[9, 2.95], [18, 2.7], [27, 2.44]]) g.lathe(0, 0, [[z, r], [z + 3.4, r - 0.08]], 20, 3, 6);
  g.paint(C.brick, MAT.brick);
  g.lathe(0, 0, [[34.5, 2.1], [36.5, 3.3], [37.6, 3.3], [37.6, 1.6]], 20, 3, 12);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; g.block(Math.cos(a) * 2 - 0.25, Math.cos(a) * 2 + 0.25, Math.sin(a) * 2 - 0.25, Math.sin(a) * 2 + 0.25, 37.6, 41, 0.05); }
  ribbed(g, 0, 0, 41, 2.5, 4.4);
  return g;
}
/** Peshtoq: baland kamarli darvoza, koshin naqshli */
function portal(over = false) {
  const g = new Geo(16000), W = over ? 26 : 13, w = over ? 20 : 7.4, H = over ? 42 : 27, spring = over ? 23 : 11, apex = over ? 34 : 20.5, D = over ? 5 : 7;
  const arch = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return [t * w, spring + (apex - spring) * (1 - Math.abs(t) ** 1.9) ** 0.72]; });
  // over: yo'lni kesib o'tadi (yuzi -y ga qaraydi), aks holda yo'lga -x bilan qaraydi
  const p = over ? (a, out, z) => [a, out, z] : (a, out, z) => [out, a, z], n = (a, out, z) => p(a, out, z);
  for (const [o, s] of over ? [[-D / 2, -1], [D / 2, 1]] : [[0, -1]]) {
    g.paint(C.brick, MAT.brick);
    const face = (a0, a1, z0, z1, z2, z3, mat = 12) => g.quad(p(a0, o, z0), p(a1, o, z1), p(a1, o, z2), p(a0, o, z3), n(0, s, 0), mat);
    for (const k of [-1, 1]) face(k * W, k * w, -1, -1, H, H);
    for (let i = 0; i < 16; i++) face(arch[i][0], arch[i + 1][0], arch[i][1], arch[i + 1][1], H, H);
    g.paint(WHITE, MAT.tiles); // koshin hoshiyalar
    const band = (a0, a1, z0, z1) => { const e = o + s * 0.35; g.quad(p(a0, e, z0), p(a1, e, z0), p(a1, e, z1), p(a0, e, z1), n(0, s, 0), 7); };
    const t = over ? 3.4 : 2.6;
    for (const k of [-1, 1]) band(k * W * 0.98, k * (W * 0.98 - t), 0, H - 0.6);
    band(-W * 0.98 + t, W * 0.98 - t, H - t - 0.6, H - 0.6);
    g.paint(C.gold, MAT.plain, glow(0.2));
    for (let i = 0; i < 16; i++) { const [a, z] = arch[i], [b, q] = arch[i + 1]; g.tube([...p(a, o + s * 0.2, z), 0.32, ...p(b, o + s * 0.2, q), 0.32], 2, 6); }
  }
  g.paint(mix(C.brick, C.blue, 0.2), MAT.brick);
  const inner = over ? [-D / 2, D / 2] : [0, D];
  for (let i = 0; i < 16; i++) { const [a, z] = arch[i], [b, q] = arch[i + 1]; g.quad(p(a, inner[0], z), p(b, inner[0], q), p(b, inner[1], q), p(a, inner[1], z), n(0, 0, -1)); }
  for (const k of [-1, 1]) { g.quad(p(k * w, inner[0], -1), p(k * w, inner[1], -1), p(k * w, inner[1], spring), p(k * w, inner[0], spring), n(-k, 0, 0)); g.quad(p(k * W, inner[0], -1), p(k * W, inner[1], -1), p(k * W, inner[1], H), p(k * W, inner[0], H), n(k, 0, 0)); }
  g.quad(p(-W, inner[0], H), p(W, inner[0], H), p(W, inner[1], H), p(-W, inner[1], H), n(0, 0, 1));
  if (!over) {
    g.paint(WHITE, MAT.tiles);
    g.quad([D, -w, 0], [D, w, 0], [D, w, apex], [D, -w, apex], [-1, 0, 0], 9);
    g.paint(rgb('#5a3420'), MAT.wood);
    g.block(D - 0.4, D, -2.2, 2.2, 0, 7.5, 0.1, 5);
    for (const k of [-1, 1]) { g.paint(C.brick, MAT.brick); g.block(1, 12, k * W, k * (W + 14), -1, 13, 0.2, 12); g.paint(WHITE, MAT.tiles); g.block(0.8, 1, k * (W + 1), k * (W + 13), 9.5, 12.4, 0.05, 6); }
    drum(g, 13, 0, 13, 8, 12);
    ribbed(g, 13, 0, 25, 8.6, 13);
  }
  return g;
}
function mudHouse(seed) {
  const g = new Geo(7000), w = 8 + seed * 3;
  g.paint(mix(C.mud, C.cream, 0.2 + seed * 0.15), MAT.cloth);
  g.block(0, 12, -w, w, -1, 7.5, 0.3, 9);
  g.paint(C.wood, MAT.wood);
  g.block(-0.8, 12.6, -w - 0.6, w + 0.6, 7.5, 8.1, 0.08, 6);
  for (let i = -2; i <= 2; i++) { g.lathe(-3.4, i * w * 0.42, [[0, 0.5], [0.6, 0.5], [0.7, 0.28], [6.6, 0.22], [7, 0.55], [7.4, 0.6]], 8); }
  g.block(-4.2, 0, -w, w, 7.4, 7.8, 0.06, 6);
  g.paint(C.blue);
  for (const k of [-1, 1]) { g.block(-0.2, 0.05, k * w * 0.55 - 1.1, k * w * 0.55 + 1.1, 2.2, 5.2, 0.05); }
  g.paint(C.wood, MAT.wood);
  g.block(-0.2, 0.05, -1.2, 1.2, 0, 5, 0.05, 5);
  if (seed) { drum(g, 6, 0, 7.8, 4, 3); ribbed(g, 6, 0, 10.8, 4.3, 6); }
  return g;
}
function poplar() {
  const g = new Geo(4000);
  g.paint(C.bark, MAT.bark);
  g.lathe(0, 0, [[-1, 0.5], [6, 0.35]], 6, 2, 6);
  g.paint(mix(C.leaf, C.fir, 0.35), MAT.needles, { sway: 0.5 });
  g.lathe(0, 0, [[2.6, 0.2], [4, 1.5], [9, 2.2], [16, 1.9], [22, 1], [26, 0.05]], 10, 4, 7);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, z = 5 + i, R = 2 - Math.abs(z - 11) * 0.06, x = Math.cos(a) * R, y = Math.sin(a) * R, s = 1.1;
    g.paint(mix(C.leaf, C.gold, hash(i) * 0.3), MAT.leaves);
    g.card([x - Math.sin(a) * s, y + Math.cos(a) * s, z - s], [x + Math.sin(a) * s, y - Math.cos(a) * s, z - s], [x + Math.sin(a) * s, y - Math.cos(a) * s, z + s], [x - Math.sin(a) * s, y + Math.cos(a) * s, z + s], 0.5, [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.6]);
  }
  return g;
}
/** Burilishning tashqi tomonidagi strelkali to'siq. way: strelka tomoni */
function board(way) {
  const g = new Geo(900);
  g.paint(C.steel);
  for (const x of [-1.9, 1.9]) g.lathe(x, 0, [[-1, 0.16], [3, 0.16]], 6);
  g.paint(C.red);
  g.block(-2.6, 2.6, -0.12, 0.12, 1.4, 4.6, 0.1);
  g.paint(C.white, MAT.chevron, glow(0.5));
  for (const s of [-1, 1]) for (const x of [-1.25, 1.25]) {
    const y = s * 0.2, a = [x - 1.15, y, 1.7], b = [x + 1.15, y, 1.7], c = [x + 1.15, y, 4.3], d = [x - 1.15, y, 4.3];
    // rasm 90 gradusga burilgan: uchi way tomonga
    const uv = way > 0 ? [[0, 1], [0, 0], [1, 0], [1, 1]] : [[1, 0], [1, 1], [0, 1], [0, 0]];
    [a, b, c, a, c, d].forEach((p, i) => g.v(...p, 0, s, 0, ...uv[[0, 1, 2, 0, 2, 3][i]], g.sway));
  }
  return g;
}
/** Yo'l ustidagi darvoza: START, MARRA. Yozuvi ekranda chiziladi */
export const GATE = { z: 25.4, tall: 5.2 };
function gate() {
  const g = new Geo(6000), X = HALF + 3.2, { z, tall } = GATE, main = rgb('#1d2744');
  for (const k of [-1, 1]) {
    g.paint(C.steel);
    for (const [dx, dy] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) g.lathe(k * X + dx, dy, [[-1, 0.16], [z + tall, 0.16]], 6);
    for (let h = 0; h < z; h += 2.6) for (const s of [-1, 1]) g.tube([k * X - 0.7, s * 0.7, h, 0.08, k * X + 0.7, s * 0.7, h + 2.6, 0.08], 2, 4);
    g.paint(main);
    g.block(k * X - 1.3, k * X + 1.3, -1.3, 1.3, -1, 2.2, 0.2);
  }
  g.paint(main, MAT.plain, glow(0.25));
  g.block(-X, X, -0.7, 0.7, z, z + tall, 0.2);
  for (const y of [-0.8, 0.8]) for (let r = 0; r < 2; r++) for (let i = 0; i < 32; i++) for (const base of [z, z + tall - 1.3]) {
    g.paint((i + r) % 2 ? C.white : C.black, MAT.plain, glow((i + r) % 2 ? 0.5 : 0));
    const w = X * 2 / 32, x = -X + i * w, h = base + r * 0.65;
    g.quad([x, y, h], [x + w, y, h], [x + w, y, h + 0.65], [x, y, h + 0.65], [0, Math.sign(y), 0]);
  }
  return g;
}
/** Nitro belgisi: hajmli chaqmoq va halqa */
function bolt() {
  const g = new Geo(3000), pts = [[0.35, 2], [-1.05, -0.25], [-0.15, -0.25], [-0.45, -2], [1.05, 0.45], [0.15, 0.45]], T = 0.32;
  g.paint(rgb('#ffd52e'), MAT.plain, glow(1.1));
  for (const s of [-1, 1]) for (const [a, b, c] of [[0, 1, 5], [1, 2, 5], [2, 4, 5], [2, 3, 4]]) for (const i of [a, b, c]) g.v(pts[i][0], s * T, pts[i][1], 0, s, 0, 0, 0);
  g.paint(rgb('#ff9a1f'), MAT.plain, glow(0.9));
  pts.forEach(([x, z], i) => { const [q, w] = pts[(i + 1) % 6], l = Math.hypot(q - x, w - z); g.quad([x, -T, z], [q, -T, w], [q, T, w], [x, T, z], [(z - w) / l, 0, (q - x) / l]); });
  const ring = [];
  for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.283; ring.push(Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9, 0.17); }
  g.paint(rgb('#59d7ff'), MAT.plain, glow(1.6));
  g.tube(ring, 29, 7);
  return g;
}
/** Sirli quti: lentali sandiq */
function mystery() {
  const g = new Geo(6000), s = 2;
  g.paint(rgb('#7a55ff'), MAT.plain, glow(0.55));
  g.block(-s, s, -s, s, -s, s, 0.3);
  g.paint(rgb('#ffe9b0'), MAT.plain, glow(0.8));
  g.block(-0.45, 0.45, -s - 0.12, s + 0.12, -s - 0.12, s + 0.12, 0.08);
  g.block(-s - 0.12, s + 0.12, -0.45, 0.45, -s - 0.12, s + 0.12, 0.08);
  for (const k of [-1, 1]) { // bant
    const loop = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.283; loop.push(k * (0.85 - Math.cos(a) * 0.85), 0, s + 0.75 + Math.sin(a) * 0.6, 0.2); }
    g.tube(loop, 17, 6);
  }
  return g;
}
/** Tarvuz po'chog'i: ichi qizil kosa */
function peel() {
  const g = new Geo(4000);
  g.paint(rgb('#2f9e3f'), MAT.plain, glow(0.25));
  g.lathe(0, 0, [[0.05, 0.05], [0.15, 1.1], [0.6, 1.9], [1.3, 2.3], [1.35, 2.1]], 22);
  g.paint(rgb('#f4ffe0'), MAT.plain, glow(0.4));
  g.lathe(0, 0, [[1.36, 2.12], [1.3, 1.9]], 22);
  g.paint(rgb('#ff3b3b'), MAT.plain, glow(0.5));
  g.lathe(0, 0, [[1.3, 1.9], [0.75, 1.3], [0.6, 0.05]], 22);
  return g;
}
/** Tramplin: uchi y = 0 da, boshi orqada (kamera tomonda) */
function ramp() {
  const g = new Geo(3000), w = LANE * 0.47, L = RAMP.long, H = RAMP.high, up = [0, -H / Math.hypot(L, H), L / Math.hypot(L, H)], n = 6;
  const at = (k) => [-L * (1 - k), H * k];
  for (let i = 0; i < n; i++) {
    const [y0, z0] = at(i / n), [y1, z1] = at((i + 1) / n);
    g.paint(rgb(i % 2 ? '#ff8a1f' : '#ffe14a'), MAT.plain, glow(i % 2 ? 0.45 : 0.75));
    g.quad([-w, y0, z0 + 0.05], [w, y0, z0 + 0.05], [w, y1, z1 + 0.05], [-w, y1, z1 + 0.05], up);
  }
  g.paint(rgb('#3a4568'));
  for (const s of [-1, 1]) g.quad([s * w, -L, 0], [s * w, 0, 0], [s * w, 0, H], [s * w, -L, 0.05], [s, 0, 0]);
  g.quad([-w, 0, 0], [w, 0, 0], [w, 0, H], [-w, 0, H], [0, 1, 0]);
  g.paint(rgb('#ffffff'), MAT.plain, glow(1.1));
  for (const s of [-1, 1]) g.tube([s * w, -L, 0.15, 0.2, s * w, 0, H + 0.15, 0.2], 2, 6);
  return g;
}
function chevron() {
  const g = new Geo(12), w = 3.4;
  g.paint([0.12, 1, 0.38], MAT.chevron);
  g.card([w, -w, 0], [-w, -w, 0], [-w, w, 0], [w, w, 0], 0);
  return g;
}

// --- Manzaralar ---
const NEON = ['#39d5e8', '#ff5fa8', '#ffb04a', '#8f7bff', '#4be39a'].map((c) => rgb(c));
/** add(nom, d, yon masofa, burilish, kattaligi, rangi): yo'lning ikki tomoni uchun side = -1 | 1 */
export const WORLDS = {
  shahar: {
    road: [[0.36, 0.38, 0.5], MAT.asphalt], line: [1, 1, 1], curb: [rgb('#e8efff'), rgb('#2f9fe0')], walk: [[0.4, 0.42, 0.54], MAT.concrete], ground: [[0.26, 0.28, 0.38], MAT.asphalt],
    layers: ['windows', 'asphalt', 'concrete', 'metal', 'needles', 'leaves', 'bark'],
    pools: 36, height: () => 0,
    build: () => ({
      ...Object.fromEntries([[22, 24, 48], [26, 26, 76], [20, 22, 34], [24, 28, 104], [22, 24, 62], [28, 26, 41]].map(([w, d, h], i) => [`uy${i}`, building(i, w, d, h, NEON[i % 5])])),
      lamp: streetLamp(), daraxt: roundTree(rgb('#3f7a58'), 10, 3.4, true),
    }),
    place(add, d, i, side) {
      const r = hash(i * 2.7 + side * 13);
      if (i % 2 === 0) add(`uy${Math.floor(r * 6)}`, d + 6, 29 + hash(i + side) * 3, 0, 1, mix(WHITE, NEON[Math.floor(r * 40) % 5], 0.2));
      if (i % 4 === 1) add(`uy${1 + Math.floor(hash(i * 5 + side) * 3)}`, d, 68 + r * 24, 0, 1.25, mix([0.7, 0.72, 0.9], NEON[Math.floor(r * 50) % 5], 0.2));
      if (i % 3 === (side > 0 ? 0 : 1)) add('lamp', d, 18);
      if (i % 3 === 2) add('daraxt', d + r * 3, 21.5, r * 6, 0.85 + r * 0.35);
    },
  },
  chol: {
    road: [[0.47, 0.42, 0.4], MAT.asphalt], line: [1, 0.95, 0.82], curb: [rgb('#fff0d2'), rgb('#e8752e')], walk: [C.sand, MAT.sand], ground: [C.sand, MAT.sand],
    layers: ['sand', 'asphalt', 'concrete', 'bark', 'tuft', 'cloth', 'wood'],
    height(off, d) {
      const a = Math.abs(off), k = smooth(24, 75, a);
      return k * (5 + 6 * Math.sin(d * 0.023 + off * 0.034 + Math.sin(d * 0.009) * 2) + 3.4 * Math.sin(d * 0.051 - off * 0.05) + smooth(90, 230, a) * 16);
    },
    build: () => ({ saksovul0: saxaul(1), saksovul1: saxaul(4), buta: bush(C.olive), tosh: rockMesh(C.rock, MAT.concrete, 3, 3), qoya0: mesa(0), qoya1: mesa(1), otov: yurt(), tuya: camel() }),
    place(add, d, i, side) {
      const r = hash(i * 3.1 + side * 7), q = hash(i * 1.9 + side * 3);
      if (r < 0.32) add(`saksovul${i % 2}`, d + q * 6, 21 + q * 14, q * 6, 0.8 + r);
      else if (r < 0.72) add('buta', d + q * 8, 18.5 + q * 16, q * 6, 0.7 + r * 0.7);
      else if (r < 0.84) add('tosh', d, 21 + q * 18, q * 6, 0.5 + q);
      add('buta', d + 5, 32 + r * 34, r * 6, 1 + q * 0.6);
      if (i % 9 === (side > 0 ? 2 : 6)) add(`qoya${i % 2}`, d, 74 + q * 60, q * 6, 0.8 + q * 0.6);
      if (i % 37 === (side > 0 ? 8 : 25)) { add('otov', d, 32, 0, 1.15); add('otov', d + 17, 41, 0.3, 1); }
      if (i % 23 === (side > 0 ? 12 : 3)) for (let j = 0; j < 3; j++) add('tuya', d + j * 11, 26 + (j % 2) * 2, side > 0 ? 0.12 : -0.12, 1 - (j === 2 ? 0.3 : 0));
    },
  },
  qor: {
    road: [[0.38, 0.42, 0.52], MAT.asphalt], line: [1, 1, 1], curb: [rgb('#ffffff'), rgb('#e23d4a')], walk: [C.snow, MAT.snow], ground: [C.snow, MAT.snow],
    layers: ['snow', 'asphalt', 'needles', 'bark', 'concrete', 'log', 'wood', 'brick', 'cloth'],
    height(off, d) {
      const a = Math.abs(off), bank = smooth(15.6, 18.4, a) * (1 - smooth(20, 25, a)) * (1.3 + 0.5 * Math.sin(d * 0.21 + off));
      return bank + smooth(26, 170, a) * (off < 0 ? 58 : 40) * (0.8 + 0.2 * Math.sin(d * 0.017 + off * 0.02)) + smooth(26, 60, a) * 2.6 * Math.sin(d * 0.06 + off * 0.09);
    },
    build: () => ({ archa0: fir(true, 0), archa1: fir(true, 1), tosh: snowRock(), qorbobo: snowman(), uycha: cabin(), belgi: pole() }),
    place(add, d, i, side) {
      const r = hash(i * 3.7 + side * 5), q = hash(i * 1.3 + side * 11);
      if (i % 2 === 0) add('belgi', d, 17.2);
      if (r < 0.7) add(`archa${i % 2}`, d + q * 5, 25 + q * 9, r * 6, 0.75 + q * 0.5);
      else if (r < 0.82) add('tosh', d, 27 + q * 6, q * 6, 0.6 + q * 0.6);
      add(`archa${(i + 1) % 2}`, d + 5, 44 + q * 18, q * 6, 0.9 + r * 0.6);
      if (i % 2) add(`archa${i % 2}`, d, 76 + r * 40, q * 6, 1.1 + q * 0.5);
      if (i % 19 === (side > 0 ? 5 : 14)) add('qorbobo', d + 4, 22.5, 0, 0.95);
      if (i % 31 === (side > 0 ? 10 : 24)) add('uycha', d + 2, 34, 0, 1.2);
    },
  },
  samarqand: {
    road: [[0.44, 0.43, 0.45], MAT.asphalt], line: [1, 0.98, 0.9], curb: [rgb('#fff6e0'), rgb('#1f9ea6')], walk: [rgb('#d8c4a0'), MAT.cobble], ground: [rgb('#aab46a'), MAT.grass],
    layers: ['grass', 'asphalt', 'cobble', 'tiles', 'brick', 'wood', 'cloth', 'needles', 'leaves', 'bark', 'tuft'],
    height: (off, d) => smooth(28, 90, Math.abs(off)) * (1.6 + 1.6 * Math.sin(d * 0.02 + off * 0.03) + smooth(80, 230, Math.abs(off)) * 16),
    build: () => ({ minora: minaret(), peshtoq: portal(), darvoza: portal(true), uy0: mudHouse(0), uy1: mudHouse(1), tut: roundTree(C.leaf, 12, 4.6), terak: poplar(), ot: bush(C.leaf) }),
    place(add, d, i, side) {
      const r = hash(i * 2.3 + side * 5), q = hash(i * 1.7 + side * 9), big = i % 16, at = side > 0 ? 4 : 12;
      if (i % 48 === 30 && side > 0) add('darvoza', d, 0);
      if (big === at) add('peshtoq', d, 42, 0, 1.15);
      else if (big === at - 2 || big === at + 2) add('minora', d, 36, 0, 1.05);
      else if (Math.abs(big - at) > 3 && i % 3 === 0) add(`uy${i % 2}`, d, 32 + q * 5, 0, 1);
      if (i % 2) add('tut', d + 3, 22 + q * 1.5, r * 6, 0.75 + r * 0.2);
      else if (Math.abs(big - at) > 2) add('terak', d, 26 + q * 3, r * 6, 0.75 + q * 0.4);
      add('terak', d + 4, 72 + r * 50, r * 6, 1 + q * 0.4);
      if (i % 3) add('ot', d + 6, 20 + q * 10, q * 6, 0.55);
    },
  },
};
const COMMON = () => ({ tochap: board(-1), toong: board(1), start: gate(), marra: gate(), bolt: bolt(), chevron: chevron(), mystery: mystery(), peel: peel(), ramp: ramp() });

/** Bitta poyga yo'li: { chunks: [{ from, to, mesh }], props: [{ mesh, x, y, z, yaw, k, tint, d }] (d bo'yicha tartiblangan) } */
export class RaceWorld {
  constructor(stage, theme) {
    this.stage = stage;
    this.theme = theme;
    this.look = WORLDS[theme];
    stage.need(['plain', 'chevron', 'cloth', ...this.look.layers].map((n) => MAT[n]));
    this.meshes = {};
    for (const [name, g] of Object.entries({ ...COMMON(), ...this.look.build() })) this.meshes[name] = stage.mesh(g);
    this.chunks = [];
    this.props = [];
  }

  destroy() {
    for (const m of Object.values(this.meshes)) this.stage.free(m);
    this.#clear();
  }

  #clear() {
    for (const c of this.chunks) this.stage.free(c.mesh);
    this.chunks = [];
  }

  x(d) {
    return this.track ? centerAt(this.track, d) : 0;
  }

  /** Yangi yo'l: yer va narsalar joylari qayta quriladi. track: null bo'lsa, to'g'ri yo'l */
  lay(track) {
    this.#clear();
    this.track = track;
    const { look, props } = this;
    props.length = 0;
    const add = (side) => (name, d, off, turn = 0, k = 1, tint = WHITE) => {
      const o = side * off, yaw = (side > 0 ? 0 : Math.PI) + turn;
      props.push({ mesh: this.meshes[name], d, x: this.x(d) + o, y: -d, z: look.height(o, d) - 0.1, yaw, k, tint });
    };
    const left = add(-1), right = add(1);
    for (let i = -4, d = -48; d < TO - 40; i++, d += 12) { look.place(left, d, i + 4, -1); look.place(right, d, i + 4, 1); }
    const put = (name, d, x = 0, yaw = 0) => props.push({ mesh: this.meshes[name], d, x: this.x(d) + x, y: -d, z: 0, yaw, k: 1, tint: WHITE });
    put('start', 8);
    if (track) {
      put('marra', TRACK_LENGTH);
      for (const t of track.turns) {
        for (let d = t.from + 12; d < t.to; d += 17) put(t.side > 0 ? 'toong' : 'tochap', d, -t.side * (HALF + 4.2), Math.atan((this.x(d + 2) - this.x(d - 2)) / 4));
      }
    }
    props.sort((a, b) => a.d - b.d);
    for (let d = FROM; d < TO; d += SEG * CHUNK) this.chunks.push({ from: d, to: d + SEG * CHUNK, mesh: this.stage.mesh(this.#ground(d)) });
  }

  #ground(from) {
    const { look, track } = this, g = new Geo(24000), { height, pools } = look;
    const [roadC, roadM] = look.road, [walkC, walkM] = look.walk, [landC, landM] = look.ground;
    // ko'cha chiroqlari yorug'i: yo'l nuqtalariga yoziladi
    const lampAt = (off, d) => {
      if (!pools) return 0;
      let sum = 0;
      for (const side of [-1, 1]) {
        const phase = side > 0 ? 0 : 12, k = Math.round((d + 48 - phase) / pools), dd = d + 48 - phase - k * pools, dx = off - side * 13;
        sum += Math.exp(-(dx * dx + dd * dd) / 190);
      }
      return Math.min(1.1, sum);
    };
    const cols = [-250, -170, -120, -86, -62, -46, -34, -26, -21, -18, -16.4, -15.4];
    for (let i = 0; i < CHUNK; i++) {
      const d0 = from + i * SEG, d1 = d0 + SEG, x0 = this.x(d0), x1 = this.x(d1), odd = Math.round(d0 / SEG) & 1;
      const flat = (a, b, z0, z1, c, mat, tall = 14) => { // a..b yon masofada yo'l bo'ylab bo'lak
        for (const [o, d, x, z] of [[a, d0, x0, z0], [b, d0, x0, z1], [b, d1, x1, z1], [a, d0, x0, z0], [b, d1, x1, z1], [a, d1, x1, z0]]) {
          const l = lampAt(o, d);
          g.paint(l ? [c[0] * (1 + l * 0.35), c[1] * (1 + l * 0.12), c[2] * (1 - l * 0.12)] : c, mat, l > 0.02 ? glow(l * 1.05) : {});
          g.v(x + o, -d, z, 0, 0, 1, o / tall, d / tall);
        }
      };
      const rows = 6, w = HALF * 2 / rows;
      for (let j = 0; j < rows; j++) flat(-HALF + j * w, -HALF + (j + 1) * w, 0, 0, roadC, roadM, 6.5);
      if (!odd) for (let l = 1; l < LANES; l++) flat(-HALF + l * LANE - 0.17, -HALF + l * LANE + 0.17, 0.03, 0.03, look.line, MAT.plain);
      for (const k of [-1, 1]) {
        flat(k * (HALF - 0.75), k * (HALF - 0.45), 0.03, 0.03, look.line, MAT.plain);
        const c = look.curb[odd], a = k * HALF, b = k * (HALF + 1.3);
        flat(a, b, 0.42, 0.42, c, MAT.plain);
        g.paint(dim(c, 0.8));
        g.quad([x0 + a, -d0, 0], [x1 + a, -d1, 0], [x1 + a, -d1, 0.42], [x0 + a, -d0, 0.42], [-k, 0, 0]);
      }
      // yer
      const near = pools ? 26 : 17.5;
      for (const k of [-1, 1]) for (let j = 0; j + 1 < cols.length; j++) {
        const a = k * cols[j], b = k * cols[j + 1], walk = Math.abs(cols[j]) <= near, c = walk ? walkC : landC, mat = walk ? walkM : landM;
        for (const [o, d, x] of [[a, d0, x0], [b, d0, x0], [b, d1, x1], [a, d0, x0], [b, d1, x1], [a, d1, x1]]) {
          const z = height(o, d) + (Math.abs(o) < 16 ? 0.36 : 0.3), e = 1.5, nx = height(o - e, d) - height(o + e, d), ny = height(o, d + e) - height(o, d - e), n = Math.hypot(nx, ny, 2 * e);
          const l = Math.abs(o) < 40 ? lampAt(o, d) : 0, v = 0.92 + 0.16 * Math.sin(d * 0.11 + o * 0.3) * (pools ? 0.3 : 1);
          g.paint([c[0] * v * (1 + l * 0.3), c[1] * v, c[2] * v], mat, l > 0.02 ? glow(l * 0.9) : {});
          g.v(x + o, -d, z, nx / n, ny / n, 2 * e / n, o / 13, d / 13);
        }
      }
      if (from < 12 && d0 === 5 || track && d0 === TRACK_LENGTH) this.#checker(g, d0 === 5 ? 8 : TRACK_LENGTH);
    }
    return g;
  }

  #checker(g, d) {
    const n = 14, s = HALF * 2 / n, x = this.x(d);
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
      g.paint((i + r) % 2 ? C.black : WHITE, MAT.plain, glow((i + r) % 2 ? 0 : 0.3));
      const a = x - HALF + i * s, y = -d - r * s;
      g.quad([a, y, 0.05], [a + s, y, 0.05], [a + s, y - s, 0.05], [a, y - s, 0.05], [0, 0, 1]);
    }
  }
}
