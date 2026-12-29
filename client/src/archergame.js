import {
  arrowAt, Archery, balloonAt, DIST, DRAW, LINGER, makeArrow, MIN_DRAW, POINTS, powerOf, reachTime, rightOf, Stance, TIME, TIRED, wallAt, windAt, zone,
} from '../../shared/archery.js';
import { ArcheryBot } from '../../shared/archerybot.js';
import { ArcherView } from './archerview.js';
import { sound } from './audio.js';
import { Bout } from './bout.js';
import { buzz } from './haptics.js';
import { listenArcher } from './input.js';

const $ = (id) => document.getElementById(id);
const LIMITS = { a: 0.55, p: 0.34 };
const KEY_AIM = 0.22; // radian/s, klaviaturada
const WAIT_HIT = 0.6; // soniya: tekkan o'q hakam javobini shuncha kutadi
const LESSONS = 3; // birinchi shuncha otishda yozuv bilan o'rgatadi

/**
 * Bitta "Kamon" o'yini, o'z ko'zimizdan. O'z kamonchimizni darhol harakatlantiramiz, tegish va hisobni hakam (Archery) aytadi:
 * onlaynda serverda, robot bilan shu yerda (host).
 */
export class ArcherGame extends Bout {
  /** o: { renderer, hud, seed, side, startAt, clock, me, peer, bot, resume, onFire, onReact, onEnd } */
  constructor(o) {
    super(o);
    this.goal = POINTS;
    this.limit = TIME;
    this.stances = [new Stance(), new Stance()];
    this.mine = this.stances[o.side];
    this.foe = this.stances[1 - o.side];
    this.aim = { a: 0, p: 0 }; // yon (o'ngga +) va tepa burchak
    this.pressed = false;
    this.arrows = [];
    this.stuck = []; // devorga yopishgan o'qlar
    this.worn = [[], []]; // o'yinchilarga yopishganlari
    this.popped = [];
    this.shots = 0;
    this.nudge = { x: 0, y: 0 };
    this.lastWind = 0;
    if (o.bot) {
      this.host = new Archery(o.seed, { onEvent: (e) => this.onEvent(e) });
      this.robot = new ArcheryBot(this.host, 1 - o.side, o.bot);
    }
    if (o.resume) this.#resume(o.resume);
    this.renderer.effects.clear();
    this.view = new ArcherView(this.renderer, this);
    this.hud.start(this.me, null);
    this.paintHud();
    if (!this.view.ok) this.hud.banner('Brauzeringiz 3D ni ko‘rsata olmaydi, yangilab ko‘ring.');
    this.stopInput = listenArcher(this.renderer.canvas, this.nudge, {
      onPress: () => { this.pressed = true; },
      onDrag: (dx, dy) => this.#turn(dx * this.view.reach, -dy * this.view.reach),
      onRelease: () => this.#release(),
      onCancel: () => this.#release(false),
      onRun: (way) => this.#run(way),
      onReact: (i) => this.react(i),
    });
  }

  destroy() {
    this.stopInput();
  }

  get wind() {
    return windAt(this.seed, this.time);
  }

  /** Kamon qancha tortilgan, 0..1 */
  get power() {
    return powerOf(this.mine.held(this.time));
  }

  get balloon() {
    const b = this.time > 0 && balloonAt(this.seed, this.time);
    return b && !this.popped.includes(b.id) ? b : null;
  }

  #resume({ hits, slots, popped }) {
    this.hits = hits;
    this.popped = popped;
    slots.forEach((slot, i) => { this.stances[i].runs = [{ t: -9, from: slot, to: slot }]; });
    this.onFire?.({ do: 'down', t: round(this.time) }); // uzilganda tik turgan bo'lsak, o'tiramiz
  }

  #send(action, extra) {
    const s = { do: action, t: round(this.time), ...extra };
    if (this.host) this.host.fire(this.side, s, s.t);
    else this.onFire?.(s);
    return s.t;
  }

  // --- O'yinchi harakatlari ---

  #turn(a, p) {
    const { aim } = this;
    aim.a = Math.max(-LIMITS.a, Math.min(LIMITS.a, aim.a + a));
    aim.p = Math.max(-LIMITS.p, Math.min(LIMITS.p, aim.p + p));
  }

  /** Charchagan qo'l titraydi. */
  get shake() {
    const over = Math.max(0, this.mine.held(this.time) - TIRED), k = Math.min(1, over / 2) * 0.045, now = this.time;
    return { a: Math.sin(now * 9) * k, p: Math.sin(now * 13.7) * k * 0.7 };
  }

  #release(shoot = true) {
    this.pressed = false;
    if (!this.mine.up || this.over) return;
    const t = round(this.time), held = this.mine.held(t);
    if (!shoot || held < MIN_DRAW) {
      this.mine.duck(t);
      this.#send('down');
      if (shoot) this.hud.toast('Bosib turing, kamon tortilsin!');
      return;
    }
    const { shake } = this, a = round(this.aim.a + shake.a), p = round(this.aim.p + shake.p), n = ++this.shots;
    this.arrows.push({ ...makeArrow(this.side, this.mine.x(t), t, a, p, powerOf(held), this.wind), n });
    this.mine.duck(t, LINGER);
    this.#send('shot', { a, p, n });
    this.view.shoot();
    sound.twang();
    buzz('shift');
  }

  /** way: ekrandagi tomon, -1 chap, 1 o'ng */
  #run(way) {
    const t = this.time;
    if (t < 0 || this.over) return;
    if (!this.mine.run(way * rightOf(this.side), round(t))) return;
    this.#send('run', { way: way * rightOf(this.side) });
    sound.lane();
  }

  // --- Hakam xabarlari ---

  onEvent(e) {
    if (e.type === 'pose') {
      if (e.side === this.side) return;
      if (e.do === 'up') this.foe.rise(e.t, 99);
      else if (e.do === 'down') this.foe.duck(e.t);
      else this.foe.run(e.way, e.t, 99);
    } else if (e.type === 'shot') {
      if (e.side === this.side) return;
      this.foe.duck(e.t, LINGER);
      this.arrows.push(e);
      sound.twang(0.45);
    } else if (e.type === 'hit') this.#hit(e);
    else if (e.type === 'end') {
      this.over = true;
      this.pressed = false;
      const won = e.winner === this.side;
      this.hud.big(e.winner === null ? 'DURANG!' : won ? 'YUTDINGIZ!' : 'TUGADI!');
      sound.finish();
      buzz('finish');
      this.onEnd?.(e.winner);
    }
  }

  #hit(e) {
    const mine = e.side === this.side;
    this.hits = e.hits;
    const arrow = this.arrows.find((o) => o.side === e.side && o.n === e.n);
    this.arrows = this.arrows.filter((o) => o !== arrow);
    if (e.zone === 'balloon') {
      this.popped.push(e.id);
      const b = arrow ? arrowAt(arrow, e.t) : { x: 0, y: 0, z: 15 };
      this.view.burst(b, ['#ff5a3c', '#ffe14a', '#ffffff'], 34);
      this.hud.toast(mine ? 'Shar yorildi: +1' : `${this.peer.name} sharni yordi!`);
      sound.pop();
    } else {
      const victim = this.stances[1 - e.side];
      victim.hit(e.t);
      const worn = this.worn[1 - e.side];
      worn.push({ dx: e.dx, z: e.dz });
      if (worn.length > 6) worn.shift();
      sound.stick();
      if (mine) {
        this.view.burst({ x: victim.x(e.t) + e.dx, y: this.side ? DIST / 2 : -DIST / 2, z: e.dz }, [this.me.color, '#ffffff'], 26);
        this.hud.toast(e.zone === 'head' ? 'Boshidan! +2' : 'Tegdi! +1');
        buzz('shift');
      } else {
        this.view.hurt(e.zone === 'head');
        this.hud.toast(e.zone === 'head' ? 'Peshonangizga yopishdi! −2' : 'Sizga tegdi!');
        sound.hurt();
        buzz('photo');
      }
      if (this.robot && Math.random() < 0.4) this.showReaction('peer', mine ? 1 : 0);
    }
    this.paintHud();
  }

  // --- Har kadr ---

  frame(dt) {
    const t = this.time;
    this.countdown(t);
    if (t > 0 && !this.over) this.#play(t, dt);
    this.#fly(t);
    this.#paintPad(t);
    this.paintReactions();
    this.view.draw(dt, t);
    this.paintClock(t);
  }

  #play(t, dt) {
    if (this.nudge.x || this.nudge.y) this.#turn(this.nudge.x * KEY_AIM * dt, -this.nudge.y * KEY_AIM * dt);
    if (this.pressed && !this.mine.up && this.mine.rise(round(t))) {
      this.#send('up');
      this.offset = null;
    }
    if (!this.mine.up && this.mine.stand(t) < 0.3) this.#follow(t, dt);
    this.robot?.step(t);
    this.host?.advance(t);
    const { wind } = this;
    if (wind !== this.lastWind) {
      if (!this.lastWind) this.hud.toast('Shamol turdi: teskari tomonga oling!');
      this.lastWind = wind;
    }
  }

  /** Yashiringanda ko'z raqib tomonga o'zi qaraydi, lekin aniq emas: nishonni o'yinchi to'g'rilaydi. */
  #follow(t, dt) {
    this.offset ??= [0, 1].map(() => (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.045));
    const x = (this.foe.x(t) - this.mine.x(t)) * rightOf(this.side);
    const k = Math.min(1, dt * 6);
    this.aim.a += (Math.atan2(x, DIST) + this.offset[0] - this.aim.a) * k;
    this.aim.p += (this.offset[1] * 0.7 - this.aim.p) * k;
  }

  /** O'qlar parvozi: devorga yoki yonidan o'tib ketadi. Tekkanini hakam aytadi. */
  #fly(t) {
    this.arrows = this.arrows.filter((o) => {
      const at = reachTime(o);
      if (t < at) return true;
      if (!o.landed) {
        o.landed = true;
        const p = arrowAt(o, at);
        o.waits = zone(this.stances[1 - o.side], p, at) !== null;
        if (!o.waits && p.z < wallAt(p.x) && Math.abs(p.x) < 24) {
          this.stuck.push({ ...o, at: at - 3 / Math.abs(o.vy) });
          if (this.stuck.length > 14) this.stuck.shift();
          sound.stick();
          return false;
        }
        if (!o.waits && o.side !== this.side && Math.abs(p.x - this.mine.x(at)) < 7) this.view.whoosh(p);
      }
      return t < at + (o.waits ? WAIT_HIT : 1.6);
    });
  }

  #paintPad(t) {
    const right = rightOf(this.side), free = !this.over && !this.mine.up && t >= 0;
    for (const [id, way] of [['archer-left', -1], ['archer-right', 1]]) {
      const to = this.mine.slot + way * right;
      $(id).classList.toggle('off', !free || to < 0 || to > 2);
    }
  }

  /** Birinchi otishlarda nima qilishni aytib turadi. */
  get lesson() {
    if (this.over || this.time < 0.8) return '';
    if (!this.mine.up) return this.shots < 1 && this.time > this.mine.ready ? 'Bosib turing: kamonni tortadi' : '';
    if (this.shots >= LESSONS) return '';
    if (this.mine.held(this.time) < DRAW) return 'Surib, nishonga oling';
    return zoneSeen(this.foe, this.time) ? 'Nishon ustidami? Qo‘yib yuboring!' : 'Raqib turishini kuting';
  }
}

const zoneSeen = (stance, t) => stance.stand(t) > 0.5;
const round = (n) => Math.round(n * 10000) / 10000;
