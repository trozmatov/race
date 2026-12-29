// Poyganing 3D ko'rinishi: kamera mashina orqasida va tepasida. Qoidalar bu yerda yo'q: hammasi scene orqali keladi (render.js).
import { SPIN_TIME, TRACK_LENGTH } from '../../shared/constants.js';
import { centerAt } from '../../shared/track.js';
import { MOODS, QUALITY, quality, RACE } from './grafika.js';
import { Garage, putCar } from './racecars.js';
import { GATE, HALF, hash, LANE, RaceWorld } from './raceworld.js';
import { rnd, Sparks } from './sparks.js';
import { lensOf, rgb, SHAPE, stand, theStage, vivid } from './stage.js';

const HUD_H = 96, PANEL_H = 158; // tepadagi ko'rsatkichlar va pastdagi boshqaruv paneli
const SHADE_STEP = 40, SHADE = 100; // soya xaritasi shuncha metrda bir yangilanadi, yarim o'lchami
const FONT = '"Russo One", sans-serif';
const WHITE = [1, 1, 1], SMOKE = [0.86, 0.88, 0.94], GREEN = rgb('#35f28a'), YELLOW = rgb('#ffe14a'), CYAN = rgb('#59c8ff'), DEEP = rgb('#2a7dff'), RED = rgb('#ff2a3a'), ORANGE = rgb('#ff9a3a');
const BURSTS = { start: [GREEN, WHITE], pickup: [YELLOW, WHITE], clean: [CYAN, GREEN, WHITE], box: [rgb('#a58bff'), YELLOW, WHITE] };
const FLOAT = 1.7; // aylanish markazi: mashinaning yerdan balandligi
const paints = new Map();
const paintOf = (hex) => paints.get(hex) ?? paints.set(hex, vivid(rgb(hex))).get(hex);
const ease = (now, to, k) => now + (to - now) * Math.min(1, k);
const xAt = (track, d) => (track ? centerAt(track, d) : 0);
const slope = (track, d) => (track ? Math.atan((centerAt(track, d + 2) - centerAt(track, d - 2)) / 4) : 0);

/** Kadrlar orasida saqlanadigan mayda harakat: g'ildirak aylanishi, egilish, sakrash */
const motion = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, spin: 0, twist: 0, lift: 0, steer: 0, tint: WHITE, rim: RACE.rim, lamp: 0, d: null, side: 0 });

export class RaceView {
  constructor(renderer) {
    this.r = renderer;
    this.stage = theStage();
    this.fx = new Sparks();
    this.eye = { x: 0, y: 0, z: 0 };
    this.breeze = [0.3, 0.7];
    this.mine = motion();
    this.theirs = motion();
    this.nitro = this.shake = this.glide = 0;
    this.shown = [];
  }

  get ok() {
    return !!this.stage.gl;
  }

  /** Manzara va yo'l tayyor turishi uchun oldindan chaqirish mumkin */
  prepare(theme, track) {
    const { stage } = this, name = MOODS[theme] ? theme : 'shahar';
    stage.setQuality(QUALITY[quality.id]);
    this.garage ??= new Garage(stage);
    if (this.world?.theme !== name) {
      this.world?.destroy();
      this.world = new RaceWorld(stage, name);
      this.world.track = undefined;
    }
    if (this.world.track !== (track ?? null)) {
      this.world.lay(track ?? null);
      this.fx.clear();
      this.nitro = 0;
      this.mine.d = this.theirs.d = null;
      stage.stale = true;
    }
  }

  /** O'z mashinamiz atrofidagi uchqun yoki tutun. type: start | pickup | clean | smoke | burn */
  spark(type) {
    const { x, y } = this.mine, { fx } = this;
    if (type === 'smoke' || type === 'burn') {
      for (const k of type === 'smoke' ? [-1, 1] : [0]) fx.spawn(x + k * 2.2, y + 4, 0.7, 1.6, 1.4, 0.75, type === 'smoke' ? 2.4 : 1.7, SHAPE.soft, 0, SMOKE, 1.4);
      return;
    }
    if (type === 'land') {
      for (let i = 0; i < 12; i++) fx.spawn(x + rnd(-3, 3), y + rnd(-4, 5), 0.5, 7, 1.5, 0.7, 1.9, SHAPE.soft, 0, SMOKE, 1.4);
      this.shake = 1;
      return;
    }
    if (type.startsWith('bump')) {
      const k = type === 'bumpLeft' ? -1 : 1;
      for (let i = 0; i < 16; i++) fx.spawn(x + k * 2.8, y + rnd(-3, 3), 1.6, 13, 4, 0.4, 0.24, SHAPE.chip, 1, i % 2 ? ORANGE : YELLOW, 9);
      this.shake = 0.8;
      return;
    }
    const colors = BURSTS[type], n = Math.round(30 * QUALITY[quality.id].particles) + 6;
    for (let i = 0; i < n; i++) fx.spawn(x + rnd(-1.5, 1.5), y - 3, 1.8, 15, 8, 0.7, i % 3 ? 0.34 : 0.7, i % 3 ? SHAPE.chip : SHAPE.star, i % 3 ? 0.3 : 0.9, colors[i % colors.length], 9);
    fx.spawn(x, y - 2, 1.5, 0, 0.5, 0.5, 6, SHAPE.ring, 0.8, colors[0]);
  }

  draw(scene) {
    const { r, stage, eye, fx, mine } = this, { w, h } = r, { dt, now, me, peer, track } = scene, { calm } = r.effects;
    quality.tick(dt);
    this.prepare(scene.theme, track);
    const { world } = this, mood = MOODS[world.theme], d = track || me ? scene.d : scene.d % (TRACK_LENGTH - 400), cx = xAt(track, d);
    this.track = track;
    // kamera
    this.nitro = ease(this.nitro, me?.nitro && !calm ? 1 : 0, dt * 4);
    this.shake = Math.max(0, this.shake - dt * 3);
    if (me) this.#move(mine, me, dt);
    const wide = lensOf(w, h), lens = Math.min(RACE.lens, wide * RACE.zoom) * (1 - this.nitro * (1 - RACE.nitroZoom));
    let yaw = 0, pitch = RACE.pitch, horizon = RACE.horizon - Math.max(0, PANEL_H / h - 0.2) * 0.9, zoom = lens / wide;
    if (scene.close) { // foto-finish: marra chizig'i yonidan
      const fx0 = xAt(track, TRACK_LENGTH);
      eye.x = fx0 + RACE.photo.side; eye.y = -(TRACK_LENGTH + RACE.photo.ahead); eye.z = RACE.photo.high;
      yaw = Math.PI + Math.atan2(RACE.photo.side, RACE.photo.ahead + 3);
      pitch = RACE.photo.pitch; horizon = 0.5; zoom = Math.min(RACE.lens, wide * 1.05) / wide;
    } else {
      const back = RACE.back + this.nitro * RACE.nitroBack;
      this.glide = me ? ease(this.glide, (me.lanePos - 1) * LANE * RACE.follow, dt * 7) : Math.sin(now * 0.12) * 4;
      yaw = slope(track, d + 14) * 0.55;
      eye.x = cx + this.glide - Math.sin(yaw) * back;
      eye.y = -(d - back);
      eye.z = RACE.high + (me ? mine.lift * 0.35 : 5);
      if (this.shake > 0.02 && !calm) eye.z += Math.sin(now * 53) * 0.35 * this.shake;
      if (this.nitro > 0.05) { eye.x += Math.sin(now * 61) * 0.05 * this.nitro; eye.z += Math.sin(now * 47) * 0.05 * this.nitro; }
      if (!me) { pitch = 0.16; horizon = 0.34; }
    }
    // yorug'lik: soya xaritasi mashina bilan oldinga siljiydi
    const step = Math.floor(d / SHADE_STEP), sy = -(step + 1.6) * SHADE_STEP, sx = xAt(track, -sy);
    if (stage.mood !== mood) {
      stage.light(mood, [sx, sy, 10, SHADE, SHADE, 160], [cx, -d - 14, 2, 30, 34, 40]);
      this.step = step;
    } else {
      if (this.step !== step || this.laid !== track) stage.shadeFar(sx, sy, 10, SHADE, SHADE, 160);
      stage.shadeNear(cx, -d - 14, 2, 30, 34, 40);
      this.step = step;
    }
    this.laid = track;
    stage.begin(w, h, me ? window.devicePixelRatio || 1 : 1, eye, yaw, horizon, zoom, now % 1000, this.breeze, pitch);
    this.#props(scene, d, now);
    if (peer) this.#car(this.theirs, peer, dt, now, 1);
    if (me) this.#car(mine, me, dt, now, 0);
    this.#beam(me, peer, now);
    if (me?.nitro && !calm) this.#speedLines(now, cx);
    if (world.theme === 'qor' && !calm) this.#snow(now);
    if (world.theme === 'chol' && !calm) this.#dust(now);
    fx.flow(stage, dt * (scene.close ? 0.2 : 1), 1);

    const { shown } = this, from = -eye.y;
    shown.length = 0;
    for (const c of world.chunks) if (scene.close ? c.from < from + 60 && c.to > from - RACE.view : c.to > from - 10 && c.from < from + RACE.view + 60) shown.push(c.mesh);
    stage.end(shown, WHITE);
    const { g } = r;
    g.drawImage(stage.canvas, 0, 0, w, h);
    this.#overlay(g, scene, w, h);
  }

  // --- Dunyodagi narsalar ---

  #props(scene, d, now) {
    const { stage, world, eye } = this, { props, meshes } = world, { stale } = stage;
    const back = Boolean(scene.close), from = back ? d - RACE.view * 0.5 : -eye.y - 12, to = back ? -eye.y + 10 : -eye.y + RACE.view;
    const far = 0.5 + 0.5 * QUALITY[quality.id].plants, half = 1 / stage.fx;
    let i = 0;
    for (let a = 0, b = props.length; a < b;) { const m = (a + b) >> 1; if (props[m].d < from) a = i = m + 1; else b = m; }
    for (; i < props.length && props[i].d < to; i++) {
      const p = props[i], dx = p.x - eye.x, dy = p.y - eye.y, depth = dx * stage.sin - dy * stage.cos, side = Math.abs(dx * stage.cos + dy * stage.sin), { size } = p.mesh;
      if (depth > size * 22 * far * p.k) continue; // mayda narsa uzoqdan ko'rinmaydi
      if (!stale && side > (Math.max(0, depth) + size) * half + size * p.k) continue;
      stand(stage.put(p.mesh, p.tint, 0, 0, 2), p.x, p.y, p.z, p.yaw, 0, p.k);
    }
    if (!scene.track) return;
    const { track, taken } = scene;
    for (const item of track.items) {
      if (item.d < d - 25) continue;
      if (item.d > d + 230) break;
      if (taken?.has(item.id)) continue;
      const x = centerAt(track, item.d) + (item.lane - 1) * LANE, z = 3.3 + Math.sin(now * 3 + item.id) * 0.35;
      stand(stage.put(meshes.bolt, null, 0.4, 0, 1), x, -item.d, z, now * 2.2 + item.id, 0, 1);
      stage.particle(x, -item.d, z, x, -item.d, z, 5.2, 0, SHAPE.soft, 1, 0.5, 0.42, 0.1, 0.4);
    }
    const seen = (at) => at > d - 25 && at < d + 230;
    for (const b of track.boxes ?? []) {
      if (!seen(b.d) || taken?.has(b.id)) continue;
      const x = centerAt(track, b.d) + (b.lane - 1) * LANE, z = 3.6 + Math.sin(now * 2.6 + b.d + b.lane) * 0.3;
      stand(stage.put(meshes.mystery, null, 0.4, 0, 1), x, -b.d, z, now * 1.5 + b.lane, 0, 1);
      stage.particle(x, -b.d, z, x, -b.d, z, 5, 0, SHAPE.soft, 1, 0.3, 0.2, 0.7, 0.45);
    }
    for (const t of track.ramps ?? []) if (seen(t.d)) stand(stage.put(meshes.ramp, null, 0.3, 0, 1), centerAt(track, t.d) + (t.lane - 1) * LANE, -t.d, 0, slope(track, t.d), 0, 1);
    for (const list of [scene.peels, scene.laid]) for (const p of list ?? []) {
      if (seen(p.d)) stand(stage.put(meshes.peel, null, 0.5, 0, 1), centerAt(track, p.d) + (p.l - 1) * LANE, -p.d, 0.05, p.d, 0, 1);
    }
    for (const t of track.turns) {
      if (t.to < d - 25 || t.from > d + 200) continue;
      for (let q = t.from; q < t.to; q += 9) if (q > d - 22 && q < d + 200) {
        stand(stage.put(meshes.chevron, null, 0, 0, 0, 1.1 + 1.6 * Math.max(0, Math.sin(now * 8 - q * 0.35))), centerAt(track, q) + t.side * LANE, -q, 0.09, slope(track, q));
      }
    }
  }

  #move(m, car, dt) {
    const { track } = this, d = car.d, x = xAt(track, d) + (car.lanePos - 1) * LANE;
    if (m.d === null || Math.abs(d - m.d) > 40) Object.assign(m, { d, side: car.lanePos, pitch: 0, roll: 0 });
    const v = dt > 0 ? (d - m.d) / dt : 0, turn = Math.max(-1, Math.min(1, (car.tilt || 0) * 2.6));
    const rise = d - m.d > 0.02 ? Math.atan(((car.z ?? 0) - m.lift) / (d - m.d)) : 0, r = car.roll ?? 0;
    m.lift = car.z ?? 0;
    m.twist = car.slip ? m.twist + dt * Math.PI * 2 / SPIN_TIME : 0;
    m.spin = (m.spin + d - m.d) % 1000;
    m.d = d;
    m.x = x - Math.sin(r) * FLOAT;
    m.y = -d;
    m.yaw = slope(track, d) + (car.tilt || 0) + m.twist;
    m.steer = ease(m.steer, turn * 0.45, dt * 12);
    m.sway = ease(m.sway ?? 0, -turn * 0.075, dt * 9);
    m.roll = m.sway + r;
    m.pitch = ease(m.pitch, m.lift ? Math.max(-0.3, Math.min(0.32, rise)) : car.nitro ? 0.045 : 0, dt * 8);
    m.z = m.lift ? m.lift + (1 - Math.cos(r)) * FLOAT : this.r.effects.calm ? 0 : Math.max(0, Math.sin(d * 0.9) * 0.02 * Math.min(1, v / 20));
    m.tint = paintOf(car.color);
  }

  #car(m, car, dt, now, slot) {
    const { stage, garage, eye } = this, { headlights } = MOODS[this.world.theme];
    if (slot) this.#move(m, car, dt);
    if (-m.y < -eye.y - 14 && Math.cos(stage.sin) > 0 && stage.cos > 0) return;
    const model = car.model ?? 'sport', M = putCar(stage, garage, model, m), { tail, pipe } = garage.get(model);
    const at = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
    // tagidagi yumshoq qoramtir: g'ildirak yerga tegib turadi
    const gx = m.x + Math.sin(car.roll ?? 0) * FLOAT;
    stage.particle(gx, m.y + 5.6, 0.12, gx, m.y - 5.6, 0.12, 3.5, 0, SHAPE.soft, 0, 0.02, 0.02, 0.05, 0.55 / (1 + m.lift * 0.12));
    if (car.shield) {
      const z = m.lift + 1.9, k = 5.6 + Math.sin(now * 5) * 0.15;
      stage.particle(gx, m.y, z, gx, m.y, z, k, 0, SHAPE.ring, 0.5, 0.3, 0.75, 1, 0.55);
      stage.particle(gx, m.y, z, gx, m.y, z, k, 0, SHAPE.soft, 0.8, 0.12, 0.4, 0.6, 0.5);
    }
    const far = Math.min(1, Math.abs(m.y - eye.y) / 60);
    for (const k of [-1, 1]) { // orqa chiroqlar
      const p = at(k * tail[0], tail[1], tail[2]), glow = headlights ? 0.35 : 0.12;
      stage.particle(...p, ...p, 1.2 + far * 0.8, 0, SHAPE.soft, 1, RED[0] * glow, RED[1] * glow, RED[2] * glow, 0.9);
      if (!car.nitro) continue;
      const q = at(k * pipe[0], pipe[1], pipe[2]), len = 4.6 + Math.random() * 2.6, e = at(k * pipe[0] * 1.1, pipe[1] - len, pipe[2] - 0.1), s = at(k * pipe[0], pipe[1] - len * 0.5, pipe[2]);
      stage.particle(...e, ...q, 1.05, 0, SHAPE.streak, 0.45, ...DEEP, 1);
      stage.particle(...e, ...q, 0.6, 0, SHAPE.streak, 0.7, ...CYAN, 1);
      stage.particle(...s, ...q, 0.42, 0, SHAPE.streak, 1, 1, 1, 1, 1);
      stage.particle(...q, ...q, 2.6, 0, SHAPE.soft, 1, 0.12, 0.35, 0.8, 0.8);
      if (Math.random() < dt * 22) this.fx.spawn(...e, 5, 1.5, 0.45, 0.2, SHAPE.chip, 1, Math.random() < 0.4 ? ORANGE : CYAN, 6);
    }
    if (headlights) stage.headlight(slot, M[12] + M[4] * 5, M[13] + M[5] * 5, m.yaw, slot ? 1.2 : 1.7);
    if (car.draft) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { // havo oqimi
      const t = (now * 2.4 + i / 3) % 1, p = at(k * (3.1 + i * 0.35), 7 - t * 15, 1 + i * 0.9), e = at(k * (3.1 + i * 0.35), 11 - t * 15, 1 + i * 0.9);
      stage.particle(...p, ...e, 0.12, 0, SHAPE.streak, 0.7, ...GREEN, 0.8 * Math.sin(t * Math.PI));
    }
  }

  /** Magnit: raqibga cho'zilgan nur */
  #beam(me, peer, now) {
    const from = me?.magnet ? this.mine : peer?.magnet ? this.theirs : null;
    if (!from) return;
    const to = from === this.mine ? this.theirs : this.mine, far = Math.min(1, 70 / Math.max(1, Math.abs(to.y - from.y)));
    for (let i = 0; i < 14; i++) {
      const at = (t) => [from.x + (to.x - from.x) * t * far + Math.sin(t * 20 + now * 14) * 0.7, from.y + (to.y - from.y) * t * far, 2 + Math.sin(t * 3.1) * 1.2];
      const t = (i + (now * 3) % 1) / 14, color = i % 2 ? RED : CYAN;
      this.stage.particle(...at(t), ...at(t + 0.05), 0.45, 0, SHAPE.streak, 0.8, ...color, 0.9);
    }
  }

  #speedLines(now, cx) {
    const { stage, eye, nitro } = this;
    for (let i = 0; i < 18; i++) {
      const t = (hash(i) + now * (1.5 + hash(i + 3))) % 1, side = i % 2 ? 1 : -1, x = cx + side * (HALF * 0.9 + hash(i + 9) * 9), z = 1 + hash(i + 50) * 13, y = eye.y - 90 + t * 95;
      stage.particle(x, y + 13, z, x, y, z, 0.1, 0, SHAPE.streak, 0.8, 0.75, 0.9, 1, 0.55 * nitro * Math.sin(t * Math.PI));
    }
  }

  #snow(now) {
    const { stage, eye } = this, n = 70 * QUALITY[quality.id].particles;
    for (let i = 0; i < n; i++) { // kamera atrofidagi quti ichida aylanib turadi
      const wrap = (v, size) => ((v % size) + size) % size;
      const x = eye.x + wrap(hash(i) * 50 + Math.sin(now + i) * 1.5 - eye.x, 50) - 25, y = eye.y - 4 - wrap(hash(i + 7) * 60 + eye.y, 60), z = wrap(hash(i + 31) * 26 - now * (3 + hash(i) * 2.5), 26);
      stage.particle(x, y, z, x, y, z, 0.1 + hash(i + 3) * 0.13, 0, SHAPE.soft, 0.2, 1, 1, 1, 0.9);
    }
  }

  #dust(now) {
    const { stage, eye } = this;
    for (let i = 0; i < 10; i++) { // yo'l ustidan sirg'aluvchi qum
      const t = (hash(i) + now * 0.16) % 1, y = -(Math.floor(-eye.y / 14) + 1 + i) * 14, x = xAt(this.track, -y) + (t - 0.5) * 60;
      stage.particle(x - 7, y, 0.35, x + 7, y - 2, 0.35, 1.5, 0, SHAPE.soft, 0.1, 0.95, 0.74, 0.5, 0.26 * Math.sin(t * Math.PI));
    }
  }

  // --- Ekran ustidagi belgilar ---

  #text(g, text, x, y, size, color, { font = `${size.toFixed(1)}px ${FONT}`, line = 4 } = {}) {
    g.font = font;
    g.textAlign = 'center';
    g.lineWidth = line;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(10,16,34,.8)';
    if (line) g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  #overlay(g, scene, w, h) {
    const { stage, track } = this, { d, peer, me } = scene;
    const banner = (label, at) => {
      if (at < d - 14 || at > d + 260) return;
      const p = stage.project(xAt(track, at), -at + 0.8, GATE.z + GATE.tall * 0.5);
      if (p) this.#text(g, label, p.x, p.y + p.k * GATE.tall * 0.2, p.k * GATE.tall * 0.52, '#fff', { line: 0 });
    };
    if (!scene.close && me) {
      banner('START', 8);
      if (track) {
        banner('MARRA', TRACK_LENGTH);
      }
    }
    if (peer) this.#label(g, peer, this.theirs, w, h, scene.close);
    if (me) this.#label(g, me, this.mine, w, h, scene.close);
    if (scene.flash) {
      g.fillStyle = `rgba(255,255,255,${scene.flash})`;
      g.fillRect(0, 0, w, h);
    }
  }

  #label(g, car, m, w, h, close) {
    const { stage } = this, top = HUD_H, floor = h - PANEL_H, own = car.name === undefined;
    let p = stage.project(m.x, m.y, 5.2);
    const y = p?.y ?? h * 2, x = p?.x ?? 0, k = p?.k ?? 0;
    if (own || close || (p && y > top && y < floor + 10)) {
      if (!p) return;
      if (car.emoji) this.#text(g, car.emoji, x, y - (own ? 6 : 24), Math.max(30, Math.min(64, k * 5)), '#fff', { line: 0, font: `${Math.round(Math.max(30, Math.min(64, k * 5)))}px system-ui` });
      if (car.name) this.#text(g, car.name, x, y - 6, 14, '#fff', { font: '700 14px system-ui, sans-serif' });
      return;
    }
    // sherik ekranda yo'q: qayerda ekanini ko'rsatadi
    const gap = -m.y + this.mine.y, up = gap > 0;
    p = up ? stage.project(m.x, m.y, 3) : null;
    const px = Math.max(44, Math.min(w - 44, up && p ? p.x : w / 2 + (m.x - this.mine.x) * w / 40)), py = up ? top + 22 : floor - 14, dir = up ? -1 : 1;
    g.fillStyle = car.color;
    g.strokeStyle = 'rgba(10,16,34,.8)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(px, py + dir * 12);
    g.lineTo(px - 11, py - dir * 4);
    g.lineTo(px + 11, py - dir * 4);
    g.closePath();
    g.stroke();
    g.fill();
    this.#text(g, `${Math.abs(Math.round(gap))} m`, px, up ? py + 21 : py - 11, 14, '#fff', { font: '700 14px system-ui, sans-serif' });
    if (car.emoji) this.#text(g, car.emoji, px, up ? py + 58 : py - 36, 36, '#fff', { line: 0, font: '36px system-ui' });
  }
}
