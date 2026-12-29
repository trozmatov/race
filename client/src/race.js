import {
  GIFTS, NITRO_SPEED, PERFECT_START, REACT_GAP, REACTIONS, STATE_HZ, TOP_SPEED, TRACK_LENGTH,
} from '../../shared/constants.js';
import { carById } from '../../shared/cars.js';
import { driveBot } from '../../shared/bot.js';
import { buildTrack } from '../../shared/track.js';
import { Car, STEP } from '../../shared/car.js';
import { setEngine, sound, stopEngine } from './audio.js';
import { buzz } from './haptics.js';
import { listenControls } from './input.js';
import { PeerMotion } from './peer.js';
import { STYLES } from './scenery.js';
import { isTilt, tiltLive, tiltWheel } from './tilt.js';

/**
 * Bitta poyga. Mahalliy mashinani hisoblaydi, ekranga chizadi, holatni tashqariga beradi.
 * Vaqt server soatiga bog'langan: ekran qotib qolsa ham mashina haqiqiy vaqtni quvib yetadi.
 */
export class Race {
  /**
   * o: { renderer, hud, seed, startAt, theme, clock, me, peer, bot, resume, side, onState, onReact, onFinish, onPeel, onSlip }
   * me/peer: { name, color(hex), model }; side: 0 chapda, 1 o'ngda jo'naydi; bot: kompyuter raqib mahorati (0..1) yoki undefined
   */
  constructor(o) {
    Object.assign(this, o);
    this.track = buildTrack(o.seed);
    const side = o.side ?? 0;
    this.car = new Car(this.track, o.me.model, side);
    this.rival = o.bot ? new Car(this.track, o.peer.model, 1 - side) : null;
    this.laid = []; // o'zimiz tashlagan po'choqlar
    this.car.onDrop = (p) => {
      this.laid.push(p);
      this.onPeel?.({ id: p.id, d: round(p.d), l: round(p.l) });
    };
    if (this.rival) {
      this.rival.peels = this.laid;
      this.rival.onDrop = (p) => this.car.peels.push(p);
    }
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
      onSteer: (dir) => this.steer(dir), onTap: (dir) => { if (!tiltLive()) this.steer(dir); }, onGas: (on) => this.gas(on), onNitro: () => this.nitro(), onItem: () => this.useItem(),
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
    this.renderer.spark('start');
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

  /** Qutidan chiqqan narsani ishlatish */
  useItem() {
    if (this.time < 0 || !this.car.item) return;
    this.#advance();
    const kind = this.car.use(this.#peerNow());
    if (!kind) {
      sound.empty();
      return this.hud.toast('Magnit raqib oldinda bo‘lsa ishlaydi');
    }
    sound[kind]();
    buzz('nitro');
  }

  /** Raqib po'chog'imizga tegdi */
  peerSlipped(id) {
    const at = this.laid.findIndex((p) => p.id === id);
    if (at >= 0 && !this.rival) this.laid.splice(at, 1);
    this.hud.toast(`${this.peer.name} po‘chog‘ingizga duch keldi! 🍉`);
    sound.pickup();
  }

  #peerNow() {
    if (this.rival) return this.rival;
    const s = this.motion.sample(this.car.t);
    if (s) s.model = this.peerModel ??= carById(this.peer.model);
    return s;
  }

  #tick() {
    if (!this.alive || this.time < 0) return;
    this.#advance();
    const { car } = this;
    this.onState?.({
      t: round(car.t), d: round(car.d), l: round(car.lanePos), v: round(car.v), n: round(car.tank),
      f: flagOf(car), z: round(car.z), r: round(car.roll), h: car.shield ? 1 : 0,
    });
  }

  #advance() {
    const now = this.time;
    const { car, rival } = this;
    if (now - car.t > 200) return; // qurilma soati sakrab ketgan
    while (car.t + STEP <= now) {
      const live = now - car.t < 0.4; // orqada qolib quvayotganda ovoz va effektlar kerak emas
      if (rival) this.#stepBot();
      car.step((type, data) => this.#event(type, live, data), this.#peerNow());
    }
  }

  #stepBot() {
    driveBot(this.rival, this.bot, Math.random, this.car);
    this.rival.step((type) => { if (type === 'slip') this.peerSlipped(); }, this.car);
  }

  /** Kompyuterning marra vaqti (kerak bo'lsa, poygasini oxirigacha hisoblab). */
  botTime() {
    while (this.rival.finishTime === null) this.#stepBot();
    return Math.round(this.rival.finishTime * 1000);
  }

  #event(type, live, data) {
    const r = this.renderer;
    if (type === 'slip' || type === 'block') this.onSlip?.(data.id);
    if (type === 'finish') {
      sound.finish();
      buzz('finish');
      r.effects.confetti(r.w, r.h);
      this.onFinish?.(Math.round(this.car.finishTime * 1000), this.stats());
    } else if (live && type === 'pickup') {
      r.spark('pickup');
      sound.pickup();
    } else if (live && type === 'box') {
      r.spark('box');
      sound.box();
      buzz('react');
      this.hud.flash(`${GIFTS[data][0]} ${GIFTS[data][1].toUpperCase()}!`);
    } else if (live && type === 'bump') {
      r.spark(data.side < 0 ? 'bumpLeft' : 'bumpRight');
      sound.bump();
      buzz('bump');
      if (data.attacking) this.hud.flash('TURTDINGIZ!');
    } else if (live && type === 'jump') sound.jump();
    else if (live && (type === 'land' || type === 'crash')) {
      r.spark('land');
      sound.land();
      buzz('bump');
      if (type === 'crash') this.hud.flash('KECH AYLANDINGIZ!', true);
    } else if (live && type === 'trick') {
      r.spark('clean');
      sound.clean();
      buzz('clean');
      this.hud.flash('ZO‘R AYLANISH!');
    } else if (live && type === 'slip') {
      sound.slip();
      buzz('photo');
      this.hud.flash('SIRG‘ALDINGIZ!', true);
    } else if (live && type === 'block') {
      r.spark('pickup');
      sound.shield();
      this.hud.flash('QALQON SAQLADI!');
    } else if (live && type === 'clean') { // burilishdan ichkari tomonda chiqdi
      r.spark('clean');
      sound.clean();
      buzz('clean');
      this.hud.flash('ZO‘R BURILISH!');
    }
  }

  /** Panel ko'rsatkichi: tezlik va qisqa maslahat. */
  #gauge() {
    const { car } = this;
    if (car.finishTime !== null) return { value: 0 };
    const next = car.ahead(), gas = this.time > 0 && !car.gas;
    const g = { value: car.v / NITRO_SPEED, gas };
    if (this.time < 0) g.hint = tiltLive() && isTilt() ? 'Telefonni rul kabi qiyshaytiring' : '';
    else if (car.air) g.hint = car.rollTo ? '' : 'Buring: aylanadi!';
    else if (gas) g.hint = 'GAZni bosib turing';
    else if (next && next.dist < 110) g.hint = `${next.turn.side < 0 ? '◀ ' : ''}${next.dist ? `Burilish ${Math.ceil(next.dist / 10) * 10} m` : 'Ichkaridan yuring'}${next.turn.side > 0 ? ' ▶' : ''}`;
    return g;
  }

  /** Har kadrda chaqiriladi. */
  frame(dt) {
    const t = this.time;
    const { car, renderer } = this;
    if (t >= 0) this.#advance();
    car.wheel = t >= 0 ? tiltWheel() : 0;
    this.#countdown(t);
    if (!this.alive) return;

    const now = performance.now() / 1000;
    if (car.burning && Math.random() < dt * 20) renderer.spark('burn');
    const peer = this.#peerView(Math.max(0, t));
    const lean = car.air ? 0 : (car.lane - car.lanePos) * 0.28 + (car.lanePos > 0 && car.lanePos < 2 ? car.wheel * 0.2 : 0);
    this.lean = (this.lean ?? 0) + (lean - (this.lean ?? 0)) * Math.min(1, dt * 14);
    renderer.draw({
      d: car.d, now, dt, track: this.track, theme: this.theme, taken: car.taken, peer, peels: car.peels, laid: this.laid,
      me: {
        d: car.d, lanePos: car.lanePos, color: this.me.color, model: this.me.model, nitro: car.burning, draft: car.drafting,
        emoji: this.#emoji('me'), tilt: this.lean, z: car.z, roll: car.roll, air: car.air > 0,
        shield: car.shield > 0, magnet: car.magnet > 0, slip: car.spin > 0,
      },
    });
    this.#lead(car.d - peer.d, t, dt);
    this.hud.update(TRACK_LENGTH - car.d, TRACK_LENGTH - peer.d);
    this.hud.dash({
      v: car.v, tank: car.tank, burning: car.burning,
      place: t > 0.5 ? (this.leading ? 1 : 2) : 0, gauge: this.#gauge(), wheel: tiltLive() ? tiltWheel() : null, item: car.item, shield: car.shield,
    });
    setEngine(car.v, revs(car), car.burning);
  }

  #peerView(t) {
    const { rival, peer } = this;
    const s = rival
      ? { d: rival.d, lanePos: rival.lanePos, f: flagOf(rival), z: rival.z, r: rival.roll, h: rival.shield ? 1 : 0 }
      : this.motion.sample(t);
    return {
      d: s?.d ?? 0, lanePos: s?.lanePos ?? 1, color: peer.color, model: peer.model, name: peer.name, emoji: this.#emoji('peer'),
      nitro: s?.f === 1, draft: s?.f === 2, slip: s?.f === 3, magnet: s?.f === 4,
      z: s?.z ?? 0, roll: s?.r ?? 0, shield: Boolean(s?.h),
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

// Sherikka yuboriladigan belgi: 1 nitro, 2 havo oqimi, 3 sirg'alish, 4 magnit
const flagOf = (car) => (car.spin ? 3 : car.magnet ? 4 : car.burning ? 1 : car.drafting ? 2 : 0);
/** Motor ovozi uchun aylanish 0..1: uzatmalar o'zi almashayotgandek eshitiladi. */
const revs = ({ v, gas }) => {
  const k = Math.min(0.999, v / TOP_SPEED) * 4;
  return (0.35 + (k % 1) * 0.6) * (gas ? 1 : 0.5);
};
const round = (n) => Math.round(n * 1000) / 1000;
