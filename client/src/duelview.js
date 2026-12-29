// "Bo'yoq jangi" ko'rinishi: o'yinchi ko'zi bilan. Xaritalar: duelworld.js va mansion.js. Qoidalar bu yerda yo'q: hammasi game (DuelGame) dan o'qiladi.
import { BALL, ballAt, firstBlock, GIFT_TIME } from '../../shared/duel.js';
import { bonusGeos, buildDuel, crateGeo, lookOf } from './duelworld.js';
import { DUEL, MOODS, QUALITY, quality } from './grafika.js';
import { buildHuman, drawHuman, hand, marker, sleeve } from './human.js';
import { rnd, Sparks } from './sparks.js';
import { Geo, mat4, mul, rgb, SHAPE, stand, theStage, vivid } from './stage.js';
import { MAT } from './textures.js';
import { buildWatch, drawWatch, watchGlow } from './watch.js';
import { watchArt } from './watchart.js';

const EYE = 11.2; // ko'z balandligi
const BONUS = { shield: ['🛡️', 'qalqon', rgb('#8fe3ff')], triple: ['🎯', '3 tomonga', rgb('#ffe14a')] };
const MAP_COLORS = { 1: '#c98b45', t: '#4fa67c', b: '#7f8fc4', l: '#b98a5c', g: '#4f8a52', y: '#4f8a52', w: '#ffd98a', f: '#7f7392', T: '#8b6a4e', C: '#8b8f9a', c: '#7f8aa0', o: '#5fb4dc', B: '#8b6a4e' };
const MAP_W = 74; // px: mini-xarita eni
const HORIZON = 0.43; // pastini tugmalar egallaydi
const MAX_SPLATS = 90;
const WHITE = [1, 1, 1], GREY = rgb('#aeb9cf');

/** O'z qo'limizdagi to'pponcha: idishi shaffof ko'rinishi uchun faqat ramkadan iborat, ichidagi bo'yoq alohida shakl */
function ownGun(ring) {
  const g = new Geo(16000);
  marker(g, 0, 0, false);
  g.paint(rgb('#39435f'));
  for (const [z, r] of [[0.72, 0.8], [2.0, 0.8]]) g.loft([[0, 2.25, z, r * 0.6, r * 0.6], [0, 2.25, z + 0.02, r, r], [0, 2.25, z + 0.16, r, r], [0, 2.25, z + 0.18, r * 0.6, r * 0.6]], 26);
  g.loft([[0, 2.25, 0.4, 0.3, 0.3], [0, 2.25, 0.74, 0.42, 0.42]], 14);
  g.loft([[0, 2.25, 2.16, 0.6, 0.6], [0, 2.25, 2.3, 0.32, 0.32], [0, 2.25, 2.32, 0.02, 0.02]], 18);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52, x = Math.cos(a) * 0.72, y = 2.25 + Math.sin(a) * 0.72; g.tube([x, y, 0.8, 0.06, x, y, 2.08, 0.06], 2, 6); }
  g.paint(rgb('#dfe9ff'), MAT.plain, { glow: 0.15 });
  g.loft([[0, 2.25, 0.86, 0.3, 0.3], [0, 2.25, 0.87, 0.18, 0.18], [0, 2.25, 2.0, 0.18, 0.18]], 10);
  g.block(-0.05, 0.05, 1.5, 1.62, 0.6, 0.82, 0.02); // nishon ustunchasi
  sleeve(g, [2.5, -2.6, -3.4], [0.35, 1.2, -1.35], 0.95, 0.56);
  hand(g, [0.03, 1.72, -1.0], 0.92);
  sleeve(g, [-3.4, -1.4, -3.3], [-0.32, 3.1, -1.05], 0.95, 0.54);
  hand(g, [0, 3.62, -0.78], 0.88, ring);
  return g;
}
function paintLevel() { // z: 0..1
  const g = new Geo(1200);
  g.paint(WHITE, MAT.plain, { tint: 1, glow: 0.35 });
  g.lathe(0, 0, [[0, 0.05], [0.01, 0.64], [0.99, 0.64], [1, 0.05]], 24);
  return g;
}
function ball() {
  const g = new Geo(2500);
  g.paint(WHITE, MAT.plain, { tint: 1, glow: 0.35 });
  g.lathe(0, 0, [-1, -0.92, -0.7, -0.4, 0, 0.4, 0.7, 0.92, 1].map((t) => [t, Math.sqrt(Math.max(0.0003, 1 - t * t))]), 20);
  return g;
}

let kit = null; // hamma janglarga umumiy shakllar
function getKit(stage) {
  if (kit) return kit;
  const bonus = bonusGeos(), m = (g) => stage.mesh(g);
  kit = {
    human: buildHuman(stage), gun: m(ownGun(false)), ringGun: m(ownGun(true)), level: m(paintLevel()), ball: m(ball()), gift: buildWatch(stage),
    crate: m(crateGeo(false)), cracked: m(crateGeo(true)), base: m(bonus.base), shield: m(bonus.shield), triple: m(bonus.triple), splats: stage.mesh(new Geo(MAX_SPLATS * 6), true),
  };
  return kit;
}
/** Xonada Jang tanlanganda oldindan tayyorlaydi */
export function warmDuel() {
  const stage = theStage();
  if (!stage.gl) return;
  stage.setQuality(QUALITY[quality.id]);
  stage.need(['plain', 'cloth', 'bark', 'splat', 'watch', 'link', 'crate', 'cracked', 'concrete', 'metal'].map((n) => MAT[n]));
  getKit(stage);
}

const HAND = mat4(), LOCAL = mat4(), UNIT = mat4();

export class DuelView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.stage = theStage();
    this.splats = [];
    this.stains = [];
    this.walk = this.kick = this.shiver = this.sway = this.theirWalk = this.pace = 0;
    this.last = { x: game.theirs.x, y: game.theirs.y };
    this.mine = { ...game.pos };
    this.lastYaw = game.yaw;
    this.facing = game.side ? 0 : Math.PI;
    this.eye = { x: 0, y: 0, z: EYE };
    this.breeze = [0.2, 0.5];
    this.fx = new Sparks();
    this.myPaint = vivid(rgb(game.me.color));
    this.theirPaint = vivid(rgb(game.peer.color));
    this.mySleeve = this.myPaint.map((v) => v * 0.8);
    this.fresh = true; // dog'lar o'zgardi
    if (!this.ok) return;
    const { stage } = this, look = lookOf(game.arena);
    warmDuel();
    stage.need(look.layers.map((n) => MAT[n]));
    this.mood = MOODS[look.mood];
    this.lamp = look.lamp?.(game.arena) ?? (() => 0);
    this.world = [stage.mesh(buildDuel(game.arena, this.lamp))];
    this.#light();
  }

  destroy() {
    for (const m of this.world ?? []) this.stage.free(m);
    this.world = [];
  }

  get ok() {
    return !!this.stage.gl;
  }

  #light() {
    const { w, h } = this.game.arena, { theirs } = this.game, R = Math.hypot(w, h) / 2 + 12;
    this.stage.light(this.mood, [w / 2, h / 2, 8, R, R, 320], [theirs.x, theirs.y, 8, 16, 18, 60]);
  }

  /** Shu nuqtadagi chiroq yorug'i: raqib va shar xonada qorayib qolmaydi */
  #lit(x, y, z = 9) {
    return this.lamp(x, y, z) * 0.95;
  }

  shoot() {
    this.kick = 1;
    const { yaw } = this.game, { fx, eye } = this, f = [Math.sin(yaw), -Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)];
    for (let i = 0; i < 7; i++) fx.spawn(eye.x + f[0] * 9 + s[0] * 1.6 + rnd(-0.3, 0.3), eye.y + f[1] * 9 + s[1] * 1.6 + rnd(-0.3, 0.3), eye.z - 2.2, 7, 2, 0.3, 0.2, SHAPE.chip, 0.2, this.myPaint, 9);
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
      axis, way: block === 'out' ? -way : way, color: rgb(color), r, z, block: block === 'out' ? null : block,
      x: axis === 'x' ? out : inside(x, box.x, x1), y: axis === 'y' ? out : inside(y, box.y, y1),
    });
  }

  floorSplat(x, y, color, n = 3) {
    for (let i = 0; i < n; i++) {
      this.#keep({ axis: 'z', color: rgb(color), r: 2 + Math.random() * 3, x: x + (Math.random() - 0.5) * 9, y: y + (Math.random() - 0.5) * 9, z: 0.34 });
    }
  }

  #keep(splat) {
    this.splats.push({ ...splat, turn: Math.random() * 6.3 });
    if (this.splats.length > MAX_SPLATS) this.splats.shift();
    this.fresh = true;
    const n = Math.round(DUEL.splash * 0.4 * QUALITY[quality.id].particles) + 2;
    for (let i = 0; i < n; i++) this.fx.spawn(splat.x, splat.y, splat.z + 0.3, 13, 5, 0.6, 0.3, SHAPE.chip, 0, splat.color, 8);
  }

  burst(x, y, colors, n) {
    const { fx } = this, paints = colors.map((c) => rgb(c)), many = Math.round(n * 1.3 * QUALITY[quality.id].particles) + 6;
    for (let i = 0; i < many; i++) fx.spawn(x + rnd(-1, 1), y + rnd(-1, 1), 9 + rnd(-2, 2), 20, 7, 0.9, i % 4 ? 0.42 : 0.9, i % 4 ? SHAPE.chip : SHAPE.star, i % 4 ? 0.1 : 0.9, paints[i % paints.length], 9);
    fx.spawn(x, y, 9, 0, 0.5, 0.5, 6, SHAPE.ring, 0.7, paints[0]);
  }

  /** O'zimizga tegdi: ekran bo'yaladi. */
  hurt(color) {
    const { w, h } = this.r;
    this.shiver = DUEL.shake;
    for (let i = 0; i < 6; i++) {
      this.stains.push({ x: (i % 2 ? 0.72 + Math.random() * 0.3 : Math.random() * 0.3) * w, y: (0.12 + Math.random() * 0.6) * h, r: 26 + Math.random() * 44, turn: Math.random() * 7, color, life: 2.6 });
    }
  }

  draw(dt, t) {
    const { r, game, stage, fx, eye } = this, { g, w, h } = r, { pos, theirs, side } = game, { calm } = r.effects;
    if (!this.ok) {
      g.fillStyle = '#0d1230';
      return g.fillRect(0, 0, w, h);
    }
    quality.tick(dt);
    stage.setQuality(QUALITY[quality.id]);
    if (stage.mood !== this.mood) this.#light();
    const now = performance.now() / 1000, time = now % 1000, moved = Math.hypot(pos.x - this.mine.x, pos.y - this.mine.y);
    this.mine.x = pos.x;
    this.mine.y = pos.y;
    this.walk += moved * 0.3;
    this.kick = Math.max(0, this.kick - dt * 7);
    this.shiver = Math.max(0, this.shiver - dt * 2);
    const turned = Math.atan2(Math.sin(game.yaw - this.lastYaw), Math.cos(game.yaw - this.lastYaw));
    this.lastYaw = game.yaw;
    this.sway += (Math.max(-0.5, Math.min(0.5, turned * 5)) - this.sway) * Math.min(1, dt * 9);
    eye.x = pos.x;
    eye.y = pos.y;
    eye.z = EYE + (calm ? 0 : Math.sin(this.walk) * 0.25);
    const jolt = calm ? 0 : Math.sin(now * 70) * this.shiver * 0.03;
    stage.shadeNear(theirs.x, theirs.y, 8, 16, 18, 60);
    stage.begin(w, h, window.devicePixelRatio || 1, eye, game.yaw + jolt, HORIZON, 1, time, this.breeze);

    this.#things(t, now);
    this.#rival(theirs, dt, now, game.safe[1 - side] > t, game.hits[side]);
    for (const b of game.balls) this.#ball(b);
    if (this.mood === MOODS.jangQor && !calm) this.#flakes(now);
    if (game.shield[1 - side]) stage.particle(theirs.x, theirs.y, 8.4, theirs.x, theirs.y, 8.4, 10.5 + Math.sin(now * 5) * 0.3, 0, SHAPE.ring, 0.8, ...BONUS.shield[2], 0.75);
    fx.flow(stage, dt, 0.5, 26);
    this.#paintSplats();
    this.#hands();
    stage.end(this.world, WHITE);
    g.drawImage(stage.canvas, 0, 0, w, h);

    this.#label(g, theirs);
    if (game.bonus) this.#bonusLabel(g, t);
    if (game.gift && !game.over) this.#giftLabel(g, t, w, h);
    r.effects.draw(g, dt);
    this.#screenStains(g, dt);
    if (!game.over) {
      this.#aim(g, w, h);
      this.#pointer(g, w, h);
    }
    if (game.safe[side] > t) {
      g.strokeStyle = `rgba(255,255,255,${(0.35 + 0.25 * Math.sin(now * 16)).toFixed(2)})`;
      g.lineWidth = 10;
      g.strokeRect(0, 0, w, h);
    }
    if (game.arena.big) this.#map(g, t);
    this.#stick(g, h);
  }

  /** Qutilar, bonus va soat */
  #things(t, now) {
    const { game, stage } = this, parts = getKit(stage), { arena, bonus, gift, pos, theirs, side } = game;
    let health = 0;
    for (const b of game.blocks) {
      if (b.hp === Infinity) continue;
      health = health * 4 + b.hp;
      if (b.hp <= 0) continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2;
      stand(stage.put(b.hp < 3 ? parts.cracked : parts.crate, null, 0, 0, 2, this.#lit(x, y)), x, y, 0, 0, 0, 1);
    }
    if (this.health !== health) { // quti sindi: soyasi ham yo'qoladi
      this.health = health;
      stage.stale = true;
    }
    if (bonus) {
      const { x, y } = arena.bonus, on = t >= bonus.at && bonus.kind, color = on ? BONUS[bonus.kind][2] : GREY, lamp = this.#lit(x, y);
      stand(stage.put(parts.base, color, 0, 0.3, 1, lamp), x, y, 0, 0);
      if (on) {
        stand(stage.put(parts[bonus.kind], null, 0.6, 0.8, 1, lamp), x, y, 6.4 + Math.sin(now * 3) * 0.7, now * 2);
        stage.particle(x, y, 6.5, x, y, 6.5, 7 + Math.sin(now * 4), 0, SHAPE.soft, 1, color[0] * 0.4, color[1] * 0.4, color[2] * 0.4, 0.6);
      }
    }
    if (!gift) return;
    const at = arena.gift, lamp = this.#lit(at.x, at.y), on = t >= gift.at - 5; // sanoq paytidayoq ko'rinib turadi
    stand(stage.put(parts.gift.stand, null, 0, 0.3, 1, lamp), at.x, at.y, 0, 0);
    if (on && gift.holder === 1 - side) drawWatch(stage, parts.gift, theirs, 17.4, now, pos, 0.5, 0.1); // raqib boshi ustida
    if (on && gift.holder === null) {
      drawWatch(stage, parts.gift, gift, gift.x === at.x && gift.y === at.y ? 4.4 : 1.2, now, pos, this.#lit(gift.x, gift.y) * 0.7);
      watchGlow(stage, gift, now);
    }
  }

  #ball(b) {
    const { game, stage } = this, { x, y } = ballAt(b, b.at), mine = b.side === game.side, color = mine ? this.myPaint : this.theirPaint;
    // O'z sharimiz qurol og'zidan chiqib, nishon chizig'iga qo'shiladi
    if (mine && b.at - b.t < 0.03) return;
    const off = mine ? Math.max(0, 1 - (b.at - b.t) / 0.3) : 0, k = BALL * (1.05 - off * 0.75), bx = x - b.dy * off * 2.6, by = y + b.dx * off * 2.6, z = 10.2 - off * 2.4;
    stand(stage.put(getKit(stage).ball, color, 0.5, 1, 1, this.#lit(x, y)), bx, by, z, 0, 0, k);
    stage.particle(bx - b.dx * 7 * (1 - off * 0.6), by - b.dy * 7 * (1 - off * 0.6), z, bx, by, z, k * 0.8, 0, SHAPE.streak, 0.3, ...color, 0.55);
  }

  #flakes(now) { // qor: ko'z atrofidagi kub ichida aylanib tushaveradi
    const { stage, eye } = this, D = 70, wrap = (n, mid) => mid + ((n - mid) % D + D * 1.5) % D - D / 2, n = 90 * QUALITY[quality.id].particles;
    for (let i = 0; i < n; i++) {
      const x = wrap(i * 37.7 + Math.sin(now + i) * 1.5, eye.x), y = wrap(i * 61.3, eye.y), z = 34 - (i * 7.3 + now * (5 + i % 4)) % 34;
      if (Math.hypot(x - eye.x, y - eye.y) < 12 || this.lamp(x, y, z)) continue; // ko'zga kirib, nishonni to'smasin
      stage.particle(x, y, z, x, y, z, 0.16 + (i % 5) * 0.03, 0, SHAPE.soft, 0.2, 1, 1, 1, 0.9);
    }
  }

  #paintSplats() {
    const { stage } = this, mesh = getKit(stage).splats, { geo } = mesh;
    if (this.fresh || this.health !== this.splatHealth) {
      this.fresh = false;
      this.splatHealth = this.health;
      geo.n = 0;
      this.splats.forEach((p, i) => {
        if (p.block && p.block.hp <= 0) return;
        const { axis, x, y, z, r, turn, color } = p, c = Math.cos(turn) * r * 1.25, s = Math.sin(turn) * r * 1.25, lift = i % 8 * 0.012;
        const pts = [[-c + s, -s - c], [c + s, s - c], [c - s, s + c], [-c - s, -s + c]].map(([a, b]) => (axis === 'z' ? [x + a, y + b, z + lift] : axis === 'x' ? [x, y + a, z + b] : [x + a, y, z + b]));
        geo.paint(color, MAT.splat);
        // devordagi dog' biz turgan tomonga yoritilsin
        const n = axis === 'z' ? [0, 0, 1] : axis === 'x' ? [p.way, 0, 0.25] : [0, p.way, 0.25], glow = -0.6 * this.#lit(x + n[0] * 2, y + n[1] * 2, z);
        [0, 1, 2, 0, 2, 3].forEach((j) => geo.v(...pts[j], ...n, [0, 1, 1, 0][j], [1, 1, 0, 0][j], glow));
      });
      stage.refresh(mesh);
    }
    if (geo.n) stage.put(mesh, null, 0, 0.9).set(UNIT);
  }

  #rival(p, dt, now, safe, stains) {
    const { game, stage } = this, step = Math.hypot(p.x - this.last.x, p.y - this.last.y);
    this.last.x = p.x;
    this.last.y = p.y;
    this.theirWalk += step * 0.32;
    const want = p.a ?? Math.atan2(game.pos.x - p.x, p.y - game.pos.y), d = want - this.facing;
    this.facing += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14);
    this.pace += (Math.min(1, step / Math.max(dt, 0.004) / 24) - this.pace) * Math.min(1, dt * 10);
    if (Math.hypot(p.x - game.pos.x, p.y - game.pos.y) < 1.5) return; // ustma-ust tushib qolsa, ko'zni to'smasin
    stage.particle(p.x - 2.6, p.y, 0.35, p.x + 2.6, p.y, 0.35, 2.4, 0, SHAPE.soft, 0, 0.03, 0.03, 0.07, 0.6); // oyoq ostidagi qoramtir
    drawHuman(stage, getKit(stage).human, { x: p.x, y: p.y, yaw: this.facing }, {
      tint: this.theirPaint, walk: this.theirWalk, pace: this.pace, now, ring: game.peer.ring, stains: [this.myPaint, stains],
      flash: safe && Math.sin(now * 22) > 0, rim: DUEL.rim, lamp: Math.max(0.12, this.#lit(p.x, p.y)),
    });
  }

  #hands() {
    const { game, stage, eye, kick } = this, parts = getKit(stage), lamp = 0.04 + this.#lit(eye.x, eye.y) * 0.5, a = 0.12 + this.sway * 0.12, k = DUEL.gun.size;
    stage.hands();
    stand(HAND, eye.x, eye.y, eye.z, game.yaw);
    const c = Math.cos(a), s = Math.sin(a), up = 0.05 + kick * 0.13, cu = Math.cos(up), su = Math.sin(up);
    // burilish (a: chapga) va og'zining ko'tarilishi (up)
    LOCAL.set([c * k, s * k, 0, 0, -s * cu * k, c * cu * k, su * k, 0, s * su * k, -c * su * k, cu * k, 0,
      DUEL.gun.x - this.sway * 0.5 + Math.sin(this.walk) * 0.09, DUEL.gun.y - kick * 0.55, DUEL.gun.z + Math.abs(Math.cos(this.walk)) * 0.08, 1]);
    const M = stage.put(game.me.ring ? parts.ringGun : parts.gun, this.mySleeve, 0.3, 0.3, 0, lamp);
    mul(M, HAND, LOCAL);
    if (game.ammo > 0.02) {
      const L = stage.put(parts.level, this.myPaint, 0.4, 0.9, 0, lamp), tall = 1.12 * Math.min(1, game.ammo);
      for (let i = 0; i < 3; i++) {
        L[i] = M[i]; L[4 + i] = M[4 + i]; L[8 + i] = M[8 + i] * tall;
        L[12 + i] = M[12 + i] + M[4 + i] * 2.25 + M[8 + i] * 0.88;
      }
      L[3] = L[7] = L[11] = 0; L[15] = 1;
    }
  }

  #bonusLabel(g, t) {
    const { game, stage } = this;
    const { x, y } = game.arena.bonus;
    const at = stage.project(x, y, 15);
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
    const at = this.stage.project(gift.x, gift.y, away ? 22 : 15.5);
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
    const { game, stage } = this;
    const at = stage.project(p.x, p.y, 17.6);
    if (!at || !game.sees) return; // devor ortida ismi sotib qo'ymasin
    this.#text(g, game.peer.ring ? `${game.peer.name} 💍` : game.peer.name, at.x, at.y, 13);
    if (game.arena.lives) this.#lives(g, at.x - 21, at.y + 5, 42, 5, game.life[1 - game.side]);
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
    if (Math.abs(rel) < Math.atan(1 / this.stage.fx)) return;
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
