import { balloonAt, DRAW, MIN_DRAW, solve, windAt } from './archery.js';

/** Kompyuter kamonchi. step() har kadrda; amallarini hakamga o'zi aytadi. */
export class ArcheryBot {
  constructor(duel, side, skill, rnd = Math.random) {
    Object.assign(this, { duel, side, skill, rnd, state: 'hide', next: 1 + rnd() });
  }

  #do(action, t, extra) {
    return this.duel.fire(this.side, { do: action, t, ...extra }, t);
  }

  step(t) {
    const { duel, side, skill, rnd } = this;
    if (t < 0 || duel.over) return;
    const { stance } = duel.players[side], foe = duel.players[1 - side].stance;
    if (this.state === 'aim' && !stance.up) this.#hide(t); // tegdi: o'tirib qoldi
    if (this.state === 'hide') {
      if (t < this.next) return;
      if (!this.moved && rnd() < 0.45) {
        this.moved = true;
        this.#do('run', t, { way: rnd() < 0.5 ? -1 : 1 });
        this.next = t + 0.5;
        return;
      }
      if (!this.#do('up', t)) return;
      this.state = 'aim';
      this.aimAt = t + DRAW * (0.75 + rnd() * 0.25) + rnd() * (1.3 - skill) * 0.9;
      this.giveUp = this.aimAt + 0.6 + rnd() * 1.4;
      return;
    }
    if (t < this.aimAt) return;
    const balloon = balloonAt(duel.seed, t + 0.35);
    const pop = balloon && !duel.popped.includes(balloon.id) && Math.abs(balloon.x) < 17;
    const seen = foe.stand(t - 0.12) > 0.6;
    if (!seen && !pop && t < this.giveUp) return;
    if (!seen && !pop && rnd() < 0.6) {
      this.#do('down', t);
      return this.#hide(t);
    }
    const x = stance.x(t), wind = windAt(duel.seed, t), part = !seen && pop ? 0.5 : 1;
    const guess = wind * (0.55 + skill * 0.45); // shamolni to'liq hisobga olmaydi
    const held = Math.max(MIN_DRAW, stance.held(t)), power = Math.min(1, held / DRAW);
    const to = part === 1 ? { x: foe.x(t), z: rnd() < 0.2 + skill * 0.3 ? 14.2 : 10.8 } : balloon;
    const { a, p } = solve(side, x, to, power, guess, part);
    const miss = () => (rnd() + rnd() + rnd() - 1.5) * (1.12 - skill) * 0.115;
    this.#do('shot', t, { a: a + miss(), p: p + miss() * 0.7 });
    this.#hide(t);
  }

  #hide(t) {
    this.state = 'hide';
    this.moved = false;
    this.next = t + 0.7 + this.rnd() * (1.5 - this.skill * 0.8);
  }
}
