// Beshta mashina, hajmli. Mahalliy o'lchamlar: [yon, oldinga, balandlik], metr; burni +y tomonda. Rangi: tint.
import { Geo, mat4, mul, rgb } from './stage.js';
import { MAT } from './textures.js';

const WHITE = [1, 1, 1], TINT = { tint: 1 };
const DARK = rgb('#14171f'), BLACK = rgb('#0c0e14'), GLASS = rgb('#1c2838'), CHROME = rgb('#c9d2de'), RUBBER = rgb('#1b1d22'), LAMP = rgb('#fff3d0'), RED = rgb('#ff2a34');

/** Yumaloq burchakli ko'ndalang kesim. s: [y, pastki yarim en, tepa yarim en, pasti, tepasi, burchak yumaloqligi] */
function section([y, wb, wt, z0, z1, p = 0.42], n = 20) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i + 0.5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sz = Math.sign(s) * Math.abs(s) ** p;
    return [(wb + (wt - wb) * (sz + 1) / 2) * Math.sign(c) * Math.abs(c) ** p, y, (z0 + z1) / 2 + (z1 - z0) / 2 * sz];
  });
}
const hull = (g, list, o) => g.skin(list.map((s) => section(s)), o);
/** Kuzov tepasidagi y nuqtaning balandligi */
const topAt = (list, y) => {
  for (let i = 0; i + 1 < list.length; i++) {
    const [a, b] = [list[i], list[i + 1]], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]);
    if (y >= lo && y <= hi) return a[4] + (b[4] - a[4]) * (y - a[0]) / (b[0] - a[0] || 1);
  }
  return list[0][4];
};
/** Kuzov ustidan uzunasiga chiziq */
function stripe(g, list, x0, x1, from, to, color, slant = 0) {
  g.paint(color);
  const step = (to - from) / 14;
  for (let i = 0; i < 14; i++) {
    const a = from + i * step, b = a + step, za = topAt(list, a) + 0.025, zb = topAt(list, b) + 0.025;
    g.quad([x0, a, za], [x1, a + slant, za], [x1, b + slant, zb], [x0, b, zb], [0, 0, 1]);
  }
}
/** G'ildirak ustidagi qora hoshiya */
function arches(g, x, ys, r) {
  g.paint(BLACK);
  for (const y of ys) for (const k of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push(k * x, y + Math.cos(a) * (r + 0.13), r + Math.sin(a) * (r + 0.13), 0.13); }
    g.tube(pts, 11, 6);
  }
}
const lampsFront = (g, x, y, z, w, h) => {
  for (const k of [-1, 1]) {
    g.paint(BLACK);
    g.block(k * x - w - 0.08, k * x + w + 0.08, y - 0.25, y + 0.05, z - h - 0.08, z + h + 0.08, 0.05);
    g.paint(LAMP, MAT.plain, { glow: 1.6 });
    g.block(k * x - w, k * x + w, y - 0.1, y + 0.12, z - h, z + h, 0.05);
  }
};
const lampsRear = (g, x, y, z, w, h) => {
  for (const k of [-1, 1]) {
    g.paint(BLACK);
    g.block(k * x - w - 0.09, k * x + w + 0.09, y - 0.04, y + 0.3, z - h - 0.09, z + h + 0.09, 0.05);
    g.paint(RED, MAT.plain, { glow: 1.1 });
    g.block(k * x - w, k * x + w, y - 0.12, y + 0.1, z - h, z + h, 0.05);
  }
};
const pipes = (g, x, y, z, r = 0.2) => {
  for (const k of x) {
    g.paint(CHROME);
    g.tube([k, y + 0.7, z, r, k, y - 0.1, z, r], 2, 10);
    g.paint(BLACK);
    g.tube([k, y - 0.09, z, r * 0.7, k, y - 0.12, z, r * 0.7], 2, 8);
    g.quad([k - r * 0.6, y - 0.13, z - r * 0.6], [k + r * 0.6, y - 0.13, z - r * 0.6], [k + r * 0.6, y - 0.13, z + r * 0.6], [k - r * 0.6, y - 0.13, z + r * 0.6], [0, -1, 0]);
  }
};
const plate = (g, y, z) => {
  g.paint(rgb('#eef1f4'));
  g.block(-0.62, 0.62, y - 0.05, y + 0.05, z - 0.17, z + 0.17, 0.03);
  g.paint(DARK);
  g.block(-0.44, 0.44, y - 0.07, y, z - 0.07, z + 0.07, 0.01);
};
/** Oyna qismi va ustidagi bo'yalgan tom */
function cabin(g, list, roof) {
  g.paint(GLASS);
  hull(g, list);
  g.paint(WHITE, MAT.plain, TINT);
  hull(g, roof);
}
const mirror = (g, x, y, z) => {
  for (const k of [-1, 1]) {
    g.paint(WHITE, MAT.plain, TINT);
    g.block(k * x, k * (x + 0.62), y - 0.16, y + 0.2, z, z + 0.42, 0.1);
  }
};

const MODELS = {
  sport() {
    const g = new Geo(16000), R = 0.92, body = [
      [-4.78, 2.2, 2.05, 0.95, 1.95], [-4.6, 2.5, 2.25, 0.6, 2.28], [-3.4, 2.62, 2.35, 0.45, 2.36], [-1.4, 2.42, 2.25, 0.4, 2.14], [0.8, 2.4, 2.2, 0.4, 2.02],
      [2.6, 2.52, 2.22, 0.4, 1.86], [4.2, 2.4, 2.0, 0.42, 1.5], [4.85, 1.7, 1.4, 0.55, 1.12]];
    g.paint(WHITE, MAT.plain, TINT);
    hull(g, body);
    cabin(g, [[-3.9, 1.7, 1.4, 1.9, 2.3], [-2.4, 1.95, 1.45, 1.9, 2.98], [-0.9, 2.02, 1.5, 1.8, 3.16], [0.3, 2.0, 1.5, 1.8, 3.02], [1.9, 1.85, 1.6, 1.7, 1.95]],
      [[-2.35, 1.3, 1.18, 2.8, 3.06], [-0.95, 1.46, 1.32, 2.95, 3.27], [0.22, 1.4, 1.22, 2.8, 3.12]]);
    for (const k of [-1, 1]) stripe(g, body, k * 0.62 - 0.27, k * 0.62 + 0.27, 1.95, 4.4, DARK);
    for (const k of [-1, 1]) { g.paint(DARK); g.quad([k * 0.62 - 0.27, -2.2, 3.11], [k * 0.62 + 0.27, -2.2, 3.11], [k * 0.62 + 0.27, 0.1, 3.19], [k * 0.62 - 0.27, 0.1, 3.19], [0, 0, 1]); }
    // orqa qanot
    g.paint(BLACK);
    for (const k of [-1, 1]) g.block(k * 1.5 - 0.09, k * 1.5 + 0.09, -4.55, -4.05, 2.2, 2.95, 0.04);
    g.paint(WHITE, MAT.plain, TINT);
    g.block(-2.5, 2.5, -4.85, -3.95, 2.92, 3.08, 0.07);
    g.paint(BLACK);
    g.block(-2.3, 2.3, -4.86, -4.5, 0.5, 1.02, 0.1);
    for (const x of [-1.2, -0.4, 0.4, 1.2]) g.block(x - 0.05, x + 0.05, -4.98, -4.5, 0.4, 0.95, 0.02);
    lampsRear(g, 1.5, -4.76, 1.72, 0.6, 0.15);
    lampsFront(g, 1.45, 4.55, 1.2, 0.4, 0.12);
    pipes(g, [-0.75, 0.75], -4.85, 0.82);
    plate(g, -4.84, 1.4);
    arches(g, 2.5, [2.75, -2.75], R);
    mirror(g, 1.95, 1.1, 2.05);
    return { g, wheels: [[2.18, 2.75], [2.24, -2.75]], R, tail: [1.5, -4.95, 1.72], pipe: [0.75, -5, 0.82], tall: 3.3 };
  },

  matiz() {
    const g = new Geo(16000), R = 0.84, body = [
      [-3.82, 1.95, 1.8, 0.8, 2.3], [-3.6, 2.2, 1.95, 0.55, 2.5], [-2, 2.28, 2.05, 0.5, 2.55], [0.4, 2.28, 2.05, 0.5, 2.5], [2, 2.24, 1.95, 0.5, 2.36], [3.3, 2.05, 1.7, 0.5, 2.0], [3.8, 1.6, 1.3, 0.65, 1.55]];
    g.paint(WHITE, MAT.plain, TINT);
    hull(g, body);
    cabin(g, [[-3.72, 1.85, 1.5, 2.3, 2.5], [-3.3, 1.95, 1.55, 2.3, 3.8], [-1.6, 2.02, 1.6, 2.3, 4.05], [0.2, 2.0, 1.55, 2.3, 3.9], [1.9, 1.85, 1.6, 2.2, 2.45]],
      [[-3.34, 1.5, 1.34, 3.62, 3.9], [-1.7, 1.62, 1.46, 3.8, 4.16], [0.12, 1.5, 1.32, 3.66, 4.0]]);
    g.paint(CHROME);
    for (const k of [-1, 1]) g.tube([k * 1.2, -2.9, 4.2, 0.07, k * 1.2, -0.3, 4.24, 0.07], 2, 6); // yukxona reyli
    g.paint(BLACK);
    g.block(-2.02, 2.02, -3.95, -3.6, 0.55, 1.12, 0.14);
    g.paint(CHROME);
    g.block(-0.7, 0.7, -3.9, -3.7, 2.06, 2.16, 0.03);
    for (const k of [-1, 1]) { // dumaloq "ko'zlar"
      g.paint(CHROME); g.tube([k * 1.28, 3.1, 1.72, 0.5, k * 1.28, 3.62, 1.66, 0.46], 2, 14);
      g.paint(LAMP, MAT.plain, { glow: 1.6 }); g.tube([k * 1.28, 3.6, 1.66, 0.4, k * 1.28, 3.72, 1.64, 0.1], 2, 14);
      g.paint(BLACK); g.block(k * 1.72 - 0.26, k * 1.72 + 0.26, -3.86, -3.6, 1.5, 2.34, 0.08);
      g.paint(RED, MAT.plain, { glow: 1.1 }); g.block(k * 1.72 - 0.18, k * 1.72 + 0.18, -3.93, -3.6, 1.6, 2.24, 0.06);
    }
    pipes(g, [1.1], -3.9, 0.55, 0.14);
    plate(g, -3.9, 1.55);
    arches(g, 2.2, [2.35, -2.35], R);
    mirror(g, 1.9, 1.05, 2.5);
    return { g, wheels: [[1.92, 2.35], [1.92, -2.35]], R, tail: [1.72, -4, 1.95], pipe: [1.1, -4, 0.55], tall: 4.2 };
  },

  drift() {
    const g = new Geo(16000), R = 0.94, body = [
      [-4.4, 2.5, 2.3, 0.75, 2.05], [-4.2, 2.78, 2.45, 0.45, 2.3], [-2.4, 2.85, 2.35, 0.35, 2.36], [-0.6, 2.25, 2.05, 0.35, 2.05], [1.2, 2.2, 1.95, 0.35, 1.85], [2.8, 2.5, 1.95, 0.35, 1.7], [4.2, 2.1, 1.5, 0.35, 1.2], [4.95, 0.9, 0.7, 0.45, 0.85]];
    g.paint(WHITE, MAT.plain, TINT);
    hull(g, body, { sharp: 0.86 });
    cabin(g, [[-3.6, 1.4, 1.1, 1.9, 2.4], [-1.9, 1.75, 1.15, 1.8, 2.96], [-0.5, 1.8, 1.2, 1.7, 3.06], [0.5, 1.75, 1.2, 1.7, 2.86], [2.2, 1.45, 1.2, 1.5, 1.8]],
      [[-1.95, 1.05, 0.92, 2.8, 3.04], [-0.55, 1.16, 1.0, 2.9, 3.16], [0.42, 1.12, 0.94, 2.7, 2.95]]);
    stripe(g, body, -1.5, 1.5, 2.2, 2.75, WHITE, 0.75);
    stripe(g, body, -1.4, 1.4, 3.15, 3.4, WHITE, 0.7);
    // ulkan qanot
    g.paint(BLACK);
    for (const k of [-1, 1]) g.block(k * 1.25 - 0.1, k * 1.25 + 0.1, -4.35, -3.6, 2.2, 3.65, 0.04);
    g.block(-3.05, 3.05, -4.95, -3.75, 3.62, 3.8, 0.07);
    g.paint(WHITE, MAT.plain, TINT);
    for (const k of [-1, 1]) g.block(k * 3.05 - 0.08, k * 3.05 + 0.08, -5.1, -3.6, 3.15, 4.15, 0.05);
    g.block(-3, 3, -5.02, -4.86, 3.7, 3.92, 0.05);
    g.paint(BLACK); // diffuzor va old lab
    g.block(-2.4, 2.4, -4.55, -4, 0.3, 0.9, 0.08);
    for (let i = -3; i < 4; i++) g.block(i * 0.6 - 0.04, i * 0.6 + 0.04, -4.75, -4, 0.22, 0.85, 0.02);
    g.block(-2.3, 2.3, 3.6, 4.7, 0.2, 0.34, 0.05);
    lampsRear(g, 1.55, -4.38, 1.7, 0.72, 0.12);
    lampsFront(g, 1.35, 4.05, 1.08, 0.42, 0.1);
    pipes(g, [-0.35, 0.35], -4.55, 1.12, 0.24);
    arches(g, 2.62, [2.65, -2.65], R);
    mirror(g, 1.75, 0.9, 1.95);
    return { g, wheels: [[2.25, 2.65], [2.42, -2.65]], R, tail: [1.55, -4.6, 1.7], pipe: [0.35, -4.7, 1.12], tall: 4.2 };
  },

  muskul() {
    const g = new Geo(16000), R = 0.98, body = [
      [-4.7, 2.45, 2.35, 0.7, 2.25, 0.26], [-4.5, 2.6, 2.45, 0.5, 2.45, 0.26], [-2.4, 2.62, 2.45, 0.45, 2.5, 0.28], [0, 2.56, 2.4, 0.45, 2.36, 0.28], [2.4, 2.56, 2.38, 0.45, 2.3, 0.28], [4.4, 2.5, 2.3, 0.5, 2.12, 0.26], [4.8, 2.35, 2.2, 0.7, 1.95, 0.26]];
    g.paint(WHITE, MAT.plain, TINT);
    hull(g, body, { sharp: 0.8 });
    cabin(g, [[-3.5, 1.85, 1.65, 2.2, 2.6, 0.3], [-2.3, 2.05, 1.7, 2.2, 3.4, 0.3], [-0.9, 2.1, 1.72, 2.2, 3.5, 0.3], [0.1, 2.05, 1.7, 2.2, 3.32, 0.3], [1.1, 1.95, 1.75, 2, 2.4, 0.3]],
      [[-2.35, 1.66, 1.52, 3.2, 3.48, 0.3], [-0.95, 1.72, 1.58, 3.3, 3.6, 0.3], [0.04, 1.66, 1.5, 3.1, 3.42, 0.3]]);
    for (const k of [-1, 1]) {
      stripe(g, body, k * 0.85 - 0.3, k * 0.85 + 0.3, 1.2, 4.3, WHITE);
      stripe(g, body, k * 0.85 - 0.3, k * 0.85 + 0.3, -4.45, -3.55, WHITE);
      g.paint(WHITE);
      g.quad([k * 0.85 - 0.3, -2.3, 3.5], [k * 0.85 + 0.3, -2.3, 3.5], [k * 0.85 + 0.3, -0.05, 3.55], [k * 0.85 - 0.3, -0.05, 3.55], [0, 0, 1]);
    }
    g.paint(DARK); // chiqib turgan motor
    g.block(-0.78, 0.78, 1.7, 3.5, 2.2, 2.62, 0.12);
    g.paint(CHROME);
    g.block(-0.6, 0.6, 1.9, 3.3, 2.6, 3.0, 0.14);
    for (const y of [2.15, 2.6, 3.05]) for (const k of [-1, 1]) g.tube([k * 0.5, y, 2.7, 0.12, k * 1.05, y, 2.5, 0.12], 2, 7);
    g.paint(BLACK);
    g.block(-0.45, 0.45, 2.0, 3.36, 2.98, 3.1, 0.04);
    g.block(-2.35, 2.35, -4.86, -4.6, 0.55, 1.1, 0.08);
    g.paint(CHROME);
    g.block(-2.45, 2.45, -4.9, -4.55, 1.1, 1.36, 0.08);
    lampsRear(g, 1.5, -4.7, 1.84, 0.78, 0.2);
    lampsFront(g, 1.8, 4.72, 1.5, 0.26, 0.26);
    pipes(g, [-1.6, -1.15, 1.15, 1.6], -4.85, 0.66, 0.19);
    plate(g, -4.78, 1.84);
    arches(g, 2.58, [2.8, -2.8], R);
    mirror(g, 2.0, 0.85, 2.4);
    return { g, wheels: [[2.24, 2.8], [2.3, -2.8]], R, tail: [1.5, -4.95, 1.84], pipe: [1.4, -5, 0.66], tall: 3.7 };
  },

  yuk() {
    const g = new Geo(16000), R = 0.95;
    g.paint(DARK);
    g.block(-1.5, 1.5, -5.1, 4.6, 0.75, 1.3, 0.08);
    g.paint(WHITE, MAT.plain, TINT);
    hull(g, [[2.35, 2.3, 2.2, 1.0, 4.3, 0.26], [2.6, 2.35, 2.2, 0.9, 4.45, 0.26], [3.9, 2.35, 2.15, 0.8, 4.35, 0.26], [4.85, 2.35, 2.25, 0.8, 2.7, 0.24], [5.15, 2.2, 2.1, 0.9, 2.3, 0.24]], { sharp: 0.86 });
    g.paint(GLASS);
    g.quad([-1.95, 4.12, 4.1], [1.95, 4.12, 4.1], [2.05, 4.92, 2.8], [-2.05, 4.92, 2.8], [0, 0.85, 0.5]);
    for (const k of [-1, 1]) g.quad([k * 2.36, 2.9, 2.8], [k * 2.36, 4.3, 2.8], [k * 2.28, 3.8, 3.9], [k * 2.28, 2.9, 3.9], [k, 0, 0]);
    g.paint(WHITE, MAT.plain, TINT); // tomdagi shamol to'sgich
    g.skin([section([2.3, 2.0, 1.8, 4.2, 5.35, 0.3]), section([3.0, 2.0, 1.7, 4.2, 5.1, 0.3]), section([4.0, 1.9, 1.7, 4.2, 4.5, 0.3])]);
    // yukxona: yo'l-yo'l tent
    for (let i = 0; i < 8; i++) {
      const y0 = -5.2 + i * 0.9, y1 = y0 + 0.9;
      i % 2 ? g.paint([0.95, 0.95, 0.96], MAT.cloth) : g.paint(WHITE, MAT.cloth, TINT);
      g.skin([section([y0, 2.62, 2.5, 1.25, 5.5, 0.2]), section([y1, 2.62, 2.5, 1.25, 5.5, 0.2])], { caps: false, reps: 4, tall: 3 });
    }
    g.paint(WHITE, MAT.plain, TINT);
    g.block(-2.58, 2.58, -5.26, -5.1, 1.3, 5.44, 0.1);
    g.paint(CHROME);
    g.block(-0.05, 0.05, -5.34, -5.2, 1.5, 5.2, 0.02);
    for (const x of [-0.7, 0.7]) { g.tube([x, -5.36, 1.6, 0.06, x, -5.36, 5.1, 0.06], 2, 6); g.block(x - 0.2, x + 0.2, -5.44, -5.3, 2.6, 2.8, 0.03); }
    g.block(-2.6, 2.6, -5.4, -5.1, 1.1, 1.35, 0.06);
    lampsRear(g, 2.0, -5.32, 1.0, 0.42, 0.13);
    lampsFront(g, 1.7, 5.05, 1.4, 0.38, 0.2);
    pipes(g, [2.42], 1.7, 1.1, 0.2);
    g.paint(CHROME);
    g.tube([2.05, 2.1, 1.4, 0.18, 2.05, 2.1, 5.6, 0.18, 2.05, 1.85, 5.95, 0.18], 3, 10);
    plate(g, -5.3, 1.0);
    g.paint(BLACK);
    for (const k of [-1, 1]) g.block(k * 2.4, k * 2.85, 4.1, 4.35, 2.7, 3.7, 0.08);
    return { g, wheels: [[2.05, 3.6], [2.15, -2.1], [2.15, -4.1]], R, tail: [2.0, -5.45, 1.0], pipe: [2.05, 1.8, 6], tall: 5.7 };
  },
};

/** G'ildirak: o'qi x bo'ylab, radiusi 1 */
function wheel() {
  const g = new Geo(5000);
  g.paint(RUBBER, MAT.cloth);
  g.lathe(0, 0, [[-0.45, 0.62], [-0.48, 0.86], [-0.34, 0.99], [0.34, 0.99], [0.48, 0.86], [0.45, 0.62]], 24, 8, 1);
  g.paint(CHROME);
  for (const s of [-1, 1]) {
    g.lathe(0, 0, [[s * 0.46, 0.66], [s * 0.47, 0.58], [s * 0.3, 0.55]], 24);
    g.paint(BLACK);
    g.lathe(0, 0, [[s * 0.28, 0.58], [s * 0.281, 0.01]], 20);
    g.paint(CHROME);
    g.lathe(0, 0, [[s * 0.28, 0.17], [s * 0.45, 0.15], [s * 0.46, 0.01]], 12);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; g.tube([Math.cos(a) * 0.12, Math.sin(a) * 0.12, s * 0.4, 0.1, Math.cos(a) * 0.58, Math.sin(a) * 0.58, s * 0.42, 0.075], 2, 6); }
  }
  for (let i = 0; i < g.n; i++) { // z o'qini x ga yotqizadi
    const o = i * 14, { data: d } = g;
    for (const k of [o, o + 3]) { const [x, y, z] = [d[k], d[k + 1], d[k + 2]]; d[k] = z; d[k + 1] = x; d[k + 2] = y; }
  }
  return g;
}

/** G'ildiraklari joyida turgan qimirlamas mashina: jang xaritalaridagi avtoulovlar uchun */
export function carGeo(id) {
  const { g, wheels, R } = MODELS[id](), w = wheel(), out = new Geo(g.n + w.n * wheels.length * 2);
  out.data.set(g.data.subarray(0, g.n * 14));
  out.n = g.n;
  for (const [x, y] of wheels) for (const k of [-1, 1]) {
    const from = out.n * 14;
    out.data.set(w.data.subarray(0, w.n * 14), from);
    out.n += w.n;
    for (let o = from; o < out.n * 14; o += 14) {
      out.data[o] = out.data[o] * R + k * x;
      out.data[o + 1] = out.data[o + 1] * R + y;
      out.data[o + 2] = out.data[o + 2] * R + R;
    }
  }
  return out;
}

/** Kerak bo'lganda quriladi va saqlanadi */
export class Garage {
  constructor(stage) {
    this.stage = stage;
    this.models = {};
    this.wheel = stage.mesh(wheel());
  }

  get(id) {
    const key = MODELS[id] ? id : 'sport';
    if (!this.models[key]) {
      const { g, ...info } = MODELS[key]();
      this.models[key] = { ...info, mesh: this.stage.mesh(g) };
    }
    return this.models[key];
  }
}

const M = mat4(), L = mat4();
/** Mashinani navbatga qo'yadi. o: { x, y, z, yaw, pitch, roll, spin, steer, tint, rim, lamp }; qaytadi: mashina matritsasi (umumiy, darhol o'qilsin) */
export function putCar(stage, garage, model, o) {
  const car = garage.get(model), cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cr = Math.cos(o.roll), sr = Math.sin(o.roll), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
  // yon (r), oldinga (f), tepa (u)
  const r0 = cy * cr, r1 = sy * cr, r2 = -sr, f0 = sy * cp, f1 = -cy * cp, f2 = sp;
  const u0 = r1 * f2 - r2 * f1, u1 = r2 * f0 - r0 * f2, u2 = r0 * f1 - r1 * f0;
  M[0] = r0; M[1] = r1; M[2] = r2; M[4] = f0; M[5] = f1; M[6] = f2; M[8] = -u0; M[9] = -u1; M[10] = -u2; M[12] = o.x; M[13] = o.y; M[14] = o.z;
  stage.put(car.mesh, o.tint, o.rim, 0.9, 1, o.lamp).set(M);
  const { R } = car;
  car.wheels.forEach(([wx, wy], i) => {
    for (const k of [-1, 1]) {
      const c = Math.cos(o.spin / R), s = Math.sin(o.spin / R), a = i ? 0 : o.steer, ca = Math.cos(a), sa = Math.sin(a);
      // Rz(-a) * Rx(-spin), radius R
      L[0] = ca * R; L[1] = -sa * R; L[2] = 0; L[4] = sa * c * R; L[5] = ca * c * R; L[6] = -s * R; L[8] = sa * s * R; L[9] = ca * s * R; L[10] = c * R;
      L[12] = k * wx; L[13] = wy; L[14] = R - Math.min(0.04, o.z) * 0.6;
      mul(stage.put(garage.wheel, null, o.rim, 0.25, 1, o.lamp), M, L);
    }
  });
  return M;
}
