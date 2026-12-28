// Sovg'a: po'lat qo'l soati. Kvadrat korpus, toshli hoshiya, rim raqamlari, besh qatorli bilaguzuk.
import { rgb, TEX } from './gl3d.js';
import { loft, prism } from './shapes.js';

const WHITE = [1, 1, 1], STEEL = rgb('#c9d0da'), DEEP = rgb('#8791a0'), BLUE = rgb('#2438b8'), CREAM = rgb('#f3ece0'), RED = rgb('#8e1624'), GOLD = rgb('#e2b650'), LIGHT = rgb('#ffe9a8');

/** z: pastki nuqtasi (taglik tepasi), yaw: siferblat qaragan tomon */
export function watch(s, x, y, z, yaw, k = 1) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw), mid = z + 4.6 * k;
  const p = (ox, oy, oz) => [x + (ox * cos + oy * sin) * k, y + (ox * sin - oy * cos) * k, mid + oz * k];
  // yostiqcha
  loft(s, { x, y, yaw }, [[0, 0, z, 1.9 * k, 1.5 * k], [0, 0, z + 1.2 * k, 2.1 * k, 1.75 * k], [0, 0, z + 7.6 * k, 2.1 * k, 1.75 * k], [0, 0, z + 8.6 * k, 1.7 * k, 1.3 * k], [0, 0, z + 8.8 * k, 0.1, 0.1]], 14, CREAM);
  // bilaguzuk: korpus ostidan aylanib o'tadi
  const N = 11, from = 0.62, to = Math.PI * 2 - 0.62;
  const loop = (i) => { const a = from + (to - from) * i / N; return [Math.cos(a) * 2.35, Math.sin(a) * 4.35]; };
  for (let i = 0; i < N; i++) {
    const [f0, z0] = loop(i), [f1, z1] = loop(i + 1);
    const l = (f, h) => 0.86 + 0.2 * h / 4.35 + 0.12 * f / 2.35;
    const w0 = 1.5 + Math.max(0, 1 - Math.min(i, N - i) / 3) * 0.35, w1 = 1.5 + Math.max(0, 1 - Math.min(i + 1, N - i - 1) / 3) * 0.35;
    s.quad(p(w0, f0, z0), p(-w0, f0, z0), p(-w1, f1, z1), p(w1, f1, z1), TEX.link, WHITE, [l(f0, z0), l(f0, z0), l(f1, z1), l(f1, z1)]);
    for (const e of [-1, 1]) s.quad(p(e * w0, f0, z0), p(e * w0, f0 * 0.86, z0 * 0.93), p(e * w1, f1 * 0.86, z1 * 0.93), p(e * w1, f1, z1), TEX.plain, DEEP, 1);
  }
  // korpus: qirrasi qiya, burchaklari yumshoq
  const outline = [[-2.1, -2.55], [2.1, -2.55], [2.45, -1.6], [2.45, 1.6], [2.1, 2.55], [-2.1, 2.55], [-2.45, 1.6], [-2.45, -1.6]];
  outline.forEach(([a, b], i) => {
    const [c, d] = outline[(i + 1) % 8], light = 0.82 + 0.12 * (b + d) / 2.5;
    s.quad(p(a, 1.7, b), p(c, 1.7, d), p(c, 2.6, d), p(a, 2.6, b), TEX.plain, STEEL, light);
    s.quad(p(a, 2.6, b), p(c, 2.6, d), p(c * 0.87, 2.95, d * 0.87), p(a * 0.87, 2.95, b * 0.87), TEX.plain, STEEL, light + 0.22);
  });
  s.quad(p(2.1, 2.93, -2.2), p(-2.1, 2.93, -2.2), p(-2.1, 2.93, 2.2), p(2.1, 2.93, 2.2), TEX.plain, STEEL, 0.9);
  // old tomondan qaraganda o'ng qo'l tomoni: -yon
  s.quad(p(2, 2.99, -2), p(-2, 2.99, -2), p(-2, 2.99, 2), p(2, 2.99, 2), TEX.watch, WHITE, 1.06);
  s.box({ x, y, yaw }, [-2.75 * k, 2.2 * k, mid - 0.35 * k], [0.6 * k, 0.7 * k, 0.7 * k], STEEL);
  s.box({ x, y, yaw }, [-3.15 * k, 2.2 * k, mid - 0.2 * k], [0.3 * k, 0.4 * k, 0.4 * k], BLUE);
}

export function giftStand(s, { x, y }) {
  prism(s, x, y, [[0, 3.3], [0.7, 3.3], [0.75, 3], [1.5, 2.9]], 20, GOLD);
  prism(s, x, y, [[1.5, 2.7], [3.4, 2.5], [3.45, 2.8], [3.8, 2.8], [3.85, 0.1]], 20, RED);
}

/** Olinmagan yoki raqib olib ketayotgan soat. eye: siferblat shu tomonga qarab, sekin tebranadi. */
export function giftWatch(s, { x, y }, z, now, eye, k = 1.1) {
  watch(s, x, y, z + Math.sin(now * 2) * 0.25, Math.atan2(eye.x - x, y - eye.y) + Math.sin(now * 0.9) * 0.6, k);
}

/** Shaffof yorug'lik: hammasidan keyin chiziladi. */
export function giftGlow(s, { x, y }, now) {
  s.flat(x, y, 0.42, 12 + Math.sin(now * 3) * 1.2, TEX.shadow, LIGHT, 0.55);
  for (let i = 0; i < 6; i++) { // uchqunlar
    const a = now * 0.7 + i * 1.05, r = 4.6 + Math.sin(now * 1.3 + i * 2) * 0.8;
    s.sprite(x + Math.cos(a) * r, y + Math.sin(a) * r, 6 + (i * 2.7 + now * 2.2) % 9, 0.42, TEX.shadow, LIGHT, 0.95);
  }
}
