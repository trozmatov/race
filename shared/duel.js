// "Bo'yoq jangi" qoidalari. Onlayn o'yinda serverda, robot bilan o'ynaganda brauzerda ishlaydi.
import { makeRandom } from './track.js';

const ARENA = { w: 100, h: 130 };
export const BODY = 4.2; // o'yinchi radiusi: shar shunga tegadi
export const WALK = 3.2; // yurganda to'siqqa tegadigan radius: kichikroq, eshikdan bemalol o'tadi
export const BALL = 1.7; // bo'yoq shari radiusi
export const RUN_SPEED = 32; // birlik/s
export const BALL_SPEED = 120;
export const COOLDOWN = 0.32; // otishlar orasi, soniya
export const AMMO = 4;
export const RELOAD = 1.15; // bitta shar shuncha soniyada to'ladi
export const SAFE_TIME = 1.8; // tekkandan keyin daxlsizlik
export const HITS_TO_WIN = 5;
const DUEL_TIME = 75; // soniya; teng bo'lsa, birinchi tekkizgan yutadi
export const GOLDEN_TIME = 20;
export const CRATE_HP = 3;
const LEAD = 0.8; // nishon harakatini qanchalik oldindan hisoblaydi: yo'nalishni o'zgartirgan qutuladi
const STEP = 1 / 120;

// Markazdagi bonuslar (faqat katta xarita)
export const BONUS_FIRST = 8; // soniya: birinchisi
export const BONUS_GAP = 14; // olingandan keyin yangisi
export const BONUS_REACH = BODY + 4;
export const TRIPLE_SHOTS = 5; // uch tomonga otish shuncha otishga yetadi
export const TRIPLE_ANGLE = 0.15;
export const LIVES = 3; // katta xarita: shuncha marta tegsa yiqiladi va boshqa joydan boshlaydi
const REVIVE_SAFE = 3; // yiqilgandan keyingi daxlsizlik

// Sovg'a (katta xarita): qo'l soati. Tekkan o'yinchi olib qochadi va jami GIFT_TIME soniya saqlasa, yutadi.
// Joni tugasa, soat o'sha yerga tushadi; yig'ilgan vaqt saqlanadi.
export const GIFT_AT = 0; // soniya: soat olsa bo'ladigan payt (0: jang boshidan)
export const GIFT_TIME = 20;
export const GIFT_REACH = 11;
const GIFT_SIZE = 6; // taglik
const SHIELD_SAFE = 0.8; // qalqon singandan keyingi daxlsizlik

// To'siq: [x, y, eni, bo'yi, turi]. 1: sinadigan quti, 'k': konteyner, bo'sh: devor (katta xaritalarda yana bor).
const SMALL = {
  w: ARENA.w, h: ARENA.h, time: DUEL_TIME, hits: HITS_TO_WIN, safe: SAFE_TIME, range: Infinity, spawn: [{ x: 50, y: 120 }, { x: 50, y: 10 }], // 0: pastda, 1: tepada
  // Yarim maydon; ikkinchi yarmi 180 gradusga burilgani: ikkala tomonga teng.
  other: ([x, y, w, h, kind]) => [ARENA.w - x - w, ARENA.h - y - h, w, h, kind],
  maps: [
    { half: [[20, 28, 22, 6], [62, 27, 9, 9, 1], [71, 27, 9, 9, 1], [8, 48, 16, 6]], middle: [[45.5, 60.5, 9, 9, 1]] },
    { half: [[38, 26, 24, 6], [12, 36, 9, 9, 1], [79, 36, 9, 9, 1], [22, 54, 6, 22], [45.5, 46, 9, 9, 1]], middle: [] },
    { half: [[14, 28, 9, 9, 1], [23, 28, 9, 9, 1], [68, 24, 9, 9, 1], [43, 38, 14, 5], [0, 62, 24, 6]], middle: [[45.5, 60.5, 9, 9, 1]] },
  ],
};
// Pastak narsalar: yurib o'tib bo'lmaydi, lekin ustidan otsa bo'ladi (shar va ko'z balandroqda).
// 'w' deraza, 'f' divan, 'T' stol, 'C' oshxona stoli, 'c' yengil mashina, 'o' favvora ('G' soat tagligi)
const LOW = new Set(['w', 'f', 'T', 'C', 'c', 'o']);
const SAME_SIZE = new Set([1, 't', 'v']); // xarita kengayganda kattalashmaydi

/** Xaritani k marta kengaytiradi: yo'laklar kengayadi, quti, archa va furgon o'z o'lchamida qoladi. */
const grow = (k, map) => {
  const wide = ([x, y, w, h, kind]) => (SAME_SIZE.has(kind)
    ? [(x + w / 2) * k - w / 2, (y + h / 2) * k - h / 2, w, h, kind] : [x * k, y * k, w * k, h * k, kind]);
  const { x, y, w, h } = map.house;
  return { ...map, k, house: { x: x * k, y: y * k, w: w * k, h: h * k }, half: map.half.map(wide), middle: map.middle.map(wide) };
};
const WIDE = 4 / 3;

// Qasr: old hovli, ichiga har tomondan kirsa bo'ladigan katta uy (zal, xonalar, kutubxona, garaj), orqa hovli.
// Devorlar: 'H' tashqi, 'i' ichki, 'w' deraza. decor: 'd' tashqi eshik, 'e' ichki eshik (to'siq emas, faqat chiziladi).
const MANSION = {
  name: 'Qasr', icon: '🏰', look: 'qasr', w: 230, h: 300, house: { x: 36, y: 78, w: 158, h: 144 },
  spawn: [{ x: 115, y: 289 }, { x: 115, y: 11 }],
  back: [[115, 289], [14, 286], [216, 286], [115, 11], [14, 14], [216, 14]],
  bonus: { x: 115, y: 150 },
  rooms: [ // x, y, w, h, ko'rinishi, shift balandligi
    [88, 82, 54, 136, 'zal', 42], [40, 82, 44, 42, 'mehmonxona', 22], [40, 176, 44, 42, 'yotoqxona', 22],
    [146, 82, 44, 42, 'oshxona', 22], [146, 176, 44, 42, 'ovqatxona', 22], [40, 128, 44, 44, 'kutubxona', 22], [146, 128, 44, 44, 'garaj', 22],
  ],
  half: [
    [36, 78, 14, 4, 'H'], [50, 78, 20, 4, 'w'], [70, 78, 33, 4, 'H'], [127, 78, 33, 4, 'H'], [160, 78, 20, 4, 'w'], [180, 78, 14, 4, 'H'], // old devor
    [36, 82, 4, 13, 'H'], [36, 113, 4, 28, 'H'], [190, 82, 4, 14, 'H'], [190, 96, 4, 16, 'w'], [190, 112, 4, 24, 'H'], // yon devorlar
    [84, 82, 4, 11, 'i'], [84, 113, 4, 26, 'i'], [142, 82, 4, 11, 'i'], [142, 113, 4, 26, 'i'], // zal devorlari
    [40, 124, 12, 4, 'i'], [70, 124, 14, 4, 'i'], [146, 124, 14, 4, 'i'], [178, 124, 12, 4, 'i'], // xonalar orasi
    [94, 100, 5, 5, 'p'], [131, 100, 5, 5, 'p'], [94, 125, 5, 5, 'p'], [131, 125, 5, 5, 'p'], [110.5, 108, 9, 9, 'Q'], // ustunlar va haykal
    [52, 83, 16, 6, 'f'], [57, 100, 10, 7, 'T'], [73, 118, 10, 5, 'B'], [159, 83, 22, 5, 'C'], [161, 101, 14, 8, 'T'], [179, 118, 10, 5, 'B'],
    [40, 129, 11, 5, 'B'], [72, 129, 11, 5, 'B'], [181, 129, 8, 8, 1],
    [105, 42, 20, 20, 'o'], [52, 36, 26, 5, 'g'], [152, 36, 26, 5, 'g'], [0, 98, 14, 5, 'g'], // hovli
    [28, 52, 4, 4, 'y'], [72, 58, 4, 4, 'y'], [156, 60, 4, 4, 'y'], [194, 46, 4, 4, 'y'], [14, 126, 4, 4, 'y'], [40, 16, 4, 4, 'y'], [186, 14, 4, 4, 'y'],
    [215, 84, 12, 24, 'c'], [86, 66, 9, 9, 1], [12, 66, 9, 9, 1],
  ],
  middle: [
    [36, 141, 4, 18, 'w'], [40, 145, 10, 10, 'T'], [156, 144, 24, 12, 'c'], [0, 145, 14, 10, 'g'], [218, 145, 12, 10, 'g'],
  ],
  decor: [[103, 78, 24, 4, 'd'], [36, 95, 4, 18, 'd'], [84, 93, 4, 20, 'e'], [142, 93, 4, 20, 'e'], [52, 124, 18, 4, 'e'], [160, 124, 18, 4, 'e']],
  decorMiddle: [[190, 136, 4, 28, 'd'], [84, 139, 4, 22, 'e'], [142, 139, 4, 22, 'e']],
};

// Katta xaritalar: ikkinchi yarmi ko'zgudagi aksi. house: ichiga kirsa bo'ladigan bino.
// Turlari: 'b' ko'p qavatli uy, 'v' furgon, 's' qor devori, 't' archa, 'l' yog'och devor, 'g' butazor, 'y' daraxt, 'p' ustun, 'Q' haykal, 'B' javon.
const BIG = {
  w: 200, h: 288, time: 150, hits: 9, lives: LIVES, safe: 2, range: 110, big: true, spawn: [{ x: 100, y: 274 }, { x: 100, y: 14 }],
  back: [[100, 274], [14, 274], [186, 274], [100, 14], [14, 14], [186, 14]], // bo'yoq tekkan shulardan biriga qaytadi
  bonus: { x: 100, y: 144 },
  other: ([x, y, w, h, kind], tall) => [x, tall - y - h, w, h, kind],
  maps: [MANSION, ...[{
    name: 'Omborxona', icon: '📦', look: 'ombor', house: { x: 106, y: 72, w: 44, h: 72 },
    half: [
      [64, 35, 22, 5], [22, 14, 9, 9, 1], [112, 16, 5, 18], // boshlanish oldi
      [12, 40, 12, 28, 'k'], [36, 40, 12, 28, 'k'], [0, 80, 24, 10, 'k'], [36, 80, 12, 19, 'k'], // konteynerlar
      [62, 50, 9, 9, 1], [88, 58, 9, 9, 1], [64, 82, 22, 4], // maydoncha
      [118, 48, 18, 5], [106, 72, 4, 27], [110, 72, 11, 4], [138, 72, 12, 4], // bino: g'arbda, shimol va janubda eshik
    ],
    middle: [[12, 102, 14, 12, 'k'], [128, 103.5, 9, 9, 1]],
  }, {
    name: 'Tungi shahar', icon: '🌃', look: 'shahar', house: { x: 108, y: 80, w: 42, h: 56 },
    half: [
      [20, 26, 30, 24, 'b'], [100, 24, 30, 22, 'b'], [22, 66, 24, 26, 'b'], // uylar, orasida ko'chalar
      [66, 34, 18, 8, 'v'], [0, 58, 8, 16, 'v'], [60, 60, 8, 16, 'v'], [84, 52, 8, 16, 'v'], // furgonlar
      [56, 16, 9, 9, 1], [0, 84, 9, 9, 1], [99, 80, 9, 9, 1],
      [112, 62, 20, 6], [60, 88, 10, 5], [82, 88, 10, 5],
      [108, 80, 4, 20], [112, 80, 10, 4], [136, 80, 14, 4], // yopiq bozor
    ],
    middle: [[26, 104, 16, 8, 'v'], [128, 103.5, 9, 9, 1]],
  }, {
    name: 'Qorli maydon', icon: '❄️', look: 'qor', house: { x: 0, y: 76, w: 42, h: 64 },
    half: [
      [62, 32, 26, 6, 's'], [18, 44, 20, 6, 's'], [108, 46, 6, 20, 's'], [126, 70, 24, 6, 's'], // qor devorlari
      ...[[30, 22], [104, 24], [4, 56], [50, 58], [90, 56], [143, 38], [60, 84], [84, 84], [102, 78]].map(([x, y]) => [x, y, 7, 7, 't']),
      [70, 56, 9, 9, 1], [128, 20, 9, 9, 1], [128, 76, 9, 9, 1],
      [38, 76, 4, 24, 'l'], [0, 76, 12, 4, 'l'], [26, 76, 12, 4, 'l'], // yog'och uy
    ],
    middle: [[112, 101, 16, 14, 's'], [14, 103.5, 9, 9, 1]],
  }].map((map) => grow(WIDE, map))],
};
export const MODES = { boyoq: BIG, tezkor: SMALL }; // o'yin turi -> maydon
export const MAPS = BIG.maps.map(({ name, icon }) => ({ name, icon })); // tanlash uchun

/** map: nechanchi xarita (berilmasa, seed tanlaydi). Maydon: { w, h, time, hits: g'alaba uchun, safe: tekkandan keyin daxlsizlik, range: shar uchish masofasi, spawn, big, bonus, name, look, house, rooms, decor, blocks: [{ id, x, y, w, h, hp, kind, low }] }; hp Infinity = buzilmas */
export function buildArena(seed, mode = 'tezkor', map = Math.floor(makeRandom(seed)() * 1000)) {
  const { maps, other, ...arena } = MODES[mode];
  const { half, middle, decor = [], decorMiddle = [], ...place } = maps[map % maps.length];
  const all = { ...arena, ...place };
  const whole = (list, rest) => [...list, ...list.map((b) => other(b, all.h)), ...rest];
  const blocks = whole(half, middle).map(([x, y, w, h, kind], id) => ({
    id, x, y, w, h, kind, hp: kind === 1 ? CRATE_HP : Infinity, low: LOW.has(kind),
  }));
  const doors = whole(decor, decorMiddle);
  const gift = arena.big ? giftPlace({ ...all, blocks, decor: doors }, seed) : null; // eshikni to'smasin
  if (gift) blocks.push({ id: blocks.length, x: gift.x - GIFT_SIZE / 2, y: gift.y - GIFT_SIZE / 2, w: GIFT_SIZE, h: GIFT_SIZE, kind: 'G', hp: Infinity, low: true });
  return { ...all, blocks, gift, decor: doors };
}

/** Soat tagligining joyi: ikkala boshlanishdan teng uzoqlikdagi o'rta chiziqda, bonusdan chetroqda, ikki yonidan o'tsa bo'ladi. */
function giftPlace({ w, h, bonus, blocks, decor }, seed) {
  const y = h / 2, spots = [];
  for (let x = 14; x <= w - 14; x++) {
    if (Math.abs(x - bonus.x) > 28 && !decor.some(([dx, , dw]) => x > dx - 6 && x < dx + dw + 6 && dw < 10) && !blocks.some((b) => touches(b, x, y, GIFT_SIZE / 2 + WALK * 2 + 0.4))) spots.push({ x, y });
  }
  return spots[Math.floor(makeRandom(seed ^ 0x5bd1)() * spots.length)];
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function touches(block, x, y, r) {
  if (block.hp <= 0) return false;
  const dx = x - clamp(x, block.x, block.x + block.w);
  const dy = y - clamp(y, block.y, block.y + block.h);
  return dx * dx + dy * dy < r * r;
}

/** Yurish: devor bo'ylab sirpanadi. (mx, my) uzunligi 0..1 */
export function move(p, mx, my, dt, { w, h, blocks }) {
  const len = Math.max(1, Math.hypot(mx, my));
  for (const [axis, m, max] of [['x', mx, w], ['y', my, h]]) {
    const next = { ...p, [axis]: clamp(p[axis] + (m / len) * RUN_SPEED * dt, BODY, max - BODY) };
    if (!blocks.some((b) => touches(b, next.x, next.y, WALK))) p[axis] = next[axis];
  }
}

/** Shar yo'lidagi birinchi to'siq yoki null. Pastak narsalar to'smaydi. */
export function firstBlock(from, to, blocks) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const n = Math.ceil(dist);
  for (let i = 1; i <= n; i++) {
    const x = from.x + (to.x - from.x) * (i / n), y = from.y + (to.y - from.y) * (i / n);
    const hit = blocks.find((b) => !b.low && touches(b, x, y, BALL));
    if (hit) return hit;
  }
  return null;
}

/** Nishon chizig'i raqibga shuncha yaqin bo'lsa (radian), otish unga to'g'rilanadi. */
export const aimCone = (dist) => Math.min(0.3, Math.max(0.075, Math.atan((BODY + 2) / dist)));

/** Raqibga aniq yo'nalish: raqibning (x, y) o'rni va (vx, vy) tezligi bo'yicha birlik yo'nalish. */
export function aim(from, target, { w, h }) {
  let time = Math.hypot(target.x - from.x, target.y - from.y) / BALL_SPEED;
  let dx = 0, dy = -1;
  for (let i = 0; i < 3; i++) {
    const x = clamp(target.x + target.vx * time * LEAD, BODY, w - BODY);
    const y = clamp(target.y + target.vy * time * LEAD, BODY, h - BODY);
    dx = x - from.x;
    dy = y - from.y;
    time = Math.hypot(dx, dy) / BALL_SPEED;
  }
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len };
}

export const ballAt = (ball, t) => ({ x: ball.x + ball.dx * BALL_SPEED * (t - ball.t), y: ball.y + ball.dy * BALL_SPEED * (t - ball.t) });

/** Sharni t gacha suradi. Qaytadi: null | 'out' (chet devor) | 'floor' (kuchi tugadi) | tekkan to'siq */
export function flyBall(ball, t, { w, h, blocks, range = Infinity }, onStep) {
  while (ball.at < t) {
    ball.at = Math.min(t, ball.at + STEP);
    const { x, y } = ballAt(ball, ball.at);
    if (x < BALL || y < BALL || x > w - BALL || y > h - BALL) return 'out';
    if ((ball.at - ball.t) * BALL_SPEED > range) return 'floor';
    const block = blocks.find((b) => !b.low && touches(b, x, y, BALL));
    if (block) return block;
    if (onStep?.(x, y, ball.at)) return 'body';
  }
  return null;
}

/** Bitta otishdagi sharlar: [[k, { dx, dy }]]; fan: uch tomonga. */
export const spread = (dx, dy, fan) => (fan ? [0, -1, 1] : [0]).map((k) => {
  const cos = Math.cos(k * TRIPLE_ANGLE), sin = Math.sin(k * TRIPLE_ANGLE);
  return [k, { dx: dx * cos - dy * sin, dy: dx * sin + dy * cos }];
});

/** O'q zaxirasi: vaqt bilan to'ladi. */
export class Magazine {
  constructor() {
    this.left = AMMO;
    this.at = 0;
    this.last = -1;
  }

  count(t) {
    return Math.min(AMMO, this.left + Math.max(0, t - this.at) / RELOAD);
  }

  /** slack: tarmoq tebranishi uchun yengillik (server) */
  take(t, slack = 0) {
    const have = this.count(t);
    if (t - this.last < COOLDOWN - slack || have < 1 - slack) return false;
    this.left = Math.max(0, have - 1);
    this.at = this.last = t;
    return true;
  }
}

/**
 * Hakam. O'yinchilar o'z o'rnini va otishini xabar qiladi, tegishni faqat shu yer hal qiladi.
 * Holat lag soniya orqadan hisoblanadi: chap berganning xabari yo'lda bo'lsa ham hisobga olinadi.
 * onEvent: shot | hit | block (qalqon) | crate | bonus | gift (kim olyapti) | end
 */
export class Duel {
  constructor(seed, { mode, map, onEvent, lag = 0 } = {}) {
    this.arena = buildArena(seed, mode, map);
    this.kinds = seed % 2 ? ['shield', 'triple'] : ['triple', 'shield'];
    this.bonus = this.arena.bonus ? { kind: this.kinds[0], at: BONUS_FIRST } : null; // navbatdagi: qaysi va qachon
    this.gift = this.arena.gift ? { ...this.arena.gift, at: GIFT_AT, holder: null, since: 0, held: [0, 0] } : null;
    this.by = null; // 'gift': soat bilan yutildi
    this.onEvent = onEvent ?? (() => {});
    this.lag = lag;
    this.balls = [];
    this.nextId = 1;
    this.over = false;
    this.winner = null; // 0 | 1 | null
    this.players = this.arena.spawn.map(({ x, y }) => ({
      path: [{ t: 0, x, y }], hits: 0, magazine: new Magazine(), safeUntil: 0, back: 0, life: this.arena.lives ?? 1, shield: false, triple: 0,
      stats: { shots: 0, landed: 0, walls: 0, crates: 0, moved: 0, taken: 0, behind: 0, gift: 0 },
    }));
  }

  get blocks() {
    return this.arena.blocks;
  }

  where(side, t) {
    const { path } = this.players[side];
    let i = path.length - 1;
    while (i > 0 && path[i].t > t) i--;
    const a = path[i], b = path[i + 1];
    if (!b || t <= a.t) return a;
    const k = (t - a.t) / (b.t - a.t);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  /** O'yinchi o'rni. now: hakam vaqti. Imkonsiz sakrash yoki devor ichi rad etiladi. */
  report(side, { t, x, y }, now) {
    const { path, stats } = this.players[side];
    const last = path.at(-1);
    if (this.over || ![t, x, y].every(Number.isFinite) || t <= last.t || t > now + 0.15) return false;
    const dist = Math.hypot(x - last.x, y - last.y);
    if (dist > RUN_SPEED * (t - last.t) * 1.1 + 1) return false;
    if (x < BODY - 0.1 || y < BODY - 0.1 || x > this.arena.w - BODY + 0.1 || y > this.arena.h - BODY + 0.1) return false;
    if (this.blocks.some((b) => touches(b, x, y, WALK - 0.3))) return false;
    path.push({ t, x, y });
    if (path.length > 60) path.shift();
    stats.moved += dist;
    return true;
  }

  /** Otish. n: mijozdagi raqami (o'z sharini tanib olishi uchun). */
  fire(side, { t, dx, dy, n }, now) {
    if (this.over || ![t, dx, dy].every(Number.isFinite) || t < 0) return false;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return false;
    const p = this.players[side];
    const at = clamp(t, now - 0.3, now);
    if (!p.magazine.take(at, this.lag ? 0.12 : 0)) return false;
    const { x, y } = this.where(side, at);
    const fan = p.triple > 0;
    if (fan) p.triple--;
    p.stats.shots++;
    for (const [k, dir] of spread(dx / len, dy / len, fan)) {
      const ball = { id: this.nextId++, side, n: Number(n) || 0, k, x, y, ...dir, t: at, at };
      this.balls.push(ball);
      this.onEvent({ type: 'shot', ...ball, triple: p.triple });
    }
    return true;
  }

  advance(now) {
    if (this.over) return;
    const t = now - this.lag;
    this.balls = this.balls.filter((ball) => {
      if (this.over) return false;
      const other = this.players[1 - ball.side];
      const end = flyBall(ball, t, this.arena, (x, y, at) => {
        if (at < other.safeUntil) return false;
        const p = this.where(1 - ball.side, at);
        return Math.hypot(p.x - x, p.y - y) < BODY + BALL;
      });
      if (!end) return true;
      this.#land(ball, end);
      return false;
    });
    if (this.over) return;
    this.#give(t);
    this.#hold(t);
    if (this.over) return;
    const [a, b] = this.players.map((p) => p.hits);
    if (t >= this.arena.time && (a !== b || t >= this.arena.time + GOLDEN_TIME)) this.#end(a === b ? null : a > b ? 0 : 1);
  }

  /** Bonusni birinchi yetgan oladi; ikkalasi birga yetsa, yaqinrog'i. */
  #give(t) {
    const { bonus, arena } = this;
    if (!bonus || t < bonus.at) return;
    const far = [0, 1].map((i) => {
      const p = this.where(i, t);
      return Math.hypot(p.x - arena.bonus.x, p.y - arena.bonus.y);
    });
    const side = far[0] <= far[1] ? 0 : 1;
    if (far[side] > BONUS_REACH) return;
    if (bonus.kind === 'shield') this.players[side].shield = true;
    else this.players[side].triple = TRIPLE_SHOTS;
    this.bonus = { kind: this.kinds[this.kinds.indexOf(bonus.kind) ? 0 : 1], at: t + BONUS_GAP };
    this.onEvent({ type: 'bonus', side, kind: bonus.kind, next: this.bonus });
  }

  /** Soatga birinchi yetgan oladi. Jami GIFT_TIME soniya saqlasa, yutadi. */
  #hold(t) {
    const { gift } = this;
    if (!gift || t < gift.at) return;
    if (gift.holder === null) {
      const far = [0, 1].map((i) => {
        const p = this.where(i, t);
        return Math.hypot(p.x - gift.x, p.y - gift.y);
      });
      const side = far[0] === far[1] ? Math.round(gift.x) % 2 : Number(far[1] < far[0]); // teng bo'lsa, qur'a
      if (far[side] > GIFT_REACH) return;
      Object.assign(gift, { holder: side, since: t });
      this.#tellGift();
    }
    if (gift.held[gift.holder] + t - gift.since < GIFT_TIME) return;
    this.by = 'gift';
    this.players[gift.holder].stats.gift = 1;
    this.#end(gift.holder);
  }

  /** Joni tugagan egasi soatni turgan joyiga tushiradi; yig'gan soniyalari saqlanadi. */
  #drop(t, { x, y }) {
    const { gift } = this;
    gift.held[gift.holder] += Math.max(0, t - gift.since);
    Object.assign(gift, { holder: null, x, y });
    this.#tellGift();
  }

  #tellGift() {
    const { holder, since, held, x, y } = this.gift;
    this.onEvent({ type: 'gift', holder, since, held: [...held], x, y });
  }

  #land(ball, end) {
    const { x, y } = ballAt(ball, ball.at);
    const me = this.players[ball.side], other = this.players[1 - ball.side];
    if (end !== 'body') {
      if (end !== 'floor') me.stats.walls++;
      if (typeof end === 'string' || end.hp === Infinity) return;
      end.hp--;
      if (!end.hp) me.stats.crates++;
      return this.onEvent({ type: 'crate', id: ball.id, block: end.id, hp: end.hp });
    }
    if (other.shield) {
      other.shield = false;
      other.safeUntil = ball.at + SHIELD_SAFE;
      return this.onEvent({ type: 'block', id: ball.id, side: 1 - ball.side, safe: other.safeUntil });
    }
    me.hits++;
    me.stats.landed++;
    other.stats.taken++;
    other.stats.behind = Math.max(other.stats.behind, me.hits - other.hits);
    other.life--;
    const down = this.arena.lives && other.life <= 0;
    if (down) other.life = this.arena.lives;
    other.safeUntil = ball.at + (down ? REVIVE_SAFE : this.arena.safe);
    const last = me.hits >= this.arena.hits || ball.at >= this.arena.time;
    if (down && !last && this.gift?.holder === 1 - ball.side) this.#drop(ball.at, this.where(1 - ball.side, ball.at));
    const to = last || !down ? null : this.#sendBack(ball);
    this.onEvent({ type: 'hit', id: ball.id, side: ball.side, hits: this.players.map((p) => p.hits), x, y, safe: other.safeUntil, to, life: this.players.map((p) => p.life) });
    if (last) this.#end(ball.side);
  }

  /** Katta xaritada joni tugagan o'yinchi raqibdan eng uzoq joyga qaytadi. Eski joyidan kech kelgan xabarlarni report() rad etadi. */
  #sendBack(ball) {
    const { back } = this.arena;
    if (!back) return null;
    const foe = this.where(ball.side, ball.at), p = this.players[1 - ball.side];
    const far = ([x, y]) => Math.hypot(x - foe.x, y - foe.y);
    const [x, y] = back.reduce((a, b) => (far(b) > far(a) ? b : a));
    const t = Math.max(ball.at, p.path.at(-1).t);
    p.path = [{ t, x, y }];
    p.back++;
    return { t, x, y };
  }

  #end(winner) {
    this.over = true;
    this.winner = winner;
    this.balls = [];
    this.onEvent({ type: 'end', winner, by: this.by });
  }

  /** Qayta ulangan o'yinchi uchun. */
  snapshot() {
    return {
      hits: this.players.map((p) => p.hits), at: this.players.map((p) => p.path.at(-1)),
      blocks: this.blocks.filter((b) => b.hp !== Infinity).map((b) => [b.id, b.hp]), safe: this.players.map((p) => p.safeUntil),
      shield: this.players.map((p) => p.shield), triple: this.players.map((p) => p.triple), bonus: this.bonus, gift: this.gift, life: this.players.map((p) => p.life),
      ammo: this.players.map(({ magazine: m }) => ({ left: m.left, at: m.at, last: m.last })),
    };
  }
}
