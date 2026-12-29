// Protsedural teksturalar: tosh, yog'och, charm, mato, barg... Har biri 256x256, chetlari tutashadi. Rang va bo'rtma alohida.
const N = 256;
export const MAT = { plain: 0, stone: 1, cobble: 2, wood: 3, leather: 4, cloth: 5, roof: 6, grass: 7, needles: 8, bark: 9, leaves: 10, tuft: 11, feather: 12, water: 13,
  asphalt: 14, sand: 15, snow: 16, ice: 17, windows: 18, tiles: 19, brick: 20, concrete: 21, metal: 22, crate: 23, cracked: 24, slab: 25, marble: 26, parquet: 27,
  slate: 28, paper: 29, panel: 30, facade: 31, books: 32, rug: 33, art: 34, art2: 35, watch: 36, link: 37, log: 38, neon: 39,
  splat: 40, hedge: 41, chevron: 42 };
export const SIZE = N;
export const CUT = MAT.leaves; // CUT..water orasi va splat dan keyingilari: teshikli (shaffof joyi bor) rasmlar
export const LAYERS = 1 + Math.max(...Object.values(MAT));

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const smooth = (a, b, v) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Chetlari tutashadigan shovqin, 0..1 */
function fbm(seed, from) {
  const out = new Float32Array(N * N);
  let total = 0;
  for (let cells = from, amp = 1; cells <= 128; cells *= 2, amp *= 0.55) {
    total += amp;
    const step = N / cells;
    const at = (i, j) => hash((i % cells) + seed, (j % cells) + cells * 1.7);
    for (let y = 0; y < N; y++) {
      const j = Math.floor(y / step), fy = y / step - j, ky = fy * fy * (3 - 2 * fy);
      for (let i = 0; i < cells; i++) {
        const a = at(i, j) + (at(i, j + 1) - at(i, j)) * ky, b = at(i + 1, j) + (at(i + 1, j + 1) - at(i + 1, j)) * ky;
        for (let x = 0; x < step; x++) {
          const fx = x / step;
          out[y * N + i * step + x] += amp * (a + (b - a) * fx * fx * (3 - 2 * fx));
        }
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / total - 0.5) * 1.7 + 0.5));
  return out;
}

let big = null, fine = null;
const n = (f, x, y) => f[((y & 255) << 8) | (x & 255)];
const noises = () => { big ??= fbm(3, 4); fine ??= fbm(17, 16); };

/** Osmon va suv uchun shovqin rasmi */
export function noiseMap() {
  noises();
  const noise = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    noise[i * 4] = big[i] * 255;
    noise[i * 4 + 1] = fine[i] * 255;
    noise[i * 4 + 3] = 255;
  }
  return noise;
}

const color = new Uint8Array(N * N * 4), relief = new Uint8Array(N * N * 4), height = new Float32Array(N * N);
const layers = new Map(); // id -> chizuvchi

/** Bitta teksturani chizadi: [rang, bo'rtma]. Massivlar umumiy: darhol yuklansin */
export function paintLayer(id) {
  noises();
  relief.fill(255);
  layers.get(id)();
  return [color, relief];
}

/** height massividan normal xaritasi */
function emboss(bump) {
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const dx = (height[(y << 8) | ((x + 1) & 255)] - height[(y << 8) | ((x + 255) & 255)]) * bump;
    const dy = (height[(((y + 1) & 255) << 8) | x] - height[(((y + 255) & 255) << 8) | x]) * bump;
    const len = Math.hypot(dx, dy, 1);
    relief[i * 4] = (-dx / len * 0.5 + 0.5) * 255;
    relief[i * 4 + 1] = (-dy / len * 0.5 + 0.5) * 255;
  }
}
/** Har pikseli hisoblanadigan tekstura. px: [bo'rtma, r, g, b, a]; a < 1: qorong'ida o'zi yonadi */
const layer = (id, bump, paint) => layers.set(id, () => {
  const px = [0, 1, 1, 1, 1];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    px[4] = 1;
    paint(x, y, px);
    height[i] = px[0];
    for (let c = 0; c < 4; c++) color[i * 4 + c] = Math.min(255, Math.max(0, px[c + 1] * 255));
  }
  emboss(bump);
});
const tone = (px, v, warm = 0) => {
  px[1] = v * (1 + warm);
  px[2] = v;
  px[3] = v * (1 - warm);
};

layer(MAT.plain, 0.4, (x, y, px) => { px[0] = n(fine, x, y); tone(px, 0.93 + n(fine, x, y) * 0.07); });

// Tosh: 4 qator, har qatorda har xil uzunlikdagi 3 ta tosh
const cuts = [[0, 92, 170], [40, 118, 214], [16, 108, 188], [62, 142, 226]];
layer(MAT.stone, 3.4, (x, y, px) => {
  const wx = x + (n(big, x, y * 2) - 0.5) * 7, wy = y + (n(big, y, x) - 0.5) * 6;
  const row = ((Math.floor(wy / 64) % 4) + 4) % 4, list = cuts[row];
  let left = list[2] - N, right = list[0], id = 2;
  for (let i = 0; i < 3; i++) if (wx >= list[i]) { left = list[i]; right = i < 2 ? list[i + 1] : list[0] + N; id = i; }
  const inY = ((wy % 64) + 64) % 64, edge = Math.min(wx - left, right - wx, inY, 64 - inY);
  const face = smooth(1, 8, edge + (n(fine, x, y) - 0.5) * 4), own = hash(row * 3 + 1, id * 7 + 2);
  px[0] = face * 0.85 + n(fine, x, y) * 0.24 + n(big, x * 2, y * 2) * 0.2;
  tone(px, (0.54 + face * (0.23 + own * 0.17)) * (0.76 + n(fine, x, y) * 0.24 + n(big, x + 90, y) * 0.16), (hash(row, id) - 0.5) * 0.12);
});

layer(MAT.cobble, 5, (x, y, px) => { // Voronoy: yumaloq toshlar
  const S = N / 6, cx = Math.floor(x / S), cy = Math.floor(y / S);
  let a = 1e9, b = 1e9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const ix = (cx + i + 6) % 6, iy = (cy + j + 6) % 6;
    const d = Math.hypot((cx + i + 0.2 + hash(ix, iy) * 0.6) * S - x, (cy + j + 0.2 + hash(iy + 9, ix) * 0.6) * S - y);
    if (d < a) { b = a; a = d; id = hash(ix + 3, iy + 5); } else if (d < b) b = d;
  }
  const face = smooth(0, 9, b - a);
  px[0] = face * 0.9 + n(fine, x, y) * 0.2;
  tone(px, (0.4 + face * (0.35 + id * 0.18)) * (0.82 + n(fine, x, y) * 0.25), (id - 0.5) * 0.1);
});

layer(MAT.wood, 2.2, (x, y, px) => { // tolalari y bo'ylab
  const wave = n(big, x, y >> 2) * 5, ring = Math.abs(Math.sin((x / N * 9 + wave) * Math.PI)), hair = n(fine, x * 2, y >> 3);
  px[0] = ring * 0.4 + hair * 0.6;
  const v = 0.56 + ring * 0.2 + hair * 0.3;
  tone(px, v, 0.05 * (1 - ring));
});

layer(MAT.leather, 4, (x, y, px) => { // qiya o'ralgan charm tasma
  const k = (((y + x * 0.25) % 32) + 32) % 32, wrap = smooth(0, 7, Math.min(k, 32 - k));
  px[0] = wrap * 0.9 + n(fine, x * 2, y * 2) * 0.25;
  tone(px, (0.45 + wrap * 0.42) * (0.8 + n(fine, x * 2, y * 2) * 0.3), 0.04);
});

layer(MAT.cloth, 1.6, (x, y, px) => {
  const weave = Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2), fold = n(big, x, y >> 1);
  px[0] = weave * 0.16 + fold * 1.4;
  tone(px, 0.78 + weave * 0.05 + fold * 0.2);
});

layer(MAT.roof, 5, (x, y, px) => { // cherepitsa: pastki cheti yumaloq
  const row = Math.floor(y / 32), k = (x + (row % 2) * 16) % 32, col = Math.floor((x + (row % 2) * 16) / 32) % 8, inY = y % 32;
  const d = Math.hypot(k - 16, Math.min(0, inY - 15)) , edge = 15.5 - Math.max(d, Math.abs(k - 16));
  const face = smooth(0, 4, edge), own = hash(row, col);
  px[0] = face * (0.4 + (32 - inY) / 32 * 0.8) + n(fine, x, y) * 0.15;
  tone(px, (0.4 + face * (0.34 + own * 0.24)) * (0.84 + n(fine, x, y) * 0.2), (own - 0.5) * 0.16);
});

layer(MAT.grass, 2, (x, y, px) => {
  const a = n(big, x, y), b = n(fine, x * 2, y), blade = n(fine, x * 4, y >> 1);
  px[0] = blade;
  const v = 0.5 + b * 0.25 + blade * 0.25;
  px[1] = v * (0.8 + a * 0.35);
  px[2] = v * (0.98 + a * 0.06);
  px[3] = v * 0.78;
});

layer(MAT.needles, 5, (x, y, px) => {
  const a = n(fine, x * 2, y * 2), b = n(big, x * 3, y);
  px[0] = a;
  tone(px, 0.34 + a * 0.55 + b * 0.16, (b - 0.5) * 0.12);
});

layer(MAT.bark, 5, (x, y, px) => {
  const v = n(fine, x * 3, y >> 2);
  px[0] = v;
  tone(px, 0.4 + v * 0.6, 0.03);
});

// --- Teshikli rasmlar: canvas'da chiziladi ---
const c = typeof document === 'undefined' ? null : document.createElement('canvas');
if (c) c.width = c.height = N;
const g = c?.getContext('2d', { willReadFrequently: true });
const wipe = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); };
const card = (id, back, draw) => layers.set(id, () => {
  wipe();
  draw();
  const { data } = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) { // shaffof joyga ham rang beriladi, aks holda chetlari qorayadi
    const a = data[i * 4 + 3], o = i * 4, k = a / 255;
    for (let j = 0; j < 3; j++) color[o + j] = data[i * 4 + j] * k + back * (1 - k);
    color[o + 3] = a;
    relief[o] = relief[o + 1] = 128;
  }
});
const leaf = (x, y, r, angle, v) => {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = `rgb(${v * 0.96},${v},${v * 0.8})`;
  g.beginPath();
  g.moveTo(0, -r);
  g.bezierCurveTo(r * 0.8, -r * 0.5, r * 0.7, r * 0.6, 0, r);
  g.bezierCurveTo(-r * 0.7, r * 0.6, -r * 0.8, -r * 0.5, 0, -r);
  g.fill();
  g.strokeStyle = `rgba(255,255,235,.35)`;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -r * 0.8);
  g.lineTo(0, r * 0.8);
  g.stroke();
  g.restore();
};
card(MAT.leaves, 120, () => {
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, d = Math.sqrt(i / 46) * 96;
    leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 17 + (i * 7) % 9, a + 1.4, 120 + (i * 53) % 120);
  }
});
card(MAT.tuft, 130, () => { // o't tutami, ildizi pastda
  for (let i = 0; i < 34; i++) {
    const x = 40 + hash(i, 1) * 176, lean = (x - 128) * 0.55 + (hash(i, 2) - 0.5) * 60, tall = 110 + hash(i, 3) * 130, v = 130 + hash(i, 4) * 110, w = 4 + hash(i, 5) * 4;
    const paint = g.createLinearGradient(0, 256, 0, 256 - tall);
    paint.addColorStop(0, `rgb(${v * 0.5},${v * 0.55},${v * 0.4})`);
    paint.addColorStop(1, `rgb(${v},${v},${v * 0.7})`);
    g.fillStyle = paint;
    g.beginPath();
    g.moveTo(x - w, 256);
    g.quadraticCurveTo(x, 256 - tall * 0.6, x + lean, 256 - tall);
    g.quadraticCurveTo(x + w, 256 - tall * 0.5, x + w, 256);
    g.fill();
  }
});
card(MAT.feather, 220, () => { // bitta pat: o'qi x=0 da, y bo'ylab
  g.fillStyle = '#f4efe4';
  g.beginPath();
  g.moveTo(0, 10);
  g.bezierCurveTo(150, 20, 235, 110, 226, 236);
  g.lineTo(0, 250);
  g.fill();
  g.strokeStyle = 'rgba(90,80,70,.16)';
  g.lineWidth = 3;
  for (let y = -90; y < 250; y += 15) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(240, y + 120);
    g.stroke();
  }
  g.clearRect(150, 118, 106, 5);
  g.fillStyle = '#6b4a30';
  g.fillRect(0, 0, 14, 256);
});
layer(MAT.water, 1.4, (x, y, px) => { px[0] = n(big, x, y * 2); tone(px, 1); });

// --- Poyga va jang yuzalari ---
const spot = (px, r, gg, b) => { px[1] = r; px[2] = gg; px[3] = b; };
/** Chetlari tutashadigan plita yoki g'isht: qatorlar soni, ustunlar soni -> chetigacha masofa (piksel) va o'z raqami */
const bond = (x, y, rows, cols, shift = 0.5) => {
  const h = N / rows, w = N / cols, row = Math.floor(y / h), sx = x + (row % 2) * w * shift, col = Math.floor(sx / w), ix = sx - col * w, iy = y - row * h;
  bond.id = hash(row + 1, col % cols + 7);
  return Math.min(ix, w - ix, iy, h - iy);
};

layer(MAT.asphalt, 2.6, (x, y, px) => {
  const a = n(fine, x * 3, y * 3), b = n(big, x, y), chip = n(fine, x * 7 + 9, y * 7) > 0.78 ? 0.2 : 0;
  px[0] = a + chip * 2;
  tone(px, 0.6 + a * 0.22 + b * 0.16 + chip);
});
layer(MAT.sand, 2.4, (x, y, px) => { // shamol taramlagan qum
  const wave = Math.sin((y / N * 14 + n(big, x, y) * 3.4) * Math.PI * 2) * 0.5 + 0.5, a = n(fine, x * 2, y * 2);
  px[0] = wave * 0.9 + a * 0.25;
  tone(px, 0.76 + wave * 0.13 + a * 0.12, 0.03);
});
layer(MAT.snow, 2, (x, y, px) => {
  const a = n(big, x, y), b = n(fine, x * 2, y * 2), spark = n(fine, x * 7, y * 7) > 0.86 ? 0.08 : 0;
  px[0] = a * 2.2 + b * 0.4;
  tone(px, 0.86 + a * 0.1 + b * 0.04 + spark, -0.012);
});
layer(MAT.ice, 1.4, (x, y, px) => {
  const crack = Math.abs(n(big, x * 2, y * 2) - 0.5) < 0.012 || Math.abs(n(big, x + 90, y + 40) - 0.47) < 0.009, a = n(big, x, y);
  px[0] = crack ? 0 : 0.5 + n(fine, x, y) * 0.1;
  spot(px, crack ? 0.95 : 0.6 + a * 0.2, crack ? 0.98 : 0.78 + a * 0.14, crack ? 1 : 0.92 + a * 0.06);
});
layer(MAT.windows, 3, (x, y, px) => { // tungi uy: 4x4 deraza, bir qismi yoniq (a: yonish)
  const cx = x >> 6, cy = y >> 6, ix = x & 63, iy = y & 63, pane = ix > 13 && ix < 51 && iy > 12 && iy < 50, bar = Math.abs(ix - 32) < 2 || Math.abs(iy - 27) < 1.5, own = hash(cx * 3 + 2, cy * 5 + 1), a = n(fine, x, y);
  px[0] = pane ? (bar ? 0.6 : 0) : 1;
  if (!pane) return tone(px, (iy > 50 && iy < 54 && ix > 10 && ix < 54 ? 0.86 : 0.56) * (0.84 + a * 0.2) * (iy < 4 ? 0.7 : 1));
  if (bar) return tone(px, 0.3);
  if (own > 0.42) return tone(px, 0.13 + (1 - iy / 64) * 0.1, -0.3);
  const v = 0.72 + a * 0.12 + (iy / 64) * 0.2;
  spot(px, v, v * (own > 0.2 ? 0.78 : 0.9), v * (own > 0.2 ? 0.46 : 0.86));
  px[4] = 0.12;
});
layer(MAT.neon, 0, (x, y, px) => { px[4] = 0; }); // o'z rangida yonadi
layer(MAT.tiles, 1.6, (x, y, px) => { // girih: sakkiz qirrali yulduzlar
  const S = 128, u = (x % S) - S / 2, v = (y % S) - S / 2, a = Math.abs(u), b = Math.abs(v);
  const star = Math.min(Math.max(a, b) - 34, (a + b) * 0.707 - 34), inner = Math.min(Math.max(a, b) - 18, (a + b) * 0.707 - 18), grid = Math.min(Math.abs(a - b), Math.abs(a + b - 64)) * 0.7;
  const line = Math.min(Math.abs(star), Math.abs(inner), star > 0 ? grid : 99) < 2.2, k = 0.86 + n(fine, x, y) * 0.16;
  px[0] = line ? 0 : 0.6;
  const c = line ? [0.94, 0.9, 0.78] : inner < 0 ? [0.92, 0.72, 0.28] : star < 0 ? [0.1, 0.3, 0.62] : [0.12, 0.62, 0.66];
  spot(px, c[0] * k, c[1] * k, c[2] * k);
});
layer(MAT.brick, 4.4, (x, y, px) => {
  const face = smooth(0.5, 3.5, bond(x, y, 16, 4) + (n(fine, x * 2, y * 2) - 0.5) * 2), a = n(fine, x, y), id = bond.id, v = (0.68 + id * 0.24) * (0.8 + a * 0.28);
  px[0] = face * 0.9 + a * 0.25;
  spot(px, 0.7 + (v * 0.84 - 0.7) * face, 0.65 + (v * 0.5 - 0.65) * face, 0.58 + (v * 0.38 - 0.58) * face);
});
layer(MAT.concrete, 1.8, (x, y, px) => {
  const a = n(big, x, y), b = n(fine, x * 2, y * 2), seam = Math.min(x, N - x, y, N - y) < 2, stain = smooth(0.62, 0.86, n(big, x + 70, y * 2 + 31));
  px[0] = seam ? 0 : 0.8 + b * 0.25;
  tone(px, seam ? 0.42 : 0.64 + a * 0.16 + b * 0.14 - stain * 0.14, 0.012);
});
layer(MAT.slab, 3, (x, y, px) => { // devor bloklari
  const e = bond(x, y, 4, 2), face = smooth(1, 6, e), a = n(fine, x * 2, y * 2), b = n(big, x, y);
  px[0] = face * 1.2 + a * 0.24;
  tone(px, (0.42 + face * (0.3 + bond.id * 0.14)) * (0.8 + a * 0.18 + b * 0.12));
});
layer(MAT.metal, 5, (x, y, px) => { // konteyner: to'lqinli tunuka, zang dog'lari
  const k = x % 32, wave = smooth(3, 9, k) * (1 - smooth(19, 25, k)), a = n(fine, x, y), rim = y < 9 || y > 246 ? 1 : 0, rust = smooth(0.66, 0.84, n(big, x * 2, y) * 0.7 + n(fine, x * 2, y >> 1) * 0.36 + (y > 200 ? 0.05 : 0));
  px[0] = rim ? 1 : wave * 1.1;
  const v = (rim ? 0.72 : 0.62 + wave * 0.24) * (0.9 + a * 0.14);
  spot(px, v + (0.46 - v) * rust, v + (0.27 - v) * rust, v + (0.17 - v) * rust);
});
const plank = (x, y, px, w) => {
  const id = Math.floor(x / w), k = x % w, wave = n(big, x + id * 37, y >> 2) * 5, ring = Math.abs(Math.sin((k / w * 3 + wave) * Math.PI)), hair = n(fine, x * 2 + id * 19, y >> 3), gap = smooth(0, 2.5, Math.min(k, w - k));
  px[0] = gap * 0.8 + hair * 0.3;
  return (0.52 + ring * 0.15 + hair * 0.22 + hash(id, 3) * 0.14) * (0.35 + gap * 0.65);
};
const crate = (broken) => (x, y, px) => {
  const frame = Math.min(x, N - x, y, N - y) < 34, slant = Math.abs(x + y - N) < 24, v = frame ? plank(Math.min(y, N - y) < 34 ? y : x, Math.min(y, N - y) < 34 ? x : y, px, 34) : slant ? plank(((x + y - N + 24) * 0.7) % 256, (x - y + 512) & 255, px, 34) : plank(y, x, px, 37) * 0.78;
  if (frame || slant) px[0] += 0.9;
  const nail = Math.hypot(Math.min(x, N - x) - 17, Math.min(y, N - y) - 17) < 4;
  const split = broken && Math.min(Math.abs(x - 90 - Math.sin(y * 0.09) * 22 - n(fine, 3, y) * 16), Math.abs(y - 150 - Math.sin(x * 0.07) * 26 - n(fine, x, 9) * 18)) < 5;
  if (split) { px[0] = -0.6; return tone(px, 0.12, 0.2); }
  if (nail) return tone(px, 0.34);
  spot(px, v * 1.12, v * 0.8, v * 0.5);
};
layer(MAT.crate, 3.4, crate(false));
layer(MAT.cracked, 3.4, crate(true));
layer(MAT.log, 5, (x, y, px) => { // xodalar yotiq teriladi
  const k = (y % 64) / 64, round = Math.sin(k * Math.PI), a = n(fine, x >> 2, y * 2), b = n(big, x >> 1, y * 2);
  px[0] = round * 5 + a * 0.4;
  tone(px, (0.3 + round * 0.4) * (0.74 + a * 0.26 + b * 0.16), 0.13);
});
layer(MAT.marble, 0.7, (x, y, px) => { // shaxmat marmar
  const dark = (x < 128) === (y < 128), vein = smooth(0.05, 0, Math.abs(n(big, x * 2, y + x) - 0.5)), seam = Math.min(x & 127, 128 - (x & 127), y & 127, 128 - (y & 127)) < 1.4;
  px[0] = seam ? 0 : 0.6;
  const v = seam ? 0.4 : dark ? 0.55 + vein * 0.24 : 0.92 - vein * 0.16;
  spot(px, v, v * (dark ? 0.92 : 0.97), v * (dark ? 0.8 : 0.91));
});
layer(MAT.parquet, 2, (x, y, px) => {
  const row = y >> 5, e = bond(x, y, 8, 2), hair = n(fine, (x >> 2) + row * 31, y * 2 + row * 7), v = (0.6 + bond.id * 0.2 + hair * 0.2) * (0.45 + 0.55 * smooth(0, 2, e));
  px[0] = smooth(0, 2, e) + hair * 0.15;
  spot(px, v * 1.06, v * 0.76, v * 0.48);
});
layer(MAT.slate, 5, (x, y, px) => {
  const row = y >> 5, k = (x + (row % 2) * 16) % 32, inY = y % 32, own = hash(row, ((x + (row % 2) * 16) >> 5) % 8), e = smooth(0, 3, Math.min(k, 32 - k, inY + 2)), a = n(fine, x, y);
  px[0] = e * (0.4 + (32 - inY) / 32 * 0.7) + a * 0.2;
  const v = (0.24 + e * (0.16 + own * 0.12)) * (0.84 + a * 0.3);
  spot(px, v * 0.96, v * 1.04, v * 1.26);
});
layer(MAT.paper, 0.5, (x, y, px) => { // gulqog'oz: damas naqshi
  const u = (x % 64) - 32, v = ((y + (x >> 6) % 2 * 32) % 64) - 32, r = Math.hypot(u, v), a = Math.atan2(v, u), petal = r < 15 + 6 * Math.cos(a * 4), eye = r < 5, line = Math.min(x % 64, 64 - x % 64) < 1.5;
  px[0] = petal ? 0.6 : 0.2;
  tone(px, (petal && !eye ? 0.84 : line ? 0.88 : 0.95) * (0.97 + n(fine, x, y) * 0.04));
});

/** Canvas'da chiziladigan yaxlit rasm. O'lchovi 112x112 birlik, (8, 8) dan boshlanadi. glow: yorqin joylari yonadi */
const sheet = (id, bump, draw, glow) => layers.set(id, () => {
  wipe();
  g.setTransform(N / 112, 0, 0, N / 112, -8 * N / 112, -8 * N / 112);
  draw();
  const { data } = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) {
    for (let j = 0; j < 3; j++) color[i * 4 + j] = data[i * 4 + j];
    height[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 765;
    color[i * 4 + 3] = glow?.(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) ? 40 : 255;
  }
  emboss(bump);
});
const CELL = 128;
const fill = (c, x = 0, y = 0, w = CELL, h = CELL) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const frame = (c, t) => { g.strokeStyle = c; g.lineWidth = t * 2; g.strokeRect(0, 0, CELL, CELL); };

sheet(MAT.panel, 2, () => { // yog'och panel
  fill('#e9e9e9');
  fill('#ffffff', 0, 0, CELL, 14);
  fill('#b9b9b9', 0, 14, CELL, 3);
  fill('#c2c2c2', 0, 114, CELL, 14);
  for (const x of [8, 72]) {
    fill('#b4b4b4', x, 26, 48, 78);
    fill('#f8f8f8', x + 3, 29, 45, 75);
    fill('#dedede', x + 6, 32, 38, 68);
  }
});
sheet(MAT.facade, 2, () => { // yoritilgan katta deraza, atrofi g'isht
  fill('#a9604a');
  for (let y = 0; y < CELL; y += 16) fill('#c9b8a4', 0, y, CELL, 2);
  fill('#f3ead9', 22, 6, 84, 116);
  fill('#d8cbb4', 16, 114, 96, 9);
  const warm = g.createLinearGradient(0, 14, 0, 110);
  warm.addColorStop(0, '#ffdf92');
  warm.addColorStop(1, '#f0a950');
  fill(warm, 30, 14, 68, 96);
  g.fillStyle = 'rgba(150,60,50,.55)'; // pardalar
  for (const [x, d] of [[30, 22], [98, -22]]) {
    g.beginPath();
    g.moveTo(x, 14);
    g.lineTo(x + d, 14);
    g.quadraticCurveTo(x + d, 70, x + d * 0.35, 110);
    g.lineTo(x, 110);
    g.fill();
  }
  fill('#f3ead9', 61, 14, 6, 96);
  fill('#f3ead9', 30, 52, 68, 5);
}, (r, gg, b) => r > 225 && gg > 160 && b < 165);
sheet(MAT.books, 3, () => {
  fill('#4a2e1c');
  const spines = ['#8c3b34', '#35577a', '#c09a4a', '#4a7050', '#d9cdb4', '#6a4777', '#a8623a'];
  for (let row = 0; row < 4; row++) {
    fill('#2c1a10', 6, row * 31 + 5, 116, 25);
    for (let x = 8, i = row * 3; x < 116; i++) {
      const bw = 5 + (i * 7) % 6, tall = 17 + (i * 5) % 7;
      fill(spines[i % 7], x, row * 31 + 30 - tall, bw - 1, tall);
      fill('rgba(255,235,180,.5)', x + 1, row * 31 + 34 - tall, bw - 3, 1.6);
      x += bw;
    }
  }
});
sheet(MAT.rug, 0.6, () => {
  fill('#ffffff');
  frame('#f2dca6', 14);
  g.strokeStyle = '#c9c9c9';
  g.lineWidth = 4;
  g.strokeRect(20, 20, 88, 88);
  for (let i = 0; i < 9; i++) {
    const x = 36 + (i % 3) * 28, y = 36 + Math.floor(i / 3) * 28;
    g.fillStyle = i % 2 ? '#dcdcdc' : '#f6e2b0';
    g.beginPath();
    for (const [dx, dy] of [[0, -11], [11, 0], [0, 11], [-11, 0]]) g.lineTo(x + dx, y + dy);
    g.fill();
  }
});
sheet(MAT.art, 0.4, () => { // surat: tog' va quyosh
  fill('#f0b98a');
  g.fillStyle = '#fff1c4';
  disc(88, 40, 15);
  for (const [color, pts] of [['#8a7fa8', [0, 84, 40, 34, 78, 86]], ['#5f6a96', [44, 92, 92, 48, 128, 90]]]) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.fill();
  }
  fill('#5d8059', 0, 84, CELL, 44);
  fill('#85a875', 0, 84, CELL, 6);
});
sheet(MAT.art2, 0.4, () => { // surat: poyga mashinasi
  fill('#33506e');
  fill('#e7c987', 0, 82, CELL, 46);
  g.fillStyle = '#c8493c';
  g.beginPath();
  g.roundRect(20, 62, 88, 24, 9);
  g.fill();
  g.beginPath();
  g.roundRect(42, 44, 42, 24, 9);
  g.fill();
  fill('#bfe3f2', 48, 50, 30, 12);
  g.fillStyle = '#1b1d24';
  disc(40, 88, 11);
  disc(88, 88, 11);
});
sheet(MAT.watch, 1, () => { // siferblat va toshli hoshiya. Rasm chetidan INSET qirqiladi
  fill('#c9d0da');
  g.fillStyle = '#9aa3b2';
  g.beginPath();
  g.roundRect(9, 9, 110, 110, 16);
  g.fill();
  const gem = (x, y) => {
    g.fillStyle = '#ffffff';
    disc(x, y, 3.3);
    g.fillStyle = '#b9cdf0';
    disc(x + 0.9, y + 0.9, 1.7);
    g.fillStyle = '#ffffff';
    disc(x - 0.8, y - 0.8, 0.9);
  };
  for (let i = 0; i < 13; i++) {
    const at = 21 + i * 7.17;
    for (const [x, y] of [[at, 15], [at, 113], [15, at], [113, at]]) gem(x, y);
  }
  g.fillStyle = '#f7f4ec';
  g.beginPath();
  g.roundRect(21, 21, 86, 86, 7);
  g.fill();
  g.strokeStyle = '#2a2d36';
  g.lineWidth = 0.7;
  g.strokeRect(44, 44, 40, 40);
  g.strokeRect(47, 47, 34, 34);
  g.setLineDash([1.2, 1.6]);
  g.lineWidth = 2.6;
  g.strokeRect(45.5, 45.5, 37, 37);
  g.setLineDash([]);
  g.fillStyle = '#15171d';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
    const a = i * Math.PI / 6, sx = Math.sin(a), sy = -Math.cos(a), k = 32 / Math.max(Math.abs(sx), Math.abs(sy));
    g.save();
    g.translate(64 + sx * k, 64 + sy * k);
    g.rotate(i > 3 && i < 9 ? a + Math.PI : a);
    g.font = '700 14px Georgia, "Times New Roman", serif';
    g.fillText(n, 0, 0, 17);
    g.restore();
  });
  g.strokeStyle = '#1d2f8f';
  g.lineCap = 'round';
  for (const [a, len, width] of [[-0.95, 14, 3.4], [0.95, 23, 2.4]]) {
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len);
    g.stroke();
  }
  g.fillStyle = '#1d2f8f';
  disc(64, 64, 3.4);
});
sheet(MAT.link, 3, () => { // jilolangan po'lat halqalar, g'isht terimi kabi
  fill('#4b5361');
  for (let col = 0; col < 5; col++) for (let row = -1; row < 3; row++) {
    const x = 8 + col * 22.4, y = row * 56 + (col % 2) * 28 + 8;
    const steel = g.createLinearGradient(x, y, x + 20, y + 52);
    for (const [at, c] of [[0, '#ffffff'], [0.35, '#c4ccd8'], [0.6, '#8f99aa'], [1, '#e9edf3']]) steel.addColorStop(at, c);
    g.fillStyle = steel;
    g.beginPath();
    g.roundRect(x + 0.8, y + 1.5, 20.6, 53, 4);
    g.fill();
  }
});

card(MAT.splat, 235, () => { // bo'yoq dog'i
  g.fillStyle = '#f4f4f4';
  disc(128, 128, 62);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, d = 58 + (i * 37 % 34), r = 7 + (i * 13 % 15);
    g.beginPath();
    g.moveTo(128 + Math.cos(a - 0.22) * 40, 128 + Math.sin(a - 0.22) * 40);
    g.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.lineTo(128 + Math.cos(a + 0.22) * 40, 128 + Math.sin(a + 0.22) * 40);
    g.fill();
    disc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r);
    if (i % 3 === 0) disc(128 + Math.cos(a) * (d + r + 9), 128 + Math.sin(a) * (d + r + 9), 4);
  }
});
card(MAT.hedge, 90, () => { // butazor yuzasi: zich barglar
  g.fillStyle = 'rgb(58,66,50)';
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 420; i++) leaf(hash(i, 1) * 256, hash(i, 2) * 256, 8 + hash(i, 3) * 7, hash(i, 4) * 7, 90 + hash(i, 5) * 160);
});
card(MAT.chevron, 255, () => { // yo'ldagi strelka
  g.strokeStyle = '#fff';
  g.lineWidth = 46;
  g.lineJoin = 'miter';
  g.beginPath();
  g.moveTo(20, 190);
  g.lineTo(128, 82);
  g.lineTo(236, 190);
  g.stroke();
});
