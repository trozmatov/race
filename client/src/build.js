// Jang xaritalarini quruvchi: devor, quti, ustun kabi oddiy buyruqlardan bitta katta shakl (Geo) yig'adi.
// Soyani soya xaritasi beradi; xona va ko'cha chiroqlari yorug'i lamp(x, y, z) bilan nuqtalarga yoziladi.
import { Geo, rgb } from './stage.js';
import { MAT } from './textures.js';

const FLOATS = 14;
/** Rasm bir marta necha birlikda takrorlanadi */
const SCALE = { [MAT.windows]: 38, [MAT.marble]: 18, [MAT.parquet]: 15, [MAT.paper]: 12, [MAT.log]: 12, [MAT.metal]: 17, [MAT.brick]: 12, [MAT.ice]: 26, [MAT.snow]: 30, [MAT.grass]: 17, [MAT.cobble]: 17, [MAT.concrete]: 22, [MAT.asphalt]: 9, [MAT.slab]: 18, [MAT.hedge]: 9 };
/** Bu rasmlar takrorlanmaydi: har bo'lakka to'liq bir marta chiziladi */
const WHOLE = new Set(['panel', 'facade', 'books', 'rug', 'art', 'art2', 'watch', 'link', 'crate', 'cracked', 'splat'].map((n) => MAT[n]));
export const LAMP = rgb('#ffdf9c');
const LEAF_DARK = rgb('#2c3f2a');
/** Shu ranglar o'zi yonib turadi */
const GLOW = new Map([[LAMP, 2.2]]);
export const neon = (hex) => { const c = rgb(hex); GLOW.set(c, 2.6); return c; };

export class Build {
  constructor(vertices = 60000) {
    this.g = new Geo(vertices);
  }

  #paint(color, tex) {
    const glow = GLOW.get(color);
    this.g.paint(color, tex, glow ? { glow } : undefined);
  }

  /** 4 burchak: chap-past, o'ng-past, o'ng-tepa, chap-tepa */
  quad(a, b, c, d, tex, color) {
    const { g } = this, u = [0, 1, 2].map((i) => d[i] - a[i]), v = [0, 1, 2].map((i) => b[i] - a[i]);
    let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...m);
    if (l < 1e-6) return;
    m = m.map((q) => q / l);
    this.#paint(color, tex);
    if (!WHOLE.has(tex)) return g.quad(a, b, c, d, m, SCALE[tex] ?? 14);
    const pts = [a, b, c, d], us = [0, 1, 1, 0], vs = [1, 1, 0, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) g.v(...pts[i], ...m, us[i], vs[i]);
  }

  /** from dan keyingi nuqtalarni at ga ko'chiradi va buradi */
  #place(from, { x, y, z = 0, yaw = 0, k = 1 }) {
    const { data } = this.g, cos = Math.cos(yaw), sin = Math.sin(yaw);
    for (let i = from; i < this.g.n; i++) {
      const o = i * FLOATS;
      for (const j of [o, o + 3]) {
        const px = data[j], py = data[j + 1], s = j === o ? k : 1;
        data[j] = (px * cos + py * sin) * s;
        data[j + 1] = (px * sin - py * cos) * s;
        data[j + 2] *= s;
      }
      data[o] += x; data[o + 1] += y; data[o + 2] += z;
    }
  }

  /** Quti: markazi (x, y), pasti z; yaw bo'yicha burilgan, (ox, oy, oz) o'z o'qlarida siljish. oy: oldinga */
  box(at, [ox, oy, oz], [sx, sy, sz], color, tex = MAT.plain) {
    const { g } = this, from = g.n, x0 = ox - sx / 2, x1 = ox + sx / 2, y0 = oy - sy / 2, y1 = oy + sy / 2, z1 = oz + sz;
    if (WHOLE.has(tex)) {
      this.quad([x0, y0, oz], [x1, y0, oz], [x1, y0, z1], [x0, y0, z1], tex, color);
      this.quad([x1, y1, oz], [x0, y1, oz], [x0, y1, z1], [x1, y1, z1], tex, color);
      this.quad([x0, y1, oz], [x0, y0, oz], [x0, y0, z1], [x0, y1, z1], tex, color);
      this.quad([x1, y0, oz], [x1, y1, oz], [x1, y1, z1], [x1, y0, z1], tex, color);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tex, color);
    } else {
      this.#paint(color, tex);
      g.block(x0, x1, y0, y1, oz, z1, Math.min(0.28, sx * 0.16, sy * 0.16, sz * 0.16), SCALE[tex] ?? 14);
    }
    this.#place(from, at);
  }

  /** Yumaloq shakl: rings = [[balandlik, radius], ...] pastdan tepaga, n qirrali */
  prism(x, y, rings, n, color, tex = MAT.plain) {
    this.#paint(color, tex);
    this.g.lathe(x, y, rings, Math.max(n, 12), 3, 9);
  }

  /** Tayyor shaklni ko'chirib qo'yadi. at: { x, y, z, yaw, k }, tint: bo'yaladigan joylari rangi */
  add(geo, at, tint = null) {
    const { g } = this, from = g.n, size = geo.n * FLOATS, need = (g.n + geo.n) * FLOATS;
    if (need > g.data.length) {
      const old = g.data;
      g.data = new Float32Array(Math.max(need, old.length * 2));
      g.data.set(old);
    }
    g.data.set(geo.data.subarray(0, size), from * FLOATS);
    g.n += geo.n;
    this.#place(from, at);
    if (tint) for (let i = from; i < g.n; i++) if (g.data[i * FLOATS + 11]) {
      for (let j = 0; j < 3; j++) g.data[i * FLOATS + 8 + j] *= tint[j];
      g.data[i * FLOATS + 11] = 0;
    }
  }

  /** To'siqning tashqi tomonlari va tepasi; bo'laklarga bo'linadi (chiroq yorug'i silliq tushsin) */
  sides(b, height, tex, color, rows = 2, step = 9) {
    const x1 = b.x + b.w, y1 = b.y + b.h, dz = height / rows, inset = tex === MAT.hedge;
    if (inset) this.box({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, [0, 0, 0], [b.w - 0.7, b.h - 0.7, height - 0.3], LEAF_DARK, MAT.needles);
    const nx = Math.max(1, Math.round(b.w / step)), ny = Math.max(1, Math.round(b.h / step)), dx = b.w / nx, dy = b.h / ny;
    for (let k = 0; k < rows; k++) {
      const z = k * dz, t = z + dz;
      for (let i = 0; i < nx; i++) {
        const x = b.x + i * dx;
        this.quad([x, y1, z], [x + dx, y1, z], [x + dx, y1, t], [x, y1, t], tex, color);
        this.quad([x + dx, b.y, z], [x, b.y, z], [x, b.y, t], [x + dx, b.y, t], tex, color);
      }
      for (let i = 0; i < ny; i++) {
        const y = b.y + i * dy;
        this.quad([b.x, y, z], [b.x, y + dy, z], [b.x, y + dy, t], [b.x, y, t], tex, color);
        this.quad([x1, y + dy, z], [x1, y, z], [x1, y, t], [x1, y + dy, t], tex, color);
      }
    }
    this.quad([b.x, y1, height], [x1, y1, height], [x1, b.y, height], [b.x, b.y, height], tex, color);
  }

  /** Pastki qismlarni sal qoraytiradi va chiroqlar yorug'ini yozadi. lamp(x, y, z) -> 0.. */
  finish(lamp) {
    const { data, n } = this.g;
    for (let i = 0; i < n; i++) {
      const o = i * FLOATS, z = data[o + 2];
      if (Math.abs(data[o + 5]) < 0.6 && z < 1 && z > -1) for (let j = 8; j < 11; j++) data[o + j] *= 0.8;
      if (!lamp || data[o + 13] > 0) continue;
      const l = lamp(data[o] + data[o + 3] * 0.4, data[o + 1] + data[o + 4] * 0.4, z);
      if (l > 0.01) data[o + 13] = Math.min(data[o + 13], -l);
    }
    return this.g;
  }
}
