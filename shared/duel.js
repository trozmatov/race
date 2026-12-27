// "Bo'yoq jangi" qoidalari. Onlayn o'yinda serverda, robot bilan o'ynaganda brauzerda ishlaydi.
import { makeRandom } from './track.js';

export const ARENA = { w: 100, h: 130 };
export const BODY = 4.2; // o'yinchi radiusi
export const BALL = 1.7; // bo'yoq shari radiusi
export const RUN_SPEED = 32; // birlik/s
export const BALL_SPEED = 120;
export const COOLDOWN = 0.32; // otishlar orasi, soniya
export const AMMO = 4;
export const RELOAD = 1.15; // bitta shar shuncha soniyada to'ladi
export const SAFE_TIME = 1.8; // tekkandan keyin daxlsizlik
export const HITS_TO_WIN = 5;
export const DUEL_TIME = 75; // soniya; teng bo'lsa, birinchi tekkizgan yutadi
export const GOLDEN_TIME = 20;
export const CRATE_HP = 3;
const LEAD = 0.8; // nishon harakatini qanchalik oldindan hisoblaydi: yo'nalishni o'zgartirgan qutuladi
const STEP = 1 / 120;

export const SPAWN = [{ x: 50, y: 120 }, { x: 50, y: 10 }]; // 0: pastda, 1: tepada

// Yarim maydon [x, y, eni, bo'yi, qutimi]; ikkinchi yarmi 180 gradusga burilgani: ikkala tomonga teng.
const MAPS = [
  { half: [[20, 28, 22, 6], [62, 27, 9, 9, 1], [71, 27, 9, 9, 1], [8, 48, 16, 6]], middle: [[45.5, 60.5, 9, 9, 1]] },
  { half: [[38, 26, 24, 6], [12, 36, 9, 9, 1], [79, 36, 9, 9, 1], [22, 54, 6, 22], [45.5, 46, 9, 9, 1]], middle: [] },
  { half: [[14, 28, 9, 9, 1], [23, 28, 9, 9, 1], [68, 24, 9, 9, 1], [43, 38, 14, 5], [0, 62, 24, 6]], middle: [[45.5, 60.5, 9, 9, 1]] },
];

/** To'siqlar: [{ id, x, y, w, h, hp }]; hp Infinity = buzilmas devor */
export function buildArena(seed) {
  const map = MAPS[Math.floor(makeRandom(seed)() * MAPS.length)];
  const turned = map.half.map(([x, y, w, h, crate]) => [ARENA.w - x - w, ARENA.h - y - h, w, h, crate]);
  return [...map.half, ...turned, ...map.middle].map(([x, y, w, h, crate], id) => ({
    id, x, y, w, h, hp: crate ? CRATE_HP : Infinity,
  }));
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function touches(block, x, y, r) {
  if (block.hp <= 0) return false;
  const dx = x - clamp(x, block.x, block.x + block.w);
  const dy = y - clamp(y, block.y, block.y + block.h);
  return dx * dx + dy * dy < r * r;
}

/** Yurish: devor bo'ylab sirpanadi. (mx, my) uzunligi 0..1 */
export function move(p, mx, my, dt, blocks) {
  const len = Math.max(1, Math.hypot(mx, my));
  for (const [axis, m, max] of [['x', mx, ARENA.w], ['y', my, ARENA.h]]) {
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
export function aim(from, target) {
  let time = Math.hypot(target.x - from.x, target.y - from.y) / BALL_SPEED;
  let dx = 0, dy = -1;
  for (let i = 0; i < 3; i++) {
    const x = clamp(target.x + target.vx * time * LEAD, BODY, ARENA.w - BODY);
    const y = clamp(target.y + target.vy * time * LEAD, BODY, ARENA.h - BODY);
    dx = x - from.x;
    dy = y - from.y;
    time = Math.hypot(dx, dy) / BALL_SPEED;
  }
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len };
}

export const ballAt = (ball, t) => ({ x: ball.x + ball.dx * BALL_SPEED * (t - ball.t), y: ball.y + ball.dy * BALL_SPEED * (t - ball.t) });

/** Sharni t gacha suradi. Qaytadi: null | 'out' | tekkan to'siq */
export function flyBall(ball, t, blocks, onStep) {
  while (ball.at < t) {
    ball.at = Math.min(t, ball.at + STEP);
    const { x, y } = ballAt(ball, ball.at);
    if (x < BALL || y < BALL || x > ARENA.w - BALL || y > ARENA.h - BALL) return 'out';
    const block = blocks.find((b) => touches(b, x, y, BALL));
    if (block) return block;
    if (onStep?.(x, y, ball.at)) return 'body';
  }
  return null;
}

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
 * onEvent: shot | hit | crate | end
 */
export class Duel {
  constructor(seed, { onEvent, lag = 0 } = {}) {
    this.blocks = buildArena(seed);
    this.onEvent = onEvent ?? (() => {});
    this.lag = lag;
    this.balls = [];
    this.nextId = 1;
    this.over = false;
    this.winner = null; // 0 | 1 | null
    this.players = SPAWN.map(({ x, y }) => ({
      path: [{ t: 0, x, y }], hits: 0, magazine: new Magazine(), safeUntil: 0,
      stats: { shots: 0, landed: 0, walls: 0, crates: 0, moved: 0, taken: 0, behind: 0 },
    }));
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
    if (x < BODY - 0.1 || y < BODY - 0.1 || x > ARENA.w - BODY + 0.1 || y > ARENA.h - BODY + 0.1) return false;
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
    const ball = { id: this.nextId++, side, n: Number(n) || 0, x, y, dx: dx / len, dy: dy / len, t: at, at };
    this.balls.push(ball);
    p.stats.shots++;
    this.onEvent({ type: 'shot', ...ball });
    return true;
  }

  advance(now) {
    if (this.over) return;
    const t = now - this.lag;
    this.balls = this.balls.filter((ball) => {
      if (this.over) return false;
      const other = this.players[1 - ball.side];
      const end = flyBall(ball, t, this.blocks, (x, y, at) => {
        if (at < other.safeUntil) return false;
        const p = this.where(1 - ball.side, at);
        return Math.hypot(p.x - x, p.y - y) < BODY + BALL;
      });
      if (!end) return true;
      this.#land(ball, end);
      return false;
    });
    if (this.over) return;
    const [a, b] = this.players.map((p) => p.hits);
    if (t >= DUEL_TIME && (a !== b || t >= DUEL_TIME + GOLDEN_TIME)) this.#end(a === b ? null : a > b ? 0 : 1);
  }

  #land(ball, end) {
    const { x, y } = ballAt(ball, ball.at);
    const me = this.players[ball.side], other = this.players[1 - ball.side];
    if (end !== 'body') {
      me.stats.walls++;
      if (end.hp === Infinity || end === 'out') return;
      end.hp--;
      if (!end.hp) me.stats.crates++;
      return this.onEvent({ type: 'crate', id: ball.id, block: end.id, hp: end.hp });
    }
    me.hits++;
    me.stats.landed++;
    other.stats.taken++;
    other.stats.behind = Math.max(other.stats.behind, me.hits - other.hits);
    other.safeUntil = ball.at + SAFE_TIME;
    this.onEvent({ type: 'hit', id: ball.id, side: ball.side, hits: this.players.map((p) => p.hits), x, y, safe: other.safeUntil });
    if (me.hits >= HITS_TO_WIN || ball.at >= DUEL_TIME) this.#end(ball.side);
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
      ammo: this.players.map(({ magazine: m }) => ({ left: m.left, at: m.at, last: m.last })),
    };
  }
}
