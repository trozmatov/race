import { BALL, ballAt, firstBlock, GIFT_TIME } from '../../shared/duel.js';
import { rgb, scene3d, TEX } from './gl3d.js';
import { human } from './human.js';
import { QASR } from './mansion.js';
import { sides } from './shapes.js';
import { ringHand } from './ringart.js';
import { watchArt } from './watchart.js';
import { giftGlow, giftStand, giftWatch } from './watch.js';

const EYE = 11.2; // ko'z balandligi
const FENCE = 24, WALL = 19, CRATE = 14; // hammasi ko'zdan baland: ko'ringan raqibga shar yetadi
const TILE = 10;
const CONTAINERS = ['#9a8f7c', '#7c9186', '#93808f'].map((c) => rgb(c)); // o'yinchilar rangidan xira
const BONUS = { shield: ['🛡️', 'qalqon', rgb('#8fe3ff')], triple: ['🎯', '3 tomonga', rgb('#ffe14a')] };
const MAP_COLORS = { 1: '#c98b45', t: '#4fa67c', b: '#7f8fc4', l: '#b98a5c', g: '#4f8a52', y: '#4f8a52', w: '#ffd98a', f: '#7f7392', T: '#8b6a4e', C: '#8b8f9a', c: '#7f8aa0', o: '#5fb4dc', B: '#8b6a4e' };
const MAP_W = 74; // px: mini-xarita eni
const HORIZON = 0.43; // pastini tugmalar egallaydi
const MAX_SPLATS = 90;
const WHITE = [1, 1, 1], DARK = rgb('#0f182c'), GREY = rgb('#c8d3e6');

const HOUSE = 44, SNOW_WALL = 15, VAN = 14.5; // balandliklar
const NEON = ['#39d5e8', '#b78bff', '#ffb04a'].map((c) => rgb(c));
const VANS = ['#8a93a8', '#7d8f8a', '#9a8a7a', '#75819c'].map((c) => rgb(c));
const FIR = rgb('#2f6b4f'), FIR_SNOW = rgb('#dfe9f8'), TRUNK = rgb('#5b3d27'), TYRE = rgb('#161a26'), GLASS = rgb('#27385f'), LAMP = rgb('#ffd98a');

// Xaritalar ko'rinishi. floor: [rasm, rang, ikkinchi katak yorug'ligi], fence: [balandlik, qator, rasmlar, rang]
const LOOKS = {
  qasr: QASR,
  ombor: {
    sky: ['#0b1230', '#46367c'], fog: [0.13, 0.12, 0.2], floor: [TEX.floor, WHITE, 0.88], roof: rgb('#4a4657'), wall: WHITE,
    fence: [FENCE, FENCE / 2, [TEX.fence], WHITE],
  },
  shahar: {
    sky: ['#050818', '#232a5c'], fog: [0.07, 0.08, 0.18], floor: [TEX.floor, rgb('#a9b4d8'), 0.94], roof: rgb('#2b3150'), wall: rgb('#a4adc9'),
    fence: [33, 11, [TEX.windows, TEX.windows2, TEX.windows2, TEX.windows2, TEX.windows], rgb('#c3cbe6')], stars: true,
    ground(s, { w, h, k }) {
      const line = (x, y, lw, lh) => s.quad([x, y + lh, 0.03], [x + lw, y + lh, 0.03], [x + lw, y, 0.03], [x, y, 0.03], TEX.plain, GREY, 0.8, 0.7);
      for (let y = 4; y < h; y += 14) line(w / 2 - 0.6, y, 1.2, 7);
      for (const y of [80 * k, h - 80 * k - 6]) for (let x = 60 * k; x < 92 * k; x += 5) line(x, y, 2.6, 6); // piyodalar yo'lagi
      // ko'cha chiroqlari yorug'i
      for (const [x, y] of [[57, 28], [93, 28], [15, 40], [138, 52], [54, 82], [96, 70], [14, 78], [75, 90]]) {
        for (const at of [y * k, h - y * k]) s.flat(x * k, at, 0.04, 18, TEX.shadow, LAMP, 0.34);
      }
    },
  },
  qor: {
    sky: ['#2c4a7d', '#9db9dd'], fog: [0.62, 0.72, 0.86], floor: [TEX.snow, rgb('#a9bddf'), 0.97], roof: rgb('#6b4a30'), wall: WHITE,
    fence: [22, 11, [TEX.ice], rgb('#a3b8dc')], flakes: true,
    ground(s, { w, h, k: wide }) { // muzlagan ko'l
      const R = 32;
      for (let y = -R; y < R; y += 2) {
        const half = Math.sqrt(R * R - (y + 1) ** 2) * 1.1, x = w / 2, cy = h / 2 + y;
        s.quad([x - half, cy + 2, 0.03], [x + half, cy + 2, 0.03], [x + half, cy, 0.03], [x - half, cy, 0.03], TEX.plain, rgb('#6f9fd2'));
      }
      for (const [x0, y0, lw, turn] of [[66, 98, 14, 0.4], [84, 119, 17, -0.5], [62, 114, 9, 1.2], [88, 100, 10, 2]]) {
        const x = x0 * wide, y = y0 * wide;
        const c = Math.cos(turn) * lw / 2, k = Math.sin(turn) * lw / 2;
        s.quad([x - c, y - k + 0.5, 0.05], [x + c, y + k + 0.5, 0.05], [x + c, y + k, 0.05], [x - c, y - k, 0.05], TEX.plain, WHITE, 1, 0.6);
      }
    },
  },
};

function van(s, b) {
  const long = b.h > b.w, at = { x: b.x + b.w / 2, y: b.y + b.h / 2, yaw: long ? 0 : Math.PI / 2 };
  const [wide, len] = long ? [b.w, b.h] : [b.h, b.w];
  s.box(at, [0, 0, 1.4], [wide, len, VAN - 1.4], VANS[b.id % VANS.length]);
  s.box(at, [0, len * 0.27, 8.4], [wide + 0.15, len * 0.3, 3.6], GLASS); // yon oynalar
  s.box(at, [0, 0.05, 8.4], [wide * 0.84, len + 0.15, 3.6], GLASS); // old va orqa oyna
  s.box(at, [0, 0, 5.4], [wide + 0.1, len + 0.1, 0.7], GREY);
  for (const side of [-1, 1]) {
    s.box(at, [side * wide * 0.32, len / 2 - 0.4, 3], [1.6, 1.1, 1.4], LAMP);
    for (const end of [-1, 1]) s.box(at, [side * (wide / 2 - 0.7), end * len * 0.3, 0], [1.6, 3.2, 3.2], TYRE);
  }
}

function fir(s, b) {
  const at = { x: b.x + b.w / 2, y: b.y + b.h / 2, yaw: b.id * 0.7 };
  s.flat(at.x, at.y, 0.06, 6.5, TEX.shadow, DARK, 0.5);
  s.box(at, [0, 0, 0], [2, 2, 3], TRUNK);
  [[8, 2.4, 4.6], [7.2, 7, 4.6], [6, 11.6, 4.4], [4.2, 16, 4], [2, 20, 3.4]].forEach(([size, z, tall], i) => {
    s.box(at, [0, 0, z], [size, size, tall], FIR, TEX.plain);
    s.box({ ...at, yaw: at.yaw + i * 0.4 }, [0, 0, z + tall - 0.7], [size * 0.96, size * 0.96, 0.8], FIR_SNOW);
  });
}

/** Jangni o'yinchi ko'zi bilan chizadi: 3D sahna, ustidan qurol, nishon va ekranga tekkan bo'yoqlar. */
export class DuelView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.scene = scene3d();
    this.splats = [];
    this.stains = [];
    this.walk = this.kick = this.theirWalk = this.pace = 0;
    this.last = { x: game.theirs.x, y: game.theirs.y };
    this.mine = { ...game.pos };
    this.facing = game.side ? 0 : Math.PI;
    this.look = LOOKS[game.arena.look] ?? LOOKS.ombor;
    this.scene.fog = this.look.fog;
    this.scene.bake(() => {
      this.#arena(this.scene);
      if (this.look.build) this.look.build(this.scene, game.arena);
      else for (const b of game.blocks) if (b.hp === Infinity) this.#wall(this.scene, b);
    });
  }

  get ok() {
    return !!this.scene.gl;
  }

  shoot() {
    this.kick = 1;
  }

  /** Boshqa joyga ko'chirildik: qadam tebranishi sakramasin. */
  jump() {
    this.mine = { ...this.game.pos };
  }

  /** Shar to'siqqa tekkan joydagi dog'. block: to'siq yoki 'out' (maydon devori) */
  splat(x, y, color, block) {
    if ('typQ'.includes(block.kind)) return this.floorSplat(x, y, color, 1); // daraxt va ustunning tekis tomoni yo'q
    const z = 9.5, r = 2.6 + Math.random() * 1.2;
    const box = block === 'out' ? { x: 0, y: 0, w: this.game.arena.w, h: this.game.arena.h } : block;
    const x1 = box.x + box.w, y1 = box.y + box.h;
    const sides = [[Math.abs(x - box.x), 'x', box.x, -1], [Math.abs(x - x1), 'x', x1, 1], [Math.abs(y - box.y), 'y', box.y, -1], [Math.abs(y - y1), 'y', y1, 1]];
    const [, axis, plane, way] = sides.reduce((a, b) => (b[0] < a[0] ? b : a));
    const out = plane + way * (block === 'out' ? -0.3 : 0.3);
    const inside = (n, lo, hi) => (hi - lo < r * 2 ? (lo + hi) / 2 : Math.min(hi - r, Math.max(lo + r, n)));
    this.#keep({
      axis, color: rgb(color), r, z, block: block === 'out' ? null : block,
      x: axis === 'x' ? out : inside(x, box.x, x1), y: axis === 'y' ? out : inside(y, box.y, y1),
    });
  }

  floorSplat(x, y, color, n = 3) {
    for (let i = 0; i < n; i++) {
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
    sky.addColorStop(0, this.look.sky[0]);
    sky.addColorStop(1, this.look.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    s.begin(w, h, r.dpr ?? window.devicePixelRatio ?? 1, { x: pos.x, y: pos.y, z: EYE + bob }, game.yaw, HORIZON);
    if (this.look.stars) this.#stars(g);
    if (this.look.clouds) this.#clouds(g);
    if (this.look.flakes) this.#flakes(s);
    for (const b of game.blocks) if (b.hp > 0 && b.hp !== Infinity) this.#crate(s, b);
    for (const p of this.splats) if (!p.block || p.block.hp > 0) this.#splat(s, p);
    for (const ball of game.balls) this.#ball(s, ball);
    if (game.bonus) this.#bonus(s, t);
    this.#rival(s, theirs, dt, game.safe[1 - side] > t, game.hits[side]);
    if (game.gift) {
      const { gift, arena } = game, now = performance.now() / 1000, on = t >= gift.at - 5; // sanoq paytidayoq ko'rinib turadi
      giftStand(s, arena.gift);
      if (on && gift.holder === 1 - side) giftWatch(s, theirs, 13.5, now, pos, 0.7); // raqib boshi ustida
      if (on && gift.holder === null) {
        giftWatch(s, gift, gift.x === arena.gift.x && gift.y === arena.gift.y ? 4.4 : 1.2, now, pos);
        giftGlow(s, gift, now);
      }
    }
    if (game.shield[1 - side]) s.sprite(theirs.x, theirs.y, 8, 9, TEX.ball, BONUS.shield[2], 0.32);
    s.end();
    g.drawImage(s.canvas, 0, 0, w, h);

    this.#label(g, theirs);
    if (game.bonus) this.#bonusLabel(g, t);
    if (game.gift && !game.over) this.#giftLabel(g, t, w, h);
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
    if (game.arena.big) this.#map(g, t);
    this.#stick(g, h);
  }

  #stars(g) {
    const { x, y } = this.game.pos;
    const far = (a, up) => this.scene.project(x + Math.sin(a) * 1000, y - Math.cos(a) * 1000, up);
    g.fillStyle = '#cdd8ff';
    for (let i = 0; i < 90; i++) {
      const p = far(i * 2.4, 330 + (i * 211 % 900));
      if (p) g.fillRect(p.x, p.y, 1 + i % 2, 1 + i % 2);
    }
    for (const a of [0.35, 0.35 + Math.PI]) { // ikkala boshlanish tomonidan ham oy ko'rinsin
      const p = far(a, 620);
      if (!p) continue;
      for (const [r, color] of [[34, 'rgba(255,240,200,.14)'], [19, '#fff0c8']]) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, 7);
        g.fill();
      }
    }
  }

  /** Kunbotar osmoni: quyosh va cho'zilgan bulutlar. */
  #clouds(g) {
    const { x, y } = this.game.pos;
    const far = (a, up) => this.scene.project(x + Math.sin(a) * 1000, y - Math.cos(a) * 1000, up);
    for (const a of [0.5, 0.5 + Math.PI]) { // ikkala tomonga teng
      const p = far(a, 210);
      if (!p) continue;
      for (const [r, color] of [[70, 'rgba(255,226,160,.18)'], [42, 'rgba(255,226,160,.3)'], [24, '#fff0c4']]) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, 7);
        g.fill();
      }
    }
    for (let i = 0; i < 26; i++) {
      const p = far(i * 1.7, 150 + (i * 173) % 620);
      if (!p) continue;
      g.fillStyle = i % 2 ? 'rgba(255,205,180,.3)' : 'rgba(255,236,220,.24)';
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.ellipse(p.x + (j - 1.5) * 26, p.y + (j * 5) % 8, 34 - j * 4, 6 + j % 2 * 3, 0, 0, 7);
        g.fill();
      }
    }
  }

  /** Qor: ko'z atrofidagi kub ichida aylanib tushaveradi. */
  #flakes(s) {
    const { x, y } = this.game.pos, now = performance.now() / 1000, D = 70;
    const wrap = (n, mid) => mid + ((n - mid) % D + D * 1.5) % D - D / 2;
    for (let i = 0; i < 80; i++) {
      const fx = wrap(i * 37.7 + Math.sin(now + i) * 1.5, x), fy = wrap(i * 61.3, y);
      if (Math.hypot(fx - x, fy - y) < 12) continue; // ko'zga kirib, nishonni to'smasin
      s.sprite(fx, fy, 30 - (i * 7.3 + now * (5 + i % 4)) % 30, 0.22, TEX.plain, WHITE, 0.85);
    }
  }

  #arena(s) {
    const { look } = this;
    const { w, h, house } = this.game.arena;
    for (let x = 0; x < w; x += TILE) {
      for (let y = 0; y < h; y += TILE) {
        s.quad([x, y + TILE, 0], [x + TILE, y + TILE, 0], [x + TILE, y, 0], [x, y, 0], look.floor[0], look.floor[1], (x + y) / TILE % 2 ? 1 : look.floor[2]);
      }
    }
    look.ground?.(s, this.game.arena);
    if (house && !look.build) { // bino: tom va ichidagi soya (poldan keyin: shaffof)
      const { x, y } = house, x1 = x + house.w, y1 = y + house.h;
      s.quad([x, y1, 0.05], [x1, y1, 0.05], [x1, y, 0.05], [x, y, 0.05], TEX.plain, DARK, 1, 0.45);
      s.quad([x, y1, WALL], [x1, y1, WALL], [x1, y, WALL], [x, y, WALL], TEX.plain, look.roof);
    }
    const [tall, step, texs, color] = look.fence;
    for (let z = 0; z < tall; z += step) {
      const tex = (i) => texs[(i * 7 + z / step * 3) % texs.length];
      for (let x = 0; x < w; x += TILE) {
        s.quad([x, 0, z], [x + TILE, 0, z], [x + TILE, 0, z + step], [x, 0, z + step], tex(x / TILE), color, 0.95);
        s.quad([x + TILE, h, z], [x, h, z], [x, h, z + step], [x + TILE, h, z + step], tex(x / TILE), color, 0.95);
      }
      for (let y = 0; y < h; y += TILE) {
        s.quad([0, y + TILE, z], [0, y, z], [0, y, z + step], [0, y + TILE, z + step], tex(y / TILE), color, 0.78);
        s.quad([w, y, z], [w, y + TILE, z], [w, y + TILE, z + step], [w, y, z + step], tex(y / TILE), color, 0.78);
      }
    }
  }

  #crate(s, b) {
    const light = 0.75 + b.hp * 0.08;
    s.box({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, [0, 0, 0], [b.w, b.h, CRATE], [light, light, light], b.hp < 3 ? TEX.cracked : TEX.crate);
  }

  #wall(s, b) {
    if (b.kind === 'G') return; // giftStand chizadi
    if (b.kind === 'v') return van(s, b);
    if (b.kind === 't') return fir(s, b);
    if (b.kind === 'k') return sides(s, b, WALL, 2, [TEX.container], CONTAINERS[b.id % CONTAINERS.length]);
    if (b.kind === 'l') return sides(s, b, WALL, 2, [TEX.log], WHITE);
    if (b.kind === 's') return sides(s, b, SNOW_WALL, 2, [TEX.ice], WHITE);
    if (b.kind !== 'b') return sides(s, b, WALL, 2, [TEX.wall], this.look.wall);
    sides(s, b, HOUSE, 4, [TEX.windows, TEX.windows2, TEX.windows2], WHITE);
    // peshtaxta ustidagi neon chiziq
    const neon = NEON[b.id % NEON.length];
    s.box({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, [0, 0, 15], [b.w + 0.8, b.h + 0.8, 0.9], neon);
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
    this.pace += (Math.min(1, step / Math.max(dt, 0.004) / 24) - this.pace) * Math.min(1, dt * 10);
    s.flat(p.x, p.y, 0.45, 5, TEX.shadow, DARK, 0.7);
    human(s, { x: p.x, y: p.y, yaw: this.facing }, {
      color: rgb(game.peer.color), walk: this.theirWalk, pace: this.pace, ring: game.peer.ring,
      paint: [rgb(game.me.color), stains], flash: safe && Math.sin(performance.now() / 45) > 0,
    });
  }

  /** Markazdagi taglik; vaqti kelsa, ustida bonus aylanadi. */
  #bonus(s, t) {
    const { arena, bonus } = this.game;
    const { x, y } = arena.bonus;
    const on = t >= bonus.at && bonus.kind;
    const color = on ? BONUS[bonus.kind][2] : GREY;
    s.box({ x, y }, [0, 0, 0], [7, 7, 1.2], color);
    if (!on) return;
    const now = performance.now() / 1000;
    s.flat(x, y, 1.3, 9 + Math.sin(now * 4), TEX.shadow, color, 0.5);
    s.box({ x, y, yaw: now * 2 }, [0, 0, 6 + Math.sin(now * 3)], [4, 4, 4], color);
  }

  #bonusLabel(g, t) {
    const { game, scene } = this;
    const { x, y } = game.arena.bonus;
    const at = scene.project(x, y, 15);
    const wait = Math.ceil(game.bonus.at - t);
    if (!at || at.k < 1.2 || firstBlock(game.pos, game.arena.bonus, game.blocks)) return;
    if (wait > 5 || !game.bonus.kind) return;
    this.#text(g, wait > 0 ? String(wait) : BONUS[game.bonus.kind].slice(0, 2).join(' '), at.x, at.y, 15);
  }

  /** Jonlar: bo'laklarga bo'lingan chiziq. */
  #lives(g, x, y, w, h, life) {
    const n = this.game.arena.lives, gap = 3, one = (w - gap * (n - 1)) / n;
    g.fillStyle = 'rgba(8,13,26,.8)';
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    for (let i = 0; i < n; i++) {
      g.fillStyle = i >= life ? 'rgba(132,149,194,.35)' : life === 1 ? '#ff5b5b' : life < n ? '#ffe14a' : '#35f28a';
      g.fillRect(x + i * (one + gap), y, one, h);
    }
  }

  /** Soatgacha masofa (devor ortidan ham ko'rinadi) va kim olayotgani. */
  #giftLabel(g, t, w, h) {
    const { pos, side, peer, theirs } = this.game;
    if (t < this.game.gift.at - 5) return;
    const away = this.game.gift.holder === 1 - side, mine = this.game.gift.holder === side;
    const gift = away ? { ...this.game.gift, x: theirs.x, y: theirs.y } : this.game.gift;
    const at = this.scene.project(gift.x, gift.y, away ? 22 : 15.5);
    const far = Math.round(Math.hypot(gift.x - pos.x, gift.y - pos.y) / 4);
    if (at && !mine) this.#text(g, far > 4 ? `⌚ ${far} m` : '⌚ Cartier Panthère', Math.min(w - 60, Math.max(far > 4 ? 30 : 75, at.x)), Math.max(230, at.y), 15);
    if (gift.holder === null) return;
    const k = Math.min(1, Math.max(0, (gift.held[gift.holder] + Math.max(0, t - gift.since)) / GIFT_TIME));
    const bw = Math.min(250, w * 0.66), x = (w - bw) / 2, y = h * 0.56;
    this.#text(g, mine ? `Soat sizda! Yana ${Math.ceil(GIFT_TIME * (1 - k))} soniya` : `Soat raqibda: ${peer.name}ni to‘xtating! ${Math.ceil(GIFT_TIME * (1 - k))}`, w / 2, y - 12, 15);
    g.fillStyle = 'rgba(8,13,26,.8)';
    g.beginPath();
    g.roundRect(x - 3, y - 3, bw + 6, 18, 9);
    g.fill();
    g.fillStyle = mine ? '#35f28a' : '#ff5b5b';
    g.beginPath();
    g.roundRect(x, y, Math.max(12, bw * k), 12, 6);
    g.fill();
    if (mine) g.drawImage(watchArt(), x - 38, y - 27, 35, 56);
  }

  #text(g, text, x, y, size, align = 'center') {
    g.textAlign = align;
    g.font = `700 ${size}px system-ui, sans-serif`;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,13,26,.8)';
    g.strokeText(text, x, y);
    g.fillStyle = '#fff';
    g.fillText(text, x, y);
  }

  /** Mini-xarita: o'z tomonimiz pastda. Raqib faqat ko'rinib turganda yoki hozirgina otganda chiqadi. */
  #map(g, t) {
    const { game } = this;
    const { arena, pos, theirs, side, bonus } = game;
    const k = MAP_W / arena.w, mw = MAP_W, mh = arena.h * k;
    const top = document.getElementById('duel-hud').getBoundingClientRect().bottom + 8;
    g.save();
    g.translate(10, top);
    g.fillStyle = 'rgba(12,18,36,.72)';
    g.strokeStyle = 'rgba(132,149,194,.8)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(-3, -3, mw + 6, mh + 6, 6);
    g.fill();
    g.stroke();
    g.save();
    if (side) { // tepadan boshlagan o'yinchi uchun aylantiramiz
      g.translate(mw, mh);
      g.rotate(Math.PI);
    }
    g.scale(k, k);
    const { house } = arena, big = arena.w / 150; // belgilar xarita kattaligiga qaramaydi
    g.fillStyle = 'rgba(132,149,194,.25)';
    g.fillRect(house.x, house.y, house.w, house.h);
    for (const b of game.blocks) {
      if (b.hp <= 0) continue;
      g.fillStyle = MAP_COLORS[b.kind] ?? '#a9b6d6';
      g.fillRect(b.x, b.y, b.w, b.h);
    }
    const dot = (x, y, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r * big, 0, 7);
      g.fill();
    };
    if (bonus && t >= bonus.at) dot(arena.bonus.x, arena.bonus.y, 6 + Math.sin(performance.now() / 150) * 2, '#ffe14a');
    const { gift } = game;
    if (gift && gift.holder === null && t >= gift.at - 5) { // soat: miltillab turgan oq-qizil belgi
      dot(gift.x, gift.y, 10 + Math.sin(performance.now() / 150) * 2, '#ffffff');
      dot(gift.x, gift.y, 6.5, '#d3263c');
    }
    if (game.known && !game.over) {
      dot(theirs.x, theirs.y, 9.5, '#ffffff');
      dot(theirs.x, theirs.y, 7, game.peer.color);
    }
    g.translate(pos.x, pos.y);
    g.rotate(game.yaw);
    g.scale(big, big);
    g.fillStyle = game.me.color;
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(8, 9);
    g.lineTo(0, 5);
    g.lineTo(-8, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    const have = [game.shield[side] && '🛡️ qalqon', game.triple[side] > 0 && `🎯 ×${game.triple[side]}`].filter(Boolean);
    this.#lives(g, -1, mh + 12, mw + 2, 9, game.life[side]);
    have.forEach((text, i) => this.#text(g, text, -2, mh + 40 + i * 20, 14, 'left'));
    g.restore();
  }

  #label(g, p) {
    const { game, scene } = this;
    const at = scene.project(p.x, p.y, 17.6);
    if (!at || !game.sees) return; // devor ortida ismi sotib qo'ymasin
    this.#text(g, game.peer.ring ? `${game.peer.name} 💍` : game.peer.name, at.x, at.y, 13);
    if (game.arena.lives) this.#lives(g, at.x - 21, at.y + 5, 42, 5, game.life[1 - game.side]);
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
    if (game.me.ring) ringHand(g, performance.now() / 1000, game.me.color);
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
