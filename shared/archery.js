// Kamon: ikki kamonchi ikki qal'a minorasida. Qoidalar, o'q uchishi va hakam. Balansni shu yerdan sozlang.
import { makeRandom } from './track.js';

export const DIST = 60; // kamonchilar orasi, birlik (odam bo'yi 16)
export const SLOT = 13; // devordagi ochiq joylar orasi
export const SLOTS = 3;
export const SILL = 7.5; // ochiq joydagi devor balandligi
export const MERLON = 12.6; // tishli devorning baland joyi
export const EYE = 12.4; // tik turganda ko'z (va o'q) balandligi
export const RISE = 0.2; // soniya: turish va o'tirish
export const DRAW = 0.85; // kamon shuncha soniyada to'la tortiladi
export const MIN_DRAW = 0.3; // undan erta qo'yib yuborilsa, o'q uchmaydi
export const TIRED = 2.6; // shuncha ushlab turilsa, qo'l titraydi
export const LINGER = 0.45; // otgandan keyin shuncha tik turadi
export const RUN = 0.45; // bir joydan ikkinchisiga o'tish
export const STUN = 1; // tekkandan keyin shuncha tura olmaydi
export const SPEED = [52, 100]; // o'q tezligi: chala .. to'la tortilgan
export const GRAVITY = 26;
export const WIND_TIME = 9; // shamol shuncha soniyada o'zgaradi
export const WIND_MAX = 14;
export const POINTS = 10; // shuncha ochko yig'gan yutadi
export const TIME = 90;
export const GOLDEN = 20;
export const BALLOON = 2.6; // shar radiusi
const BALLOON_AT = [12, 28, 44, 60, 76], BALLOON_TIME = 7;
const AIM_SIDE = 0.6, AIM_UP = 0.4;
const LIFT = GRAVITY * DIST / (2 * SPEED[1] ** 2); // to'la tortilgan o'q shamolsiz aynan nishon markaziga boradi

export const powerOf = (held) => Math.min(1, Math.max(0, held / DRAW));
/** O'yinchining o'ng tomoni dunyoda qaysi x tomonga: ikkalasi bir-biriga qarab turadi. */
export const rightOf = (side) => (side ? -1 : 1);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/** Shamol: dunyo x o'qi bo'ylab tezlanish. Boshida yo'q, keyin har WIND_TIME da yangi. */
export function windAt(seed, t) {
  const i = Math.floor(Math.max(0, t) / WIND_TIME);
  if (!i) return 0;
  const rnd = makeRandom(seed + i * 7919);
  return Math.round((rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.75) * WIND_MAX);
}

/** Maydon o'rtasidan uchib o'tadigan shar yoki null. */
export function balloonAt(seed, t) {
  const id = BALLOON_AT.findIndex((at) => t >= at && t < at + BALLOON_TIME);
  if (id < 0) return null;
  const k = (t - BALLOON_AT[id]) / BALLOON_TIME, way = (seed + id) % 2 ? 1 : -1;
  return { id, x: way * (k * 2 - 1) * 21, y: 0, z: 14.5 + Math.sin(k * 9) * 1.6 };
}

/** Kamonchining holati: qayerda va qancha turgan. Server ham, brauzer ham shuni ishlatadi. */
export class Stance {
  constructor() {
    this.runs = [{ t: -9, from: 1, to: 1 }];
    this.ups = []; // { a: tura boshladi, b: o'tira boshladi }
    this.ready = 0;
  }

  get slot() {
    return this.runs.at(-1).to;
  }

  get up() {
    return this.ups.at(-1)?.b === Infinity;
  }

  x(t) {
    const run = this.runs.findLast((r) => r.t <= t) ?? this.runs[0];
    const k = clamp((t - run.t) / RUN, 0, 1);
    return (run.from + (run.to - run.from) * k - (SLOTS - 1) / 2) * SLOT;
  }

  /** 0: devor ortida .. 1: tik turibdi */
  stand(t) {
    const s = this.ups.findLast((u) => u.a <= t);
    if (!s) return 0;
    return clamp((t - s.a) / RISE, 0, 1) * (1 - clamp((t - s.b) / RISE, 0, 1));
  }

  held(t) {
    return this.up ? t - this.ups.at(-1).a : 0;
  }

  /** slack: tarmoq kechikishi uchun hakamning yon berishi */
  rise(t, slack = 0) {
    if (this.up || t < this.ready - slack) return false;
    this.ups.push({ a: t, b: Infinity });
    if (this.ups.length > 5) this.ups.shift();
    return true;
  }

  duck(t, wait = 0) {
    if (!this.up) return false;
    this.ups.at(-1).b = t + wait;
    this.ready = Math.max(this.ready, t + wait + RISE);
    return true;
  }

  /** way: dunyo bo'yicha -1 | 1 */
  run(way, t, slack = 0) {
    const from = this.slot, to = from + Math.sign(way);
    if (this.up || t < this.ready - slack || !way || to < 0 || to >= SLOTS) return false;
    this.runs.push({ t, from, to });
    if (this.runs.length > 5) this.runs.shift();
    this.ready = t + RUN;
    return true;
  }

  hit(t) {
    const last = this.ups.at(-1);
    if (last) last.b = Math.min(last.b, t + 0.12);
    this.ready = Math.max(this.ready, t + STUN);
  }
}

/** O'q: a, p: yon va tepa burchak (o'yinchi ko'zidan), power 0..1 */
export function makeArrow(side, x, t, a, p, power, wind) {
  const v = SPEED[0] + (SPEED[1] - SPEED[0]) * power;
  return { side, t, wind, x, y: side ? -DIST / 2 : DIST / 2, z: EYE, vx: Math.sin(a) * v * rightOf(side), vy: Math.cos(a) * v * (side ? 1 : -1), vz: (Math.tan(p) + LIFT) * v };
}

export function arrowAt(o, t) {
  const s = t - o.t;
  return { x: o.x + o.vx * s + o.wind * s * s / 2, y: o.y + o.vy * s, z: o.z + o.vz * s - GRAVITY * s * s / 2 };
}
/** O'q maydon o'rtasiga (0.5) yoki raqib minorasiga (1) qachon yetadi. */
export const reachTime = (o, part = 1) => o.t + DIST * part / Math.abs(o.vy);

/** Nishonga tegadigan burchaklar: robot va sinovlar uchun. to: { x, z } dunyoda, part: 1 raqib, 0.5 shar */
export function solve(side, x, to, power, wind, part = 1) {
  let a = 0, p = 0;
  for (let i = 0; i < 6; i++) {
    const o = makeArrow(side, x, 0, a, p, power, wind), at = arrowAt(o, reachTime(o, part));
    a += (to.x - at.x) * rightOf(side) / (DIST * part);
    p += (to.z - at.z) / (DIST * part);
  }
  return { a, p };
}

/** Devor shu joyda qancha baland. */
export const wallAt = (x) => (Math.abs(x) < SLOT * 1.5 && Math.abs(x - Math.round(x / SLOT) * SLOT) < 4.6 ? SILL : MERLON);

/** Raqib tekisligidagi nuqta uning qayeriga tegdi: 'head' | 'body' | null */
export function zone(stance, { x, z }, t) {
  const stand = stance.stand(t), dx = Math.abs(x - stance.x(t)), up = z + (1 - stand) * 8.5;
  if (stand < 0.45 || z < SILL) return null;
  if (dx < 1.65 && up > 12.7 && up < 16.4) return 'head';
  return dx < 2.7 && up <= 12.7 ? 'body' : null;
}

/** Hakam. Interfeysi Duel (duel.js) niki kabi: xona ikkalasini bir xil ishlatadi. */
export class Archery {
  constructor(seed, { onEvent, lag = 0 } = {}) {
    Object.assign(this, { seed, lag, onEvent: onEvent ?? (() => {}), arrows: [], popped: [], over: false, winner: null, by: null });
    this.players = [0, 1].map(() => ({
      hits: 0, stance: new Stance(), stats: { shots: 0, landed: 0, heads: 0, balloons: 0, runs: 0, taken: 0, behind: 0, held: 0 },
    }));
  }

  /** Uzluksiz harakat yo'q: hammasi fire() dagi amallar orqali. */
  report() {
    return false;
  }

  /** do: up (turib tortadi), shot (a, p burchak bilan otadi), down (otmay o'tiradi), run (way) */
  fire(side, { do: action, t, a, p, way, n }, now) {
    if (this.over || !Number.isFinite(t) || t < 0) return false;
    const me = this.players[side], { stance } = me, at = clamp(t, now - 0.3, now), slack = this.lag ? 0.15 : 0;
    if (action === 'up') {
      if (!stance.rise(at, slack)) return false;
    } else if (action === 'down') {
      if (!stance.duck(at)) return false;
    } else if (action === 'run') {
      if (!stance.run(way === 1 ? 1 : way === -1 ? -1 : 0, at, slack)) return false;
      me.stats.runs++;
    } else if (action === 'shot') {
      const held = stance.held(at);
      if (![a, p].every(Number.isFinite) || held < MIN_DRAW - slack) return false;
      stance.duck(at, LINGER);
      me.stats.shots++;
      me.stats.held += held;
      const arrow = makeArrow(side, stance.x(at), at, clamp(a, -AIM_SIDE, AIM_SIDE), clamp(p, -AIM_UP, AIM_UP), powerOf(held), windAt(this.seed, at));
      this.arrows.push({ ...arrow, n: Number(n) || 0 });
      this.onEvent({ type: 'shot', ...arrow, n: Number(n) || 0 });
      return true;
    } else return false;
    this.onEvent({ type: 'pose', side, do: action, t: at, way });
    return true;
  }

  advance(now) {
    if (this.over) return;
    const t = now - this.lag;
    // yetib borish vaqti bo'yicha: ikki o'q birga uchsa, oldin yetgani oldin hisoblanadi
    const due = this.arrows.flatMap((o) => [0.5, 1].map((part) => ({ o, part, at: reachTime(o, part) })))
      .filter((e) => e.at <= t && !(e.part === 0.5 && e.o.mid)).sort((x, y) => x.at - y.at);
    for (const { o, part, at } of due) {
      if (this.over || o.done) continue;
      if (part === 0.5) this.#middle(o, at);
      else this.#land(o, at);
    }
    this.arrows = this.arrows.filter((o) => !o.done);
    if (this.over) return;
    const [a, b] = this.players.map((p) => p.hits);
    if (t >= TIME && (a !== b || t >= TIME + GOLDEN)) this.#end(a === b ? null : a > b ? 0 : 1);
  }

  #middle(o, at) {
    o.mid = true;
    const balloon = balloonAt(this.seed, at), p = arrowAt(o, at);
    if (!balloon || this.popped.includes(balloon.id) || Math.hypot(p.x - balloon.x, p.z - balloon.z) > BALLOON + 0.3) return;
    this.popped.push(balloon.id);
    o.done = true;
    this.players[o.side].stats.balloons++;
    this.#score(o, at, 1, { zone: 'balloon', id: balloon.id });
  }

  #land(o, at) {
    o.done = true;
    const p = arrowAt(o, at), other = this.players[1 - o.side], hit = zone(other.stance, p, at);
    if (!hit) return;
    const me = this.players[o.side];
    me.stats.landed++;
    if (hit === 'head') me.stats.heads++;
    other.stats.taken++;
    const dx = p.x - other.stance.x(at), dz = p.z + (1 - other.stance.stand(at)) * 8.5;
    other.stance.hit(at);
    this.#score(o, at, hit === 'head' ? 2 : 1, { zone: hit, dx, dz });
  }

  #score(o, at, points, extra) {
    const me = this.players[o.side], other = this.players[1 - o.side];
    me.hits = Math.min(POINTS, me.hits + points);
    other.stats.behind = Math.max(other.stats.behind, me.hits - other.hits);
    this.onEvent({ type: 'hit', side: o.side, n: o.n, t: at, points, hits: this.players.map((p) => p.hits), ...extra });
    if (me.hits >= POINTS || at >= TIME) this.#end(o.side);
  }

  #end(winner) {
    Object.assign(this, { over: true, winner, arrows: [] });
    this.onEvent({ type: 'end', winner, by: null });
  }

  /** Qayta ulangan o'yinchi uchun. */
  snapshot() {
    return { hits: this.players.map((p) => p.hits), slots: this.players.map((p) => p.stance.slot), up: this.players.map((p) => p.stance.up), popped: this.popped };
  }
}
