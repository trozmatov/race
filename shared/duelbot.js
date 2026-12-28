import { aim, BALL_SPEED, BODY, firstBlock, move } from './duel.js';
import { Paths } from './path.js';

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
    this.paths = new Paths(duel.arena);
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
    this.shootAt = t + 0.34 + (1 - skill) * (rnd() * 0.9 + (arena.big ? 0.35 : 0));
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
    const { arena, bonus, gift } = duel;
    const rush = gift && gift.holder === 1 - this.side; // raqib soatni olyapti
    const mine = gift && gift.holder === this.side; // soat o'zida: qochadi
    if ((rush || mine) && this.owner !== gift.holder) this.thinkAt = Math.min(this.thinkAt, t + 0.3 + (1 - this.skill) * 0.6);
    this.owner = gift?.holder;
    const sees = Math.hypot(foe.x - pos.x, foe.y - pos.y) < arena.range + 20 && !firstBlock(pos, foe, arena.blocks);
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
      if (mine) { // bir necha joydan raqibdan eng uzog'iga
        const spots = Array.from({ length: 4 }, () => ({ x: 10 + rnd() * (arena.w - 20), y: 10 + rnd() * (arena.h - 20) }));
        const far = (p) => Math.hypot(p.x - foe.x, p.y - foe.y);
        goal = spots.reduce((a, b) => (far(b) > far(a) ? b : a));
      } else if (rush) goal = foe;
      else if (gift && t > gift.at - 3 && rnd() < 0.15 + this.skill * 0.6) goal = gift;
      else if (bonus && t > bonus.at - 2.5 && rnd() < 0.35 + this.skill * 0.4) goal = arena.bonus;
      else if (sees) { // yonga o'tib turadi, juda yaqin ham, uzoq ham emas
        const back = Math.atan2(pos.y - foe.y, pos.x - foe.x) + (rnd() - 0.5) * 2.2, far = 35 + rnd() * 35;
        goal = { x: foe.x + Math.cos(back) * far, y: foe.y + Math.sin(back) * far };
      } else {
        const near = t - this.sawAt > 5 ? foe : this.last; // uzoq topolmasa, taxminan qayerdaligini biladi
        goal = { x: near.x + (rnd() - 0.5) * 60, y: near.y + (rnd() - 0.5) * 60 };
      }
      this.route = this.paths.find(pos, goal);
    }
    while (this.route.length && Math.hypot(this.route[0].x - pos.x, this.route[0].y - pos.y) < 2) this.route.shift();
    this.goal = this.route[0] ?? pos;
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
