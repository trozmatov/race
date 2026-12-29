// Raqib: odam qiyofasi (bo'yi 16 birlik), kiyimi o'yinchi rangida, qo'lida bo'yoq quroli.
// Gavda bir marta quriladi; har kadrda faqat oyoqlari va egilishi hisoblanadi. O'lchamlar: [yon, oldinga, balandlik].
import { along, Geo, mat4, mul, rgb, stand } from './stage.js';
import { MAT } from './textures.js';

const SKIN = rgb('#d8a17a'), LIP = rgb('#a8594e'), HAIR = rgb('#2b1d16'), WHITE = [1, 1, 1], EYE = rgb('#2a1a12');
const JEANS = rgb('#3b5080'), VEST = rgb('#2b3142'), STRAP = rgb('#4a5368'), SOLE = rgb('#eef0f4'), GUN = rgb('#20263a'), METAL = rgb('#8d97ac'), GOLD = rgb('#e9bd55');
const TINT = { tint: 1 }, HIP = 7.9;

/** Uchlari yumaloq qo'l-oyoq bo'lagi */
function limb(g, a, b, ra, rb, n = 12) {
  const d = [0, 1, 2].map((i) => b[i] - a[i]), l = Math.hypot(...d) || 1, at = (p, k) => p.map((v, i) => v + d[i] / l * k);
  g.tube([...at(a, -ra * 0.7), ra * 0.35, ...at(a, -ra * 0.35), ra * 0.8, ...a, ra, ...b, rb, ...at(b, rb * 0.35), rb * 0.8, ...at(b, rb * 0.7), rb * 0.3], 6, n);
}

/** Bo'yoq quroli: o'qi (x, z) dan o'tadi, og'zi oldinga. Raqibda ham, o'z qo'limizda ham shu */
export function marker(g, x, z, tank = true) {
  g.paint(GUN);
  g.block(x - 0.36, x + 0.36, 0.7, 4.1, z - 0.32, z + 0.42, 0.12);
  g.block(x - 0.2, x + 0.2, 1.4, 3.8, z + 0.42, z + 0.6, 0.05);
  g.paint(METAL);
  g.tube([x, 4, z + 0.08, 0.26, x, 6.4, z + 0.08, 0.24], 2, 14);
  for (const y of [4.5, 5.0, 5.5]) g.tube([x, y, z + 0.08, 0.31, x, y + 0.18, z + 0.08, 0.31], 2, 14);
  g.paint(GUN);
  g.tube([x, 6.3, z + 0.08, 0.34, x, 6.75, z + 0.08, 0.34], 2, 14);
  g.tube([x, 2.0, z - 0.2, 0.3, x, 1.55, z - 1.5, 0.27], 2, 10); // dasta
  g.tube([x, 3.6, z - 0.2, 0.24, x, 3.65, z - 1.15, 0.22], 2, 10); // oldingi dasta
  g.paint(METAL); // tepki halqasi
  g.tube([x, 2.1, z - 0.35, 0.07, x, 2.55, z - 0.85, 0.07, x, 3.0, z - 0.35, 0.07], 3, 6);
  if (!tank) return;
  g.paint(WHITE, MAT.plain, TINT);
  g.loft([[x, 2.5, z + 0.5, 0.26, 0.26], [x, 2.5, z + 0.8, 0.3, 0.3], [x, 2.3, z + 1.05, 0.66, 0.95], [x, 2.25, z + 1.5, 0.78, 1.15], [x, 2.25, z + 1.9, 0.6, 0.85], [x, 2.25, z + 2.05, 0.1, 0.2]], 18);
}

export const sleeve = (g, a, b, ra, rb) => { g.paint(WHITE, MAT.cloth, TINT); limb(g, a, b, ra, rb); };
/** Musht: dastani ushlab turibdi */
export function hand(g, [x, y, z], k = 1, ring = false) {
  g.paint(SKIN);
  g.loft([[x, y, z - 0.62 * k, 0.12 * k, 0.12 * k], [x, y, z - 0.4 * k, 0.44 * k, 0.5 * k], [x, y, z + 0.1 * k, 0.5 * k, 0.56 * k], [x, y, z + 0.42 * k, 0.4 * k, 0.44 * k], [x, y, z + 0.56 * k, 0.1 * k, 0.1 * k]], 14);
  for (let i = 0; i < 4; i++) { const h = z - 0.4 * k + i * 0.26 * k; g.tube([x - 0.42 * k, y + 0.1 * k, h, 0.15 * k, x - 0.2 * k, y + 0.55 * k, h, 0.16 * k, x + 0.25 * k, y + 0.55 * k, h, 0.15 * k, x + 0.48 * k, y + 0.15 * k, h, 0.12 * k], 4, 8); }
  if (!ring) return;
  const y0 = y + 0.6 * k, h = z + 0.12 * k; // barmoqdagi uzuk: uzoqdan ham ko'rinsin deb asl o'lchamidan katta
  g.paint(GOLD, MAT.plain, { glow: 0.5 });
  g.tube([x - 0.12 * k, y0 - 0.06 * k, h, 0.23 * k, x + 0.1 * k, y0 - 0.06 * k, h, 0.23 * k], 2, 14);
  g.paint(WHITE, MAT.plain, { glow: 1.3 });
  g.loft([[x, y0 + 0.24 * k, h - 0.16 * k, 0.02, 0.02], [x, y0 + 0.24 * k, h, 0.18 * k, 0.18 * k], [x, y0 + 0.24 * k, h + 0.16 * k, 0.02, 0.02]], 8);
}

function upper(ring) {
  const g = new Geo(24000), body = (rings, n = 18, reps = 3, tall = 6) => g.loft(rings, n, reps, tall);
  // tos, kurtka, nimcha
  g.paint(JEANS, MAT.cloth);
  body([[0, 0, 7, 1.7, 1.15], [0, 0, 7.9, 1.92, 1.32], [0, 0, 8.4, 1.82, 1.24]]);
  g.paint(WHITE, MAT.cloth, TINT);
  body([[0, 0, 7.8, 2.06, 1.46], [0, 0, 8.2, 2.08, 1.5], [0, 0, 8.7, 1.9, 1.34], [0, 0.1, 10.4, 2.2, 1.45], [0, 0.05, 11.7, 2.35, 1.35], [0, 0, 12.35, 1.7, 1.05], [0, 0, 12.7, 0.85, 0.8]], 24);
  g.paint([0.6, 0.6, 0.65], MAT.cloth, TINT); // yoqa
  body([[0, 0.05, 12.3, 1.2, 1.12], [0, 0.05, 12.95, 1.02, 1], [0, 0.05, 12.98, 0.8, 0.8]]);
  g.paint(VEST, MAT.cloth);
  body([[0, 0.02, 8.9, 1.99, 1.46], [0, 0.12, 10.4, 2.28, 1.64], [0, 0.08, 11.4, 2.12, 1.54], [0, 0.06, 11.55, 1.9, 1.3]], 24);
  g.paint(STRAP);
  for (const k of [-1, 1]) g.tube([k * 1.2, 1.25, 11.1, 0.28, k * 1.3, 0.9, 11.95, 0.28, k * 1.3, -0.6, 12.05, 0.28, k * 1.1, -1.3, 11.2, 0.28], 4, 7, 6, 0.6);
  body([[0, 0.02, 8.75, 2.04, 1.5], [0, 0.02, 9.1, 2.08, 1.53], [0, 0.02, 9.12, 1.9, 1.3]]); // kamar
  for (const x of [-1.05, 0, 1.05]) g.block(x - 0.42, x + 0.42, 1.35, 1.92, 9.25, 10.2, 0.1);
  g.paint(METAL);
  body([[0, -1.95, 8.8, 0.2, 0.2], [0, -1.95, 9, 0.85, 0.75], [0, -1.95, 11, 0.85, 0.75], [0, -1.95, 11.4, 0.3, 0.3], [0, -1.95, 11.8, 0.26, 0.26]], 14); // ballon
  // bo'yin, bosh, quloqlar
  g.paint(SKIN);
  body([[0, 0, 12.3, 0.72, 0.72], [0, 0.08, 13.1, 0.66, 0.68]], 14);
  body([[0, 0.38, 12.72, 0.3, 0.26], [0, 0.34, 12.95, 0.72, 0.72], [0, 0.25, 13.42, 0.98, 1.04], [0, 0.16, 14.05, 1.1, 1.2], [0, 0.1, 14.7, 1.12, 1.22], [0, 0.02, 15.3, 0.95, 1.05], [0, 0, 15.75, 0.4, 0.5]], 24);
  for (const k of [-1, 1]) body([[k * 1.12, 0, 13.75, 0.1, 0.15], [k * 1.16, 0, 14.1, 0.17, 0.32], [k * 1.14, 0, 14.5, 0.1, 0.2]], 8);
  g.tube([0, 1.24, 14.3, 0.11, 0, 1.44, 14, 0.16, 0, 1.42, 13.84, 0.18, 0, 1.24, 13.76, 0.08], 4, 8);
  // soch
  g.paint(HAIR, MAT.bark);
  body([[0, -0.3, 13.4, 0.9, 0.8], [0, -0.28, 14.1, 1.18, 1.05], [0, -0.22, 14.75, 1.24, 1.16], [0, -0.05, 15.05, 1.22, 1.32], [0, 0, 15.55, 1.06, 1.22], [0.1, 0.02, 15.98, 0.66, 0.8], [0.1, 0, 16.2, 0.08, 0.1]], 22, 5, 5);
  for (let i = -3; i <= 3; i++) g.tube([i * 0.3, 0.6, 15.75, 0.32, i * 0.34 + 0.1, 1.15, 15.45, 0.26, i * 0.36 + 0.28, 1.28, 15.1, 0.05], 3, 7);
  for (const k of [-1, 1]) {
    g.paint(WHITE);
    body([[k * 0.44, 1.18, 14.1, 0.02, 0.02], [k * 0.44, 1.21, 14.25, 0.25, 0.13], [k * 0.44, 1.18, 14.4, 0.02, 0.02]], 10);
    g.paint(EYE);
    body([[k * 0.43, 1.3, 14.13, 0.02, 0.02], [k * 0.43, 1.32, 14.25, 0.11, 0.05], [k * 0.43, 1.3, 14.36, 0.02, 0.02]], 8);
    g.paint(HAIR);
    g.tube([k * 0.18, 1.3, 14.54, 0.06, k * 0.45, 1.32, 14.62, 0.08, k * 0.74, 1.16, 14.54, 0.04], 3, 6);
  }
  g.paint(LIP);
  g.tube([-0.28, 1.21, 13.46, 0.04, 0, 1.28, 13.4, 0.07, 0.28, 1.21, 13.46, 0.04], 3, 6);
  // qo'llar va qurol
  const gz = 10.35, gx = 0.75;
  for (const [k, end, elbow] of [[1, [gx, 1.75, gz - 1.0], [2.75, 0.1, 9.2]], [-1, [gx, 3.65, gz - 0.85], [-1.75, 2.0, 9.3]]]) {
    sleeve(g, [k * 2.05, 0, 11.75], elbow, 0.9, 0.66);
    sleeve(g, elbow, [end[0] * 0.85 + elbow[0] * 0.15, end[1] - 0.4, end[2]], 0.66, 0.5);
    hand(g, end, 0.95, ring && k < 0);
  }
  marker(g, gx, gz);
  return g;
}

function shoe() {
  const g = new Geo(4000);
  g.paint(SOLE);
  g.loft([[0, 0.45, 0, 0.72, 1.45], [0, 0.45, 0.08, 0.78, 1.52], [0, 0.45, 0.38, 0.78, 1.52], [0, 0.45, 0.4, 0.5, 1]], 18);
  g.paint([0.62, 0.62, 0.68], MAT.cloth, TINT);
  g.loft([[0, 0.45, 0.36, 0.72, 1.44], [0, 0.35, 0.8, 0.7, 1.2], [0, -0.05, 1.3, 0.6, 0.68], [0, -0.1, 1.7, 0.58, 0.62], [0, -0.1, 1.72, 0.3, 0.3]], 18, 2, 4);
  g.paint(SOLE);
  for (const y of [0.55, 0.9]) g.tube([-0.4, y, 1.02 - (y - 0.55) * 0.5, 0.07, 0.4, y, 1.02 - (y - 0.55) * 0.5, 0.07], 2, 5);
  return g;
}
/** Birlik uzunlikdagi oyoq bo'lagi: along() bilan cho'ziladi */
function leg(ra, rb) {
  const g = new Geo(2500);
  g.paint(JEANS, MAT.cloth);
  g.loft([[0, 0, -0.18, ra * 0.4, ra * 0.4], [0, 0, -0.08, ra * 0.86, ra * 0.86], [0, 0, 0, ra, ra], [0, 0, 1, rb, rb], [0, 0, 1.08, rb * 0.8, rb * 0.8], [0, 0, 1.16, rb * 0.3, rb * 0.3]], 16, 3, 0.4);
  return g;
}
const SPOTS = [[-1.1, 1.72, 10.6, 0.75], [1.1, 1.62, 8.6, 0.6], [0.1, 1.75, 11.2, 0.6], [-1, 1.5, 8.6, 0.55], [1.5, 1.4, 11.4, 0.6], [-0.4, 1.9, 9.8, 0.8]];

export function buildHuman(stage) {
  const m = (g) => stage.mesh(g);
  return {
    upper: m(upper(false)), ringUpper: m(upper(true)), shoe: m(shoe()), thigh: m(leg(1.12, 0.84)), shin: m(leg(0.84, 0.62)),
    spots: SPOTS.map(([x, y, z, r]) => {
      const g = new Geo(6), q = r * 1.7, o = y + 0.22;
      g.paint(WHITE, MAT.splat, TINT);
      g.card([x - q, o, z - q], [x + q, o, z - q], [x + q, o, z + q], [x - q, o, z + q], 0, [0, 1, 0.2]);
      return m(g);
    }),
  };
}

const M = mat4(), U = mat4(), L = mat4();
/** at: { x, y, yaw }; walk: qadam fazasi; pace: 0 turibdi .. 1 yuguryapti; stains: [rang, nechta]; flash: daxlsiz, oqarib turibdi */
export function drawHuman(stage, parts, at, { tint, walk, pace, now, stains, flash, ring, rim, lamp }) {
  const step = Math.sin(walk) * pace, bob = Math.abs(Math.cos(walk)) * 0.4 * pace + Math.sin(now * 2) * 0.04, glow = flash ? 1.6 : lamp, cloth = flash ? WHITE : tint;
  const put = (mesh) => stage.put(mesh, cloth, rim, 0.12, 1, glow);
  stand(M, at.x, at.y, 0, at.yaw);
  stand(U, at.x, at.y, bob, at.yaw + step * 0.07, -0.07 * pace); // yugurganda oldinga engashadi
  put(ring ? parts.ringUpper : parts.upper).set(U);
  for (const k of [-1, 1]) {
    const swing = step * k * 2.6, lift = Math.max(0, Math.cos(walk) * k) * 1.2 * pace, foot = 1.5 + lift;
    const kx = k * 1.12, ky = swing * 0.5 + 0.35 + lift * 0.9, kz = 4.6 + lift * 0.5;
    mul(put(parts.thigh), M, along(L, k * 1.0, 0, HIP - 0.3 + bob, kx, ky, kz));
    mul(put(parts.shin), M, along(L, kx, ky, kz, k * 1.12, swing - 0.1, foot));
    L.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, k * 1.12, swing, lift, 1]);
    mul(put(parts.shoe), M, L);
  }
  for (let i = 0; i < Math.min(stains[1], parts.spots.length); i++) stage.put(parts.spots[i], stains[0], 0, 0.8, 0, glow).set(U);
}
