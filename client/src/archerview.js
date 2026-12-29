// Kamon o'yinining ko'rinishi: "Oltin soat" manzarasi, raqib kamonchi, o'z kamonimiz va ekran ustidagi belgilar.
// Ranglar va sozlamalar: grafika.js. Qoidalar bu yerda yo'q: hammasi game (ArcherGame) dan o'qiladi.
import { arrowAt, DIST, EYE, GRAVITY, WIND_MAX } from '../../shared/archery.js';
import { ArcherFx } from './archerfx.js';
import { along, theStage, Geo, lensOf, rgb, SHAPE, stand } from './stage.js';
import { ARROW, Bow, buildParts, drawMan, drawOwn } from './archerman.js';
import { FX, LIGHT, MOODS, PALETTE, QUALITY, quality } from './grafika.js';
import { MAT } from './textures.js';
import { buildWorld, groundAt, POLES } from './archerworld.js';

const ZOOM = [1.4, 2.2]; // yashiringanda .. nishonga olganda
const CROSS = 0.43; // nishon ekranning qayerida
const DUCK = 8.5; // o'tirganda shuncha pastga tushadi
const FONT = '"Russo One", system-ui, sans-serif';
const GOLD = rgb(PALETTE.gold), CREAM = rgb(PALETTE.cream);

/** Bir marta quriladigan narsalar: hamma o'yinlarga umumiy */
let kit = null;
function getKit() {
  const stage = theStage();
  if (!stage.gl) return { stage };
  stage.need(LAYERS);
  const level = quality.id, q = QUALITY[level];
  if (!kit) kit = { stage, parts: buildParts(stage), own: new Bow(stage), theirs: new Bow(stage), flags: stage.mesh(new Geo(400), true), world: [] };
  if (kit.level !== level || stage.level !== q) {
    if (kit.plants !== q.plants) {
      for (const m of kit.world) stage.free(m);
      const { solid, plants } = buildWorld(q.plants);
      kit.world = [stage.mesh(solid), stage.mesh(plants)];
      kit.plants = q.plants;
    }
    stage.setQuality(q);
    stage.stale = true;
    kit.level = level;
  }
  return kit;
}

const LAYERS = ['plain', 'stone', 'cobble', 'wood', 'leather', 'cloth', 'roof', 'grass', 'needles', 'bark', 'leaves', 'tuft', 'feather', 'water'].map((n) => MAT[n]);
/** side: quyosh ikkala o'yinchining ham yon-orqasida turadi */
function sunset(stage, side) {
  stage.light(MOODS.kamon, [0, 0, -6, 66, 78, 120], [0, side ? 32 : -32, 9, 27, 17, 40], side);
}

/** Xonada Kamon tanlanganda oldindan tayyorlaydi: o'yin boshida qotib qolmasin */
export const warmUp = () => { getKit(); };

/** Radial rasm: har kadrda gradient yaratmaslik uchun bir marta chiziladi */
function sprite(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  return c;
}
let shadeArt = null, cupArt = null;
const shade = () => (shadeArt ??= sprite(256, (g, n) => {
  const s = g.createRadialGradient(n / 2, n * 0.45, n * 0.2, n / 2, n * 0.45, n * 0.72);
  s.addColorStop(0, 'rgba(20,28,51,0)');
  s.addColorStop(1, 'rgba(20,28,51,.92)');
  g.fillStyle = s;
  g.fillRect(0, 0, n, n);
}));
const cup = () => (cupArt ??= sprite(280, (g, n) => { // yuzimizga yopishgan so'rg'ich, ichkaridan
  const c = n / 2, s = g.createRadialGradient(c - 30, c - 36, 8, c, c, 118);
  for (const [at, color] of [[0, '#ff9a80'], [0.35, PALETTE.ember], [0.86, '#b53424'], [0.93, '#f0735c'], [1, '#8f281b']]) s.addColorStop(at, color);
  g.fillStyle = 'rgba(20,28,51,.35)';
  g.beginPath();
  g.arc(c + 6, c + 10, 118, 0, 7);
  g.fill();
  g.fillStyle = s;
  g.beginPath();
  g.arc(c, c, 116, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(255,241,214,.4)';
  g.beginPath();
  g.ellipse(c - 48, c - 58, 34, 17, -0.7, 0, 7);
  g.fill();
}));

export class ArcherView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.zoom = ZOOM[0];
    this.kick = this.shiver = this.recoil = 0;
    this.shotAt = this.foeShotAt = this.struckAt = -9;
    this.marks = [];
    this.breeze = [0, 1];
    this.gust = 0;
    this.eye = { x: 0, y: 0, z: 0 };
    this.fx = new ArcherFx();
    this.kit = getKit();
    this.tintMe = rgb(game.me.color);
    this.tintFoe = rgb(game.peer.color);
    this.man = { tint: this.tintFoe, power: 0, nod: 0, ring: game.peer.ring, rim: LIGHT.rim, loaded: false, breath: 0 };
    this.hand = { tint: this.tintMe, power: 0, ring: game.me.ring, loaded: false, low: 1, kick: 0, sway: 0 };
    this.foeMat = new Float32Array(16);
    this.eyeMat = new Float32Array(16);
    this.write = (...a) => this.#text(this.r.g, ...a);
    if (this.ok) sunset(this.kit.stage, game.side);
  }

  get ok() {
    return !!this.kit.stage.gl;
  }

  /** Barmoq 1 piksel surilsa, nishon shuncha radian buriladi. */
  get reach() {
    const { w, h } = this.r;
    return 1.25 / (lensOf(w, h) * ZOOM[1] * h / 2);
  }

  // --- O'yin xabarlari ---

  shoot() {
    this.kick = 1;
    this.shotAt = performance.now() / 1000;
  }

  foeShoot() {
    this.foeShotAt = performance.now() / 1000;
  }

  whoosh() {
    this.shiver = Math.max(this.shiver, 0.2);
  }

  wall(p, side) {
    this.fx.wall(p.x, side ? 27 : -27, p.z);
  }

  popBalloon(p, mine) {
    this.fx.pop(p.x, p.y, p.z);
    if (mine) this.fx.score(p.x, p.y, p.z, '+1', false);
  }

  hitFoe(x, z, head, points) {
    const y = (this.game.side ? 1 : -1) * (DIST / 2 - 1.8);
    this.fx.hit(x, y, z, head, this.tintFoe);
    this.fx.score(x, y, Math.max(z, 14), `+${points}`, head);
    this.struckAt = performance.now() / 1000;
    if (head) this.shiver = Math.max(this.shiver, FX.shakeHead);
  }

  hurt(head) {
    const { w, h } = this.r;
    if (this.marks.length > 2) this.marks.shift();
    this.marks.push({ x: w * (head ? 0.5 : 0.3 + Math.random() * 0.4), y: h * (head ? 0.3 : 0.5 + Math.random() * 0.1), life: 1.7 });
    this.shiver = FX.shakeHurt;
  }

  // --- Har kadr ---

  draw(dt, t) {
    const { r, game } = this, { g, w, h } = r;
    if (!this.ok) {
      g.fillStyle = PALETTE.night;
      return g.fillRect(0, 0, w, h);
    }
    quality.tick(dt);
    if (this.kit.level !== quality.id) this.kit = getKit();
    const { stage, own, world } = this.kit, { side, mine, foe } = game, { calm } = r.effects;
    const time = Math.max(0, t), up = mine.stand(time), power = mine.up ? game.power : 0, now = performance.now() / 1000;
    this.fx.amount = QUALITY[quality.id].particles * (calm ? 0.4 : 1);
    this.kick = Math.max(0, this.kick - dt * 5);
    this.shiver = Math.max(0, this.shiver - dt);
    this.zoom += (ZOOM[0] + (ZOOM[1] - ZOOM[0]) * Math.max(power, up * 0.5) - this.zoom) * Math.min(1, dt * 7);
    this.gust += (game.wind / WIND_MAX - this.gust) * Math.min(1, dt * 1.5);
    this.breeze[0] = this.gust * 1.1;
    this.breeze[1] = calm ? 0.15 : 0.5 + Math.abs(this.gust) * 0.8;

    const { a, p } = game.aim, tired = game.shake, shake = calm ? 0 : this.shiver * 0.035;
    const yaw = (side ? Math.PI : 0) + a + tired.a + Math.sin(now * 60) * shake, pitch = p + tired.p + Math.cos(now * 47) * shake;
    const horizon = CROSS + Math.tan(pitch) * lensOf(w, h) * this.zoom / 2;
    const { eye } = this;
    eye.x = mine.x(time);
    eye.y = side ? -DIST / 2 : DIST / 2;
    eye.z = 8.9 + (EYE - 8.9) * up;
    stage.begin(w, h, window.devicePixelRatio || 1, eye, yaw, horizon, this.zoom, now % 1000, this.breeze);

    this.#flags(now);
    this.#rival(foe, time, now);
    for (const o of game.stuck) this.#stuck(o, now);
    for (const o of game.arrows) if (t > o.t + 0.02) this.#flying(o, t);
    const { balloon } = game;
    if (balloon) {
      const m = stage.put(this.kit.parts.balloon, null, 0.6, 0.6, false);
      stand(m, balloon.x, balloon.y, balloon.z, now * 0.4, Math.sin(now * 1.7) * 0.06);
    }
    this.fx.step(stage, dt, game.wind, calm);

    // o'z kamonimiz
    stage.hands();
    const since = now - this.shotAt, ringing = since < FX.stringTime ? (1 - since / FX.stringTime) ** 2 : 0;
    const drawn = power * power * (3 - 2 * power);
    own.update(drawn, ringing, since * 95);
    Object.assign(this.hand, { power: drawn, loaded: mine.up, low: 1 - up, kick: this.kick, sway: calm ? 0 : Math.sin(now * 1.3) * 0.04 });
    stand(this.eyeMat, eye.x, eye.y, eye.z, yaw);
    drawOwn(stage, this.kit.parts, own, this.eyeMat, this.hand);
    stage.end(world, this.tintFoe);
    g.drawImage(stage.canvas, 0, 0, w, h);
    this.#overlay(g, w, h, dt, t, up, power, now);
  }

  #rival(foe, t, now) {
    const { game, kit, man } = this, { stage, parts, theirs } = kit, dir = game.side ? 1 : -1;
    const x = foe.x(t), low = (1 - foe.stand(t)) * DUCK, held = Math.min(1, foe.held(t) / 0.85), power = held * held * (3 - 2 * held);
    const since = now - this.struckAt, hit = since < 0.7 ? Math.sin(Math.min(1, since * 7) * Math.PI / 2) * (1 - since / 0.7) : 0;
    const shot = now - this.foeShotAt;
    theirs.update(power, shot < FX.stringTime ? (1 - shot / FX.stringTime) ** 2 : 0, shot * 95);
    const yaw = (game.side ? 0 : Math.PI) + Math.atan2((game.mine.x(t) - x) * dir, DIST);
    // o'tirganda orqaga ham chekinadi: qo'li devordan chiqib turmasin
    stand(this.foeMat, x, dir * DIST / 2 + dir * low * 0.75, -low, yaw, hit * 0.12);
    man.power = power;
    man.nod = hit * 0.35 * Math.cos(since * 14);
    man.loaded = foe.up;
    man.breath = Math.sin(now * 1.9) * 0.05;
    drawMan(stage, parts, theirs, this.foeMat, man);
    for (const w of game.worn[1 - game.side]) { // kiyimiga yopishgan o'qlar
      w.born ??= now;
      const y = dir * DIST / 2 + dir * low * 0.75 - dir * (w.z > 12.7 ? 1.25 : 1.7), k = this.#wobble(now - w.born);
      along(stage.put(parts.arrow, null, 0.4, 0.4, true), x + w.dx, y, w.z - low, x + w.dx * 1.25 + k * 1.2, y - dir * ARROW, w.z - low + 0.4 + k, 1, 1);
    }
    if (foe.stand(t) > 0.6) this.tag = stage.project(x, dir * DIST / 2, 17.6) ? (this.tagAt ??= {}, Object.assign(this.tagAt, stage.point)) : null;
    else this.tag = null;
  }

  #wobble(age) {
    return age < FX.wobble ? Math.sin(age * 55) * (1 - age / FX.wobble) ** 2 * 0.7 : 0;
  }

  /** Uchi p da, tezligi v bo'lgan o'q */
  #arrow(p, vx, vy, vz, size, wob = 0) {
    const len = Math.hypot(vx, vy, vz) || 1, k = ARROW / len;
    along(this.kit.stage.put(this.kit.parts.arrow, null, 0.4, 0.5, false), p.x, p.y, p.z, p.x - vx * k + wob, p.y - vy * k, p.z - vz * k + wob, size, size);
  }

  #stuck(o, now) {
    o.born ??= now;
    const s = o.at - o.t;
    this.#arrow(o.tip ??= arrowAt(o, o.at), o.vx + o.wind * s, o.vy, o.vz - GRAVITY * s, 1, this.#wobble(now - o.born));
  }

  #flying(o, t) {
    const { stage } = this.kit, mine = o.side === this.game.side;
    if (o.ground) return this.#arrow(o.ground, o.vx, o.vy, o.ground.v, 1);
    const at = o.waits ? Math.min(t, o.t + DIST / Math.abs(o.vy)) : t, age = at - o.t, p = arrowAt(o, at), vz = o.vz - GRAVITY * age;
    if (p.z < groundAt(p.x, p.y)) { // yerga tushdi: chang
      o.ground = { ...p, v: vz };
      return this.fx.dust(p.x, p.y, p.z);
    }
    const drop = mine ? Math.max(0, 1 - age / 0.3) * 1.6 : 0; // kamondan chiqib, nishon chizig'iga qo'shiladi
    p.z -= drop;
    this.#arrow(p, o.vx + o.wind * age, o.vy, vz, mine ? Math.min(1, 0.4 + age * 3) : 1.25);
    const from = Math.max(0, age - FX.trail);
    if (age - from < 0.02) return;
    const q = arrowAt(o, o.t + from);
    q.z -= mine ? Math.max(0, 1 - from / 0.3) * 1.6 : 0;
    const c = mine ? CREAM : GOLD;
    stage.particle(q.x, q.y, q.z, p.x, p.y, p.z, 0.2, 0, SHAPE.streak, 0.7, c[0], c[1], c[2], mine ? 0.55 : 0.75);
  }

  /** Raqib minorasidagi bayroqlar shamolni ko'rsatadi. */
  #flags(now) {
    const { flags, stage } = this.kit, { geo } = flags, wind = this.gust, y = (this.game.side ? 1 : -1) * DIST / 2, S = 9;
    const reach = 0.95 * (Math.abs(wind) < 0.1 ? 0.12 : wind), droop = 1 - Math.min(1, Math.abs(wind) * 1.6);
    geo.n = 0;
    geo.paint(FLAG, MAT.cloth, TINTED);
    for (const x of POLES) for (let i = 0; i < S; i++) for (const [j, v] of FLAG_QUAD) {
      const k = i + j, wave = Math.sin(now * 7 - k * 0.8) * 0.09 * k, tall = 4.4 - k * 0.22;
      geo.v(x + k * reach, y + wave * 1.4, 39.4 - k * droop * 0.85 + wave * 0.6 - v * tall, 0, this.game.side ? -0.9 : 0.9, 0.4 + Math.cos(now * 7 - k * 0.8) * 0.3, k / 9, v);
    }
    stage.refresh(flags);
    const m = stage.put(flags, this.tintFoe, 0.2, 0, false);
    m.fill(0);
    m[0] = m[5] = m[10] = m[15] = 1;
  }

  // --- Ekran ustidagi rasm ---

  #overlay(g, w, h, dt, t, up, power, now) {
    const { game, fx } = this;
    if (this.tag && now - this.struckAt > FX.popup) this.#text(g, game.peer.ring ? `${game.peer.name} 💍` : game.peer.name, this.tag.x, this.tag.y, 14);
    const hide = 1 - up;
    if (hide > 0.02) { // yashiringanda atrof qorayadi
      g.globalAlpha = 0.72 * hide;
      g.drawImage(shade(), 0, 0, w, h);
      g.globalAlpha = 1;
    }
    fx.draw(g, this.kit.stage, dt, this.write);
    this.#marks(g, dt);
    if (game.over) return;
    if (up > 0.3) this.#cross(g, w / 2, h * CROSS, power, now);
    this.#wind(g, w, h, now);
    const { lesson } = game;
    if (lesson) this.#text(g, lesson, w / 2, h * 0.6, 18, PALETTE.gold);
    else if (hide > 0.9 && t > 1) this.#text(g, 'Yashirinib turibsiz', w / 2, h * 0.6, 15, PALETTE.cream);
  }

  #cross(g, x, y, power, now) {
    const full = power >= 1, held = this.game.mine.up, R = 27 - (full ? 3 : 0);
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) { // to'q hoshiya, keyin rang: har qanday fonda ko'rinadi
      g.strokeStyle = pass ? 'rgba(255,241,214,.55)' : 'rgba(20,28,51,.6)';
      g.lineWidth = pass ? 2 : 5;
      g.beginPath();
      g.arc(x, y, R, 0, 7);
      g.stroke();
      g.strokeStyle = pass ? PALETTE.cream : 'rgba(20,28,51,.6)';
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const c = Math.cos(i * Math.PI / 2), s = Math.sin(i * Math.PI / 2);
        g.moveTo(x + c * (R + 3), y + s * (R + 3));
        g.lineTo(x + c * (R + 10), y + s * (R + 10));
      }
      g.stroke();
    }
    if (held && power > 0.01) {
      if (full) {
        g.globalAlpha = 0.3 + 0.2 * Math.sin(now * 9);
        g.strokeStyle = PALETTE.gold;
        g.lineWidth = 11;
        g.beginPath();
        g.arc(x, y, R, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      }
      g.strokeStyle = full ? PALETTE.gold : PALETTE.peach;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = PALETTE.ink;
    g.beginPath();
    g.arc(x, y, 4.6, 0, 7);
    g.fill();
    g.fillStyle = full ? PALETTE.gold : PALETTE.cream;
    g.beginPath();
    g.arc(x, y, 2.9, 0, 7);
    g.fill();
  }

  /** Shamol: yo'nalish (oqim chiziqlari) va kuch (1..3) */
  #wind(g, w, h, now) {
    if (this.windFor !== w + h * 10000) {
      this.windFor = w + h * 10000;
      this.windY = document.getElementById('duel-hud').offsetHeight + 27;
    }
    const { wind, side } = this.game, way = Math.sign(wind) * (side ? -1 : 1), n = Math.ceil(Math.abs(wind) / WIND_MAX * 3), x = w / 2, y = this.windY;
    g.fillStyle = 'rgba(34,51,92,.82)';
    g.strokeStyle = 'rgba(255,195,107,.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(x - 66, y - 18, 132, 36, 18);
    g.fill();
    g.stroke();
    if (!n) return this.#text(g, 'Shamol yo‘q', x, y + 5, 14, PALETTE.cream);
    g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { // chapdan o'ngga uch oqim
      const len = 24 + (i % 2) * 10, cy = y + (i - 1) * 8, on = (now * (0.5 + n * 0.35) + i * 0.37) % 1, x0 = x - way * (52 - i * 4), run = way * (len * (0.45 + on * 0.55));
      g.globalAlpha = 0.35 + 0.65 * Math.sin(on * Math.PI);
      g.strokeStyle = PALETTE.cream;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x0, cy);
      g.lineTo(x0 + run, cy);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const cx = x + way * (4 + i * 18);
      g.strokeStyle = i < n ? (n > 2 ? PALETTE.ember : PALETTE.gold) : 'rgba(255,241,214,.2)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx - way * 4, y - 8);
      g.lineTo(cx + way * 5, y);
      g.lineTo(cx - way * 4, y + 8);
      g.stroke();
    }
  }

  /** O'zimizga tekkan o'qning so'rg'ichi "ekranga" yopishib turadi. */
  #marks(g, dt) {
    for (const m of this.marks) {
      if ((m.life -= dt) <= 0) continue;
      const wob = Math.sin(m.life * 26) * m.life * 0.07, size = 126 * (1 + Math.max(0, m.life - 1.6) * 2);
      g.save();
      g.globalAlpha = Math.min(1, m.life * 3);
      g.translate(m.x, m.y);
      g.rotate(wob);
      g.drawImage(cup(), -size / 2, -size / 2, size, size);
      g.lineCap = 'round';
      for (const [color, width] of [['#4a2c18', 19], [PALETTE.wood, 13], ['#c98d56', 4]]) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(24 + wob * 200, -34);
        g.stroke();
      }
      g.restore();
    }
  }

  #text(g, text, x, y, size, color = PALETTE.cream, display = false) {
    g.textAlign = 'center';
    g.font = display ? `400 ${size.toFixed(1)}px ${FONT}` : `700 ${size}px system-ui, sans-serif`;
    g.lineWidth = display ? 6 : 4;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(20,28,51,.85)';
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
}

/** Natija ekrani ortida: qal'a manzarasi sekin suziladi. Raqib minorasi bo'sh. */
export class ArcherBackdrop {
  constructor(renderer) {
    this.r = renderer;
    this.eye = { x: 0, y: 0, z: 0 };
    this.breeze = [0.4, 0.7];
  }

  draw(dt, now) {
    const { r } = this, { g, w, h } = r, kit = getKit(), { stage } = kit;
    g.fillStyle = PALETTE.night;
    g.fillRect(0, 0, w, h);
    if (stage.gl) {
      const t = r.effects.calm ? 0 : now;
      if (stage.mood !== MOODS.kamon) sunset(stage, 0);
      const side = stage.sun[1] < 0 ? 1 : 0;
      this.eye.x = Math.sin(t * 0.09) * 9;
      this.eye.y = side ? -24 : 24;
      this.eye.z = 27 + Math.sin(t * 0.13) * 1.5;
      stage.begin(w, h, 1, this.eye, (side ? Math.PI : 0) - Math.sin(t * 0.09) * 0.12, 0.13, 1.15, now % 1000, this.breeze);
      stage.end(kit.world, BANNER);
      g.drawImage(stage.canvas, 0, 0, w, h);
      g.fillStyle = 'rgba(20,28,51,.2)';
      g.fillRect(0, 0, w, h);
    }
    r.effects.draw(g, dt);
  }
}
const BANNER = rgb(PALETTE.ember);
const FLAG = [0.92, 0.92, 0.95], TINTED = { tint: 1 }, FLAG_QUAD = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
