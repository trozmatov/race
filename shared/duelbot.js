import { aim, ARENA, BALL_SPEED, BODY, firstBlock, move } from './duel.js';

/** Kompyuter raqib. step() har kadrda; o'rnini va otishlarini duel'ga o'zi xabar qiladi. */
export class DuelBot {
  constructor(duel, side, skill, rnd = Math.random) {
    Object.assign(this, { duel, side, skill, rnd });
    this.pos = { ...duel.players[side].path[0] };
    this.goal = { ...this.pos };
    this.thinkAt = this.shootAt = this.dodgeUntil = 0;
    this.seen = new Set();
    this.foe = { x: 50, y: 50, vx: 0, vy: 0 };
  }

  step(t, dt) {
    const { duel, side, skill, rnd, pos } = this;
    if (t < 0 || duel.over) return;
    const was = duel.where(1 - side, t - 0.15), foe = duel.where(1 - side, t);
    this.foe = { x: foe.x, y: foe.y, vx: (foe.x - was.x) / 0.15, vy: (foe.y - was.y) / 0.15 };

    if (t >= this.thinkAt) {
      this.thinkAt = t + 0.4 + rnd() * 0.9;
      const near = 8 + rnd() * 46; // o'z tomonida qoladi
      this.goal = { x: 8 + rnd() * (ARENA.w - 16), y: side ? near : ARENA.h - near };
    }
    this.#dodge(t);
    let mx = this.goal.x - pos.x, my = this.goal.y - pos.y;
    if (t < this.dodgeUntil) [mx, my] = this.escape;
    const len = Math.hypot(mx, my);
    if (len > 1) move(pos, mx / len, my / len, dt, duel.blocks);
    duel.report(side, { t, x: pos.x, y: pos.y }, t);

    if (t < this.shootAt || t < 0.5) return;
    this.shootAt = t + 0.34 + (1 - skill) * rnd() * 0.9;
    const block = firstBlock(pos, this.foe, duel.blocks);
    if (block && (block.hp === Infinity || rnd() > 0.35)) return;
    const { dx, dy } = aim(pos, this.foe);
    const off = (rnd() + rnd() - 1) * (1.05 - skill) * 0.4;
    duel.fire(side, { t, dx: dx * Math.cos(off) - dy * Math.sin(off), dy: dx * Math.sin(off) + dy * Math.cos(off) }, t);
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
