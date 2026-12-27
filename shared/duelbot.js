import { aim, BALL_SPEED, BODY, firstBlock, move, touches } from './duel.js';

const CELL = 3; // yo'l topish katagi

/** Kompyuter raqib. step() har kadrda; o'rnini va otishlarini duel'ga o'zi xabar qiladi. */
export class DuelBot {
  constructor(duel, side, skill, rnd = Math.random) {
    Object.assign(this, { duel, side, skill, rnd });
    this.pos = { ...duel.players[side].path[0] };
    this.goal = { ...this.pos };
    this.thinkAt = this.shootAt = this.dodgeUntil = 0;
    this.seen = new Set();
    this.foe = { x: 50, y: 50, vx: 0, vy: 0 };
    this.route = [];
    this.sawAt = this.reactAt = this.back = 0;
    this.last = duel.players[1 - side].path[0]; // raqibni oxirgi ko'rgan joyi
  }

  step(t, dt) {
    const { duel, side, skill, rnd } = this;
    if (t < 0 || duel.over) return;
    const was = duel.where(1 - side, t - 0.15), foe = duel.where(1 - side, t);
    this.foe = { x: foe.x, y: foe.y, vx: (foe.x - was.x) / 0.15, vy: (foe.y - was.y) / 0.15 };

    const { arena } = duel, me = duel.players[side];
    if (me.back !== this.back) { // bo'yoq tegdi: boshqa joyga qaytarildi
      this.back = me.back;
      this.pos = { x: me.path.at(-1).x, y: me.path.at(-1).y };
      this.route = [];
      this.thinkAt = t;
    }
    if (arena.big) this.#roam(t);
    else if (t >= this.thinkAt) {
      this.thinkAt = t + 0.4 + rnd() * 0.9;
      const near = 8 + rnd() * 46; // o'z tomonida qoladi
      this.goal = { x: 8 + rnd() * (arena.w - 16), y: side ? near : arena.h - near };
    }
    this.#dodge(t);
    const { pos } = this;
    let mx = this.goal.x - pos.x, my = this.goal.y - pos.y;
    if (t < this.dodgeUntil) [mx, my] = this.escape;
    const len = Math.hypot(mx, my);
    if (len > 1) move(pos, mx / len, my / len, dt, arena);
    duel.report(side, { t, x: pos.x, y: pos.y }, t);

    if (t < this.shootAt || t < 0.5) return;
    this.shootAt = t + 0.34 + (1 - skill) * rnd() * 0.9;
    if (arena.big && (t < this.reactAt || Math.hypot(foe.x - pos.x, foe.y - pos.y) > arena.range)) return;
    const block = firstBlock(pos, this.foe, duel.blocks);
    if (block && (block.hp === Infinity || rnd() > 0.35 || (arena.big && t - this.sawAt > 2))) return;
    const { dx, dy } = aim(pos, this.foe, arena);
    const off = (rnd() + rnd() - 1) * (1.05 - skill) * 0.4;
    duel.fire(side, { t, dx: dx * Math.cos(off) - dy * Math.sin(off), dy: dx * Math.sin(off) + dy * Math.cos(off) }, t);
  }

  /** Katta xarita: raqibni ko'rsa atrofida aylanadi, ko'rmasa bonusga yoki raqibni qidirib yuradi. */
  #roam(t) {
    const { duel, pos, foe, rnd } = this;
    const { arena, bonus } = duel;
    const sees = Math.hypot(foe.x - pos.x, foe.y - pos.y) < 110 && !firstBlock(pos, foe, arena.blocks);
    if (sees) {
      if (t - this.sawAt > 1) { // endi ko'rdi: odamdek biroz kech sezadi
        this.reactAt = t + 0.3 + (1 - this.skill) * 0.6;
        this.thinkAt = Math.min(this.thinkAt, this.reactAt);
      }
      this.sawAt = t;
      this.last = foe;
    }
    if (t >= this.thinkAt) {
      this.thinkAt = t + (sees ? 0.6 + rnd() * 0.8 : 2 + rnd() * 2);
      let goal;
      if (bonus && t > bonus.at - 2.5 && rnd() < 0.35 + this.skill * 0.4) goal = arena.bonus;
      else if (sees) { // yonga o'tib turadi, juda yaqin ham, uzoq ham emas
        const back = Math.atan2(pos.y - foe.y, pos.x - foe.x) + (rnd() - 0.5) * 2.2, far = 35 + rnd() * 35;
        goal = { x: foe.x + Math.cos(back) * far, y: foe.y + Math.sin(back) * far };
      } else {
        const near = t - this.sawAt > 5 ? foe : this.last; // uzoq topolmasa, taxminan qayerdaligini biladi
        goal = { x: near.x + (rnd() - 0.5) * 60, y: near.y + (rnd() - 0.5) * 60 };
      }
      this.route = this.#path(goal);
    }
    while (this.route.length && Math.hypot(this.route[0].x - pos.x, this.route[0].y - pos.y) < 2) this.route.shift();
    this.goal = this.route[0] ?? pos;
  }

  /** Eng qisqa yo'l (kataklar bo'yicha kenglikka qidirish): [{ x, y }] */
  #path(goal) {
    const { w, h, blocks } = this.duel.arena;
    const nx = Math.floor(w / CELL), ny = Math.floor(h / CELL);
    const crates = blocks.filter((b) => b.hp > 0).length;
    if (this.crates !== crates) { // quti sinsa, yangi yo'l ochiladi
      this.crates = crates;
      this.free = Array.from({ length: nx * ny }, (_, i) => {
        const x = (i % nx + 0.5) * CELL, y = (Math.floor(i / nx) + 0.5) * CELL;
        return x > BODY && y > BODY && x < w - BODY && y < h - BODY && !blocks.some((b) => touches(b, x, y, BODY + 0.1));
      });
    }
    const { free } = this;
    const at = (i) => ({ x: (i % nx + 0.5) * CELL, y: (Math.floor(i / nx) + 0.5) * CELL });
    const nearest = (p) => {
      let best = -1, far = Infinity;
      for (let i = 0; i < free.length; i++) {
        if (!free[i]) continue;
        const c = at(i), d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < far) [best, far] = [i, d];
      }
      return best;
    };
    const start = nearest(this.pos), end = nearest(goal);
    const from = new Int32Array(free.length).fill(-1);
    from[end] = end;
    const queue = [end]; // oxiridan boshlab: yo'l to'g'ri tartibda chiqadi
    for (let q = 0; q < queue.length && from[start] < 0; q++) {
      const i = queue[q], cx = i % nx;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const j = i + dx + dy * nx;
        if (cx + dx < 0 || cx + dx >= nx || !free[j] || from[j] >= 0) continue;
        if (dx && dy && !(free[i + dx] && free[i + dy * nx])) continue; // burchakni kesmaydi
        from[j] = i;
        queue.push(j);
      }
    }
    if (from[start] < 0) return [];
    const route = [];
    for (let i = start; i !== end; i = from[i]) route.push(at(from[i]));
    return route;
  }

  #dodge(t) {
    for (const ball of this.duel.balls) {
      if (ball.side === this.side || this.seen.has(ball.id)) continue;
      const rx = this.pos.x - (ball.x + ball.dx * BALL_SPEED * (t - ball.t));
      const ry = this.pos.y - (ball.y + ball.dy * BALL_SPEED * (t - ball.t));
      const ahead = rx * ball.dx + ry * ball.dy;
      if (ahead > 45) continue; // hali uzoqda
      this.seen.add(ball.id);
      const miss = rx * -ball.dy + ry * ball.dx;
      if (ahead < 0 || Math.abs(miss) > BODY * 2 || this.rnd() > this.skill * 0.75) continue;
      const way = miss >= 0 ? 1 : -1;
      this.escape = [-ball.dy * way, ball.dx * way];
      this.dodgeUntil = t + 0.35;
    }
  }
}
