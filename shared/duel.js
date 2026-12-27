// "Bo'yoq jangi" qoidalari. Onlayn o'yinda serverda, robot bilan o'ynaganda brauzerda ishlaydi.
import { makeRandom } from './track.js';

const ARENA = { w: 100, h: 130 };
export const BODY = 4.2; // o'yinchi radiusi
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
// Katta xaritalar: o'lchami bir xil, ikkinchi yarmi ko'zgudagi aksi. house: ichiga kirsa bo'ladigan bino.
// Turlari: 'b' ko'p qavatli uy, 'v' furgon, 's' qor devori, 't' archa, 'l' yog'och devor.
const BIG = {
  w: 150, h: 216, time: 120, hits: 7, safe: 2, range: 80, big: true, spawn: [{ x: 75, y: 204 }, { x: 75, y: 12 }],
  back: [[75, 204], [12, 204], [138, 204], [75, 12], [12, 12], [138, 12]], // bo'yoq tekkan shulardan biriga qaytadi
  bonus: { x: 75, y: 108 },
  other: ([x, y, w, h, kind]) => [x, 216 - y - h, w, h, kind],
  maps: [{
    name: 'Omborxona', look: 'ombor', house: { x: 106, y: 72, w: 44, h: 72 },
    half: [
      [64, 35, 22, 5], [22, 14, 9, 9, 1], [112, 16, 5, 18], // boshlanish oldi
      [12, 40, 12, 28, 'k'], [36, 40, 12, 28, 'k'], [0, 80, 24, 10, 'k'], [36, 80, 12, 19, 'k'], // konteynerlar
      [62, 50, 9, 9, 1], [88, 58, 9, 9, 1], [64, 82, 22, 4], // maydoncha
      [118, 48, 18, 5], [106, 72, 4, 27], [110, 72, 11, 4], [138, 72, 12, 4], // bino: g'arbda, shimol va janubda eshik
    ],
    middle: [[12, 102, 14, 12, 'k'], [128, 103.5, 9, 9, 1]],
  }, {
    name: 'Tungi shahar', look: 'shahar', house: { x: 108, y: 80, w: 42, h: 56 },
    half: [
      [20, 26, 30, 24, 'b'], [100, 24, 30, 22, 'b'], [22, 66, 24, 26, 'b'], // uylar, orasida ko'chalar
      [66, 34, 18, 8, 'v'], [0, 58, 8, 16, 'v'], [60, 60, 8, 16, 'v'], [84, 52, 8, 16, 'v'], // furgonlar
      [56, 16, 9, 9, 1], [0, 84, 9, 9, 1], [99, 80, 9, 9, 1],
      [112, 62, 20, 6], [60, 88, 10, 5], [82, 88, 10, 5],
      [108, 80, 4, 20], [112, 80, 10, 4], [136, 80, 14, 4], // yopiq bozor
    ],
    middle: [[26, 104, 16, 8, 'v'], [128, 103.5, 9, 9, 1]],
  }, {
    name: 'Qorli maydon', look: 'qor', house: { x: 0, y: 76, w: 42, h: 64 },
    half: [
      [62, 32, 26, 6, 's'], [18, 44, 20, 6, 's'], [108, 46, 6, 20, 's'], [126, 70, 24, 6, 's'], // qor devorlari
      ...[[30, 22], [104, 24], [4, 56], [50, 58], [90, 56], [143, 38], [60, 84], [84, 84], [102, 78]].map(([x, y]) => [x, y, 7, 7, 't']),
      [70, 56, 9, 9, 1], [128, 20, 9, 9, 1], [128, 76, 9, 9, 1],
      [38, 76, 4, 24, 'l'], [0, 76, 12, 4, 'l'], [26, 76, 12, 4, 'l'], // yog'och uy
    ],
    middle: [[112, 101, 16, 14, 's'], [14, 103.5, 9, 9, 1]],
  }],
};
export const MODES = { boyoq: BIG, tezkor: SMALL }; // o'yin turi -> maydon

/** map: nechanchi xarita (berilmasa, seed tanlaydi). Maydon: { w, h, time, hits: g'alaba uchun, safe: tekkandan keyin daxlsizlik, range: shar uchish masofasi, spawn, big, bonus, name, look, house, blocks: [{ id, x, y, w, h, hp, kind }] }; hp Infinity = buzilmas */
export function buildArena(seed, mode = 'tezkor', map = Math.floor(makeRandom(seed)() * 1000)) {
  const { maps, other, ...arena } = MODES[mode];
  const { half, middle, ...place } = maps[map % maps.length];
  const blocks = [...half, ...half.map(other), ...middle].map(([x, y, w, h, kind], id) => ({
    id, x, y, w, h, kind, hp: kind === 1 ? CRATE_HP : Infinity,
  }));
  return { ...arena, ...place, blocks };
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
    if (!blocks.some((b) => touches(b, next.x, next.y, BODY))) p[axis] = next[axis];
  }
}

/** Shar yo'lidagi birinchi to'siq yoki null. */
export function firstBlock(from, to, blocks) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const n = Math.ceil(dist);
  for (let i = 1; i <= n; i++) {
    const x = from.x + (to.x - from.x) * (i / n), y = from.y + (to.y - from.y) * (i / n);
    const hit = blocks.find((b) => touches(b, x, y, BALL));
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
    const block = blocks.find((b) => touches(b, x, y, BALL));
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
 * onEvent: shot | hit | block (qalqon) | crate | bonus | end
 */
export class Duel {
  constructor(seed, { mode, map, onEvent, lag = 0 } = {}) {
    this.arena = buildArena(seed, mode, map);
    this.kinds = seed % 2 ? ['shield', 'triple'] : ['triple', 'shield'];
    this.bonus = this.arena.bonus ? { kind: this.kinds[0], at: BONUS_FIRST } : null; // navbatdagi: qaysi va qachon
    this.onEvent = onEvent ?? (() => {});
    this.lag = lag;
    this.balls = [];
    this.nextId = 1;
    this.over = false;
    this.winner = null; // 0 | 1 | null
    this.players = this.arena.spawn.map(({ x, y }) => ({
      path: [{ t: 0, x, y }], hits: 0, magazine: new Magazine(), safeUntil: 0, back: 0, shield: false, triple: 0,
      stats: { shots: 0, landed: 0, walls: 0, crates: 0, moved: 0, taken: 0, behind: 0 },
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
    if (this.blocks.some((b) => touches(b, x, y, BODY - 0.3))) return false;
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
    other.safeUntil = ball.at + this.arena.safe;
    const last = me.hits >= this.arena.hits || ball.at >= this.arena.time;
    const to = last ? null : this.#sendBack(ball);
    this.onEvent({ type: 'hit', id: ball.id, side: ball.side, hits: this.players.map((p) => p.hits), x, y, safe: other.safeUntil, to });
    if (last) this.#end(ball.side);
  }

  /** Katta xaritada bo'yoq tekkan o'yinchi raqibdan eng uzoq joyga qaytadi. Eski joyidan kech kelgan xabarlarni report() rad etadi. */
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
    this.onEvent({ type: 'end', winner });
  }

  /** Qayta ulangan o'yinchi uchun. */
  snapshot() {
    return {
      hits: this.players.map((p) => p.hits), at: this.players.map((p) => p.path.at(-1)),
      blocks: this.blocks.filter((b) => b.hp !== Infinity).map((b) => [b.id, b.hp]), safe: this.players.map((p) => p.safeUntil),
      shield: this.players.map((p) => p.shield), triple: this.players.map((p) => p.triple), bonus: this.bonus,
      ammo: this.players.map(({ magazine: m }) => ({ left: m.left, at: m.at, last: m.last })),
    };
  }
}
