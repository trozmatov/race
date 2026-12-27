import {
  NITRO_SPEED, PERFECT_START, REACT_GAP, REACTIONS, STATE_HZ, TOP_SPEED, TRACK_LENGTH,
} from '../../shared/constants.js';
import { driveBot } from '../../shared/bot.js';
import { buildTrack } from '../../shared/track.js';
import { Car, STEP } from '../../shared/car.js';
import { setEngine, sound, stopEngine } from './audio.js';
import { buzz } from './haptics.js';
import { listenControls } from './input.js';
import { PeerMotion } from './peer.js';
import { CAR_Y } from './render.js';
import { STYLES } from './scenery.js';

/**
 * Bitta poyga. Mahalliy mashinani hisoblaydi, ekranga chizadi, holatni tashqariga beradi.
 * Vaqt server soatiga bog'langan: ekran qotib qolsa ham mashina haqiqiy vaqtni quvib yetadi.
 */
export class Race {
  /**
   * o: { renderer, hud, seed, startAt, theme, clock, me, peer, bot, resume, onState, onReact, onFinish }
   * me/peer: { name, color(hex), model }; bot: kompyuter raqib mahorati (0..1) yoki undefined
   */
  constructor(o) {
    Object.assign(this, o);
    this.track = buildTrack(o.seed);
    this.car = new Car(this.track, o.me.model);
    this.rival = o.bot ? new Car(this.track, o.peer.model) : null;
    this.motion = new PeerMotion();
    this.lastCount = null;
    this.early = false;
    this.leading = null;
    this.leadTime = this.raceTime = 0;
    this.start = null; // 'perfect' | 'early'
    this.reactions = {}; // { me | peer: { symbol, until } }
    this.reacts = this.reactedAt = 0;
    this.alive = true;
    if (o.resume) this.car.restore(o.resume);

    this.renderer.effects.clear();
    this.hud.start(this.me, this.peer);
    if (!o.resume) this.hud.toast(`Yo‘l: ${STYLES[o.theme].name}`);
    this.stopInput = listenControls(this.renderer.canvas, {
      onSteer: (dir) => this.steer(dir), onGas: (on) => this.gas(on), onBrake: (on) => this.brake(on), onNitro: () => this.nitro(),
      onReact: (i) => this.react(i),
    });
    // rAF yashirin oynada to'xtaydi, taymer esa ishlayveradi: holat yuborilishi uzilmaydi.
    this.timer = setInterval(() => this.#tick(), 1000 / STATE_HZ);
  }

  destroy() {
    this.alive = false;
    clearInterval(this.timer);
    this.stopInput();
    stopEngine();
  }

  get time() {
    return (this.clock() - this.startAt) / 1000;
  }

  /** dir: -1 | 1 */
  steer(dir) {
    if (this.time < 0) return;
    this.#advance();
    if (this.car.steer(dir)) sound.lane();
  }

  brake(on) {
    if (this.time >= 0) this.#advance();
    this.car.brake = on;
  }

  /** on: bosildi yoki qo'yib yuborildi. Pedal ushlab turiladi. */
  gas(on) {
    const t = this.time;
    if (t >= 0) this.#advance();
    this.car.gas = on;
    if (!on) return;
    if (t < 0) {
      if (!this.early) this.hud.toast('Erta bosdingiz: zo‘r start yo‘q');
      this.early = true;
      this.start = 'early';
      return;
    }
    if (t >= PERFECT_START || this.early) return;
    this.early = true; // faqat bir marta
    this.start = 'perfect';
    this.car.launch();
    this.hud.toast('Zo‘r start!');
    this.#burst(['#35f28a', '#ffffff']);
    sound.nitro();
  }

  /** O'zimizning reaksiya: ekranda va sherikda ko'rinadi. */
  react(i) {
    const now = performance.now();
    if (now - this.reactedAt < REACT_GAP) return;
    this.reactedAt = now;
    this.reacts++;
    this.showReaction('me', i);
    this.onReact?.(i);
  }

  showReaction(who, i) {
    this.reactions[who] = { symbol: REACTIONS[i], until: performance.now() + 1600 };
    sound.react();
    if (who === 'peer') buzz('react');
  }

  #emoji(who) {
    const r = this.reactions[who];
    return r && r.until > performance.now() ? r.symbol : '';
  }

  /** Unvonlar uchun statistika. */
  stats() {
    return {
      ...this.car.summary(), start: this.start, reacts: this.reacts, lead: this.raceTime ? this.leadTime / this.raceTime : 0,
    };
  }

  botStats() {
    return { ...this.rival.summary(), start: null, reacts: 0, lead: this.raceTime ? 1 - this.leadTime / this.raceTime : 0 };
  }

  /** Foto-finish uchun ikkala mashinaning marradagi yo'lagi. */
  finishLanes() {
    return [this.car.lanePos, this.#peerView(this.time).lanePos];
  }

  nitro() {
    if (this.time < 0 || this.car.finishTime !== null) return;
    this.#advance();
    if (this.car.shoot()) {
      sound.nitro();
      buzz('nitro');
    } else sound.empty();
  }

  #burst(colors) {
    const r = this.renderer;
    r.effects.burst(r.laneX(this.car.lanePos), r.h * CAR_Y - r.carLen * 0.4, colors, 16);
  }

  #tick() {
    if (!this.alive || this.time < 0) return;
    this.#advance();
    const { car } = this;
    this.onState?.({
      t: round(car.t), d: round(car.d), l: round(car.lanePos), v: round(car.v), n: round(car.tank),
      f: flagOf(car),
    });
  }

  #advance() {
    const now = this.time;
    const { car, rival } = this;
    if (now - car.t > 200) return; // qurilma soati sakrab ketgan
    while (car.t + STEP <= now) {
      const live = now - car.t < 0.4; // orqada qolib quvayotganda ovoz va effektlar kerak emas
      if (rival) this.#stepBot();
      car.step((type) => this.#event(type, live), rival ?? this.motion.sample(car.t));
    }
  }

  #stepBot() {
    driveBot(this.rival, this.bot);
    this.rival.step(() => {}, this.car);
  }

  /** Kompyuterning marra vaqti (kerak bo'lsa, poygasini oxirigacha hisoblab). */
  botTime() {
    while (this.rival.finishTime === null) this.#stepBot();
    return Math.round(this.rival.finishTime * 1000);
  }

  #event(type, live) {
    const r = this.renderer;
    if (type === 'finish') {
      sound.finish();
      buzz('finish');
      r.effects.confetti(r.w, r.h);
      this.onFinish?.(Math.round(this.car.finishTime * 1000), this.stats());
    } else if (live && type === 'pickup') {
      this.#burst(['#ffe14a', '#ffffff']);
      sound.pickup();
    } else if (live) this.#corner(type);
  }

  /** Burilish natijasi: 'clean' | 'skid'. */
  #corner(type) {
    const clean = type === 'clean';
    if (clean) this.#burst(['#22b8ff', '#35f28a', '#ffffff']);
    sound[type]();
    buzz(type);
    this.hud.flash(clean ? 'TOZA BURILISH!' : 'Kech tormozladingiz!', clean);
  }

  /** Panel ko'rsatkichi: tezlik; burilish yaqinlashsa, yashil qismi xavfsiz tezlikni ko'rsatadi. */
  #gauge() {
    const { car } = this;
    if (car.finishTime !== null) return { value: 0 };
    const next = car.ahead();
    const g = { value: car.v / NITRO_SPEED, brake: Boolean(next?.brake), gas: this.time > 0 && !car.gas && !car.brake && !next?.brake };
    if (next && next.dist < 110) g.safe = car.limit(next.turn) / NITRO_SPEED;
    if (car.skid) g.hint = 'SIRPANDINGIZ!';
    else if (g.brake) g.hint = 'TORMOZ!';
    else if (g.gas) g.hint = 'GAZni bosib turing';
    else if (g.safe) g.hint = `${next.turn.side < 0 ? '◀ ' : ''}Burilish${next.dist ? ` ${Math.ceil(next.dist / 10) * 10} m` : ''}${next.turn.side > 0 ? ' ▶' : ''}`;
    return g;
  }

  /** Har kadrda chaqiriladi. */
  frame(dt) {
    const t = this.time;
    const { car, renderer } = this;
    if (t >= 0) this.#advance();
    this.#countdown(t);
    if (!this.alive) return;

    const now = performance.now() / 1000;
    if ((car.skid || (car.brake && car.v > 25)) && car.finishTime === null && !renderer.effects.calm) {
      for (const side of [-1, 1]) {
        renderer.effects.puff(renderer.laneX(car.lanePos) + side * renderer.carLen * 0.2, renderer.h * CAR_Y + renderer.carLen * 0.4);
      }
    }
    if (car.burning && Math.random() < 0.5) {
      renderer.effects.puff(renderer.laneX(car.lanePos), renderer.h * CAR_Y + renderer.carLen * 0.7);
    }
    const peer = this.#peerView(Math.max(0, t));
    // Bir yo'lakda yonma-yon kelganda ikkalasi ham ko'rinsin: faqat rasm biroz suriladi.
    const near = Math.max(0, 1 - Math.abs(peer.d - car.d) / 14);
    const same = Math.max(0, 1 - Math.abs(peer.lanePos - car.lanePos) / 0.7);
    const apart = 0.24 * Math.min(1, near * 1.6) * same;
    renderer.draw({
      d: car.d, now, dt, track: this.track, theme: this.theme, taken: car.taken, peer: { ...peer, lanePos: peer.lanePos + apart },
      me: {
        d: car.d, lanePos: car.lanePos - apart, color: this.me.color, model: this.me.model, nitro: car.burning, draft: car.drafting, brake: car.brake,
        emoji: this.#emoji('me'), tilt: (car.lane - car.lanePos) * 0.28 + (car.skid ? skidTilt(t) : 0),
      },
    });
    this.#lead(car.d - peer.d, t, dt);
    this.hud.update(TRACK_LENGTH - car.d, TRACK_LENGTH - peer.d);
    this.hud.dash({
      v: car.v, tank: car.tank, burning: car.burning,
      place: t > 0.5 ? (this.leading ? 1 : 2) : 0, gauge: this.#gauge(),
    });
    setEngine(car.v, revs(car), car.burning);
  }

  #peerView(t) {
    const { rival, peer } = this;
    const s = rival
      ? { d: rival.d, lanePos: rival.lanePos, f: flagOf(rival) }
      : this.motion.sample(t);
    return {
      d: s?.d ?? 0, lanePos: s?.lanePos ?? 1, color: peer.color, model: peer.model, name: peer.name, emoji: this.#emoji('peer'),
      nitro: s?.f === 1, draft: s?.f === 2, brake: s?.f === 4, tilt: s?.f === 3 ? skidTilt(t) : 0,
    };
  }

  /** Kim oldinda. 3 metrlik zaxira yozuv miltillashining oldini oladi. */
  #lead(gap, t, dt) {
    if (this.car.finishTime !== null) return;
    if (this.leading === null) this.leading = gap >= 0;
    if (t > 1) {
      this.raceTime += dt;
      if (gap > 0) this.leadTime += dt;
    }
    if (Math.abs(gap) < 3 || this.leading === gap > 0) return;
    this.leading = gap > 0;
    if (t > 2) this.hud.toast(this.leading ? 'Siz oldinga chiqdingiz!' : `${this.peer.name} sizni quvib o‘tdi!`);
    // Robot ham jim turmaydi
    if (this.rival && t > 2 && Math.random() < 0.6) this.showReaction('peer', this.leading ? 1 : Math.random() < 0.5 ? 0 : 2);
  }

  #countdown(t) {
    const label = t < 0 ? String(Math.min(3, Math.ceil(-t))) : t < 0.8 ? 'KETDIK!' : '';
    if (label === this.lastCount) return;
    this.lastCount = label;
    this.hud.big(label);
    if (t < 0) sound.count();
    else if (label) sound.go();
  }
}

// Sherikka yuboriladigan belgi: 1 nitro, 2 havo oqimi, 3 sirpanish, 4 tormoz
const flagOf = (car) => (car.skid ? 3 : car.brake ? 4 : car.burning ? 1 : car.drafting ? 2 : 0);
const skidTilt = (t) => Math.sin(t * 15) * 0.45;
/** Motor ovozi uchun aylanish 0..1: uzatmalar o'zi almashayotgandek eshitiladi. */
const revs = ({ v, gas }) => {
  const k = Math.min(0.999, v / TOP_SPEED) * 4;
  return (0.35 + (k % 1) * 0.6) * (gas ? 1 : 0.5);
};
const round = (n) => Math.round(n * 1000) / 1000;
