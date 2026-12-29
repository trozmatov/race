// Protsedural teksturalar: tosh, yog'och, charm, mato, barg... Har biri 256x256, chetlari tutashadi. Rang va bo'rtma alohida.
const N = 256;
export const MAT = { plain: 0, stone: 1, cobble: 2, wood: 3, leather: 4, cloth: 5, roof: 6, grass: 7, needles: 8, bark: 9, leaves: 10, tuft: 11, feather: 12, water: 13 };
const COUNT = 14;
export const CUT = MAT.leaves; // shundan boshlab: teshikli (shaffof joyi bor) rasmlar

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

/** { color, relief, noise }: teksturalar baytlari (relief: normal xaritalari, noise: osmon uchun) */
export function makeTextures() {
  const big = fbm(3, 4), fine = fbm(17, 16);
  const n = (f, x, y) => f[((y & 255) << 8) | (x & 255)];
  const color = new Uint8Array(N * N * 4 * COUNT), relief = new Uint8Array(N * N * 4 * COUNT).fill(255);
  const height = new Float32Array(N * N);

  const layer = (id, bump, paint) => {
    const base = id * N * N * 4, px = [0, 1, 1, 1, 1]; // bo'rtma, r, g, b, a
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      px[4] = 1;
      paint(x, y, px);
      height[i] = px[0];
      for (let c = 0; c < 4; c++) color[base + i * 4 + c] = Math.min(255, Math.max(0, px[c + 1] * 255));
    }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const dx = (height[(y << 8) | ((x + 1) & 255)] - height[(y << 8) | ((x + 255) & 255)]) * bump;
      const dy = (height[(((y + 1) & 255) << 8) | x] - height[(((y + 255) & 255) << 8) | x]) * bump;
      const len = Math.hypot(dx, dy, 1);
      relief[base + i * 4] = (-dx / len * 0.5 + 0.5) * 255;
      relief[base + i * 4 + 1] = (-dy / len * 0.5 + 0.5) * 255;
    }
  };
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
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  const card = (id, back, draw) => {
    g.clearRect(0, 0, N, N);
    draw();
    const { data } = g.getImageData(0, 0, N, N), base = id * N * N * 4;
    for (let i = 0; i < N * N; i++) { // shaffof joyga ham rang beriladi, aks holda chetlari qorayadi
      const a = data[i * 4 + 3], o = base + i * 4, k = a / 255;
      for (let j = 0; j < 3; j++) color[o + j] = data[i * 4 + j] * k + back * (1 - k);
      color[o + 3] = a;
      relief[o] = relief[o + 1] = 128;
    }
  };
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

  const noise = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    noise[i * 4] = big[i] * 255;
    noise[i * 4 + 1] = fine[i] * 255;
    noise[i * 4 + 3] = 255;
  }
  return { size: N, count: COUNT, color, relief, noise };
}
