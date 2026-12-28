// gl3d ustidagi umumiy shakllar.
import { TEX } from './gl3d.js';

/** Devorning tashqi tomonlari, bo'laklarga bo'lingan (rasm cho'zilmaydi), pastga qarab qorayadi. rows: balandlikdagi qatorlar */
export function sides(s, b, height, rows, texs, color) {
  const x1 = b.x + b.w, y1 = b.y + b.h, dz = height / rows;
  const nx = Math.max(1, Math.round(b.w / 9)), ny = Math.max(1, Math.round(b.h / 9)), dx = b.w / nx, dy = b.h / ny;
  for (let k = 0; k < rows; k++) {
    const z = k * dz, z1 = z + dz;
    const tex = (i) => texs[(i * 5 + k * 3 + b.id) % texs.length];
    const lit = (n) => (k ? n : [n * 0.66, n * 0.66, n, n]);
    for (let i = 0; i < nx; i++) {
      const x = b.x + i * dx;
      s.quad([x, y1, z], [x + dx, y1, z], [x + dx, y1, z1], [x, y1, z1], tex(i), color, lit(0.86));
      s.quad([x + dx, b.y, z], [x, b.y, z], [x, b.y, z1], [x + dx, b.y, z1], tex(i + 1), color, lit(0.97));
    }
    for (let i = 0; i < ny; i++) {
      const y = b.y + i * dy;
      s.quad([b.x, y, z], [b.x, y + dy, z], [b.x, y + dy, z1], [b.x, y, z1], tex(i + 2), color, lit(0.74));
      s.quad([x1, y + dy, z], [x1, y, z], [x1, y, z1], [x1, y + dy, z1], tex(i), color, lit(0.74));
    }
  }
}

/** Yumaloq shakl: rings = [[balandlik, radius], ...] pastdan tepaga, n qirrali. */
export function prism(s, x, y, rings, n, color, tex = TEX.plain, dim = 0.7) {
  const p = (i, r, z) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r, z];
  const light = (i) => dim + (1 - dim) * (0.5 + 0.5 * Math.sin(i / n * Math.PI * 2 - 0.9)) + 0.08;
  for (let k = 0; k + 1 < rings.length; k++) {
    const [z0, r0] = rings[k], [z1, r1] = rings[k + 1];
    const flat = Math.abs(z1 - z0) < 0.2 ? 1.12 : 1, down = r1 > r0 ? 0.88 : 1.04; // pastga qaragan yuzasi qoraroq
    for (let i = 0; i < n; i++) {
      const a = light(i) * flat * down, b = light(i + 1) * flat * down;
      s.quad(p(i + 1, r0, z0), p(i, r0, z0), p(i, r1, z1), p(i + 1, r1, z1), tex, color, [b, a, a, b]);
    }
  }
}

// Yorug'lik tepadan va biroz yondan tushadi; (nx, ny, nz): birlik normal
const shine = (nx, ny, nz) => 0.74 + 0.3 * (nx * 0.42 + ny * 0.3 + nz * 0.85);

/** Gavda kabi shakl: gorizontal ellips halqalar [yon, oldinga, balandlik, rYon, rOldinga], at.yaw bo'yicha burilgan. */
export function loft(s, at, rings, n, color, tex = TEX.plain) {
  const cos = Math.cos(at.yaw ?? 0), sin = Math.sin(at.yaw ?? 0);
  const points = rings.map(([ox, oy, z, rx, ry]) => Array.from({ length: n + 1 }, (_, i) => {
    const a = i / n * Math.PI * 2, px = ox + Math.cos(a) * rx, py = oy + Math.sin(a) * ry;
    return [at.x + px * cos + py * sin, at.y + px * sin - py * cos, z];
  }));
  const lights = rings.map((_, k) => {
    const a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)];
    const up = -(b[3] + b[4] - a[3] - a[4]) / 2, tall = Math.abs(b[2] - a[2]) || 0.01, len = Math.hypot(up, tall);
    return Array.from({ length: n + 1 }, (_, i) => {
      const ang = i / n * Math.PI * 2, nx = Math.cos(ang) * tall / len, ny = Math.sin(ang) * tall / len;
      return shine(nx * cos + ny * sin, nx * sin - ny * cos, up / len);
    });
  });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    s.quad(points[k][i], points[k][i + 1], points[k + 1][i + 1], points[k + 1][i], tex, color, [lights[k][i], lights[k][i + 1], lights[k + 1][i + 1], lights[k + 1][i]]);
  }
}

/** Ikki nuqta orasidagi yumaloq uchli silindr: qo'l, oyoq, quvur. */
export function limb(s, a, b, ra, rb, n, color) {
  const d = [0, 1, 2].map((i) => b[i] - a[i]), len = Math.hypot(...d) || 0.01, [x, y, z] = d.map((v) => v / len);
  const side = Math.hypot(x, y) > 0.05 ? [-y, x, 0] : [1, 0, 0], sl = Math.hypot(...side);
  const u = side.map((v) => v / sl), v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
  const rings = [[-ra * 0.75, 0.1], [-ra * 0.5, ra * 0.7], [0, ra], [len, rb], [len + rb * 0.5, rb * 0.7], [len + rb * 0.75, 0.1]];
  const dir = Array.from({ length: n + 1 }, (_, i) => {
    const c = Math.cos(i / n * Math.PI * 2), k = Math.sin(i / n * Math.PI * 2);
    return [0, 1, 2].map((j) => u[j] * c + v[j] * k);
  });
  const light = dir.map((q) => shine(...q));
  const at = (k, i) => [0, 1, 2].map((j) => a[j] + [x, y, z][j] * rings[k][0] + dir[i][j] * rings[k][1]);
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    s.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), TEX.plain, color, [light[i], light[i + 1], light[i + 1], light[i]]);
  }
}
