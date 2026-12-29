import { LANES, TRACK_LENGTH } from '../../shared/constants.js';
import { centerAt } from '../../shared/track.js';
import { drawItem, drawSnow, STYLES } from './scenery.js';
import { CAR_PAD, carSprite, nitroSprite } from './draw.js';
import { Effects } from './effects.js';
import { RaceView } from './raceview.js';

const VIEW_METERS = 85; // ekran balandligiga sig'adigan masofa
const BRAKE_ZONE = 42; // metr
const LANE_METERS = 9.4;
const CAR_METERS = 9.6;
const SPARKS = { start: ['#35f28a', '#ffffff'], pickup: ['#ffe14a', '#ffffff'], clean: ['#22b8ff', '#35f28a', '#ffffff'] };
const CAR_Y = 0.64; // mashina ekranning qayerida turadi
const PANEL_H = 158; // pastdagi boshqaruv paneli
const HUD_H = 96; // tepadagi ko'rsatkichlar balandligi

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.effects = new Effects();
    this.view = null; // 3D ko'rinish; WebGL2 bo'lmasa, pastdagi 2D yo'l chiziladi
    this.born = performance.now();
    this.zoom = 0;
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ppm = Math.min(this.h / VIEW_METERS, (this.w * 0.8) / (LANES * LANE_METERS));
    this.laneW = this.ppm * LANE_METERS;
    this.roadW = this.laneW * LANES;
    this.roadX = (this.w - this.roadW) / 2;
    this.carLen = this.ppm * CAR_METERS;
  }

  /** Yo'lakning ekrandagi o'rni; d berilsa, yo'l egriligi hisobga olinadi. */
  laneX(lane, d = this.camera) {
    return this.roadX + (lane + 0.5) * this.laneW + this.bend(d);
  }

  bend(d) {
    if (!this.track) return 0;
    return (centerAt(this.track, d) - this.cameraX) * this.ppm;
  }

  /** Yo'lning d nuqtadagi og'ish burchagi. */
  angle(d) {
    return this.track ? Math.atan((centerAt(this.track, d + 2) - centerAt(this.track, d - 2)) / 4) : 0;
  }

  yOf(d) {
    return this.h * CAR_Y - (d - this.camera) * this.ppm;
  }

  /**
   * scene: { d, now, dt, track?, theme?, taken?, me?, peer?, peerAlpha?, close?, flash? }
   * me/peer: { d, lanePos, tilt, color, model, nitro, draft, brake, name, emoji }; close: yaqinlashtirish (foto-finish)
   */
  draw(scene) {
    const { g, w, h, effects } = this;
    const { dt, now } = scene;
    if (!scene.me && performance.now() - this.born < 350) { // avval menyu ochilsin
      g.fillStyle = '#0d1230';
      return g.fillRect(0, 0, w, h);
    }
    if (this.view === null) {
      const view = new RaceView(this);
      this.view = view.ok ? view : false;
    }
    if (this.view) {
      this.view.draw(scene);
      return effects.draw(g, dt);
    }
    this.camera = scene.d;
    this.track = scene.track;
    this.style = STYLES[scene.theme] ?? STYLES.shahar;
    this.cameraX = this.track ? centerAt(this.track, scene.d) : 0;
    // Nitroda kamera biroz uzoqlashadi: tezlik hissi.
    const zoom = effects.calm ? 0 : scene.me?.nitro ? 1 : 0;
    this.zoom += (zoom - this.zoom) * Math.min(1, dt * 5);

    g.save();
    g.fillStyle = this.style.bg;
    g.fillRect(0, 0, w, h);
    if (scene.close) {
      g.translate(w / 2, h * CAR_Y);
      g.scale(scene.close, scene.close);
      g.translate(-w / 2, -h * CAR_Y);
    } else if (this.zoom > 0.01) {
      const k = 1 - this.zoom * 0.07;
      const cy = h * CAR_Y;
      g.translate(w / 2 + Math.sin(now * 60) * this.zoom * 1.5, cy);
      g.scale(k, k);
      g.translate(-w / 2, -cy);
    }
    this.#roadside();
    this.#road();
    this.#line(0, 'START');
    if (scene.track) {
      this.#line(TRACK_LENGTH, 'MARRA');
      this.#brakeZones();
      this.#chevrons(now);
      this.#items(scene.track.items, scene.taken, now);
    }
    if (scene.peer) this.#car(scene.peer, scene.peerAlpha ?? 0.46, now);
    if (scene.me) this.#car(scene.me, 1, now);
    effects.draw(g, dt);
    if (scene.me?.nitro) this.#speedLines(now);
    if (scene.peer && !scene.close) this.#peerArrow(scene.peer);
    g.restore();
    if (this.style.snow && !effects.calm) drawSnow(g, w, h, now);
    if (scene.flash) {
      g.fillStyle = `rgba(255,255,255,${scene.flash})`;
      g.fillRect(0, 0, w, h);
    }
  }

  /** O'z mashinamiz atrofidagi effekt: start | pickup | clean | smoke | burn */
  spark(type) {
    if (this.view) return this.view.spark(type);
    const { effects, carLen } = this, x = this.w / 2, y = this.h * CAR_Y;
    if (SPARKS[type]) effects.burst(x, y - carLen * 0.4, SPARKS[type], 16);
    else if (type === 'burn') effects.puff(x, y + carLen * 0.7);
    else for (const side of [-1, 1]) effects.puff(x + side * carLen * 0.2, y + carLen * 0.4);
  }

  #roadside() {
    const { g } = this;
    const gap = 15;
    const from = Math.floor((this.camera - 25) / gap);
    const to = from + Math.ceil((this.h / this.ppm + 40) / gap);
    for (let i = from; i <= to; i++) {
      for (const side of [-1, 1]) {
        const r = hash(i * 2 + side);
        const y = this.yOf(i * gap + r * 8);
        const edge = side < 0 ? this.roadX : this.roadX + this.roadW;
        const size = this.ppm * (4 + r * 6);
        // Tor ekranda manzara yo'l chetiga yaqin turadi, aks holda ko'rinmay qoladi.
        const spread = Math.min(this.ppm * 26, Math.max(0, this.roadX - size * 0.6));
        const x = edge + side * (this.ppm * 2 + size / 2 + hash(i * 3 + side) * spread) + this.bend(i * gap);
        if (this.style.items) {
          g.globalAlpha = 0.85;
          drawItem(g, this.style, r, x, y, size);
          continue;
        }
        g.globalAlpha = 0.55;
        g.lineWidth = 2;
        g.strokeStyle = ['#1c6fb0', '#1c8f5c', '#8a7a26'][Math.floor(r * 97) % 3];
        g.fillStyle = '#0c1426';
        g.beginPath();
        if (r > 0.5) {
          g.roundRect(x - size / 2, y - size * 0.7, size, size * 1.4, 4); // bino
          g.moveTo(x - size / 4, y);
          g.lineTo(x + size / 4, y);
        } else {
          g.arc(x, y, size / 2, 0, 7); // daraxt
          g.moveTo(x + size / 5, y);
          g.arc(x, y, size / 5, 0, 7);
        }
        g.fill();
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  #road() {
    const { g, roadX, roadW, h, ppm } = this;
    const seg = 5;
    const first = Math.floor((this.camera - 32) / seg);
    const last = Math.ceil((this.camera + h / ppm + 10) / seg);
    const cw = Math.max(4, ppm * 1.1);
    // Yo'l qisqa bo'laklardan yig'iladi, shunda burilishda egiladi.
    const strip = (i, from, to, color) => {
      const a = this.bend(i * seg), b = this.bend((i + 1) * seg);
      const y0 = this.yOf(i * seg) + 0.6, y1 = this.yOf((i + 1) * seg);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(from + a, y0);
      g.lineTo(to + a, y0);
      g.lineTo(to + b, y1);
      g.lineTo(from + b, y1);
      g.fill();
    };
    for (let i = first; i < last; i++) {
      strip(i, roadX, roadX + roadW, this.style.road);
      const color = this.style.curb[i & 1];
      strip(i, roadX - cw, roadX, color);
      strip(i, roadX + roadW, roadX + roadW + cw, color);
      if (i % 2) continue;
      for (let l = 1; l < LANES; l++) {
        const x = roadX + l * this.laneW;
        strip(i, x - 1.5, x + 1.5, 'rgba(223,234,255,.42)');
      }
    }
  }

  /** Burilish oldidagi qizil chiziqlar: shu yerda tormoz bosiladi. */
  #brakeZones() {
    const { g } = this;
    for (const t of this.track.turns) {
      if (t.from < this.camera - 32 || t.from - BRAKE_ZONE > this.camera + 95) continue;
      for (let i = 0; i < 7; i++) {
        const d = t.from - 2 - i * (BRAKE_ZONE / 7), x = this.roadX + this.bend(d);
        g.fillStyle = `rgba(255,70,82,${(0.75 - i * 0.08).toFixed(2)})`;
        g.fillRect(x, this.yOf(d), this.roadW, this.ppm * 1.7);
      }
      g.fillStyle = '#ffffff';
      g.font = `${Math.round(this.laneW * 0.42)}px "Russo One", sans-serif`;
      g.textAlign = 'center';
      g.fillText('TORMOZ', this.w / 2 + this.bend(t.from), this.yOf(t.from + 4));
    }
  }

  /** Burilishdagi tez (ichki) yo'lak: yashil strelkalar. */
  #chevrons(now) {
    const { g } = this;
    const s = this.laneW * 0.22;
    g.strokeStyle = '#35f28a';
    g.lineWidth = Math.max(3, s * 0.32);
    g.lineCap = g.lineJoin = 'round';
    for (const t of this.track.turns) {
      if (t.to < this.camera - 32 || t.from > this.camera + 95) continue;
      for (let d = t.from; d < t.to; d += 9) {
        const y = this.yOf(d);
        if (y < -20 || y > this.h + 20) continue;
        g.save();
        g.translate(this.laneX(t.side + 1, d), y);
        g.rotate(this.angle(d));
        g.globalAlpha = 0.35 + 0.4 * Math.max(0, Math.sin(now * 8 - d * 0.35));
        g.beginPath();
        g.moveTo(-s, s * 0.6);
        g.lineTo(0, -s * 0.4);
        g.lineTo(s, s * 0.6);
        g.stroke();
        g.restore();
      }
    }
  }

  /** Havo oqimi chiziqlari (mashina koordinatasida). */
  #wind(now) {
    const { g, carLen } = this;
    g.strokeStyle = 'rgba(53,242,138,.8)';
    g.lineWidth = 2.5;
    g.beginPath();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const k = (now * 2.4 + i / 3) % 1;
        const x = side * carLen * (0.3 + i * 0.05);
        const y = carLen * (k * 1.5 - 1);
        g.moveTo(x, y);
        g.lineTo(x, y + carLen * 0.3);
      }
    }
    g.stroke();
  }

  #line(d, label) {
    const y = this.yOf(d);
    if (y < -60 || y > this.h + 60) return;
    const { g, roadW } = this;
    const roadX = this.roadX + this.bend(d);
    const n = 12, s = roadW / n;
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < n; i++) {
        g.fillStyle = (i + r) % 2 ? '#0a0f1c' : '#ffffff';
        g.fillRect(roadX + i * s, y - r * s, s + 0.5, s + 0.5);
      }
    }
    g.fillStyle = '#ffe14a';
    g.font = `${Math.round(this.laneW * 0.3)}px "Russo One", sans-serif`;
    g.textAlign = 'center';
    g.fillText(label, this.w / 2 + this.bend(d), y - this.carLen * 0.75);
  }

  #items(items, taken, now) {
    const { g } = this;
    const size = this.laneW * 0.84;
    for (const item of items) {
      if (item.d < this.camera - 32) continue;
      if (item.d > this.camera + 95) break;
      if (taken?.has(item.id)) continue;
      const s = size * (1 + Math.sin(now * 6 + item.id) * 0.06);
      g.drawImage(nitroSprite(size * 2), this.laneX(item.lane, item.d) - s / 2, this.yOf(item.d) - s / 2, s, s);
    }
  }

  #car(car, alpha, now) {
    const { g, carLen } = this;
    const x = this.laneX(car.lanePos, car.d);
    const y = this.yOf(car.d);
    if (y < -carLen || y > this.h + carLen) return;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate((car.tilt || 0) + this.angle(car.d));
    if (car.draft) this.#wind(now);
    if (car.nitro) {
      for (const side of [-1, 1]) {
        const len = carLen * (0.45 + Math.random() * 0.3);
        const fx = side * carLen * 0.14, fy = carLen * 0.46;
        g.fillStyle = '#22b8ff';
        g.beginPath();
        g.moveTo(fx - carLen * 0.07, fy);
        g.lineTo(fx + carLen * 0.07, fy);
        g.lineTo(fx, fy + len);
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(fx - carLen * 0.035, fy);
        g.lineTo(fx + carLen * 0.035, fy);
        g.lineTo(fx, fy + len * 0.5);
        g.fill();
      }
    }
    const s = carLen * CAR_PAD;
    g.drawImage(carSprite(car.color, carLen * 2, car.model), -s / 2, -s / 2, s, s);
    if (car.brake) { // to'xtash chiroqlari
      for (const side of [-1, 1]) {
        g.fillStyle = 'rgba(255,60,70,.4)';
        g.beginPath();
        g.arc(side * carLen * 0.17, carLen * 0.46, carLen * 0.15, 0, 7);
        g.fill();
        g.fillStyle = '#ff9aa0';
        g.fillRect(side * carLen * 0.17 - carLen * 0.07, carLen * 0.43, carLen * 0.14, carLen * 0.05);
      }
    }
    g.restore();

    if (car.emoji) this.#emoji(car.emoji, x, y - carLen * 0.95);
    if (car.name && y > HUD_H) {
      g.globalAlpha = 0.9;
      g.font = '600 13px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#eaf2ff';
      g.fillText(car.name, x, y + carLen * 0.72);
      g.globalAlpha = 1;
    }
  }

  #emoji(symbol, x, y) {
    const { g } = this;
    g.font = `${Math.round(this.carLen * 0.62)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(symbol, x, y + this.carLen * 0.2);
  }

  /** Sherik ekrandan chiqib ketsa, qayerda ekanini ko'rsatuvchi belgi. */
  #peerArrow(peer) {
    const y = this.yOf(peer.d);
    const top = HUD_H;
    const up = y < top;
    if (!up && y < this.h - PANEL_H + 20) return;
    const { g } = this;
    const x = Math.max(40, Math.min(this.w - 40, this.laneX(peer.lanePos, peer.d)));
    const py = up ? top + 22 : this.h - PANEL_H - 14;
    const dir = up ? -1 : 1;
    g.fillStyle = peer.color;
    g.beginPath();
    g.moveTo(x, py + dir * 12);
    g.lineTo(x - 11, py - dir * 4);
    g.lineTo(x + 11, py - dir * 4);
    g.fill();
    g.font = '700 14px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(`${Math.abs(Math.round(peer.d - this.camera))} m`, x, up ? py + 21 : py - 11);
    if (peer.emoji) this.#emoji(peer.emoji, x, up ? py + 62 : py - 52);
  }

  #speedLines(now) {
    const { g, w, h } = this;
    g.strokeStyle = 'rgba(150,220,255,.4)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const x = hash(i) * w;
      const len = 60 + hash(i + 50) * 90;
      const y = ((hash(i + 9) + now * (1.6 + hash(i + 3))) % 1.3) * h - 100;
      g.moveTo(x, y);
      g.lineTo(x, y + len);
    }
    g.stroke();
  }
}
