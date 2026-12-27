import { ARENA, BALL, ballAt, BODY, CRATE_HP } from '../../shared/duel.js';

const PX = 6; // bo'yoq izlari qatlami: birlikka piksel

/** Jang maydonini chizadi. O'yinchi doim pastda: 1-tomon uchun maydon 180 gradus buriladi. */
export class DuelView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.paint = document.createElement('canvas');
    this.paint.width = ARENA.w * PX;
    this.paint.height = ARENA.h * PX;
    this.facing = { me: 0, peer: 0 };
  }

  #layout() {
    const { w, h } = this.r;
    if (this.w === w && this.h === h && this.top) return;
    this.w = w;
    this.h = h;
    this.top = document.getElementById('duel-hud').getBoundingClientRect().bottom + 6;
    const bottom = document.getElementById('duel-pad').getBoundingClientRect().top - 6;
    this.s = Math.min((w - 12) / ARENA.w, (bottom - this.top) / ARENA.h);
    this.x0 = (w - ARENA.w * this.s) / 2;
    this.y0 = this.top + Math.max(0, (bottom - this.top - ARENA.h * this.s) / 2);
  }

  /** Maydon nuqtasi -> ekran. */
  #at(x, y) {
    const flip = this.game.side === 1;
    return [this.x0 + (flip ? ARENA.w - x : x) * this.s, this.y0 + (flip ? ARENA.h - y : y) * this.s];
  }

  burst(x, y, colors, n) {
    this.#layout();
    const [sx, sy] = this.#at(x, y);
    this.r.effects.burst(sx, sy, colors, n, 200);
  }

  /** Yerda qoladigan bo'yoq dog'i. */
  splat(x, y, color, size) {
    const g = this.paint.getContext('2d');
    g.fillStyle = color;
    g.globalAlpha = 0.8;
    const blob = (bx, by, r) => {
      g.beginPath();
      g.arc(bx * PX, by * PX, r * PX, 0, 7);
      g.fill();
    };
    blob(x, y, size * 0.55);
    for (let i = 0; i < 11; i++) {
      const a = Math.random() * 7, d = size * (0.4 + Math.random() * 0.8);
      blob(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.08 + Math.random() * 0.2));
    }
  }

  draw(dt, t) {
    this.#layout();
    const { r, game, s } = this;
    const { g, w, h } = r;
    g.fillStyle = '#070b16';
    g.fillRect(0, 0, w, h);
    const aw = ARENA.w * s, ah = ARENA.h * s;
    g.save();
    g.beginPath();
    g.roundRect(this.x0, this.y0, aw, ah, 10);
    g.fillStyle = '#18223c';
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(160,190,255,.07)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 10; x < ARENA.w; x += 10) {
      g.moveTo(this.x0 + x * s, this.y0);
      g.lineTo(this.x0 + x * s, this.y0 + ah);
    }
    for (let y = 5; y < ARENA.h; y += 10) {
      g.moveTo(this.x0, this.y0 + y * s);
      g.lineTo(this.x0 + aw, this.y0 + y * s);
    }
    g.stroke();
    g.save();
    if (game.side === 1) {
      g.translate(this.x0 + aw, this.y0 + ah);
      g.rotate(Math.PI);
      g.drawImage(this.paint, 0, 0, aw, ah);
    } else g.drawImage(this.paint, this.x0, this.y0, aw, ah);
    g.restore();

    for (const b of game.blocks) if (b.hp > 0) this.#block(b);
    this.#aimLine(t);
    const now = performance.now() / 1000;
    this.#player('peer', game.theirs, game.pos, game.peer, game.hits[game.side], game.safe[1 - game.side] > t, now, dt);
    this.#player('me', game.pos, game.theirs, game.me, game.hits[1 - game.side], game.safe[game.side] > t, now, dt);
    for (const ball of game.balls) {
      const { x, y } = ballAt(ball, ball.at);
      const [bx, by] = this.#at(x, y);
      const color = ball.side === game.side ? game.me.color : game.peer.color;
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(bx, by, BALL * s * 1.15, 0, 7);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.arc(bx - BALL * s * 0.3, by - BALL * s * 0.3, BALL * s * 0.35, 0, 7);
      g.fill();
    }
    g.restore();
    g.strokeStyle = '#2a3859';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(this.x0, this.y0, aw, ah, 10);
    g.stroke();
    r.effects.draw(g, dt);
    this.#stick();
  }

  #block(b) {
    const { g } = this.r;
    const { s } = this;
    const [ax, ay] = this.#at(b.x, b.y), [bx, by] = this.#at(b.x + b.w, b.y + b.h);
    const x = Math.min(ax, bx), y = Math.min(ay, by), w = b.w * s, h = b.h * s;
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x + 2, y + 4, w, h);
    if (b.hp === Infinity) {
      g.fillStyle = '#5d6f9c';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#8495c2';
      g.fillRect(x, y, w, Math.min(h, s * 1.6));
      return;
    }
    g.fillStyle = ['#7b4d22', '#9a6430', '#b97c3f'][b.hp - 1];
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#5a3716';
    g.lineWidth = Math.max(2, s * 0.8);
    g.strokeRect(x + g.lineWidth / 2, y + g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y + h);
    if (b.hp === CRATE_HP) {
      g.moveTo(x + w, y);
      g.lineTo(x, y + h);
    }
    g.stroke();
  }

  #aimLine(t) {
    const { game } = this;
    if (t < 0 || game.over) return;
    const { g } = this.r;
    const dx = game.theirs.x - game.pos.x, dy = game.theirs.y - game.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    const [x0, y0] = this.#at(game.pos.x + dx / len * 8, game.pos.y + dy / len * 8);
    const [x1, y1] = this.#at(game.pos.x + dx / len * 24, game.pos.y + dy / len * 24);
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 2;
    g.setLineDash([4, 6]);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([]);
  }

  #player(who, p, foe, info, stains, safe, now, dt) {
    const { g } = this.r;
    const [x, y] = this.#at(p.x, p.y), [fx, fy] = this.#at(foe.x, foe.y);
    const size = BODY * this.s;
    let turn = Math.atan2(fy - y, fx - x) - this.facing[who];
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.facing[who] += turn * Math.min(1, dt * 12);
    g.save();
    g.translate(x, y);
    if (safe) {
      g.globalAlpha = 0.45 + 0.35 * Math.sin(now * 22);
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, size * 1.45, 0, 7);
      g.stroke();
    }
    g.rotate(this.facing[who]);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(1, 3, size * 1.05, size * 1.05, 0, 0, 7);
    g.fill();
    // bo'yoq quroli
    g.fillStyle = '#0a1326';
    g.fillRect(size * 0.3, size * 0.25, size * 1.25, size * 0.38);
    g.fillStyle = '#c8d3e6';
    g.beginPath();
    g.arc(size * 0.55, size * 0.44, size * 0.3, 0, 7);
    g.fill();
    // yelka, bosh
    g.fillStyle = info.color;
    g.strokeStyle = '#0a1326';
    g.lineWidth = Math.max(1.5, size * 0.12);
    g.beginPath();
    g.ellipse(0, 0, size * 0.72, size, 0, 0, 7);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(size * 0.08, 0, size * 0.6, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#0a1326';
    g.beginPath();
    g.ellipse(size * 0.42, 0, size * 0.2, size * 0.42, 0, 0, 7);
    g.fill();
    // tekkan bo'yoqlar
    g.fillStyle = who === 'me' ? this.game.peer.color : this.game.me.color;
    for (let i = 0; i < stains; i++) {
      g.beginPath();
      g.arc(Math.cos(i * 2.4 + 2) * size * 0.55, Math.sin(i * 2.4 + 2) * size * 0.65, size * 0.24, 0, 7);
      g.fill();
    }
    g.restore();
    g.textAlign = 'center';
    g.fillStyle = '#eef4ff';
    g.font = '600 12px system-ui, sans-serif';
    g.fillText(who === 'me' ? 'Siz' : info.name, x, y + size + 14);
    const emoji = this.game.emoji(who);
    if (emoji) {
      g.font = `${Math.round(size * 2)}px system-ui, sans-serif`;
      g.fillText(emoji, x, y - size * 1.3);
    }
  }

  /** Joystik: barmoq bosgan joyda paydo bo'ladi. */
  #stick() {
    const { g, h } = this.r;
    const { stick } = this.game.input;
    const R = 46;
    const home = document.getElementById('duel-pad').getBoundingClientRect();
    const x = stick?.x ?? home.left + (home.width < 350 ? 54 : 76), y = stick?.y ?? Math.min(h - 60, home.top + home.height / 2);
    g.globalAlpha = stick ? 0.9 : 0.55;
    g.fillStyle = 'rgba(36,51,90,.75)';
    g.strokeStyle = '#5d6f9c';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = this.game.me.color;
    g.beginPath();
    g.arc(x + this.game.input.x * R * 0.6, y + this.game.input.y * R * 0.6, 21, 0, 7);
    g.fill();
    g.globalAlpha = 1;
  }
}
