// Sovg'a: po'lat qo'l soati. Kvadrat korpus, toshli hoshiya, rim raqamlari, besh qatorli bilaguzuk.
import { Build } from './build.js';
import { Geo, rgb, SHAPE, stand } from './stage.js';
import { MAT } from './textures.js';

const WHITE = [1, 1, 1], STEEL = rgb('#828d9c'), LINK = rgb('#9aa4b2'), DEEP = rgb('#59626f'), BLUE = rgb('#2438b8'), CREAM = rgb('#c9ad8b'), RED = rgb('#8e1624'), GOLD = rgb('#e2b650'), LIGHT = rgb('#ffe9a8');

/** Pastki nuqtasi z = 0, siferblat +y ga qaraydi (stand() bilan qo'yiladi) */
function watch() {
  const s = new Build(6000), { g } = s, mid = 4.6;
  const p = (x, y, z) => [x, y, mid + z];
  g.paint(CREAM, MAT.cloth); // yostiqcha
  g.loft([[0, 0, 0, 1.9, 1.5], [0, 0, 1.2, 2.1, 1.75], [0, 0, 7.6, 2.1, 1.75], [0, 0, 8.6, 1.7, 1.3], [0, 0, 8.8, 0.1, 0.1]], 22);
  // bilaguzuk: korpus ostidan aylanib o'tadi
  const N = 22, from = 0.62, to = Math.PI * 2 - 0.62;
  const loop = (i) => { const a = from + (to - from) * i / N; return [Math.cos(a) * 2.35, Math.sin(a) * 4.35]; };
  const wide = (i) => 1.5 + Math.max(0, 1 - Math.min(i, N - i) / 6) * 0.35;
  for (let i = 0; i < N; i++) {
    const [f0, z0] = loop(i), [f1, z1] = loop(i + 1), w0 = wide(i), w1 = wide(i + 1), v0 = (i % 2) / 2, v1 = v0 + 0.5;
    g.paint(LINK, MAT.link, { glow: 0.06 });
    const n = (f, z) => { const l = Math.hypot(f / 2.35, z / 4.35); return [0, f / 2.35 / l, z / 4.35 / l]; };
    const pts = [[...p(w0, f0, z0), ...n(f0, z0), 0, v0], [...p(-w0, f0, z0), ...n(f0, z0), 1, v0], [...p(-w1, f1, z1), ...n(f1, z1), 1, v1], [...p(w1, f1, z1), ...n(f1, z1), 0, v1]];
    for (const j of [0, 1, 2, 0, 2, 3]) g.v(...pts[j]);
    for (const e of [-1, 1]) s.quad(p(e * w0, f0, z0), p(e * w0, f0 * 0.86, z0 * 0.93), p(e * w1, f1 * 0.86, z1 * 0.93), p(e * w1, f1, z1), MAT.plain, DEEP);
  }
  const outline = [[-2.1, -2.55], [2.1, -2.55], [2.45, -1.6], [2.45, 1.6], [2.1, 2.55], [-2.1, 2.55], [-2.45, 1.6], [-2.45, -1.6]];
  outline.forEach(([a, b], i) => {
    const [c, d] = outline[(i + 1) % 8];
    s.quad(p(a, 1.7, b), p(c, 1.7, d), p(c, 2.6, d), p(a, 2.6, b), MAT.plain, STEEL);
    s.quad(p(a, 2.6, b), p(c, 2.6, d), p(c * 0.87, 2.95, d * 0.87), p(a * 0.87, 2.95, b * 0.87), MAT.plain, STEEL);
  });
  s.quad(p(2.1, 2.93, -2.2), p(-2.1, 2.93, -2.2), p(-2.1, 2.93, 2.2), p(2.1, 2.93, 2.2), MAT.plain, STEEL);
  // old tomondan qaraganda o'ng qo'l tomoni: -yon. Siferblat soyada ham o'qilsin: sal yonadi
  g.paint(WHITE, MAT.watch, { glow: 0.22 });
  const f = [p(2, 2.99, -2), p(-2, 2.99, -2), p(-2, 2.99, 2), p(2, 2.99, 2)];
  for (const j of [0, 1, 2, 0, 2, 3]) g.v(...f[j], 0, 1, 0, [0, 1, 1, 0][j], [1, 1, 0, 0][j]);
  g.paint(STEEL);
  g.block(-3.05, -2.45, 1.85, 2.55, mid - 0.35, mid + 0.35, 0.1);
  g.paint(BLUE, MAT.plain, { glow: 0.4 });
  g.block(-3.3, -3.0, 2.0, 2.4, mid - 0.2, mid + 0.2, 0.06);
  return g;
}
function pedestal() {
  const g = new Geo(3000);
  g.paint(GOLD, MAT.plain, { glow: 0.15 });
  g.lathe(0, 0, [[0, 3.3], [0.7, 3.3], [0.75, 3], [1.5, 2.9], [1.52, 2.5]], 28);
  g.paint(RED, MAT.cloth);
  g.lathe(0, 0, [[1.5, 2.7], [3.4, 2.5], [3.45, 2.8], [3.8, 2.8], [3.85, 0.1]], 28);
  return g;
}
export const buildWatch = (stage) => ({ watch: stage.mesh(watch()), stand: stage.mesh(pedestal()) });

/** Olinmagan yoki raqib olib ketayotgan soat. eye: siferblat shu tomonga qarab, sekin tebranadi */
export function drawWatch(stage, parts, { x, y }, z, now, eye, lamp, k = 1.1) {
  stand(stage.put(parts.watch, null, 0.15, 0.8, 1, lamp), x, y, z + Math.sin(now * 2) * 0.25, Math.atan2(eye.x - x, y - eye.y) + Math.sin(now * 0.9) * 0.6, 0, k);
}

/** Soat atrofidagi yorug'lik va uchqunlar */
export function watchGlow(stage, { x, y }, now) {
  stage.particle(x, y, 8, x, y, 8, 9 + Math.sin(now * 3), 0, SHAPE.soft, 1, LIGHT[0] * 0.4, LIGHT[1] * 0.36, LIGHT[2] * 0.2, 0.55);
  for (let i = 0; i < 9; i++) {
    const a = now * 0.7 + i * 0.7, r = 4.6 + Math.sin(now * 1.3 + i * 2) * 0.9, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, h = (i * 2.7 + now * 2.2) % 9;
    stage.particle(px, py, 5 + h, px, py, 5 + h, 0.75, now + i, SHAPE.star, 1, ...LIGHT, Math.sin(h / 9 * Math.PI));
  }
}
