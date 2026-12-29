// Zarralar va suzuvchi yozuvlar. Hammasi oldindan ajratilgan joyda yashaydi: o'yin paytida yangi obyekt yaratilmaydi.
import { rgb, SHAPE } from './stage.js';
import { rnd, Sparks } from './sparks.js';
import { FX, PALETTE } from './grafika.js';

const C = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, rgb(v)]));

export class ArcherFx extends Sparks {
  constructor() {
    super();
    this.pops = Array.from({ length: 6 }, () => ({ life: 0, x: 0, y: 0, z: 0, text: '', big: false }));
    this.slow = 0;
    this.amount = 1;
    this.motes = Array.from({ length: FX.motes }, (_, i) => ({ x: rnd(-24, 24), y: rnd(-24, 24), z: rnd(0, 24), a: rnd(0, 6), leaf: i % 3 === 0 }));
  }

  #ring(x, y, z, size, c) {
    this.spawn(x, y, z, 0, 0, 0.45, size, SHAPE.ring, 0.6, c);
  }

  /** Raqibga tekkan: mato parchalari, somonrang zarralar; boshga: oltin yulduzlar va sekinlashuv */
  hit(x, y, z, head, cloth) {
    const n = (head ? FX.head : FX.hit) * this.amount;
    for (let i = 0; i < n; i++) {
      if (head && i % 2) this.spawn(x, y, z, 11, 3, 1.1, 0.75, SHAPE.star, 0.9, i % 4 === 1 ? C.gold : C.cream, 3);
      else if (i % 3) this.spawn(x, y, z, 9, 3, 0.8, 0.34, SHAPE.chip, 0, i % 2 ? cloth : C.cream, 14);
      else this.spawn(x, y, z, 5, 1, 0.6, 1, SHAPE.soft, 0.2, C.peach);
    }
    this.#ring(x, y, z, head ? 3.4 : 2.2, head ? C.gold : C.cream);
    if (head) this.slow = FX.slowTime;
  }

  wall(x, y, z) {
    for (let i = 0; i < FX.wall * this.amount; i++) {
      if (i % 3) this.spawn(x, y, z, 7, 2, 0.7, 0.22, SHAPE.chip, 0, i % 2 ? C.stone : C.cream, 12);
      else this.spawn(x, y, z, 3, 1, 0.8, 1.2, SHAPE.soft, 0, C.stone);
    }
  }

  dust(x, y, z) {
    for (let i = 0; i < 12 * this.amount; i++) this.spawn(x, y, z + 0.5, 5, 4, 1, 2.2, SHAPE.soft, 0, i % 3 ? C.stone : C.grass);
  }

  pop(x, y, z) {
    for (let i = 0; i < FX.balloon * this.amount; i++) {
      if (i % 4 === 0) this.spawn(x, y, z, 12, 2, 0.9, 0.8, SHAPE.star, 0.9, C.gold, 3);
      else this.spawn(x, y, z, 15, 3, 1, 0.42, SHAPE.leaf, 0, i % 4 === 1 ? C.cream : C.ember, 9);
    }
    this.#ring(x, y, z, 5, C.cream);
  }

  score(x, y, z, text, big) {
    const pop = this.pops.reduce((a, b) => (b.life < a.life ? b : a));
    Object.assign(pop, { x, y, z, text, big, life: FX.popup });
  }

  /** Zarralarni suradi va stage ga beradi. wind: dunyo x bo'ylab */
  step(stage, dt, wind, calm) {
    this.slow = Math.max(0, this.slow - dt);
    const d = this.slow ? dt * FX.slowRate : dt;
    this.flow(stage, d, wind);
    if (calm) return;
    for (let i = 0; i < this.motes.length * this.amount; i++) { // havodagi barg va changlar
      const m = this.motes[i];
      m.a += d * 1.7;
      m.x += (wind * 0.5 + Math.sin(m.a) * 1.4) * d;
      m.y += Math.cos(m.a * 0.7) * d;
      m.z -= (m.leaf ? 1.5 : 0.25) * d;
      if (m.x > 26) m.x -= 52;
      else if (m.x < -26) m.x += 52;
      if (m.z < -6) m.z = 26;
      if (m.leaf) stage.particle(m.x, m.y, m.z, m.x, m.y, m.z, 0.3, m.a * 1.3, SHAPE.leaf, 0, C.gold[0], C.gold[1] * 0.8, C.gold[2] * 0.6, 0.85);
      else stage.particle(m.x, m.y, m.z, m.x, m.y, m.z, 0.16, 0, SHAPE.soft, 1, 1, 0.85, 0.6, 0.5 + 0.3 * Math.sin(m.a * 2));
    }
  }

  /** Suzib chiquvchi ball yozuvlari (2D) */
  draw(g, stage, dt, write) {
    for (const p of this.pops) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const t = 1 - p.life / FX.popup, at = stage.project(p.x, p.y, p.z + 1.5 + t * 4);
      if (!at) continue;
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
      write(p.text, at.x, at.y, (p.big ? 40 : 30) * (t < 0.12 ? 0.6 + t * 4 : 1.08 - Math.min(0.08, (t - 0.12))), p.big ? PALETTE.gold : PALETTE.cream, true);
      g.globalAlpha = 1;
    }
  }
}
