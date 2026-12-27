import {
  DRIFT_TIME, GEARS, PERFECT_START, REACT_GAP, REACTIONS, STATE_HZ, TRACK_LENGTH,
} from '../../shared/constants.js';
import { driveBot } from '../../shared/bot.js';
import { buildTrack, turnAt } from '../../shared/track.js';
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
    this.learned = { shift: 0, drift: 0 }; // GAZ yo'l-yo'rig'i ikki marta uddalaguncha ko'rinadi
    this.alive = true;
    if (o.resume) this.car.restore(o.resume);

    this.renderer.effects.clear();
    this.hud.start(this.me, this.peer);
    if (!o.resume) this.hud.toast(`Yo‘l: ${STYLES[o.theme].name}`);
    this.stopInput = listenControls(this.renderer.canvas, {
      onSteer: (dir) => this.steer(dir), onGas: () => this.gas(), onNitro: () => this.nitro(),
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

  /** dir: -1 | 1 bosildi, 0 qo'yib yuborildi. */
  steer(dir) {
    if (this.time >= 0) this.#advance();
    this.car.hold = dir;
    if (dir && this.time >= 0 && this.car.steer(dir)) sound.lane();
  }

  gas() {
    const t = this.time;
    if (t < 0) {
      if (!this.early) this.hud.toast('Erta bosdingiz: zo‘r start yo‘q');
      this.early = true;
      this.start = 'early';
      return;
    }
    this.#advance();
    if (t < PERFECT_START) {
      if (this.early) return;
      this.early = true; // faqat bir marta
      this.start = 'perfect';
      this.car.launch();
      this.hud.toast('Zo‘r start!');
      this.#burst(['#35f28a', '#ffffff']);
      sound.nitro();
      return;
    }
    const type = this.car.press();
    if (type) this.#skill(type);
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
    } else if (live) this.#skill(type);
  }

  /** Uzatma va drift natijasi: ovoz, uchqun va ko'rsatkichdagi yozuv. */
  #skill(type) {
    if (type === 'shift' || type === 'drift') {
      this.learned[type]++;
      this.#burst(type === 'shift' ? ['#35f28a', '#ffffff'] : ['#22b8ff', '#35f28a', '#ffffff']);
    }
    if (type === 'shift') buzz('shift');
    sound[type]();
    const [text, good] = {
      shift: ['TOZA!', true], drift: ['ZO‘R DRIFT!', true], weak: ['Drift: uzoqroq ushlang', false],
      early: ['Erta bosdingiz', false], late: ['O‘tkazib yubordingiz', false],
    }[type];
    this.hud.flash(text, good);
  }

  /** Panel ko'rsatkichi: to'g'ri yo'lda motor aylanishi, burilishda drift. */
  #gauge() {
    const { car, learned } = this;
    if (car.finishTime !== null) return { mode: 'off', value: 0 };
    if (car.turn) {
      const { side } = car.turn;
      const full = car.drift >= DRIFT_TIME;
      return {
        mode: 'drift', value: car.drift / DRIFT_TIME, side, waiting: !car.sliding && !full, green: full,
        hint: full ? 'TO‘LA!' : car.sliding ? 'Ushlab turing…' : `${side < 0 ? '◀' : '▶'} ni ushlab turing`,
      };
    }
    if (car.gear === GEARS.length - 1) return { mode: 'top', value: car.rpm, hint: 'TO‘LA TEZLIK' };
    const green = !car.missed && car.rpm >= car.green[0] && car.rpm <= car.green[1];
    return {
      mode: 'gas', value: car.rpm, green, red: car.rpm > car.green[1], zone: car.green,
      hint: green ? 'BOS!' : learned.shift < 2 && !car.missed ? 'Yashilda GAZni bosing' : '',
    };
  }

  /** Har kadrda chaqiriladi. */
  frame(dt) {
    const t = this.time;
    const { car, renderer } = this;
    if (t >= 0) this.#advance();
    this.#countdown(t);
    if (!this.alive) return;
    const full = car.drift >= DRIFT_TIME;
    if (full && !this.driftFull) buzz('drift');
    this.driftFull = full;

    const now = performance.now() / 1000;
    if (car.sliding && !renderer.effects.calm) {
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
        d: car.d, lanePos: car.lanePos - apart, color: this.me.color, model: this.me.model, nitro: car.burning, draft: car.drafting,
        emoji: this.#emoji('me'), tilt: (car.lane - car.lanePos) * 0.28 + (car.sliding ? driftTilt(car.turn, car.drift) : 0),
      },
    });
    this.#lead(car.d - peer.d, t, dt);
    this.hud.update(TRACK_LENGTH - car.d, TRACK_LENGTH - peer.d);
    this.hud.dash({
      v: car.v, gear: car.gear + 1, tank: car.tank, burning: car.burning,
      place: t > 0.5 ? (this.leading ? 1 : 2) : 0, gauge: this.#gauge(),
    });
    setEngine(car.v, car.turn ? 0.5 : car.rpm, car.burning);
  }

  #peerView(t) {
    const { rival, peer } = this;
    const s = rival
      ? { d: rival.d, lanePos: rival.lanePos, f: flagOf(rival) }
      : this.motion.sample(t);
    return {
      d: s?.d ?? 0, lanePos: s?.lanePos ?? 1, color: peer.color, model: peer.model, name: peer.name, emoji: this.#emoji('peer'),
      nitro: s?.f === 1, draft: s?.f === 2, tilt: s?.f === 3 ? driftTilt(turnAt(this.track, s.d), 1) : 0,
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

// Sherikka yuboriladigan belgi: 1 nitro, 2 havo oqimi, 3 drift
const flagOf = (car) => (car.burning ? 1 : car.sliding ? 3 : car.drafting ? 2 : 0);
const driftTilt = (turn, time) => (turn ? turn.side * 0.42 * Math.min(1, time * 4) : 0);
const round = (n) => Math.round(n * 1000) / 1000;
