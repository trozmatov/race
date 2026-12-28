// Raqib: odam qiyofasi. O'lchamlari haqiqiy odam nisbatida (bo'yi 16 birlik), kiyimi o'yinchi rangida.
import { rgb, TEX } from './gl3d.js';
import { limb, loft } from './shapes.js';

const SKIN = rgb('#d8a17a'), LIP = rgb('#a8594e'), HAIR = rgb('#2b1d16'), WHITE = [1, 1, 1], EYE = rgb('#2a1a12');
const JEANS = rgb('#33466e'), JEANS2 = rgb('#304268'), VEST = rgb('#262b38'), STRAP = rgb('#3d4558'), SOLE = rgb('#eef0f4'), GUN = rgb('#1b2030'), METAL = rgb('#707a90');

/**
 * at: { x, y, yaw }; walk: qadam fazasi; pace: 0 turibdi .. 1 yuguryapti; side: yonga yurish -1..1;
 * paint: [rang, nechta dog']; flash: oqarib turibdi (daxlsiz).
 */
export function human(s, at, { color, walk, pace, kick = 0, paint, flash }) {
  const tone = (c) => (flash ? c.map((v) => v * 0.35 + 0.65) : c);
  const cos = Math.cos(at.yaw), sin = Math.sin(at.yaw);
  const step = Math.sin(walk) * pace, bob = Math.abs(Math.cos(walk)) * 0.35 * pace;
  // [yon, oldinga, balandlik] -> dunyo
  const p = (ox, oy, oz) => [at.x + ox * cos + oy * sin, at.y + ox * sin - oy * cos, oz];
  const arm = (a, b, ra, rb, c, n = 8) => limb(s, p(...a), p(...b), ra, rb, n, tone(c));
  const body = (rings, c, n = 12) => loft(s, at, rings.map(([ox, oy, z, rx, ry]) => [ox, oy, z + bob, rx, ry]), n, tone(c));
  const jacket = color, dark = color.map((c) => c * 0.72);

  // --- Oyoqlar: son, boldir, krossovka ---
  for (const k of [-1, 1]) {
    const swing = step * k * 2.5, lift = Math.max(0, Math.cos(walk) * k) * 1.1 * pace;
    const hip = [k * 1.02, 0, 7.9 + bob], foot = [k * 1.12, swing, 1.1 + lift];
    const knee = [k * 1.12, swing * 0.5 + 0.35 + lift * 0.9, 4.5 + lift * 0.5];
    arm(hip, knee, 1.12, 0.82, JEANS);
    arm(knee, foot, 0.82, 0.62, JEANS2);
    const shoe = { x: at.x + foot[0] * cos + swing * sin, y: at.y + foot[0] * sin - swing * cos, yaw: at.yaw };
    loft(s, shoe, [[0, 0.45, lift, 0.72, 1.45], [0, 0.45, lift + 0.35, 0.74, 1.5]], 10, tone(SOLE));
    loft(s, shoe, [[0, 0.45, lift + 0.35, 0.7, 1.42], [0, 0.3, lift + 0.9, 0.66, 1.15], [0, -0.1, lift + 1.4, 0.55, 0.6]], 10, tone(dark));
  }

  // --- Gavda: kurtka, ustidan nimcha va kamar ---
  body([[0, 0, 7.1, 1.75, 1.2], [0, 0, 7.9, 1.9, 1.3], [0, 0, 8.4, 1.8, 1.22]], JEANS);
  body([[0, 0, 7.9, 1.98, 1.38], [0, 0, 8.6, 1.86, 1.3], [0, 0.1, 10.4, 2.2, 1.45], [0, 0.05, 11.7, 2.35, 1.35], [0, 0, 12.35, 1.7, 1.05], [0, 0, 12.7, 0.85, 0.8]], jacket, 14);
  body([[0, 0.02, 8.9, 1.99, 1.46], [0, 0.12, 10.4, 2.26, 1.62], [0, 0.08, 11.4, 2.1, 1.52]], VEST, 14);
  for (const k of [-1, 1]) arm([k * 1.15, 1.35, 11.2 + bob], [k * 1.1, -1.2, 11.3 + bob], 0.3, 0.3, STRAP, 5);
  for (const [x, z] of [[-1, 9.3], [0, 9.3], [1, 9.3]]) s.box(at, [x, 1.55, z + bob], [0.8, 0.5, 1], tone(STRAP)); // cho'ntaklar
  body([[0, -1.9, 8.8, 0.2, 0.2], [0, -1.9, 9, 0.85, 0.75], [0, -1.9, 11, 0.85, 0.75], [0, -1.9, 11.4, 0.3, 0.3]], METAL, 8); // yelkadagi ballon

  // --- Bo'yin va bosh ---
  body([[0, 0, 12.3, 0.72, 0.72], [0, 0.08, 13.1, 0.66, 0.68]], SKIN, 10);
  body([[0, 0.38, 12.75, 0.35, 0.3], [0, 0.34, 12.95, 0.72, 0.72], [0, 0.24, 13.45, 0.98, 1.04], [0, 0.16, 14.05, 1.1, 1.2], [0, 0.1, 14.7, 1.12, 1.22], [0, 0.02, 15.3, 0.95, 1.05], [0, 0, 15.75, 0.4, 0.5]], SKIN, 16);
  for (const k of [-1, 1]) body([[k * 1.12, 0, 13.75, 0.1, 0.15], [k * 1.16, 0, 14.1, 0.17, 0.32], [k * 1.14, 0, 14.5, 0.1, 0.2]], SKIN, 6); // quloq
  // soch: tepasi va orqasi, peshona ochiq
  body([[0, -0.3, 13.5, 0.95, 0.85], [0, -0.28, 14.1, 1.18, 1.05], [0, -0.22, 14.75, 1.22, 1.14], [0, -0.05, 15.05, 1.2, 1.3], [0, 0, 15.55, 1.02, 1.18], [0.1, 0.02, 15.95, 0.6, 0.75], [0.1, 0, 16.1, 0.08, 0.1]], HAIR, 14);
  for (let i = -2; i <= 2; i++) arm([i * 0.36, 0.7, 15.6 + bob], [i * 0.42 + 0.15, 1.24, 15.25 + bob], 0.3, 0.12, HAIR, 5); // peshonadagi tutamlar
  for (const k of [-1, 1]) {
    body([[k * 0.44, 1.22, 14.12, 0.05, 0.03], [k * 0.44, 1.2, 14.25, 0.25, 0.14], [k * 0.44, 1.2, 14.38, 0.05, 0.03]], WHITE, 8);
    s.box(at, [k * 0.44, 1.34, 14.17 + bob], [0.17, 0.06, 0.17], tone(EYE));
    s.box({ ...at }, [k * 0.46, 1.27, 14.52 + bob], [0.52, 0.12, 0.11], tone(HAIR)); // qosh
  }
  arm([0, 1.24, 14.25 + bob], [0, 1.52, 13.82 + bob], 0.1, 0.19, SKIN, 6); // burun
  s.box(at, [0, 1.21, 13.4 + bob], [0.52, 0.1, 0.11], tone(LIP));
  body([[0, 0.05, 12.35, 1.15, 1.1], [0, 0.05, 12.9, 0.98, 0.98]], dark, 10); // yoqa

  // --- Qo'llar va bo'yoq quroli ---
  const g = 10.35 + bob - kick * 0.1, gx = 0.75;
  for (const [k, hand, elbow] of [[1, [gx, 2.5, g - 0.45], [2.75, 0.5, 9.3 + bob]], [-1, [gx - 0.1, 4.3, g - 0.15], [-1.75, 2.3, 9.4 + bob]]]) {
    const shoulder = [k * 2.15, 0, 11.65 + bob];
    arm([k * 2.1, 0, 11.95 + bob], [k * 2.45, 0.08, 11.1 + bob], 0.72, 0.85, jacket);
    arm(shoulder, elbow, 0.86, 0.66, jacket);
    arm(elbow, hand, 0.66, 0.46, jacket);
    arm(hand, [hand[0] + (k > 0 ? -0.1 : 0.35), hand[1] + 0.5, hand[2] + 0.15], 0.46, 0.4, SKIN, 7);
  }
  arm([gx, 0.9, g + 0.1], [gx, 4.2, g + 0.2], 0.42, 0.4, GUN);
  arm([gx, 4.2, g + 0.2], [gx, 6.6, g + 0.2], 0.24, 0.24, METAL, 7);
  arm([gx, 2.6, g], [gx, 2.3, g - 1.3], 0.3, 0.26, GUN, 6);
  arm([gx, 3.1, g + 0.5], [gx, 3, g + 1.15], 0.34, 0.75, color, 8);
  arm([gx, 3, g + 1.15], [gx, 2.95, g + 1.65], 0.75, 0.25, color, 8);

  // --- Tekkan bo'yoqlar ---
  const spots = [[-1.1, 1.72, 10.6, 0.75], [1.1, 1.62, 9.4, 0.6], [0.1, 1.75, 11.2, 0.6], [-1, 1.5, 8.7, 0.55], [1.4, 1.5, 11.3, 0.6], [0.1, 1.76, 9.9, 0.8]];
  for (let i = 0; i < Math.min(paint[1], spots.length); i++) {
    const [ox, oy, z, r] = spots[i];
    const q = (dx, dz) => p(ox + dx * r * 1.6, oy + 0.18, z + bob + dz * r * 1.6);
    s.quad(q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), TEX.splat, paint[0]);
  }
}
