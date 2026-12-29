// Kamonchi va uning anjomi: gavda, qo'llar, egiladigan kamon, o'q. Mahalliy o'lchamlar: [yon, oldinga, balandlik].
// Gavda va bosh zone() dagi chegaralarga mos: bosh 12.7..16.4 (eni ±1.65), gavda 12.7 gacha (eni ±2.7).
import { along, Geo, mat4, mul, rgb } from './archergl.js';
import { PALETTE } from './archerstyle.js';
import { MAT } from './archertex.js';

const C = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, rgb(v)]));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const WHITE = [1, 1, 1], TINT = { tint: 1 };
export const ARROW = 6.4; // o'q uzunligi
const LIMB = 5; // kamon yelkasining uzunligi
const STEPS = 13;
const BRACE = 1.5; // ip dastadan shuncha orqada turadi
export const PULL = 3.1; // to'la tortilganda yana shuncha orqaga

function body() {
  const g = new Geo(12000);
  g.paint(mix(C.leather, C.night, 0.45), MAT.cloth);
  for (const k of [-1, 1]) {
    g.loft([[k * 1.05, 0.1, 1.2, 0.62, 0.7], [k * 1.05, 0.2, 4.4, 0.85, 0.92], [k * 1, 0, 8, 1.15, 1.15]], 12);
    g.paint(C.leather, MAT.leather);
    g.loft([[k * 1.1, 0.45, 0, 0.8, 1.5], [k * 1.1, 0.4, 0.8, 0.8, 1.3], [k * 1.1, 0, 1.5, 0.75, 0.8], [k * 1.1, 0.1, 3.6, 0.95, 1], [k * 1.1, 0.1, 3.7, 0.7, 0.75]], 12, 2, 5);
    g.paint(mix(C.leather, C.night, 0.45), MAT.cloth);
  }
  // ko'ylak (o'yinchi rangida), etagi keng
  g.paint(WHITE, MAT.cloth, TINT);
  g.loft([[0, 0, 5.8, 2.35, 1.85], [0, 0, 7.6, 2.02, 1.5], [0, 0, 8.4, 1.84, 1.32], [0, 0.08, 10.3, 2.16, 1.48], [0, 0.04, 11.6, 2.3, 1.36], [0, 0, 12.3, 1.72, 1.08], [0, 0, 12.75, 0.85, 0.8]], 22, 3, 6);
  // charm nimcha, kamar, tasma
  g.paint(mix(C.leather, C.wood, 0.25), MAT.leather);
  g.loft([[0, 0.02, 8.5, 1.9, 1.42], [0, 0.1, 10.3, 2.21, 1.6], [0, 0.07, 11.3, 2.06, 1.5], [0, 0.05, 11.5, 1.8, 1.3]], 22, 3, 9);
  g.paint(mix(C.leather, C.ink, 0.35), MAT.plain);
  g.loft([[0, 0.02, 8, 1.99, 1.5], [0, 0.02, 8.62, 2, 1.52], [0, 0.02, 8.66, 1.8, 1.3]], 22);
  g.paint(C.gold, MAT.plain);
  g.block(-0.42, 0.42, 1.45, 1.66, 8.02, 8.62, 0.08);
  g.paint(mix(C.leather, C.ink, 0.35), MAT.plain);
  const strap = [1.7, 0.4, 11.9, 0.3, 1.2, 1.35, 11.1, 0.3, 0.2, 1.7, 10, 0.3, -0.9, 1.5, 9.1, 0.3, -1.8, 0.4, 8.4, 0.3];
  g.tube(strap, 5, 6, 6, 0.6);
  // yelkadagi qisqa plash
  g.paint([0.62, 0.62, 0.66], MAT.cloth, TINT);
  g.loft([[0, -0.75, 7, 1.95, 1.05], [0, -0.55, 9.4, 1.95, 1.05], [0, -0.3, 11.6, 2.25, 1.2], [0, 0, 12.4, 1.9, 1.32], [0, 0.08, 12.95, 1.2, 1.12]], 20, 3, 6);
  // o'qdon
  g.paint(C.leather, MAT.leather);
  g.tube([0.4, -1.5, 8.2, 0.55, 1.5, -1.75, 12.2, 0.72], 2, 10, 4);
  for (let i = 0; i < 4; i++) {
    const x = 1.35 + (i % 2) * 0.4, y = -1.95 + (i >> 1) * 0.4;
    g.paint(C.wood, MAT.wood);
    g.tube([x, y, 11.8, 0.07, x + 0.4, y - 0.05, 13.5, 0.07], 2, 5);
    g.paint(i % 2 ? C.cream : C.ember, MAT.plain);
    g.tube([x + 0.22, y, 12.75, 0.22, x + 0.4, y - 0.05, 13.5, 0.12], 2, 4);
  }
  return g;
}

/** Bosh: boshlanish nuqtasi bo'yinda (z = 12.6) */
function head() {
  const g = new Geo(12000), O = -12.6, z = (rings) => rings.map(([x, y, h, a, b]) => [x, y, h + O, a, b]);
  g.paint(C.skin, MAT.plain);
  g.loft(z([[0, 0, 12.1, 0.72, 0.72], [0, 0.08, 13.1, 0.66, 0.68]]), 12);
  g.loft(z([[0, 0.38, 12.72, 0.3, 0.26], [0, 0.34, 12.95, 0.7, 0.72], [0, 0.26, 13.4, 0.95, 1.02], [0, 0.18, 14, 1.06, 1.18], [0, 0.12, 14.7, 1.08, 1.2], [0, 0.04, 15.3, 0.92, 1.03], [0, 0, 15.75, 0.3, 0.4]]), 22);
  g.tube([0, 1.24, 14.3 + O, 0.11, 0, 1.42, 14 + O, 0.15, 0, 1.4, 13.84 + O, 0.17, 0, 1.24, 13.76 + O, 0.08], 4, 8);
  for (const k of [-1, 1]) {
    g.paint([1, 0.98, 0.95], MAT.plain);
    g.loft(z([[k * 0.42, 1.17, 14.1, 0.02, 0.02], [k * 0.42, 1.2, 14.24, 0.24, 0.13], [k * 0.42, 1.17, 14.38, 0.02, 0.02]]), 10);
    g.paint(C.ink, MAT.plain);
    g.loft(z([[k * 0.41, 1.29, 14.14, 0.02, 0.02], [k * 0.41, 1.31, 14.24, 0.1, 0.05], [k * 0.41, 1.29, 14.34, 0.02, 0.02]]), 8);
    g.paint(C.hair, MAT.plain);
    g.tube([k * 0.18, 1.32, 14.5 + O, 0.05, k * 0.44, 1.32, 14.58 + O, 0.075, k * 0.72, 1.18, 14.5 + O, 0.04], 3, 6);
  }
  g.paint(mix(C.ember, C.skin, 0.45), MAT.plain);
  g.tube([-0.28, 1.2, 13.44 + O, 0.04, 0, 1.27, 13.4 + O, 0.07, 0.28, 1.2, 13.44 + O, 0.04], 3, 6);
  g.paint(C.hair, MAT.bark); // peshonaga tushgan soch
  for (let i = -3; i <= 3; i++) g.tube([i * 0.28, 0.75, 15.7 + O, 0.3, i * 0.32, 1.12, 15.3 + O, 0.24, i * 0.33 + 0.12, 1.22, 15.02 + O, 0.04], 3, 6);
  // qalpoq: yuz ochiq, orqasi uchli
  g.paint([0.68, 0.68, 0.74], MAT.cloth, TINT);
  g.loft(z([[0, -0.02, 12.45, 1.4, 1.3], [0, -0.12, 12.95, 1.2, 1.12], [0, -0.32, 13.5, 1.24, 1.05], [0, -0.36, 14.3, 1.4, 1.16], [0, -0.3, 15.1, 1.38, 1.26], [0, -0.22, 15.75, 1.1, 1.14], [0, -0.35, 16.15, 0.62, 0.72], [0, -0.55, 16.35, 0.08, 0.1]]), 22, 3, 6);
  g.paint([0.6, 0.6, 0.66], MAT.cloth, TINT); // qalpoq hoshiyasi
  const rim = [];
  for (let i = 0; i <= 12; i++) {
    const a = -0.5 + i / 12 * (Math.PI + 1);
    rim.push(Math.cos(a) * 1.24, 0.62 - Math.abs(Math.cos(a)) * 0.18 + Math.max(0, Math.sin(a)) * 0.2, 14.15 + Math.sin(a) * 1.72 + O, 0.17);
  }
  g.tube(rim, 13, 7, 5);
  return g;
}

/** Birlik uzunlikdagi qo'l bo'laklari: along() bilan cho'ziladi */
function limb(rings, color, mat, opts) {
  const g = new Geo(1500);
  g.paint(color, mat, opts);
  g.loft(rings.map(([z, r]) => [0, 0, z, r, r]), 16, 3, 0.45);
  return g;
}

/** Dastani ushlagan musht: barmoqlar chapdan oldinga o'tib, o'ngda tugaydi. ring: uzuk */
function fist(ring) {
  const g = new Geo(6000), arc = (from, to, r, z0, z1, thick) => {
    const pts = [];
    for (let i = 0; i <= 7; i++) {
      const a = (from + (to - from) * i / 7) * Math.PI / 180;
      pts.push(Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * i / 7, thick * (i > 6 ? 0.72 : 1));
    }
    g.tube(pts, 8, 8);
  };
  g.paint(C.skin, MAT.plain);
  g.loft([[-0.42, -0.34, -0.8, 0.1, 0.1], [-0.46, -0.34, -0.6, 0.26, 0.32], [-0.47, -0.32, 0, 0.3, 0.38], [-0.42, -0.3, 0.5, 0.26, 0.32], [-0.38, -0.3, 0.72, 0.1, 0.1]], 14);
  for (let i = 0; i < 4; i++) arc(222, -52 + i * 7, 0.44, -0.54 + i * 0.34, -0.6 + i * 0.34, 0.165);
  g.paint(mix(C.skin, C.cream, 0.1), MAT.plain);
  arc(205, 325, 0.45, 0.6, 0.74, 0.165);
  if (ring) {
    g.paint(C.gold, MAT.plain, { glow: 0.35 });
    const pts = [];
    for (let i = 0; i <= 10; i++) { // nomsiz barmoqda
      const a = i / 10 * Math.PI * 2;
      pts.push(-0.5 + Math.cos(a) * 0.06, -0.08 + Math.cos(a) * 0.23, -0.2 + Math.sin(a) * 0.23, 0.055);
    }
    g.tube(pts, 11, 6);
    g.paint([1, 1, 1], MAT.plain, { glow: 0.9 });
    g.loft([[-0.76, -0.2, -0.32, 0.02, 0.02], [-0.76, -0.2, -0.2, 0.13, 0.13], [-0.76, -0.2, -0.08, 0.02, 0.02]], 6);
  }
  return g;
}

/** Ipni tortgan qo'l: ip boshlanish nuqtasidan o'tadi */
function hook() {
  const g = new Geo(4000);
  g.paint(C.skin, MAT.plain);
  g.loft([[0.42, -0.85, -0.7, 0.12, 0.15], [0.44, -0.85, -0.45, 0.36, 0.5], [0.44, -0.85, 0.1, 0.4, 0.55], [0.42, -0.8, 0.42, 0.34, 0.45], [0.4, -0.78, 0.6, 0.1, 0.12]], 14);
  for (const z of [-0.42, -0.06, 0.32]) g.tube([0.5, -0.5, z, 0.2, 0.42, -0.02, z, 0.2, 0.12, 0.2, z, 0.18, -0.16, 0.08, z, 0.16, -0.18, -0.14, z, 0.11], 5, 8);
  g.tube([0.3, -1, 0.5, 0.2, -0.05, -0.75, 0.62, 0.19, -0.22, -0.4, 0.55, 0.12], 3, 8);
  return g;
}

/** O'q: uchi (so'rg'ich) boshlanish nuqtasida, tanasi +z ga ketadi */
function arrow() {
  const g = new Geo(3000);
  g.paint(C.ember, MAT.plain);
  g.lathe(0, 0, [[0, 0.02], [-0.02, 0.52], [0.05, 0.56], [0.2, 0.42], [0.42, 0.2], [0.7, 0.17]], 14);
  g.paint(C.iron, MAT.plain, { glow: 0.15 }); // metall halqa
  g.lathe(0, 0, [[0.62, 0.1], [0.64, 0.23], [0.78, 0.25], [0.95, 0.2], [1.12, 0.21], [1.16, 0.1]], 12);
  g.paint(C.wood, MAT.wood);
  g.lathe(0, 0, [[1.1, 0.125], [ARROW - 0.3, 0.115]], 8, 1, 4);
  g.paint(C.ember, MAT.plain); // ip o'rami
  for (const z of [ARROW - 2.15, ARROW - 0.55]) g.lathe(0, 0, [[z, 0.1], [z + 0.02, 0.15], [z + 0.16, 0.15], [z + 0.18, 0.1]], 8);
  g.paint(C.cream, MAT.plain);
  g.lathe(0, 0, [[ARROW - 0.32, 0.13], [ARROW, 0.13], [ARROW + 0.02, 0.02]], 8);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5, c = Math.cos(a), s = Math.sin(a), at = (r, z) => [c * r, s * r, z];
    g.paint(i ? C.cream : C.ember, MAT.feather);
    g.card(at(0.1, ARROW - 0.42), at(0.72, ARROW - 0.42), at(0.72, ARROW - 2), at(0.1, ARROW - 2), 0, [-s, c, 0]);
  }
  return g;
}

function balloon() {
  const g = new Geo(6000), R = 2.6; // BALLOON radiusi
  const at = (k) => [k * R, Math.sqrt(1 - k * k) * R];
  g.paint(C.ember, MAT.plain);
  g.lathe(0, 0, [[-R * 1.16, 0.32], [-R * 1.06, 0.12], ...[-0.94, -0.8, -0.55, -0.25, 0.1, 0.4, 0.68, 0.88, 0.97, 0.999].map(at)], 26);
  g.paint(C.cream, MAT.plain); // belbog'i
  g.lathe(0, 0, [[-0.42, R * 0.99], [-0.4, R * 1.004], [0.4, R * 1.004], [0.42, R * 0.99]], 26);
  g.tube([0, 0, -3, 0.05, 0.3, 0, -4.4, 0.05, -0.2, 0, -5.8, 0.05, 0.1, 0, -7.4, 0.04], 4, 4);
  return g;
}

/** Barcha o'zgarmas bo'laklar */
export function buildParts(stage) {
  const m = (geo) => stage.mesh(geo);
  return {
    body: m(body()), head: m(head()), arrow: m(arrow()), balloon: m(balloon()), hook: m(hook()), fist: m(fist(false)), ringFist: m(fist(true)),
    upper: m(limb([[-0.1, 0.35], [0, 0.82], [0.12, 0.92], [0.6, 0.78], [1, 0.64], [1.06, 0.3]], WHITE, MAT.cloth, TINT)),
    lower: m(limb([[-0.08, 0.3], [0, 0.66], [0.2, 0.68], [0.3, 0.64]], WHITE, MAT.cloth, TINT)),
    bracer: m(limb([[0.24, 0.5], [0.26, 0.7], [0.4, 0.62], [0.9, 0.46], [0.94, 0.5], [0.97, 0.36]], mix(C.leather, C.wood, 0.3), MAT.leather)),
  };
}

const MASK = { dark: mix(C.wood, C.ink, 0.35), light: mix(C.wood, C.gold, 0.18), horn: mix(C.cream, C.leather, 0.35), string: mix(C.cream, C.stone, 0.5), grip: mix(C.leather, C.ember, 0.12) };
const NONE = {};

/** Egiladigan kamon: har kadrda qayta hisoblanadi, yangi massiv yaratmaydi */
export class Bow {
  constructor(stage) {
    this.stage = stage;
    this.geo = new Geo(5200);
    this.pts = new Float32Array((STEPS + 1) * 4);
    this.line = new Float32Array(9 * 4);
    this.nock = [0, -BRACE, 0];
    this.update(0, 0, 0);
    this.mesh = stage.mesh(this.geo, true);
  }

  /** power: 0..1 tortilish; buzz: ip titrashi (birlik); phase: titrash fazasi */
  update(power, buzz, phase) {
    const { geo, pts, line } = this, tips = this.tips ??= [0, 0, 0, 0];
    geo.n = 0;
    for (const side of [1, -1]) {
      let y = 0.12, z = 0.75 * side;
      const ds = (LIMB - 0.75) / STEPS, k = 0.62 + power * 0.95 + buzz * 0.12 * Math.sin(phase);
      for (let i = 0; i <= STEPS; i++) {
        const s = i / STEPS, r = 0.25 - s * 0.14;
        pts[i * 4] = 0; pts[i * 4 + 1] = y; pts[i * 4 + 2] = z; pts[i * 4 + 3] = r;
        const over = Math.max(0, s - 0.66) / 0.34, a = -0.24 + k * s * 1.2 - over * over * 1.15; // uchlari oldinga qayrilgan
        y -= Math.sin(a) * ds;
        z += Math.cos(a) * ds * side;
      }
      geo.paint(C.wood, MAT.wood, NONE);
      geo.tube(pts, STEPS, 9, 5, 0.72);
      const e = (STEPS - 1) * 4;
      geo.paint(MASK.horn, MAT.plain, NONE);
      line[0] = 0; line[1] = pts[e + 1]; line[2] = pts[e + 2]; line[3] = 0.13;
      line[4] = 0; line[5] = pts[e + 5]; line[6] = pts[e + 6]; line[7] = 0.09;
      geo.tube(line, 2, 8);
      geo.paint(C.ember, MAT.plain, NONE); // ip bilan o'ralgan joylar
      for (const at of [2, 9]) {
        const o = at * 4, f = 0.28;
        for (let j = 0; j < 3; j++) line[j] = pts[o + j];
        for (let j = 0; j < 3; j++) line[4 + j] = pts[o + j] + (pts[o + 4 + j] - pts[o + j]) * f;
        line[3] = line[7] = pts[o + 3] + 0.035;
        geo.tube(line, 2, 8);
      }
      tips[side > 0 ? 0 : 2] = pts[e + 1] - 0.05;
      tips[side > 0 ? 1 : 3] = pts[e + 2];
    }
    // dasta: charm o'ram
    geo.paint(MASK.grip, MAT.leather, NONE);
    const grip = [[-0.98, 0.25, 0.04], [-0.7, 0.29, 0.1], [0, 0.25, 0.14], [0.7, 0.29, 0.1], [0.98, 0.25, 0.04]];
    for (let i = 0; i < 5; i++) { line[i * 4] = 0; line[i * 4 + 1] = grip[i][2]; line[i * 4 + 2] = grip[i][0]; line[i * 4 + 3] = grip[i][1]; }
    geo.tube(line, 5, 12, 2.6);
    // ip: tortilganda burchak, bo'shaganda to'lqin
    const [y0, z0, y1, z1] = tips, back = -(BRACE + power * PULL);
    this.nock[1] = back;
    geo.paint(MASK.string, MAT.plain, NONE);
    for (let i = 0; i < 9; i++) {
      const t = i / 8, u = Math.min(1, t * 2), v = Math.max(0, t * 2 - 1), o = i * 4;
      line[o] = Math.sin(t * Math.PI) * buzz * Math.sin(phase) * 0.55;
      line[o + 1] = t < 0.5 ? y0 + (back - y0) * u : back + (y1 - back) * v;
      line[o + 2] = t < 0.5 ? z0 + (0 - z0) * u : z1 * v;
      line[o + 3] = i > 2 && i < 6 ? 0.042 : 0.028;
    }
    geo.tube(line, 9, 5);
    if (this.mesh) this.stage.refresh(this.mesh);
  }
}

const base = mat4(), local = mat4(), tilt = mat4();
/** mahalliy a->b bo'lagini M ga ko'paytirib navbatga qo'yadi */
export function part(stage, M, mesh, a, b, wide, tint, rim, gloss, shadow, length = 0) {
  mul(stage.put(mesh, tint, rim, gloss, shadow), M, along(local, a[0], a[1], a[2], b[0], b[1], b[2], wide, length));
}

const V = Array.from({ length: 8 }, () => [0, 0, 0]);
const set = (v, x, y, z) => { v[0] = x; v[1] = y; v[2] = z; return v; };

/** M: gavda matritsasi (stand()); nod: boshning orqaga silkinishi; arrow: o'q ipda turibdimi */
export function drawMan(stage, parts, bow, M, { tint, power, nod, ring, rim, loaded, breath }) {
  stage.put(parts.body, tint, rim, 0, true).set(M);
  tilt.set([1, 0, 0, 0, 0, Math.cos(nod), Math.sin(nod), 0, 0, -Math.sin(nod), Math.cos(nod), 0, 0, -nod * 0.6, 12.6 + breath, 1]);
  mul(stage.put(parts.head, tint, rim, 0, true), M, tilt);
  // kamon ko'zdan sal pastda, chap qo'lda
  const h = 11.25 + breath, gx = -0.55, gy = 4.75;
  local.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, gx, gy, h, 1]);
  mul(base, M, local);
  stage.put(bow.mesh, null, rim, 0.25, true).set(base);
  stage.put(ring ? parts.ringFist : parts.fist, null, rim, 0, true).set(base);
  const ny = gy + bow.nock[1];
  const [ls, le, lh, rs, re, rh] = V;
  set(ls, -2, 0, 11.6 + breath); set(le, -2.35, 2.3, h - 0.55); set(lh, gx - 0.55, gy - 0.35, h - 0.05);
  set(rs, 2, 0, 11.6 + breath); set(re, 2.55, ny - 1.6 + (1 - power) * 0.9, h - 0.25 - (1 - power) * 0.6); set(rh, gx + 0.45, ny - 0.8, h);
  for (const [s, e, t] of [[ls, le, lh], [rs, re, rh]]) {
    part(stage, M, parts.upper, s, e, 1, tint, rim, 0, true);
    part(stage, M, parts.lower, e, t, 0.95, tint, rim, 0, true);
    part(stage, M, parts.bracer, e, t, 0.95, null, rim, 0.1, true);
  }
  local.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, gx, ny, h, 1]);
  mul(stage.put(parts.hook, null, rim, 0, true), M, local);
  if (loaded) {
    set(V[6], gx + 0.12, ny + ARROW, h + 0.12);
    set(V[7], gx, ny, h);
    part(stage, M, parts.arrow, V[6], V[7], 1, null, rim, 0.4, true, 1);
  }
}

/**
 * O'z qo'limizdagi kamon. H: ko'z matritsasi (stand()); low: pastga tushirilgani (yashirin), kick: otgandagi turtki
 */
export function drawOwn(stage, parts, bow, H, { tint, power, ring, loaded, low, kick, sway }) {
  const cant = 0.17 + low * 0.35, x = -0.55 + sway + low * 0.5, y = 6.1 + kick * 0.25, z = -4.3 - low * 1.5 + kick * 0.12, k = 0.7;
  const c = Math.cos(cant), s = Math.sin(cant);
  local.set([c * k, 0, -s * k, 0, 0, k, 0, 0, s * k, 0, c * k, 0, x, y, z, 1]);
  mul(base, H, local);
  stage.put(bow.mesh, null, 0.4, 0.3).set(base);
  stage.put(ring ? parts.ringFist : parts.fist, null, 0.4, 0).set(base);
  const elbow = set(V[0], -3.6, -2.6, -3.2), wrist = set(V[1], -0.62, -0.5, -0.12);
  part(stage, base, parts.lower, elbow, wrist, 0.95, tint, 0.4, 0, false);
  part(stage, base, parts.bracer, elbow, wrist, 0.95, null, 0.4, 0.12, false);
  if (!loaded) return;
  const [, ny] = bow.nock;
  local.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, ny, 0, 1]);
  mul(tilt, base, local);
  stage.put(parts.hook, null, 0.4, 0).set(tilt);
  part(stage, tilt, parts.bracer, set(V[2], 3, -3.4, -2.2), set(V[3], 0.5, -1, -0.1), 0.9, null, 0.4, 0.12, false);
  part(stage, tilt, parts.lower, V[2], V[3], 0.9, tint, 0.4, 0, false);
  part(stage, base, parts.arrow, set(V[4], 0.36, ny + ARROW, 0.35), set(V[5], 0, ny, 0), 1, null, 0.4, 0.5, false, 1);
}
