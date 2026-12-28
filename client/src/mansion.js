// "Qasr" xaritasining ko'rinishi: hovli, qasrning tashqarisi va xonalari. Hammasi bir marta chizilib, videokartaga yuklanadi.
import { rgb, TEX } from './gl3d.js';
import { prism, sides } from './shapes.js';

const DOOR = 17, SILL = 7, FLOOR2 = 23, TOP = 46; // eshik tepasi, deraza osti, ikkinchi qavat, tom osti
const WHITE = [1, 1, 1], TRIM = rgb('#efe6d4'), WOOD = rgb('#7a4a2b'), WOOD2 = rgb('#99643c'), DARK = rgb('#20242e'), LAMP = rgb('#ffd98a');
const STONE = rgb('#cfc8ba'), BRONZE = rgb('#8d7a4e'), GOLD = rgb('#e2b650'), LEAF = rgb('#8fb56a'), TYRE = rgb('#17191f'), GLASS = rgb('#27385f');

// Xona: pol [rasm, rang], devor rangi, panel rangi, shift rangi
const ROOMS = {
  zal: { floor: [TEX.marble, WHITE], wall: rgb('#e6c79a'), panel: WOOD2, roof: rgb('#e9dfc8'), rug: '#a03a3a' },
  mehmonxona: { floor: [TEX.parquet, WHITE], wall: rgb('#7fae90'), panel: TRIM, roof: rgb('#d9d6cb'), rug: '#3f6f5c' },
  yotoqxona: { floor: [TEX.parquet, rgb('#e6cdb8')], wall: rgb('#c98f86'), panel: TRIM, roof: rgb('#e0d6cc'), rug: '#8a4a5e' },
  oshxona: { floor: [TEX.marble, rgb('#dfe9ee')], wall: rgb('#e8d58c'), panel: rgb('#dfe9ee'), roof: rgb('#e4e4dc') },
  ovqatxona: { floor: [TEX.parquet, rgb('#c99c78')], wall: rgb('#8fa6cc'), panel: WOOD2, roof: rgb('#dcdce0'), rug: '#3d5488' },
  kutubxona: { floor: [TEX.parquet, rgb('#b98a68')], wall: rgb('#a9745a'), panel: WOOD, roof: rgb('#c9b79e'), rug: '#7c3b2c' },
  garaj: { floor: [TEX.concrete, WHITE], wall: rgb('#b9bfc6'), panel: rgb('#8d959f'), roof: rgb('#a7adb5') },
};
const SOFAS = ['#4f7f72', '#9c5664', '#5d6fa3'].map((c) => rgb(c));
const CARS = ['#8c98a8', '#3f5a52', '#a08c62', '#6d5a78'].map((c) => rgb(c));

const inside = (r, x, y) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];

export const QASR = {
  sky: ['#2f4d86', '#f3b27a'], fog: [0.62, 0.46, 0.42], floor: [TEX.grass, rgb('#c6d6b0'), 0.95],
  fence: [18, 18, [TEX.hedge], rgb('#7f9f74')], clouds: true,
  build(s, arena) {
    const { w, h, house, rooms, blocks, decor } = arena;
    const tile = (x, y, tw, th, z, tex, color, step = 10, light = () => 1) => {
      const nx = Math.max(1, Math.round(tw / step)), ny = Math.max(1, Math.round(th / step)), dx = tw / nx, dy = th / ny;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const x0 = x + i * dx, y0 = y + j * dy, x1 = x0 + dx, y1 = y0 + dy;
        s.quad([x0, y1, z], [x1, y1, z], [x1, y0, z], [x0, y0, z], tex, color, [light(x0, y1), light(x1, y1), light(x1, y0), light(x0, y0)]);
      }
    };
    const glow = (x, y, r, a = 0.35, z = 0.16) => s.flat(x, y, z, r, TEX.shadow, LAMP, a);
    const shade = (x, y, r, a = 0.5, z = 0.12) => s.flat(x, y, z, r, TEX.shadow, DARK, a);
    const box = (x, y, z, bw, bh, tall, color, tex) => s.box({ x, y }, [0, 0, z], [bw, bh, tall], color, tex);
    const under = (x, y, tw, th, z) => tile(x, y, tw, th, z, TEX.ceiling, TRIM, 9, () => 0.66); // ayvonning osti soyada
    const both = (paint) => { for (const f of [(y) => y, (y) => h - y]) paint(f); };

    // --- Hovli: tosh yo'laklar va chiroqlar ---
    both((f) => {
      const path = (x, y, tw, th, tex = TEX.cobble, color = STONE) => tile(x, Math.min(f(y), f(y + th)), tw, th, 0.05, tex, color, 8);
      path(103, 21, 24, 19);
      path(95, 40, 40, 24);
      path(103, 64, 24, 14);
      path(64, 5, 102, 16);
      path(196, 0, 32, 150, TEX.concrete, rgb('#a59c92'));
      path(22, 95, 14, 18);
    });
    // binodan tushgan soya
    for (const y of [70, h - 78]) s.quad([33, y + 8, 0.08], [197, y + 8, 0.08], [197, y, 0.08], [33, y, 0.08], TEX.plain, DARK, 1, 0.22);

    // --- Pol va shiftlar ---
    tile(36, 78, 158, 144, 0.1, TEX.parquet, WOOD2, 12);
    const lit = (r) => { // xona o'rtasidagi chiroqdan uzoqlashgan sari qorong'iroq
      const cx = r[0] + r[2] / 2, reach = r[4] === 'zal' ? 46 : 36;
      const cys = r[4] === 'zal' ? [112, 150, 188] : [r[1] + r[3] / 2];
      return (x, y) => 0.62 + 0.46 * Math.exp(-Math.min(...cys.map((cy) => (x - cx) ** 2 + (y - cy) ** 2)) / (reach * reach) * 2);
    };
    const lights = new Map(rooms.map((r) => [r, lit(r)]));
    for (const r of rooms) {
      const [x, y, rw, rh, name, tall] = r, look = ROOMS[name], light = lights.get(r);
      tile(x, y, rw, rh, 0.14, look.floor[0], look.floor[1], 8, light);
      tile(x, y, rw, rh, tall, TEX.ceiling, look.roof, 11, (a, b) => light(a, b) * 0.95);
      if (look.rug && name !== 'zal') tile(x + 9, y + 9, rw - 18, rh - 18, 0.2, TEX.rug, rgb(look.rug), 40, light);
    }
    tile(107, 86, 16, 128, 0.2, TEX.rug, rgb(ROOMS.zal.rug), 16, lights.get(rooms[0]));
    tile(98, 134, 34, 32, 0.24, TEX.rug, rgb('#c9963f'), 40);

    // --- Devorlar: har bo'lak qaysi xonaga qarasa, o'shaning ko'rinishini oladi ---
    const walls = blocks.filter((b) => 'Hiw'.includes(b.kind));
    const gaps = [...decor.map(([x, y, gw, gh, kind]) => ({ x, y, w: gw, h: gh, kind })), ...blocks.filter((b) => b.kind === 'w')];
    const edges = [['x', 'w'], ['y', 'h']].map(([a, size]) => new Set([...walls, ...gaps].flatMap((b) => [b[a], b[a] + b[size]])));
    const at = (list, x, y) => list.find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
    const strip = (a, b, n, z0, z1) => {
      const mx = (a[0] + b[0]) / 2 + n[0], my = (a[1] + b[1]) / 2 + n[1];
      const quad = (lo, hi, tex, color, l0, l1) => s.quad([...a, lo], [...b, lo], [...b, hi], [...a, hi], tex, color, [l0[0], l0[1], l1[1], l1[0]]);
      if (at(gaps, mx, my)) { // eshik yoki deraza yoni
        if (z0 < DOOR) quad(z0, Math.min(z1, DOOR), TEX.plain, TRIM, [0.75, 0.75], [0.85, 0.85]);
        return;
      }
      if (at(walls, mx, my)) return;
      const room = rooms.find((r) => inside(r, mx, my));
      const rows = [];
      if (room) {
        const look = ROOMS[room[4]], light = lights.get(room), side = n[0] ? 0.86 : 1;
        const l = [light(...a) * side, light(...b) * side], low = l.map((v) => v * 0.78);
        rows.push([0, SILL, TEX.panel, look.panel, low, l], [SILL, 22, TEX.paper, look.wall, l, l.map((v) => v * 0.94)]);
        if (room[5] > 22) rows.push([22, room[5], TEX.paper, look.wall, l, low]);
      } else {
        const side = n[0] ? 0.8 : 0.97, l = [side, side], low = [side * 0.72, side * 0.72];
        const window = Math.round((n[0] ? my : mx) / 9.5) % 2;
        rows.push(
          [0, 5, TEX.wall, STONE, low, l], [5, FLOOR2, TEX.brick, WHITE, l, l],
          [FLOOR2, 27, TEX.brick, WHITE, l, l], [27, 41, window ? TEX.facade : TEX.brick, WHITE, l, l], [41, TOP, TEX.brick, WHITE, l, low],
        );
      }
      for (const [lo, hi, tex, color, l0, l1] of rows) {
        const zlo = Math.max(lo, z0), zhi = Math.min(hi, z1);
        if (zhi > zlo) quad(zlo, zhi, tex, color, l0, l1);
      }
    };
    const wall = (b, z0, z1) => {
      const x1 = b.x + b.w, y1 = b.y + b.h;
      const run = (from, to, n) => {
        // devor boshqa devor yoki eshikka tutashgan joyda bo'linadi: aks holda burchakda tirqish qoladi
        const j = n[0] ? 1 : 0, way = Math.sign(to[j] - from[j]);
        const indoor = inside([house.x, house.y, house.w, house.h], (from[0] + to[0]) / 2 + n[0], (from[1] + to[1]) / 2 + n[1]);
        const cuts = (indoor ? [...edges[j]] : []).filter((e) => (e - from[j]) * way > 0.01 && (to[j] - e) * way > 0.01).sort((a, c) => (a - c) * way);
        const stops = [from[j], ...cuts, to[j]];
        const point = (v) => (j ? [from[0], v] : [v, from[1]]);
        for (let q = 0; q + 1 < stops.length; q++) {
          const len = stops[q + 1] - stops[q], k = Math.max(1, Math.round(Math.abs(len) / 9.5));
          for (let i = 0; i < k; i++) strip(point(stops[q] + len * i / k), point(stops[q] + len * (i + 1) / k), n, z0, z1);
        }
      };
      run([b.x, y1], [x1, y1], [0, 1]);
      run([x1, b.y], [b.x, b.y], [0, -1]);
      run([b.x, b.y], [b.x, y1], [-1, 0]);
      run([x1, y1], [x1, b.y], [1, 0]);
      const cap = (z) => s.quad([b.x, y1, z], [x1, y1, z], [x1, b.y, z], [b.x, b.y, z], TEX.plain, TRIM, 0.8);
      if (z0 > 0) cap(z0);
      if (z1 < DOOR) cap(z1);
    };
    /** Eshik va deraza hoshiyasi, ikkala tomonidan biroz bo'rtib turadi. */
    const frame = (b, z0, color) => {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, long = b.w > b.h;
      for (const k of [-1, 1]) {
        if (long) box(cx + k * (b.w / 2 - 0.3), cy, z0, 1.4, b.h + 1, DOOR - z0, color);
        else box(cx, cy + k * (b.h / 2 - 0.3), z0, b.w + 1, 1.4, DOOR - z0, color);
      }
      box(cx, cy, DOOR - 0.5, long ? b.w + 1.6 : b.w + 1, long ? b.h + 1 : b.h + 1.6, 1.5, color);
      if (z0) box(cx, cy, z0 - 0.4, long ? b.w + 1.6 : b.w + 2, long ? b.h + 2 : b.h + 1.6, 0.9, color);
    };
    for (const b of walls) {
      if (b.kind !== 'w') wall(b, 0, TOP);
      else {
        wall(b, 0, SILL);
        wall(b, DOOR, TOP);
        frame(b, SILL, TRIM);
      }
    }
    for (const b of gaps) if (b.kind !== 'w') {
      wall(b, DOOR, TOP);
      frame(b, 0, b.kind === 'd' ? TRIM : WOOD);
    }

    // --- Tom, karniz, ayvon ---
    const L = 32, R = 198, T = 74, B = h - 74, ridge = 74;
    const [ra, rb] = [[115, T + 60, ridge], [115, B - 60, ridge]];
    s.quad([L, T, TOP], [R, T, TOP], [R, B, TOP], [L, B, TOP], TEX.plain, TRIM, 0.6);
    const slope = (p, q, u, v, n, light) => {
      const mix = (m, k, i) => m.map((c, j) => c + (k[j] - c) * i);
      const rows = 4;
      for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
        const pt = (a, b) => mix(mix(p, q, a / n), mix(u, v, a / n), b / rows);
        s.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), TEX.slate, WHITE, light);
      }
    };
    slope([R, T, TOP], [L, T, TOP], ra, ra, 12, 0.95);
    slope([L, B, TOP], [R, B, TOP], rb, rb, 12, 0.95);
    slope([L, T, TOP], [L, B, TOP], ra, rb, 11, 0.8);
    slope([R, B, TOP], [R, T, TOP], rb, ra, 11, 0.8);
    for (const y of [T, B]) box(115, y, TOP - 1.5, R - L, 1.6, 2, TRIM);
    for (const x of [L, R]) box(x, h / 2, TOP - 1.5, 1.6, B - T, 2, TRIM);
    for (const [x, y] of [[70, 100], [160, 100], [70, h - 100], [160, h - 100]]) box(x, y, 50, 7, 7, 26, rgb('#a5553f'), TEX.brick);
    both((f) => { // peshtoq: uchburchak old tom, o'rtasida yumaloq deraza
      const y = f(73.4), back = f(98), l = f(1) === 1 ? 1 : 0.92;
      s.quad([91, y, TOP], [139, y, TOP], [115, y, 66], [115, y, 66], TEX.plain, rgb('#d9c7a8'), l);
      for (const k of [-1, 1]) {
        s.quad([115 + k * 27, f(71), TOP - 0.6], [115, f(71), 68], [115, back, 68], [115 + k * 27, back, TOP - 0.6], TEX.slate, WHITE, 0.9);
        s.quad([115 + k * 27, f(71), TOP - 0.6], [115, f(71), 68], [115, f(71), 65.6], [115 + k * 23.6, f(71), TOP - 0.6], TEX.plain, TRIM);
      }
      for (const [d, r0, color] of [[0.3, 5.4, TRIM], [0.5, 4.3, LAMP]]) for (let i = 0; i < 12; i++) {
        const c = (n) => [115 + Math.cos(n * Math.PI / 6) * r0, f(73.4 - d), 54 + Math.sin(n * Math.PI / 6) * r0];
        s.quad([115, f(73.4 - d), 54], c(i), c(i + 1), c(i + 1), TEX.plain, color);
      }
    });
    both((f) => { // kirish ayvoni: ustunlar, soyabon, zinasimon yo'lak
      for (const x of [101, 129]) {
        prism(s, x, f(70), [[0, 2.4], [1.5, 2.4], [1.6, 1.6], [19, 1.4], [19.1, 2.3], [20.5, 2.3]], 10, TRIM);
        shade(x, f(70), 4);
      }
      box(115, f(73), 20.5, 36, 11, 2, TRIM);
      under(97, f(73) - 5.5, 36, 11, 20.45);
      box(115, f(73), 22.5, 33, 9, 1.2, rgb('#cfc4ad'));
      glow(115, f(72), 17, 0.5);
      for (const x of [98.5, 131.5]) { // eshik yonidagi fonuslar
        box(x, f(76.8), 12, 1.6, 1.4, 3, LAMP);
        box(x, f(76.8), 15, 2.2, 2, 0.6, DARK);
      }
    });

    // --- Zal: ayvoncha, qandillar, suratlar ---
    for (const [x, edge] of [[92.5, 97], [137.5, 133]]) {
      box(x, h / 2, 21, 9, 136, 1.6, TRIM);
      under(x - 4.5, h / 2 - 68, 9, 136, 20.95);
      box(edge, h / 2, 26.6, 0.8, 136, 0.8, WOOD);
      for (let y = 84; y < 218; y += 3) box(edge, y, 22.6, 0.5, 0.5, 4, TRIM);
    }
    for (const y of [112, h / 2, h - 112]) {
      box(115, y, 35, 0.4, 0.4, 7, GOLD);
      prism(s, 115, y, [[32, 0.4], [33, 1.2], [34, 0.6], [35, 3.6], [35.6, 3.6], [35.7, 0.5]], 10, GOLD);
      for (let i = 0; i < 8; i++) box(115 + Math.cos(i * 0.785) * 3.3, y + Math.sin(i * 0.785) * 3.3, 35.6, 0.6, 0.6, 1.8, LAMP);
      glow(115, y, 26, 0.3, 0.28);
    }
    const picture = (x, y, n, tex, pw = 9, z = 11, tall = 8) => { // n: devor normali
      const ex = -n[1] * pw / 2, ey = n[0] * pw / 2;
      const q = (k, out, t, color, t2) => s.quad([x - ex * k + n[0] * out, y - ey * k + n[1] * out, z - t], [x + ex * k + n[0] * out, y + ey * k + n[1] * out, z - t],
        [x + ex * k + n[0] * out, y + ey * k + n[1] * out, z + tall + t], [x - ex * k + n[0] * out, y - ey * k + n[1] * out, z + tall + t], t2, color, 1);
      q(1.14, 0.12, 0.7, GOLD, TEX.plain);
      q(1, 0.22, 0, WHITE, tex);
    };
    both((f) => {
      picture(88, f(127), [1, 0], TEX.art, 13, 9, 10);
      picture(142, f(127), [-1, 0], TEX.art2, 13, 9, 10);
      picture(84, f(118), [-1, 0], TEX.art2);
      picture(146, f(118), [1, 0], TEX.art);
      for (const x of [94, 136]) picture(x, f(82), [0, f(1) === 1 ? 1 : -1], x === 94 ? TEX.art : TEX.art2, 7, 9, 9);
    });
    for (const y of [h / 2 - 14, h / 2 + 14]) picture(40, y, [1, 0], TEX.art2, 7, 9, 8);
    for (const r of rooms) if (r[4] !== 'zal') { // shift chirog'i
      const x = r[0] + r[2] / 2, y = r[1] + r[3] / 2;
      if (r[4] === 'garaj') for (const k of [-10, 10]) box(x, y + k, 21, 18, 1.6, 0.8, WHITE);
      else prism(s, x, y, [[18.5, 3.4], [20.5, 2], [21.9, 0.8]], 10, LAMP);
      glow(x, y, 17, 0.26, 0.26);
    }

    // --- Mebel, daraxt, mashina ---
    for (const b of blocks) {
      const x = b.x + b.w / 2, y = b.y + b.h / 2, up = y < h / 2 ? 1 : -1;
      if ('fTCcoBQpy'.includes(b.kind)) shade(x, y, Math.max(b.w, b.h) * 0.72, 0.45, 0.3);
      if (b.kind === 'g') {
        sides(s, b, 15, 1, [TEX.hedge], rgb('#93b583'));
      } else if (b.kind === 'p') {
        prism(s, x, y, [[0, 3], [2.4, 3], [2.5, 2.2], [19, 1.9], [19.1, 2.8], [21, 2.8]], 12, TRIM);
        prism(s, x, y, [[22.6, 1.9], [39, 1.7], [39.1, 2.6], [42, 2.6]], 10, TRIM);
      } else if (b.kind === 'Q') { // haykal: g'olib, qo'lida kubok
        box(x, y, 0, 9, 9, 2, STONE);
        box(x, y, 2, 7.4, 7.4, 6, STONE, TEX.wall);
        box(x, y, 8, 8.4, 8.4, 1, STONE);
        for (const k of [-1, 1]) box(x + k * 1.1, y, 9, 1.7, 2, 5, BRONZE);
        prism(s, x, y, [[14, 2], [19, 2.8], [20.4, 1]], 8, BRONZE);
        prism(s, x, y, [[20.4, 1], [21.4, 1.7], [23, 1.6], [24, 0.6]], 8, BRONZE);
        box(x - 2.8, y, 14.5, 1.2, 1.4, 5, BRONZE);
        box(x + 2.8, y, 18, 1.2, 1.4, 7, BRONZE);
        prism(s, x + 2.8, y, [[25, 0.7], [26, 0.6], [28.6, 1.9]], 8, GOLD);
      } else if (b.kind === 'B') { // kitob javoni; oshxona va garajda ham
        sides(s, b, 18, 1, [TEX.books], WHITE);
        box(x, y, 18, b.w + 0.8, b.h + 0.8, 0.8, WOOD);
      } else if (b.kind === 'f') {
        const color = SOFAS[b.id % SOFAS.length];
        box(x, y, 0.8, b.w, b.h, 3, color.map((c) => c * 0.8));
        box(x, y - up * (b.h / 2 - 0.9), 3.8, b.w, 1.8, 3.6, color);
        for (const k of [-1, 1]) {
          box(x + k * (b.w / 2 - 0.9), y, 3.8, 1.8, b.h, 1.8, color);
          box(x + k * b.w * 0.22, y + up * 0.7, 3.8, b.w * 0.41, b.h - 2.4, 1, color.map((c) => c * 1.12));
        }
        box(x - b.w * 0.3, y, 4.8, 2.6, 1.4, 2.4, GOLD);
      } else if (b.kind === 'T') {
        box(x, y, 5.4, b.w, b.h, 0.9, WOOD2, TEX.parquet);
        for (const i of [-1, 1]) for (const j of [-1, 1]) box(x + i * (b.w / 2 - 0.9), y + j * (b.h / 2 - 0.9), 0, 1, 1, 5.4, WOOD);
        prism(s, x, y, [[6.3, 0.8], [7.4, 1.3], [8.3, 0.7]], 8, rgb('#5f86b8'));
        prism(s, x + 0.2, y, [[8.3, 0.6], [9, 1.4], [9.8, 0.8]], 7, rgb('#d8688a'));
      } else if (b.kind === 'C') {
        box(x, y, 0, b.w, b.h, 6.6, TRIM, TEX.panel);
        box(x, y, 6.6, b.w + 0.6, b.h + 0.6, 0.6, rgb('#5a6472'));
        prism(s, x - 6, y, [[7.2, 1.5], [9.2, 1.5]], 9, rgb('#c0563f'));
        box(x + 5, y, 7.25, 5, 3, 0.1, DARK);
      } else if (b.kind === 'c') car(s, b);
      else if (b.kind === 'o') {
        const water = rgb('#5fb4dc');
        prism(s, x, y, [[0, 10], [4, 10], [4.1, 10.6], [5, 10.6], [5.05, 8.8], [3.6, 8.8]], 18, STONE);
        prism(s, x, y, [[3.6, 8.8], [3.7, 0.1]], 18, water);
        prism(s, x, y, [[3.6, 1.6], [6.4, 1], [7, 3.8], [7.6, 3.8], [7.5, 0.1]], 12, STONE);
        prism(s, x, y, [[7.5, 0.8], [9.4, 0.3]], 8, rgb('#c9ecfb'));
        for (let i = 0; i < 8; i++) { // sachragan suv
          const c = Math.cos(i * 0.785), k = Math.sin(i * 0.785);
          for (const [d, z] of [[2.2, 8.6], [3.8, 7.6], [4.9, 5.6]]) box(x + c * d, y + k * d, z, 0.5, 0.5, 0.9, rgb('#c9ecfb'));
        }
      } else if (b.kind === 'y') {
        tree(s, x, y, b.id);
      }
    }
    both((f) => { // hovli chiroqlari (to'siq emas, ingichka)
      for (const [x, y] of [[96, 34], [134, 34], [34, 70], [196, 70], [28, 119], [84, 22], [146, 22]]) {
        prism(s, x, f(y), [[0, 0.9], [1.4, 0.4], [16, 0.3]], 6, DARK);
        prism(s, x, f(y), [[16, 0.8], [18.4, 1.3], [19.4, 0.2]], 6, LAMP);
        glow(x, f(y), 13, 0.42);
      }
      for (const [x, y] of [[60, 73], [170, 73], [78, 73], [152, 73]]) for (let i = -2; i <= 2; i++) { // gulzor
        box(x + i * 2.6, f(y + (i % 2)), 0, 2.2, 2.2, 1.6, rgb('#5d8a4c'));
        box(x + i * 2.6, f(y + (i % 2)), 1.6, 1.2, 1.2, 0.9, [rgb('#ffd45e'), rgb('#f07b6a'), WHITE][(i + 2) % 3]);
      }
    });
    // --- Devor ortidagi daraxtlar ---
    for (let i = 0; i < 15; i++) {
      const y = i * 21 + 4;
      tree(s, -13 - (i * 7 % 9), y, i, 1.5);
      tree(s, w + 13 + (i * 5 % 9), y + 8, i + 3, 1.5);
      if (i < 12) {
        tree(s, i * 21, -13 - (i * 5 % 8), i + 5, 1.5);
        tree(s, i * 21 + 6, h + 13 + (i * 7 % 8), i + 8, 1.5);
      }
    }
  },
};

function tree(s, x, y, id, k = 1) {
  s.flat(x, y, 0.09, 11 * k, TEX.shadow, DARK, 0.42);
  prism(s, x, y, [[0, 1.9 * k], [3, 1.3 * k], [17 * k, 1 * k]], 8, rgb('#6b4b33'), TEX.bark);
  const color = [LEAF, rgb('#a7b862'), rgb('#7fa96c')][id % 3];
  for (const [dx, dy, z, r] of [[0, 0, 22, 9], [5, 2, 19, 6], [-4, 4, 20, 6.5], [-2, -5, 18.5, 6], [1, 1, 28, 6]]) {
    prism(s, x + dx * k, y + dy * k, [[-1, 0.1], [-0.72, 0.7], [0, 1], [0.72, 0.7], [1, 0.1]].map(([a, b]) => [(z + a * r * 0.8) * k, r * b * k]), 8, color, TEX.leaf, 0.62);
  }
}

function car(s, b) {
  const long = b.h > b.w, at = { x: b.x + b.w / 2, y: b.y + b.h / 2, yaw: long ? 0 : Math.PI / 2 };
  const [wide, len] = long ? [b.w, b.h] : [b.h, b.w], color = CARS[b.id % CARS.length];
  s.box(at, [0, 0, 1.6], [wide - 1, len, 3], color);
  s.box(at, [0, 0, 1.8], [wide - 0.6, len + 0.4, 0.8], DARK);
  s.box(at, [0, -len * 0.05, 4.6], [wide - 2, len * 0.52, 2.8], GLASS);
  s.box(at, [0, -len * 0.05, 7.4], [wide - 2.4, len * 0.46, 0.7], color);
  for (const k of [-1, 1]) {
    for (const j of [-1, 0.1, 1]) s.box(at, [k * (wide / 2 - 1.1), -len * 0.05 + j * len * 0.25, 4.6], [0.5, 0.8, 2.8], color);
    s.box(at, [k * wide * 0.3, len / 2, 3], [2, 0.5, 1], LAMP);
    s.box(at, [k * wide * 0.3, -len / 2, 3], [2, 0.5, 1], rgb('#c23b3b'));
    for (const j of [-1, 1]) s.box(at, [k * (wide / 2 - 0.9), j * len * 0.31, 0], [1.8, 4, 3.6], TYRE);
  }
}
