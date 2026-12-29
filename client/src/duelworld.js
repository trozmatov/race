// Jang xaritalarining ko'rinishi: Omborxona, Tungi shahar, Qorli maydon (Qasr mansion.js da) va Tezkor jang maydoni.
import { Build, LAMP, neon } from './build.js';
import { QASR } from './mansion.js';
import { fir, snowman, snowRock, streetLamp } from './raceworld.js';
import { Geo, rgb } from './stage.js';
import { MAT } from './textures.js';

export const FENCE = 24, WALL = 19, CRATE = 14, HOUSE = 44, SNOW_WALL = 15, VAN = 14.5; // hammasi ko'zdan baland: ko'ringan raqibga shar yetadi
const TILE = 10, WHITE = [1, 1, 1];
const NEON = ['#39d5e8', '#ff5fa8', '#ffb04a'].map(neon);
const COLORS = Object.fromEntries(Object.entries({
  grey: '#c8d3e6', steel: '#8b93a3', dark: '#232936', wood: '#9a6a42', snow: '#eef4ff', trunk: '#5b3d27', glass: '#27385f', red: '#d8413f', white: '#f0f3f8', yellow: '#f2b632', tyre: '#161a26', roofA: '#6f7a92', ember: '#c9573f',
}).map(([k, v]) => [k, rgb(v)]));
const CONTAINERS = ['#c98d4a', '#5f9a86', '#a86f7f', '#7488b4'].map((c) => rgb(c)); // o'yinchilar rangidan xira
const VANS = ['#aab3c6', '#8fb0a4', '#c2a98a', '#8f9ec2'].map((c) => rgb(c));
const center = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, yaw: 0 });
const inHouse = ({ x, y, w, h }, px, py) => px > x + 1 && px < x + w - 1 && py > y + 1 && py < y + h - 1;
/** Uy ichidagi shift chirog'i: devorlar orasida yumshoq yorug'lik */
const houseLamp = (house, k = 0.85, top = WALL) => (x, y, z) => (z <= top + 0.1 && inHouse(house, x, y)
  ? 0.16 + k * 0.7 * Math.exp(-((x - house.x - house.w / 2) ** 2 / (house.w * house.w * 0.3) + (y - house.y - house.h / 2) ** 2 / (house.h * house.h * 0.22))) : 0);

function van(s, b) {
  const long = b.h > b.w, at = { ...center(b), yaw: long ? 0 : Math.PI / 2 }, { grey, glass, tyre, dark, red } = COLORS;
  const [wide, len] = long ? [b.w, b.h] : [b.h, b.w], paint = VANS[b.id % VANS.length];
  s.box(at, [0, 0, 1.4], [wide, len, VAN - 1.4], paint);
  s.box(at, [0, 0, 1.2], [wide + 0.3, len + 0.4, 1.3], dark);
  s.box(at, [0, len * 0.27, 8.2], [wide + 0.12, len * 0.3, 3.8], glass); // yon oynalar
  s.box(at, [0, len / 2 - 0.4, 8.2], [wide * 0.86, 1, 3.9], glass); // old oyna
  for (const k of [-1, 1]) s.box(at, [k * wide * 0.22, -len / 2 + 0.4, 8.6], [wide * 0.34, 1, 3], glass); // orqa oynalar
  s.box(at, [0, -len / 2, 1.8], [0.14, 0.3, VAN - 3], dark);
  s.box(at, [0, 0, 5.6], [wide + 0.16, len * 0.99, 0.5], grey);
  s.box(at, [0, len / 2, 3.4], [wide * 0.5, 0.4, 1.4], dark); // panjara
  for (const side of [-1, 1]) {
    s.box(at, [side * wide * 0.36, len / 2, 3.4], [1.5, 0.5, 1.3], LAMP);
    s.box(at, [side * wide * 0.42, -len / 2, 4.2], [0.8, 0.5, 2.2], red);
    for (const end of [-1, 1]) {
      const from = s.g.n;
      s.g.paint(tyre, MAT.cloth);
      s.g.lathe(0, 0, [[-0.8, 0.1], [-0.8, 1.7], [0.8, 1.7], [0.8, 1], [0.7, 0.1]], 18);
      turnWheel(s.g, from, at, side * (wide / 2 - 0.6), end * len * 0.3, 1.7);
    }
  }
}
/** Yotiq silindrni g'ildirak holatiga keltirib, mashina ostiga qo'yadi */
function turnWheel(g, from, at, ox, oy, oz) {
  const { data } = g, cos = Math.cos(at.yaw), sin = Math.sin(at.yaw);
  for (let i = from * 14; i < g.n * 14; i += 14) for (const j of [i, i + 3]) {
    const [a, b, c] = [data[j], data[j + 1], data[j + 2]], p = j === i ? 1 : 0;
    const lx = c + ox * p, ly = a + oy * p, lz = b + oz * p;
    data[j] = lx * cos + ly * sin + at.x * p;
    data[j + 1] = lx * sin - ly * cos + at.y * p;
    data[j + 2] = lz;
  }
}

function container(s, b) {
  const color = CONTAINERS[b.id % CONTAINERS.length], post = color.map((c) => c * 0.72), x1 = b.x + b.w, y1 = b.y + b.h;
  s.sides({ x: b.x + 0.35, y: b.y + 0.35, w: b.w - 0.7, h: b.h - 0.7 }, WALL - 0.3, MAT.metal, color, 1);
  for (const x of [b.x + 0.6, x1 - 0.6]) for (const y of [b.y + 0.6, y1 - 0.6]) s.box({ x, y }, [0, 0, 0], [1.2, 1.2, WALL], post);
  for (const z of [0, WALL - 1.2]) {
    for (const y of [b.y + 0.5, y1 - 0.5]) s.box({ x: b.x + b.w / 2, y }, [0, 0, z], [b.w, 1, 1.2], post);
    for (const x of [b.x + 0.5, x1 - 0.5]) s.box({ x, y: b.y + b.h / 2 }, [0, 0, z], [1, b.h, 1.2], post);
  }
  const long = b.h > b.w; // eshik tomoni: tik sterjenlar
  for (const end of [-1, 1]) for (const k of [-0.28, -0.1, 0.1, 0.28]) {
    const [x, y] = long ? [b.x + b.w / 2 + b.w * k, end > 0 ? y1 : b.y] : [end > 0 ? x1 : b.x, b.y + b.h / 2 + b.h * k];
    s.box({ x, y }, [0, 0, 1.4], [0.35, 0.35, WALL - 3], post);
  }
}

/** Oddiy devor: beton bloklar, tepasida va burchaklarida hoshiya */
function wall(s, b, height, color, tex = MAT.slab, cap = COLORS.steel) {
  s.sides(b, height - 0.8, tex, color, 2);
  s.box(center(b), [0, 0, height - 0.9], [b.w + 0.5, b.h + 0.5, 0.9], cap, MAT.concrete);
}

function roof(s, { house }, color, tex) {
  const { x, y, w, h } = house;
  s.box({ x: x + w / 2, y: y + h / 2 }, [0, 0, WALL], [w + 1.6, h + 1.6, 1], color, tex);
  for (let i = 0; i < 3; i++) { // shiftdagi uzun chiroqlar
    const at = { x: x + w / 2, y: y + h * (0.2 + i * 0.3) };
    s.box(at, [0, 0, WALL - 0.7], [Math.min(14, w * 0.5), 1.6, 0.6], COLORS.steel);
    s.box(at, [0, 0, WALL - 0.9], [Math.min(13, w * 0.46), 1.1, 0.3], LAMP);
  }
}

const strips = (s, x, y, w, h, color, tex = MAT.plain, z = 0.05) => s.quad([x, y + h, z], [x + w, y + h, z], [x + w, y, z], [x, y, z], tex, color);

const OMBOR = {
  mood: 'jangOmbor', floor: [MAT.concrete, rgb('#a4a3ae')], wall: rgb('#c9c4c4'),
  layers: ['concrete', 'slab', 'metal', 'crate', 'cracked'],
  lamp: ({ house }) => (house ? houseLamp(house) : null),
  ground(s, { w, h, house }) {
    const y = COLORS.yellow;
    for (const x of [w * 0.27, w * 0.53]) for (let q = 6; q < h - 6; q += 12) strips(s, x, q, 0.7, 7, y); // sariq yo'l chiziqlari
    for (const at of [22, h - 23]) strips(s, 8, at, w - 16, 0.7, y);
    if (house) roof(s, { house }, COLORS.roofA, MAT.metal);
  },
  fence(s, { w, h }) {
    fenceWalls(s, w, h, FENCE, 12, MAT.slab, rgb('#aeb0bd'));
    for (const [x0, y0, x1, y1] of edges(w, h)) { // ustunlar va tepa hoshiya
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / 25);
      for (let i = 0; i <= n; i++) s.box({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }, [0, 0, 0], [2, 2, FENCE + 0.8], COLORS.steel, MAT.concrete);
      s.box({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, [0, 0, FENCE], [Math.abs(x1 - x0) + 1.4, Math.abs(y1 - y0) + 1.4, 1], COLORS.steel, MAT.concrete);
    }
    for (const x of [w * 0.2, w * 0.8]) for (const y of [-9, h + 9]) crane(s, x, y); // devor ortidagi kranlar
    for (let i = 0; i < 6; i++) for (const x of [-16, w + 16]) s.box({ x, y: h * (i + 0.5) / 6, yaw: 0 }, [0, 0, 0], [18, 34, 30 + (i * 7) % 3 * 6], CONTAINERS[(i + (x > 0 ? 1 : 0)) % 4], MAT.metal);
  },
};
function crane(s, x, y) {
  const c = COLORS.yellow;
  for (const k of [-1, 1]) s.box({ x: x + k * 1.6, y }, [0, 0, 0], [0.7, 0.7, 62], c);
  for (let z = 4; z < 60; z += 7) s.box({ x, y }, [0, 0, z], [3.6, 0.5, 0.5], c);
  s.box({ x: x + 14, y }, [0, 0, 60], [52, 2, 2], c);
  s.box({ x: x - 9, y }, [0, 0, 55], [5, 3.4, 5], COLORS.dark);
  s.box({ x: x + 34, y }, [0, 0, 38], [0.2, 0.2, 22], COLORS.dark);
}
const edges = (w, h) => [[0, -0.9, w, -0.9], [0, h + 0.9, w, h + 0.9], [-0.9, 0, -0.9, h], [w + 0.9, 0, w + 0.9, h]];
function fenceWalls(s, w, h, tall, step, tex, color) {
  for (let z = 0; z < tall; z += step) {
    for (let x = 0; x < w; x += TILE) {
      s.quad([x, 0, z], [x + TILE, 0, z], [x + TILE, 0, z + step], [x, 0, z + step], tex, color);
      s.quad([x + TILE, h, z], [x, h, z], [x, h, z + step], [x + TILE, h, z + step], tex, color);
    }
    for (let y = 0; y < h; y += TILE) {
      const e = Math.min(h, y + TILE);
      s.quad([0, e, z], [0, y, z], [0, y, z + step], [0, e, z + step], tex, color);
      s.quad([w, y, z], [w, e, z], [w, e, z + step], [w, y, z + step], tex, color);
    }
  }
}

const POSTS = [[57, 28], [93, 28], [15, 40], [138, 52], [54, 82], [96, 70], [14, 78], [75, 90]];
const cityLamps = ({ h, k }) => POSTS.flatMap(([x, y]) => [[x * k, y * k], [x * k, h - y * k]]);
const LOOKS = {
  qasr: {
    ...QASR,
    layers: ['grass', 'cobble', 'concrete', 'parquet', 'marble', 'slab', 'brick', 'facade', 'panel', 'paper', 'rug', 'art', 'art2', 'books', 'slate', 'hedge', 'needles', 'bark', 'leaves', 'crate', 'cracked'],
    fence(s, { w, h }) {
      const [tall, step, tex, color] = QASR.fence;
      for (const [x0, y0, x1, y1] of edges(w, h)) s.box({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, [0, 0, 0], [Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1, tall - 0.6], rgb('#2c3f2a'), MAT.needles);
      fenceWalls(s, w, h, tall, step, tex, color);
    },
  },
  ombor: OMBOR,
  shahar: {
    mood: 'jangShahar', floor: [MAT.asphalt, rgb('#4c5168')], wall: rgb('#9aa3c2'),
    layers: ['asphalt', 'concrete', 'slab', 'windows', 'brick', 'crate', 'cracked', 'metal'],
    lamp(arena) {
      const posts = cityLamps(arena), house = houseLamp(arena.house, 0.8);
      return (x, y, z) => {
        const indoor = house(x, y, z);
        if (indoor) return indoor;
        let sum = 0;
        for (const [px, py] of posts) { const q = (x - px) ** 2 + (y - py) ** 2; if (q < 3000) sum += Math.exp(-q / 420); }
        return z < 0.2 ? Math.min(5, sum * 5.5) : Math.min(1.1, sum * 1.2) * Math.max(0.12, 1 - z / 34); // asfalt qoramtir: chiroq ostidagi yorug' doira aniq ko'rinsin
      };
    },
    ground(s, arena) {
      const { w, h, k, house } = arena, line = (x, y, lw, lh) => strips(s, x, y, lw, lh, COLORS.white, MAT.asphalt);
      for (let y = 4; y < h; y += 14) line(w / 2 - 0.6, y, 1.2, 7);
      for (const y of [80 * k, h - 80 * k - 6]) for (let x = 60 * k; x < 92 * k; x += 5) line(x, y, 2.6, 6); // piyodalar yo'lagi
      const lamp = streetLamp();
      for (const [i, [x, y]] of cityLamps(arena).entries()) {
        const near = arena.blocks.some((b) => x > b.x - 3 && x < b.x + b.w + 3 && y > b.y - 3 && y < b.y + b.h + 3);
        if (!near && Math.abs(x - w / 2) > 12) s.add(lamp, { x, y, yaw: i * 1.57, k: 1.5 });
      }
      roof(s, { house }, rgb('#4a5478'), MAT.metal);
      for (const [x, y, len] of [[house.x + house.w / 2, house.y - 0.9, house.w], [house.x + house.w / 2, house.y + house.h + 0.9, house.w]]) s.box({ x, y }, [0, 0, WALL + 0.1], [len, 0.5, 0.8], NEON[1]);
    },
    fence(s, { w, h }) {
      fenceWalls(s, w, h, 38, 19, MAT.windows, rgb('#8f97bb'));
      for (const [x0, y0, x1, y1] of edges(w, h)) {
        s.box({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, [0, 0, 38], [Math.abs(x1 - x0) + 2, Math.abs(y1 - y0) + 2, 1.4], COLORS.steel, MAT.concrete);
      }
      for (let i = 0; i < 26; i++) { // orqa fonda osmono'par uylar
        const a = i * 2.4, r = Math.hypot(w, h) / 2 + 40 + (i * 37) % 60, tall = 70 + (i * 53) % 90, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, size = 26 + i % 3 * 8;
        s.sides({ x: x - size / 2, y: y - size / 2, w: size, h: size }, tall, MAT.windows, rgb('#7d86b0'), 1, 60);
        if (i % 3 === 0) s.box({ x, y }, [0, 0, tall], [size * 0.8, size * 0.8, 3], NEON[i % NEON.length]);
      }
    },
  },
  qor: {
    mood: 'jangQor', floor: [MAT.snow, rgb('#d3def2')], wall: rgb('#e6eefc'),
    layers: ['snow', 'ice', 'log', 'wood', 'bark', 'needles', 'concrete', 'cloth', 'crate', 'cracked'],
    lamp: ({ house }) => houseLamp(house, 0.9),
    ground(s, { w, h, house }) {
      const R = 32, cx = w / 2, cy = h / 2, ring = (r0, r1, z, tex, color) => {
        for (let i = 0; i < 40; i++) {
          const at = (j, r) => { const a = j / 40 * Math.PI * 2, q = r * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7)); return [cx + Math.cos(a) * q * 1.12, cy + Math.sin(a) * q, z]; };
          s.quad(at(i, r0), at(i, r1), at(i + 1, r1), at(i + 1, r0), tex, color);
        }
      };
      ring(0.01, R, 0.06, MAT.ice, rgb('#b9dcff')); // muzlagan ko'l
      ring(R, R + 1.6, 0.1, MAT.snow, WHITE);
      roof(s, { house }, COLORS.wood, MAT.log);
      s.box({ x: house.x + house.w / 2, y: house.y + house.h / 2 }, [0, 0, WALL + 1], [house.w + 2.6, house.h + 2.6, 1.8], COLORS.snow, MAT.snow);
      const man = snowman();
      for (const [x, y] of [[w * 0.27, 12], [w * 0.73, h - 12]]) s.add(man, { x, y, yaw: x, k: 0.8 });
    },
    fence(s, { w, h }) {
      fenceWalls(s, w, h, 22, 11, MAT.ice, rgb('#cfe0f8'));
      const trees = [fir(true, 0), fir(true, 1)], stone = snowRock();
      for (const [x0, y0, x1, y1] of edges(w, h)) {
        const across = Math.abs(x1 - x0) > 1, len = across ? w : h, out = (x0 + y0) < 0 ? -1 : 1;
        s.box({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, [0, 0, 21.4], [Math.abs(x1 - x0) + 3, Math.abs(y1 - y0) + 3, 1.8], COLORS.snow, MAT.snow);
        for (let i = 0; i < len / 17; i++) {
          const p = i * 17 + (i * 5) % 7, q = 12 + (i * 11) % 18, x = across ? p : (out < 0 ? -q : w + q), y = across ? (out < 0 ? -q : h + q) : p;
          s.add(i % 6 === 5 ? stone : trees[i % 2], { x, y, yaw: i, k: 1.9 + (i % 3) * 0.3 });
        }
      }
    },
  },
};
export const lookOf = (arena) => LOOKS[arena.look] ?? LOOKS.ombor;

let firGeo = null;
/** Qimirlamaydigan hamma narsa: yer, devor, uylar. Qaytadi: Geo */
export function buildDuel(arena, lamp) {
  const look = lookOf(arena), s = new Build(120000), { w, h } = arena;
  for (let x = 0; x < w; x += TILE) for (let y = 0; y < h; y += TILE) { const e = Math.min(h, y + TILE); s.quad([x, e, 0], [x + TILE, e, 0], [x + TILE, y, 0], [x, y, 0], ...look.floor); }
  for (const [x0, y0, x1, y1] of [[-300, -300, w + 300, 0], [-300, h, w + 300, h + 300], [-300, 0, 0, h], [w, 0, w + 300, h]]) s.quad([x0, y1, -0.05], [x1, y1, -0.05], [x1, y0, -0.05], [x0, y0, -0.05], ...look.floor);
  look.fence(s, arena);
  look.ground?.(s, arena);
  if (look.build) look.build(s, arena);
  else for (const b of arena.blocks) {
    if (b.hp !== Infinity || b.kind === 'G') continue;
    if (b.kind === 'v') van(s, b);
    else if (b.kind === 't') s.add(firGeo ??= fir(true, 0.6), { x: b.x + b.w / 2, y: b.y + b.h / 2, yaw: b.id * 0.7, k: 0.86 });
    else if (b.kind === 'k') container(s, b);
    else if (b.kind === 'l') wall(s, b, WALL, rgb('#b98a5e'), MAT.log, COLORS.snow);
    else if (b.kind === 's') wall(s, b, SNOW_WALL, look.wall, MAT.snow, COLORS.snow);
    else if (b.kind === 'b') {
      s.sides(b, HOUSE, MAT.windows, rgb('#8d95bb'), 2);
      s.box(center(b), [0, 0, 0], [b.w + 0.3, b.h + 0.3, 13], rgb('#3b4260'), MAT.concrete); // birinchi qavat
      for (const end of [-1, 1]) for (let i = 0; i < 3; i++) s.box(center(b), [(i - 1) * b.w * 0.31, end * (b.h / 2 + 0.15), 2.6], [b.w * 0.25, 0.4, 8], i === 1 ? COLORS.glass : LAMP);
      s.box(center(b), [0, 0, 13], [b.w + 1.4, b.h + 1.4, 1], NEON[b.id % NEON.length]);
      s.box(center(b), [0, 0, HOUSE], [b.w + 1, b.h + 1, 1.6], COLORS.steel, MAT.concrete);
    } else wall(s, b, WALL, look.wall);
  }
  return s.finish(lamp);
}

/** Yog'och quti (sinadigan); hurt: yorilgan holati */
export function crateGeo(hurt) {
  const s = new Build(400), R = 4.5;
  s.box({ x: 0, y: 0 }, [0, 0, 0], [R * 2, R * 2, CRATE], WHITE, hurt ? MAT.cracked : MAT.crate);
  for (const x of [-1, 1]) for (const y of [-1, 1]) s.box({ x: x * (R - 0.35), y: y * (R - 0.35) }, [0, 0, 0], [0.9, 0.9, CRATE + 0.1], rgb('#8a5a2c'));
  return s.g;
}

/** Bonuslar: taglik, qalqon va uchta shar */
export function bonusGeos() {
  const base = new Geo(3000), shield = new Geo(3000), triple = new Geo(6000);
  base.paint(COLORS.steel, MAT.metal);
  base.lathe(0, 0, [[0, 4], [0.9, 4], [1, 3.6], [1.2, 3.5], [1.21, 0.1]], 28);
  base.paint(WHITE, MAT.plain, { tint: 1, glow: 1.2 });
  base.lathe(0, 0, [[1.18, 3.3], [1.4, 3.3], [1.42, 2.7], [1.2, 2.7]], 28);
  const outline = [[0, 2.6], [1.1, 2.2], [2.1, 2.1], [2.05, 0], [1.4, -1.5], [0, -2.7], [-1.4, -1.5], [-2.05, 0], [-2.1, 2.1], [-1.1, 2.2]];
  shield.paint(rgb('#8fe3ff'), MAT.plain, { glow: 0.7 });
  shield.skin([[-0.35, 0.86], [-0.2, 1], [0.2, 1], [0.35, 0.86]].map(([y, k]) => outline.map(([x, z]) => [x * k, y, z * k])), { sharp: 0.9 });
  shield.paint(WHITE, MAT.plain, { glow: 1.2 });
  for (const y of [-0.42, 0.42]) shield.tube([0, y, 1.5, 0.2, 0, y, -1.5, 0.2], 2, 6);
  for (const y of [-0.42, 0.42]) shield.tube([-1.2, y, 0.5, 0.2, 1.2, y, 0.5, 0.2], 2, 6);
  triple.paint(rgb('#ffe14a'), MAT.plain, { glow: 0.7 });
  for (const [x, z] of [[-1.5, -0.8], [1.5, -0.8], [0, 1.6]]) triple.lathe(x, 0, [-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map((t) => [z + t * 1.35, Math.sqrt(Math.max(0.0003, 1 - t * t)) * 1.35]), 18);
  return { base, shield, triple };
}
