// Kamon o'yinining ko'rinishi: kunbotardagi ikki minora, raqib kamonchi, o'z kamonimiz.
import { arrowAt, BALLOON, DIST, EYE, MERLON, SILL, SLOT, SLOTS, WIND_MAX } from '../../shared/archery.js';
import { lensOf, rgb, scene3d, TEX } from './gl3d.js';
import { human } from './human.js';
import { ringHand } from './ringart.js';
import { limb, prism } from './shapes.js';

const ZOOM = [1.4, 2.2]; // yashiringanda .. nishonga olganda
const CROSS = 0.43; // nishon ekranning qayerida
const HALF = 26, BACK = 16, GROUND = -46; // minora yarim eni, chuqurligi, yer
const DUCK = 8.5; // o'tirganda shuncha pastga tushadi
const WHITE = [1, 1, 1], DARK = rgb('#0f182c'), STONE = rgb('#c9b79c'), STONE2 = rgb('#b3a186'), ROOF = rgb('#b5543f'), WOOD = rgb('#8a5a2a'), CUP = rgb('#ff5a3c'), GRASS = rgb('#c4cf8e');
const RIVER = rgb('#6d93b8'), FIR = rgb('#3f6b4a'), TRUNK = rgb('#5b3d27'), RED = rgb('#ff4d42');

export class ArcherView {
  constructor(renderer, game) {
    this.r = renderer;
    this.game = game;
    this.scene = scene3d();
    this.scene.fog = [0.93, 0.66, 0.5];
    this.zoom = ZOOM[0];
    this.kick = 0;
    this.marks = []; // ekranga yopishgan so'rg'ichlar
    this.walk = 0;
    this.scene.bake(() => this.#world(this.scene));
  }

  get ok() {
    return !!this.scene.gl;
  }

  /** Barmoq 1 piksel surilsa, nishon shuncha radian buriladi. */
  get reach() {
    const { w, h } = this.r;
    return 1.25 / (lensOf(w, h) * ZOOM[1] * h / 2);
  }

  shoot() {
    this.kick = 1;
  }

  whoosh() {
    this.shiver = 0.25;
  }

  burst({ x, y, z }, colors, n) {
    const p = this.scene.eye && this.scene.project(x, y, z);
    if (p) this.r.effects.burst(p.x, p.y, colors, n, 90 + Math.min(200, p.k * 14));
  }

  hurt(head) {
    const { w, h } = this.r;
    this.marks.push({ x: w * (head ? 0.5 : 0.3 + Math.random() * 0.4), y: h * (head ? 0.3 : 0.5 + Math.random() * 0.1), life: 1.7 });
    this.shiver = 0.4;
  }

  draw(dt, t) {
    const { r, game, scene: s } = this, { g, w, h } = r, { side, mine, foe } = game;
    const time = Math.max(0, t), stand = mine.stand(time), power = game.power, now = performance.now() / 1000;
    this.kick = Math.max(0, this.kick - dt * 5);
    this.shiver = Math.max(0, (this.shiver ?? 0) - dt);
    this.zoom += (ZOOM[0] + (ZOOM[1] - ZOOM[0]) * Math.max(power * (mine.up ? 1 : 0), stand * 0.5) - this.zoom) * Math.min(1, dt * 7);

    const { a, p } = game.aim, shake = game.shake, shiver = r.effects.calm ? 0 : this.shiver * 0.05;
    const yaw = (side ? Math.PI : 0) + a + shake.a + Math.sin(now * 60) * shiver, pitch = p + shake.p + Math.cos(now * 47) * shiver;
    const horizon = CROSS + Math.tan(pitch) * lensOf(w, h) * this.zoom / 2;
    this.#sky(g, w, h, horizon, yaw);
    const eye = { x: mine.x(time), y: side ? -DIST / 2 : DIST / 2, z: 8.9 + (EYE - 8.9) * stand };
    s.begin(w, h, r.dpr ?? window.devicePixelRatio ?? 1, eye, yaw, horizon, this.zoom);

    this.#flags(s, now);
    this.#rival(s, foe, time, dt);
    for (const o of game.stuck) this.#arrow(s, arrowAt(o, o.at), o, 1);
    for (const o of game.arrows) if (t > o.t + 0.02) this.#flying(s, o, t);
    const { balloon } = game;
    if (balloon) this.#balloon(s, balloon, now);
    s.end();
    g.drawImage(s.canvas, 0, 0, w, h);

    if (foe.stand(time) > 0.6) {
      const at = s.project(foe.x(time), side ? DIST / 2 : -DIST / 2, 17.4);
      if (at) this.#text(g, game.peer.ring ? `${game.peer.name} 💍` : game.peer.name, at.x, at.y, 14);
    }
    r.effects.draw(g, dt);
    this.#cover(g, w, h, 1 - stand, t);
    this.#bow(g, w, h, stand, power, now);
    this.#marks(g, dt);
    if (!game.over) {
      if (stand > 0.3) this.#cross(g, w, h, power);
      this.#wind(g, w, t, now);
      const { lesson } = game;
      if (lesson) this.#text(g, lesson, w / 2, h * 0.6, 19, '#ffe14a');
    }
  }

  #sky(g, w, h, horizon, yaw) {
    const line = h * horizon;
    const sky = g.createLinearGradient(0, line - h * 0.75, 0, line);
    for (const [at, c] of [[0, '#2f4a86'], [0.45, '#8d6fa3'], [0.78, '#f0936a'], [1, '#ffd59a']]) sky.addColorStop(at, c);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const land = g.createLinearGradient(0, line, 0, line + h * 0.2);
    land.addColorStop(0, '#e0b184');
    land.addColorStop(1, '#8f9560');
    g.fillStyle = land;
    g.fillRect(0, line, w, h);
    const scale = lensOf(w, h) * this.zoom * h / 2;
    const at = (angle) => { // ufqdagi nuqta: burchak -> x
      const d = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw));
      return Math.abs(d) < 1.3 ? w / 2 + Math.tan(d) * scale : null;
    };
    for (const base of [0, Math.PI]) { // ikkala tomonga bir xil manzara
      const sun = at(base + 0.24);
      if (sun !== null) {
        for (const [r, c] of [[70, 'rgba(255,236,180,.2)'], [44, 'rgba(255,236,180,.35)'], [26, '#fff3cf']]) {
          g.fillStyle = c;
          g.beginPath();
          g.arc(sun, line - scale * 0.13, r * this.zoom / 1.5, 0, 7);
          g.fill();
        }
      }
      for (const [tall, color, step, off] of [[0.12, '#a77f9c', 0.17, 0], [0.075, '#7f6a8c', 0.12, 0.07]]) { // tog'lar
        g.fillStyle = color;
        for (let i = -9; i <= 9; i++) {
          const x = at(base + i * step + off);
          if (x === null) continue;
          const up = scale * tall * (0.55 + ((i * 37 + 200) % 11) / 20), half = scale * step * 1.1;
          g.beginPath();
          g.moveTo(x - half, line + 2);
          g.lineTo(x - half * 0.15, line - up);
          g.lineTo(x + half * 0.2, line - up * 0.9);
          g.lineTo(x + half, line + 2);
          g.fill();
        }
      }
    }
  }

  /** Ikkala minora, daryo, o'tloq, archalar: bir marta chiziladi. */
  #world(s) {
    const T = 26;
    for (let x = -10; x < 10; x++) for (let y = -11; y < 11; y++) {
      s.quad([x * T, (y + 1) * T, GROUND], [(x + 1) * T, (y + 1) * T, GROUND], [(x + 1) * T, y * T, GROUND], [x * T, y * T, GROUND], TEX.grass, GRASS, 0.9 + ((x * 7 + y * 3) & 3) * 0.04);
    }
    for (let x = -260; x < 260; x += 20) {
      const bend = (v) => Math.sin(v / 60) * 5;
      s.quad([x, bend(x) + 10, GROUND + 0.2], [x + 20, bend(x + 20) + 10, GROUND + 0.2], [x + 20, bend(x + 20) - 10, GROUND + 0.2], [x, bend(x) - 10, GROUND + 0.2], TEX.plain, RIVER, [1, 1, 1.15, 1.15]);
    }
    for (let i = 0; i < 46; i++) {
      const x = (i * 71.3) % 420 - 210, y = ((i * 43.7) % 130 + 24) * (i % 2 ? 1 : -1);
      if (Math.abs(x) < HALF + 12 && Math.abs(y) < 60) continue;
      const k = 1 + (i % 4) * 0.25;
      prism(s, x, y, [[GROUND, 1], [GROUND + 4, 1]], 5, TRUNK);
      prism(s, x, y, [[GROUND + 3 * k, 6 * k], [GROUND + 12 * k, 2.6 * k], [GROUND + 12.1 * k, 4.4 * k], [GROUND + 24 * k, 0.1]], 7, FIR);
    }
    for (const k of [-1, 1]) this.#tower(s, k);
  }

  /** k: 1 pastdagi (y > 0), -1 tepadagi minora */
  #tower(s, k) {
    const front = k * (DIST / 2 - 3), back = front + k * BACK, tex = TEX.wall;
    const wall = (x0, x1, y0, y1, z0, z1, light) => s.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], tex, STONE, [light * 0.92, light * 0.92, light, light]);
    // tana
    const N = 5, dz = (0 - GROUND) / N, step = HALF * 2 / 6;
    for (let i = 0; i < N; i++) {
      const z = GROUND + i * dz, shade = 0.7 + i * 0.05;
      for (let j = 0; j < 6; j++) for (const y of [front, back]) wall(-HALF + j * step, -HALF + (j + 1) * step, y, y, z, z + dz, shade);
      for (const x of [-HALF, HALF]) for (let j = 0; j < 2; j++) wall(x, x, front + (back - front) * j / 2, front + (back - front) * (j + 1) / 2, z, z + dz, shade - 0.12);
    }
    for (let x = -HALF; x < HALF - 1; x += step) s.quad([x, front, 0], [x + step, front, 0], [x + step, back, 0], [x, back, 0], TEX.cobble, STONE2, 0.9); // pol
    // old devor: ochiq joylar va tishlar
    const y = front + k * 0.9, bar = (x0, x1, z0, z1, color = STONE) => s.box({ x: (x0 + x1) / 2, y }, [0, 0, z0], [x1 - x0, 1.8, z1 - z0], color, tex);
    for (let j = 0; j < 6; j++) bar(-HALF + j * step, -HALF + (j + 1) * step, 0, SILL - 0.7);
    s.box({ x: 0, y }, [0, 0, SILL - 0.7], [HALF * 2, 2.6, 0.7], STONE2);
    const gaps = Array.from({ length: SLOTS }, (_, i) => (i - (SLOTS - 1) / 2) * SLOT);
    let from = -HALF;
    for (const c of [...gaps, HALF + 4.6]) {
      bar(from, c - 4.6, SILL, MERLON - 0.6);
      s.box({ x: (from + c - 4.6) / 2, y }, [0, 0, MERLON - 0.6], [c - 4.6 - from + 0.8, 2.6, 0.6], STONE2);
      from = c + 4.6;
    }
    // orqa devor past, burchaklarda tomli minorachalar
    for (let j = 0; j < 6; j++) wall(-HALF + j * step, -HALF + (j + 1) * step, back, back, 0, 9, 0.8);
    for (const x of [-HALF - 2, HALF + 2]) {
      prism(s, x, front + k * 3, [[GROUND, 6.4], [-38, 6.3], [-30, 6.2], [-22, 6.2], [-14, 6.1], [-6, 6], [-5, 7], [2.3, 7], [9.6, 7], [17, 7]], 10, STONE, TEX.wall);
      prism(s, x, front + k * 3, [[17, 8.8], [31, 0.2]], 10, ROOF);
      for (const a of [-0.5, 0.5]) s.box({ x: x + Math.sin(a) * 6.9, y: front + k * 3 - k * Math.cos(a) * 6.9, yaw: k > 0 ? a : Math.PI - a }, [0, 0, 6], [1.6, 0.5, 4.4], DARK);
    }
  }

  /** Minorachalar ustidagi bayroqlar shamolni ko'rsatadi. */
  #flags(s, now) {
    const { wind, side, me, peer } = this.game, k = wind / WIND_MAX;
    for (const y of [-1, 1]) for (const x of [-HALF - 2, HALF + 2]) {
      const Y = y * DIST / 2, own = (y > 0) === (side === 0), color = rgb(own ? me.color : peer.color);
      limb(s, [x, Y, 30], [x, Y, 40], 0.25, 0.2, 5, WOOD);
      for (let i = 0; i < 4; i++) {
        const at = (j) => [x + j * 2.2 * (k || 0.12), Y, 39.5 - j * (1 - Math.min(1, Math.abs(k) * 1.6)) * 1.5 + Math.sin(now * 7 - j) * 0.3 * j / 3];
        const p = at(i), q = at(i + 1);
        s.quad([p[0], p[1], p[2] - 4], [q[0], q[1], q[2] - 4], q, p, TEX.plain, color, 1 - (i % 2) * 0.12);
      }
    }
  }

  #rival(s, foe, t, dt) {
    const { game } = this, x = foe.x(t), y = game.side ? DIST / 2 : -DIST / 2, low = (1 - foe.stand(t)) * DUCK;
    const step = Math.abs(x - (this.lastX ?? x));
    this.lastX = x;
    this.walk += step * 0.5;
    const yaw = (game.side ? 0 : Math.PI) + Math.atan2((game.mine.x(t) - x) * (game.side ? 1 : -1), DIST);
    const shy = (game.side ? 1 : -1) * low * 0.75; // o'tirganda orqaga ham chekinadi: qo'li devordan chiqib turmasin
    const shift = (v) => [v[0], v[1] + shy, v[2] - low];
    const sunk = { quad: (a, b, c, d, ...rest) => s.quad(shift(a), shift(b), shift(c), shift(d), ...rest), box: (at, [ox, oy, oz], ...rest) => s.box({ ...at, y: at.y + shy }, [ox, oy, oz - low], ...rest) };
    human(sunk, { x, y, yaw }, {
      color: rgb(game.peer.color), walk: this.walk, pace: Math.min(1, step / Math.max(dt, 0.004) / 24), paint: [WHITE, 0], ring: game.peer.ring, bow: Math.min(1, foe.held(t) / 0.85),
    });
    const toMe = game.side ? -1 : 1;
    for (const { dx, z } of game.worn[1 - game.side]) this.#dart(s, [x + dx, y + shy + toMe * (z > 12.7 ? 1.2 : 1.7), z - low], [x + dx * 1.3, y + shy + toMe * 5.6, z - low + 0.5]);
  }

  /** O'q: uchida qizil so'rg'ich, ortida pat. */
  #dart(s, tip, tail) {
    const d = [0, 1, 2].map((i) => tail[i] - tip[i]), at = (k) => tip.map((v, i) => v + d[i] * k);
    limb(s, tip, at(0.1), 0.55, 0.2, 7, CUP);
    limb(s, at(0.08), tail, 0.13, 0.13, 5, WOOD);
    limb(s, at(0.8), tail, 0.4, 0.34, 4, WHITE);
  }

  #arrow(s, p, o, k, age = 0) {
    const v = [o.vx + o.wind * age, o.vy, o.vz - 26 * age], len = Math.hypot(...v), size = 5 * k;
    this.#dart(s, [p.x, p.y, p.z], [p.x - v[0] / len * size, p.y - v[1] / len * size, p.z - v[2] / len * size]);
  }

  #flying(s, o, t) {
    const at = o.waits ? Math.min(t, o.t + DIST / Math.abs(o.vy)) : t, p = arrowAt(o, at), age = at - o.t;
    const mine = o.side === this.game.side;
    if (mine) p.z -= Math.max(0, 1 - age / 0.3) * 1.6; // kamondan chiqib, nishon chizig'iga qo'shiladi
    this.#arrow(s, p, o, mine ? Math.min(1, 0.4 + age * 3) : 1.25, age);
  }

  #balloon(s, { x, y, z }, now) {
    prism(s, x, y, [[z - BALLOON * 1.15, 0.3], [z - BALLOON * 0.8, BALLOON * 0.6], [z - BALLOON * 0.2, BALLOON * 0.97], [z + BALLOON * 0.35, BALLOON * 0.95], [z + BALLOON * 0.8, BALLOON * 0.58], [z + BALLOON, 0.05]], 14, RED, TEX.plain, 0.75);
    const toMe = this.game.side ? -1 : 1;
    s.sprite(x - 0.8, y + toMe * BALLOON, z + 0.9, 0.7, TEX.shadow, WHITE, 0.8);
    limb(s, [x, y, z - BALLOON * 1.1], [x + Math.sin(now * 2) * 0.5, y, z - 7], 0.07, 0.07, 4, WHITE);
  }

  // --- Ekran ustidagi rasm ---

  /** Yashiringanda atrof qorayadi. */
  #cover(g, w, h, k, t) {
    if (k < 0.02) return;
    const shade = g.createRadialGradient(w / 2, h * CROSS, h * 0.18, w / 2, h * CROSS, h * 0.7);
    shade.addColorStop(0, 'rgba(7,11,22,0)');
    shade.addColorStop(1, `rgba(7,11,22,${0.75 * k})`);
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    if (k > 0.9 && t > 1 && !this.game.over && !this.game.lesson) this.#text(g, '🛡️ Yashirinib turibsiz', w / 2, h * 0.6, 15, '#cfe0ff');
  }

  #bow(g, w, h, stand, power, now) {
    const { game } = this, size = Math.min(1.2, w / 375, h / 740), up = game.mine.up ? power : 0;
    g.save();
    g.translate(w * 0.5 - 4 * size, h - 150 * size + (1 - stand) * 120 + this.kick * 8);
    g.scale(size, size);
    g.rotate(0.13);
    const tipY = 215 - up * 14, bend = 46 + up * 26, back = 40 + up * 62;
    const nock = [16 + back * 0.55, 60 + back * 0.9];
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 1.8;
    g.beginPath(); // ip
    g.moveTo(bend, -tipY);
    if (up) g.lineTo(...nock);
    else g.quadraticCurveTo(bend + 3, 0, bend, tipY);
    if (up) g.lineTo(bend, tipY);
    g.stroke();
    for (const [color, width] of [['#3a2412', 17], ['#8a5a2a', 12], ['#c48a4a', 4]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(bend, -tipY);
      g.quadraticCurveTo(-14, -120, -4, -40);
      g.lineTo(-4, 30);
      g.quadraticCurveTo(-14, 120, bend, tipY);
      g.stroke();
    }
    if (game.mine.up) { // o'q
      const tip = [-4, -128 + up * 26];
      g.strokeStyle = '#6b4523';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(...nock);
      g.lineTo(...tip);
      g.stroke();
      g.save();
      g.translate(...tip);
      g.rotate(-0.12);
      g.fillStyle = '#ff5a3c';
      g.beginPath();
      g.ellipse(0, 0, 11, 6, 0, 0, 7);
      g.fill();
      g.fillStyle = '#c23a22';
      g.beginPath();
      g.ellipse(0, -2, 7, 3, 0, 0, 7);
      g.fill();
      g.restore();
    }
    g.save();
    g.translate(2, 28);
    ringHand(g, now, game.me.color, Boolean(game.me.ring));
    g.restore();
    g.restore();
  }

  #cross(g, w, h, power) {
    const x = w / 2, y = h * CROSS, full = power >= 1, held = this.game.mine.up;
    for (const [color, width] of [['rgba(8,13,26,.65)', 6], ['rgba(255,255,255,.4)', 3]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.arc(x, y, 26, 0, 7);
      g.stroke();
    }
    if (held) {
      g.strokeStyle = full ? '#35f28a' : '#ffe14a';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(8,13,26,.8)';
    g.beginPath();
    g.arc(x, y, 4.5, 0, 7);
    g.fill();
    g.fillStyle = full ? '#35f28a' : '#ffffff';
    g.beginPath();
    g.arc(x, y, 2.8, 0, 7);
    g.fill();
  }

  #wind(g, w, t, now) {
    const { wind, side } = this.game, way = Math.sign(wind) * (side ? -1 : 1), n = Math.ceil(Math.abs(wind) / WIND_MAX * 3);
    const x = w / 2, y = Number.parseFloat(getComputedStyle(document.getElementById('duel-hud')).height) + 26;
    g.fillStyle = 'rgba(8,13,26,.72)';
    g.beginPath();
    g.roundRect(x - 62, y - 17, 124, 34, 17);
    g.fill();
    if (!n) return this.#text(g, 'Shamol yo‘q', x, y + 5, 14);
    this.#text(g, '🌬️', x - way * 38, y + 6, 18);
    for (let i = 0; i < 3; i++) {
      const cx = x + way * (-10 + i * 20), on = i < n, slide = on ? Math.sin(now * 5 - i) * 2 : 0;
      g.strokeStyle = on ? ['#8fe3ff', '#ffe14a', '#ff7a5c'][n - 1] : 'rgba(255,255,255,.18)';
      g.lineWidth = 5;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(cx - way * 5 + slide * way, y - 8);
      g.lineTo(cx + way * 5 + slide * way, y);
      g.lineTo(cx - way * 5 + slide * way, y + 8);
      g.stroke();
    }
  }

  /** O'zimizga tekkan o'qning so'rg'ichi "ekranga" yopishib turadi. */
  #marks(g, dt) {
    this.marks = this.marks.filter((m) => (m.life -= dt) > 0);
    for (const m of this.marks) {
      const wob = Math.sin(m.life * 26) * m.life * 0.07;
      g.save();
      g.globalAlpha = Math.min(1, m.life * 3);
      g.translate(m.x, m.y);
      g.rotate(wob);
      g.fillStyle = '#ff5a3c';
      g.beginPath();
      g.arc(0, 0, 58, 0, 7);
      g.fill();
      g.strokeStyle = '#c23a22';
      g.lineWidth = 7;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.beginPath();
      g.ellipse(-20, -24, 17, 10, -0.7, 0, 7);
      g.fill();
      g.strokeStyle = '#6b4523';
      g.lineWidth = 17;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(26 + wob * 200, -34);
      g.stroke();
      g.restore();
    }
  }

  #text(g, text, x, y, size, color = '#fff') {
    g.textAlign = 'center';
    g.font = `700 ${size}px system-ui, sans-serif`;
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,13,26,.8)';
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
}
