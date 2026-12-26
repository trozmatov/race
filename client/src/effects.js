import { puffSprite } from './draw.js';

const COLORS = ['#22b8ff', '#35f28a', '#ffe14a', '#ffffff', '#ff8a1f'];

/** Zarrachalar: uchqun, tutun izi, konfetti. */
export class Effects {
  constructor() {
    this.list = [];
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  clear() {
    this.list.length = 0;
  }

  #add(p) {
    if (this.list.length < 260) this.list.push({ life: 1, gravity: 0, spin: 0, a: 0, ...p });
  }

  burst(x, y, colors, n = 18, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.#add({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ttl: 0.35 + Math.random() * 0.4,
        size: 3 + Math.random() * 5, color: colors[i % colors.length], spin: 8,
      });
    }
  }

  puff(x, y) {
    this.#add({ x, y, vx: (Math.random() - 0.5) * 30, vy: 130, ttl: 0.5, size: 16 + Math.random() * 14, puff: true });
  }

  confetti(w, h) {
    const n = this.calm ? 30 : 130;
    for (let i = 0; i < n; i++) {
      const side = i % 2;
      this.#add({
        x: side ? w : 0, y: h * 0.62,
        vx: (side ? -1 : 1) * (60 + Math.random() * w * 0.9), vy: -(280 + Math.random() * h * 0.75),
        gravity: 620, ttl: 1.8 + Math.random() * 1.6, size: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length], spin: 4 + Math.random() * 9,
      });
    }
  }

  draw(g, dt) {
    this.list = this.list.filter((p) => (p.life -= dt / p.ttl) > 0);
    for (const p of this.list) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.spin * dt;
      g.save();
      g.translate(p.x, p.y);
      if (p.puff) {
        g.globalAlpha = p.life * 0.45;
        const s = p.size * (2 - p.life);
        g.drawImage(puffSprite(64), -s / 2, -s / 2, s, s);
      } else {
        g.globalAlpha = Math.min(1, p.life * 2);
        g.rotate(p.a);
        g.fillStyle = p.color;
        g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      g.restore();
    }
  }
}
