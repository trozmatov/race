import { ARENA, BALL, ballAt } from '../../shared/duel.js';
import { rgb, scene3d, TEX } from './gl3d.js';

const EYE = 11.2; // ko'z balandligi
const FENCE = 24, WALL = 19, CRATE = 14; // hammasi ko'zdan baland: ko'ringan raqibga shar yetadi
const TILE = 10;
const HORIZON = 0.43; // pastini tugmalar egallaydi
const MAX_SPLATS = 90;
const WHITE = [1, 1, 1], DARK = rgb('#0f182c'), GREY = rgb('#c8d3e6');

/** Jangni o'yinchi ko'zi bilan chizadi: 3D sahna, ustidan qurol, nishon va ekranga tekkan bo'yoqlar. */
export class DuelView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.scene = scene3d();
    this.splats = [];
    this.stains = [];
    this.walk = this.kick = this.theirWalk = 0;
    this.last = { x: game.theirs.x, y: game.theirs.y };
    this.mine = { ...game.pos };
    this.facing = game.side ? 0 : Math.PI;
  }

  get ok() {
    return !!this.scene.gl;
  }

  shoot() {
    this.kick = 1;
  }

  /** Shar to'siqqa tekkan joydagi dog'. block: to'siq yoki 'out' (maydon devori) */
  splat(x, y, color, block) {
    const z = 9.5, r = 2.6 + Math.random() * 1.2;
    const box = block === 'out' ? { x: 0, y: 0, w: ARENA.w, h: ARENA.h } : block;
    const x1 = box.x + box.w, y1 = box.y + box.h;
    const sides = [[Math.abs(x - box.x), 'x', box.x, -1], [Math.abs(x - x1), 'x', x1, 1], [Math.abs(y - box.y), 'y', box.y, -1], [Math.abs(y - y1), 'y', y1, 1]];
    const [, axis, plane, way] = sides.reduce((a, b) => (b[0] < a[0] ? b : a));
    const out = plane + way * (block === 'out' ? -0.1 : 0.1);
    const inside = (n, lo, hi) => (hi - lo < r * 2 ? (lo + hi) / 2 : Math.min(hi - r, Math.max(lo + r, n)));
    this.#keep({
      axis, color: rgb(color), r, z, block: block === 'out' ? null : block,
      x: axis === 'x' ? out : inside(x, box.x, x1), y: axis === 'y' ? out : inside(y, box.y, y1),
    });
  }

  floorSplat(x, y, color) {
    for (let i = 0; i < 3; i++) {
      this.#keep({ axis: 'z', color: rgb(color), r: 2 + Math.random() * 3, x: x + (Math.random() - 0.5) * 9, y: y + (Math.random() - 0.5) * 9, z: 0.08 + i * 0.03 });
    }
  }

  #keep(splat) {
    this.splats.push(splat);
    if (this.splats.length > MAX_SPLATS) this.splats.shift();
  }

  burst(x, y, colors, n) {
    const p = this.scene.eye && this.scene.project(x, y, 9);
    if (p) this.r.effects.burst(p.x, p.y, colors, n, 90 + Math.min(200, p.k * 14));
  }

  /** O'zimizga tegdi: ekran bo'yaladi. */
  hurt(color) {
    const { w, h } = this.r;
    for (let i = 0; i < 6; i++) {
      this.stains.push({ x: (i % 2 ? 0.72 + Math.random() * 0.3 : Math.random() * 0.3) * w, y: (0.12 + Math.random() * 0.6) * h, r: 26 + Math.random() * 44, turn: Math.random() * 7, color, life: 2.6 });
    }
  }

  draw(dt, t) {
    const { r, game, scene: s } = this;
    const { g, w, h } = r;
    const { pos, theirs, side } = game;
    const moved = Math.hypot(pos.x - this.mine.x, pos.y - this.mine.y);
    this.mine = { x: pos.x, y: pos.y };
    this.walk += moved * 0.3;
    this.kick = Math.max(0, this.kick - dt * 7);
    const bob = Math.sin(this.walk) * 0.25;

    const sky = g.createLinearGradient(0, 0, 0, h * HORIZON);
    sky.addColorStop(0, '#0b1230');
    sky.addColorStop(1, '#46367c');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    s.begin(w, h, r.dpr ?? window.devicePixelRatio ?? 1, { x: pos.x, y: pos.y, z: EYE + bob }, game.yaw, HORIZON);
    this.#arena(s);
    for (const b of game.blocks) if (b.hp > 0) this.#block(s, b);
    for (const p of this.splats) if (!p.block || p.block.hp > 0) this.#splat(s, p);
    for (const ball of game.balls) this.#ball(s, ball);
    this.#rival(s, theirs, dt, game.safe[1 - side] > t, game.hits[side]);
    s.end();
    g.drawImage(s.canvas, 0, 0, w, h);

    this.#label(g, theirs);
    r.effects.draw(g, dt);
    this.#gun(g, w, h);
    this.#screenStains(g, dt);
    if (!game.over) {
      this.#aim(g, w, h);
      this.#pointer(g, w, h);
    }
    if (game.safe[side] > t) {
      g.strokeStyle = `rgba(255,255,255,${(0.35 + 0.25 * Math.sin(performance.now() / 60)).toFixed(2)})`;
      g.lineWidth = 10;
      g.strokeRect(0, 0, w, h);
    }
    this.#stick(g, h);
  }

  #arena(s) {
    const { w, h } = ARENA;
    for (let x = 0; x < w; x += TILE) {
      for (let y = 0; y < h; y += TILE) {
        s.quad([x, y + TILE, 0], [x + TILE, y + TILE, 0], [x + TILE, y, 0], [x, y, 0], TEX.floor, WHITE, (x + y) / TILE % 2 ? 1 : 0.88);
      }
    }
    const half = FENCE / 2;
    for (let z = 0; z < FENCE; z += half) {
      for (let x = 0; x < w; x += TILE) {
        s.quad([x, 0, z], [x + TILE, 0, z], [x + TILE, 0, z + half], [x, 0, z + half], TEX.fence, WHITE, 0.95);
        s.quad([x + TILE, h, z], [x, h, z], [x, h, z + half], [x + TILE, h, z + half], TEX.fence, WHITE, 0.95);
      }
      for (let y = 0; y < h; y += TILE) {
        s.quad([0, y + TILE, z], [0, y, z], [0, y, z + half], [0, y + TILE, z + half], TEX.fence, WHITE, 0.78);
        s.quad([w, y, z], [w, y + TILE, z], [w, y + TILE, z + half], [w, y, z + half], TEX.fence, WHITE, 0.78);
      }
    }
  }

  #block(s, b) {
    if (b.hp !== Infinity) {
      const light = 0.75 + b.hp * 0.08;
      return s.box({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, [0, 0, 0], [b.w, b.h, CRATE], [light, light, light], b.hp < 3 ? TEX.cracked : TEX.crate);
    }
    // Uzun devor g'ishtlari cho'zilmasin: bo'laklarga bo'lamiz
    const nx = Math.max(1, Math.round(b.w / 9)), ny = Math.max(1, Math.round(b.h / 9));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        for (const z of [0, WALL / 2]) {
          s.box({ x: b.x + b.w * (i + 0.5) / nx, y: b.y + b.h * (j + 0.5) / ny }, [0, 0, z], [b.w / nx, b.h / ny, WALL / 2], WHITE, TEX.wall);
        }
      }
    }
  }

  #splat(s, { axis, x, y, z, r, color }) {
    if (axis === 'z') s.flat(x, y, z, r, TEX.splat, color, 0.9);
    else if (axis === 'x') s.quad([x, y - r, z - r], [x, y + r, z - r], [x, y + r, z + r], [x, y - r, z + r], TEX.splat, color, 0.95);
    else s.quad([x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], TEX.splat, color, 0.95);
  }

  #ball(s, ball) {
    const { game } = this;
    const { x, y } = ballAt(ball, ball.at);
    const mine = ball.side === game.side;
    // O'z sharimiz qurol og'zidan chiqib, nishon chizig'iga qo'shiladi
    if (mine && ball.at - ball.t < 0.03) return;
    const off = mine ? Math.max(0, 1 - (ball.at - ball.t) / 0.3) : 0;
    s.flat(x, y, 0.2, 1.8, TEX.shadow, DARK, 0.5);
    s.sprite(x - ball.dy * off * 2.6, y + ball.dx * off * 2.6, 10.2 - off * 2.4, BALL * (1.05 - off * 0.75), TEX.ball, rgb(mine ? game.me.color : game.peer.color));
  }

  #rival(s, p, dt, safe, stains) {
    const { game } = this;
    const step = Math.hypot(p.x - this.last.x, p.y - this.last.y);
    this.last = { x: p.x, y: p.y };
    this.theirWalk += step * 0.32;
    const want = p.a ?? Math.atan2(game.pos.x - p.x, p.y - game.pos.y);
    const d = want - this.facing;
    this.facing += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14);
    const at = { x: p.x, y: p.y, yaw: this.facing };
    const flash = safe && Math.sin(performance.now() / 45) > 0;
    const body = flash ? WHITE : rgb(game.peer.color);
    const dark = body.map((c) => c * 0.62);
    const swing = Math.sin(this.theirWalk) * 1.5;
    s.flat(p.x, p.y, 0.25, 5.5, TEX.shadow, DARK, 0.75);
    s.box(at, [-1.5, swing, 0], [2.2, 2.6, 4.8], dark);
    s.box(at, [1.5, -swing, 0], [2.2, 2.6, 4.8], dark);
    s.box(at, [0, 0, 4.6], [6, 3.6, 5.6], body);
    s.box(at, [0, -2.4, 5.4], [3.6, 1.6, 4], DARK); // yelkadagi ballon
    s.box(at, [-3.6, 0.8, 5.6], [1.6, 3.4, 4], dark);
    s.box(at, [3.6, 1.2, 6.6], [1.6, 4.4, 2.2], dark);
    s.box(at, [2.6, 3.9, 7.4], [1.2, 5.4, 1.3], DARK); // qurol
    s.box(at, [2.6, 3.4, 8.7], [1.7, 1.7, 1.7], rgb(game.peer.color));
    s.box(at, [0, 0.2, 10.4], [4, 4, 3.8], body);
    s.box(at, [0, 2, 11.3], [3.4, 0.7, 1.7], DARK); // ko'zoynak
    s.box(at, [-0.8, 2.3, 12.2], [1.1, 0.3, 0.4], GREY);
    const paint = rgb(game.me.color);
    const spots = [[-1.4, 1.85, 8], [1.2, 1.85, 6], [0.2, 1.85, 9], [-1.2, 1.85, 5.4], [1.9, 1.85, 8.2]];
    for (let i = 0; i < stains; i++) s.box(at, spots[i % spots.length], [1.8, 0.3, 1.5], paint);
  }

  #label(g, p) {
    const { game, scene } = this;
    const at = scene.project(p.x, p.y, 15.6);
    if (!at || !game.sees) return; // devor ortida ismi sotib qo'ymasin
    g.textAlign = 'center';
    g.font = '700 13px system-ui, sans-serif';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,13,26,.8)';
    g.strokeText(game.peer.name, at.x, at.y);
    g.fillStyle = '#fff';
    g.fillText(game.peer.name, at.x, at.y);
  }

  #gun(g, w, h) {
    const { game } = this;
    const size = Math.min(1.15, w / 375);
    const x = w * 0.5 + 62 * size + Math.sin(this.walk) * 5, y = h - 128 + Math.abs(Math.cos(this.walk)) * 4 + this.kick * 16;
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.rotate(-0.2 - this.kick * 0.06);
    g.fillStyle = '#0c1428';
    g.beginPath();
    g.roundRect(-21, 10, 46, 160, 10);
    g.fill();
    g.fillStyle = '#26355c';
    g.beginPath();
    g.roundRect(-15, -66, 30, 130, 9);
    g.fill();
    g.fillStyle = '#3b4f85';
    g.beginPath();
    g.roundRect(-9, -84, 18, 60, 6);
    g.fill();
    g.fillStyle = '#0c1428';
    g.beginPath();
    g.ellipse(0, -82, 7, 4, 0, 0, 7);
    g.fill();
    // bo'yoq idishi: qancha shar qolganini ko'rsatadi
    g.fillStyle = 'rgba(220,232,255,.28)';
    g.beginPath();
    g.roundRect(-24, -30, 48, 46, 18);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = game.me.color;
    const full = game.ammo;
    g.fillRect(-24, 16 - 46 * full, 48, 46 * full);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.fillRect(-15, -22, 6, 22);
    if (this.kick > 0.55) {
      g.fillStyle = game.me.color;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc((i - 2) * 9, -96 - (i % 2) * 9, 5, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }

  #screenStains(g, dt) {
    this.stains = this.stains.filter((s) => (s.life -= dt) > 0);
    for (const s of this.stains) {
      g.save();
      g.globalAlpha = Math.min(0.88, s.life);
      g.translate(s.x, s.y + (2.6 - s.life) * 14); // sekin oqib tushadi
      g.rotate(s.turn);
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(0, 0, s.r * 0.62, 0, 7);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7, d = s.r * (0.6 + (i * 7 % 5) * 0.1);
        g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        g.arc(Math.cos(a) * d, Math.sin(a) * d, s.r * (0.12 + (i % 3) * 0.06), 0, 7);
      }
      g.fill();
      g.restore();
    }
  }

  #aim(g, w, h) {
    const { locked } = this.game;
    const x = w / 2, y = h * HORIZON, r = locked ? 13 : 17;
    for (const [color, width] of [['rgba(8,13,26,.7)', 5], [locked ? '#ffe14a' : '#ffffff', 2.5]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      if (locked) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g.moveTo(x + dx * (r - 8), y + dy * (r - 8));
        g.lineTo(x + dx * (r + 3), y + dy * (r + 3));
      }
      g.stroke();
    }
  }

  /** Raqib ko'rish maydonidan tashqarida: qaysi tomonga burilish kerak. */
  #pointer(g, w, h) {
    const { pos, theirs, yaw, peer } = this.game;
    const d = Math.atan2(theirs.x - pos.x, pos.y - theirs.y) - yaw;
    const rel = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(rel) < Math.atan(1 / this.scene.fx)) return;
    const way = Math.sign(rel);
    g.save();
    g.translate(way > 0 ? w - 26 : 26, h * HORIZON);
    g.scale(way * (1 + Math.sin(performance.now() / 130) * 0.1), 1);
    g.fillStyle = peer.color;
    g.strokeStyle = 'rgba(8,13,26,.8)';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-10, -20);
    g.lineTo(14, 0);
    g.lineTo(-10, 20);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  /** Joystik: barmoq bosgan joyda paydo bo'ladi. */
  #stick(g, h) {
    const { stick, x: ix, y: iy } = this.game.input;
    const R = 46;
    const home = document.getElementById('duel-pad').getBoundingClientRect();
    const x = stick?.x ?? home.left + (home.width < 350 ? 54 : 76), y = stick?.y ?? Math.min(h - 60, home.top + home.height / 2);
    g.globalAlpha = stick ? 0.9 : 0.6;
    g.fillStyle = 'rgba(24,34,60,.75)';
    g.strokeStyle = '#8495c2';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = this.game.me.color;
    g.beginPath();
    g.arc(x + ix * R * 0.6, y + iy * R * 0.6, 21, 0, 7);
    g.fill();
    g.globalAlpha = 1;
  }
}
