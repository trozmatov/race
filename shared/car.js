import {
  COAST_RATE, DRAFT_RANGE, DRAFT_SPEED, EXIT_KICK, EXIT_NITRO, GAS_RATE, INSIDE, LANE_CHANGE_TIME, LANES, MAGNET_SPEED, MAGNET_TIME, MAX_SPEED,
  NITRO_DRAFT_FILL, NITRO_PICKUP, NITRO_SHOTS, NITRO_SHOT_TIME, NITRO_SPEED, NITRO_START,
  RAMP, SHIELD_TIME, SPIN_SPEED, SPIN_TIME, START_SPEED, TOP_SPEED, TOUCH, TRACK_LENGTH, TURN_BONUS, WHEEL_SPEED,
} from './constants.js';
import { carById } from './cars.js';
import { turnAt } from './track.js';

// Fizika qat'iy qadam bilan hisoblanadi: natija telefon tezligiga bog'liq emas.
export const STEP = 1 / 120;
const PICK = { d: 6, lane: 0.6 };
const ROUND = Math.PI * 2;
const NONE = [];

/**
 * Sof poyga: tormoz yo'q, gaz ushlab turiladi. Burilishning ichki tomoni tezroq,
 * ichkaridan chiqqan mashina turtki va nitro oladi. Burilish: tugma (steer) yoki rul (wheel).
 */
export class Car {
  /** side: 0 chapda, 1 o'ngda jo'naydi; berilmasa o'rtada */
  constructor(track, modelId = 'sport', side = null) {
    this.model = carById(modelId);
    this.track = track;
    this.steps = 0;
    this.d = 0; // bosib o'tilgan masofa
    this.v = 0;
    this.lane = 1; // borayotgan yo'lak (rulda kasrli)
    this.lanePos = 1; // hozirgi (kasrli) joylashuv
    if (side !== null) this.lane = this.lanePos = side ? 1.5 : 0.5;
    this.home = side ? 1 : -1; // aynan ustma-ust tushsa, qaysi tomonga chetlaydi
    this.gas = false;
    this.wheel = 0; // rul, -1..1: telefon qiyshaytirilganda
    // Burilish
    this.turn = null; // hozirgi burilish
    // Turtish
    this.slide = 0; // itarilish tezligi, soniyasiga yo'lak
    this.attack = 0; // tugma bilan burilgan zahoti: shu tomonga turtyapti
    this.attackTo = 0;
    this.touchAt = -9;
    // Tramplin
    this.z = 0; // yerdan balandlik
    this.air = 0; // uchishning qolgan vaqti
    this.roll = this.rollTo = 0; // havodagi aylanish, radian
    // Sirli quti
    this.item = null; // 'peel' | 'shield' | 'magnet'
    this.shield = this.magnet = this.spin = 0; // qolgan soniyalar
    this.peels = []; // raqib tashlagan po'choqlar: { id, d, l }
    this.dropped = 0;
    this.onDrop = null;
    this.rnd = Math.random;
    // Nitro
    this.tank = NITRO_START; // 0..1
    this.shot = 0; // yonib turgan zarbaning qolgan vaqti
    this.drafting = false; // sherikning havo oqimida
    this.finishTime = null; // soniya
    this.taken = new Set();
    this.next = 0;
    // Unvonlar uchun (shared/titles.js)
    this.stats = { clean: 0, turns: 0, shots: 0, pickups: 0, draft: 0, bumps: 0, flips: 0, slips: 0 };
  }

  get t() {
    return this.steps * STEP;
  }

  get burning() {
    return this.shot > 0;
  }

  get canShoot() {
    return this.tank >= 1 / NITRO_SHOTS - 1e-6;
  }

  /** Burilishdagi eng katta tezlik: ichki tomonda kattaroq. */
  limit(turn) {
    return TOP_SPEED * this.model.grip * (1 + turn.side * (this.lanePos - 1) * TURN_BONUS);
  }

  /** Hozirgi yoki keyingi burilish: { turn, dist } yoki null */
  ahead() {
    const turn = this.track.turns.find((t) => t.to > this.d);
    return turn ? { turn, dist: Math.max(0, turn.from - this.d) } : null;
  }

  /** Marradagi yakuniy statistika. */
  summary() {
    return { ...this.stats, tank: this.tank };
  }

  steer(dir) {
    if (this.finishTime !== null || this.spin) return false;
    if (this.air) { // havoda: bitta to'la aylanish
      if (this.rollTo) return false;
      this.rollTo = dir * ROUND;
      return true;
    }
    this.attack = 0.35;
    this.attackTo = dir;
    const next = dir > 0 ? Math.floor(this.lane + 1.001) : Math.ceil(this.lane - 1.001);
    const lane = Math.max(0, Math.min(LANES - 1, next));
    if (lane === this.lane) return false;
    this.lane = lane;
    return true;
  }

  /** Nitro zarbasi. Yonib turganda bosilsa, vaqti uzayadi. */
  shoot() {
    if (this.finishTime !== null || !this.canShoot) return false;
    this.tank = Math.max(0, this.tank - 1 / NITRO_SHOTS);
    this.shot += NITRO_SHOT_TIME * this.model.shot;
    this.stats.shots++;
    return true;
  }

  /** Qutidan chiqqan narsani ishlatish. Qaytadi: turi yoki null (hozir foydasi yo'q). */
  use(peer) {
    const { item } = this;
    if (!item || this.finishTime !== null) return null;
    if (item === 'magnet') {
      if (!peer || peer.d - this.d < 6) return null;
      this.magnet = MAGNET_TIME;
    } else if (item === 'shield') this.shield = SHIELD_TIME;
    else this.onDrop?.({ id: ++this.dropped, d: this.d - 9, l: this.lanePos });
    this.item = null;
    return item;
  }

  /** Zo'r start. */
  launch() {
    this.v = Math.max(this.v, START_SPEED);
    this.#fill(NITRO_PICKUP);
  }

  /** Sherik oldinda, yaqin va bir yo'lakdami. */
  isBehind(peer) {
    if (!peer) return false;
    const gap = peer.d - this.d;
    return gap > DRAFT_RANGE[0] && gap < DRAFT_RANGE[1] && Math.abs(peer.lanePos - this.lanePos) < 0.5;
  }

  /** Sahifa yangilanganda serverdagi oxirgi holatdan davom etish. */
  restore({ t, d, l, v, n }) {
    this.steps = Math.round(t / STEP);
    this.d = d;
    this.v = v;
    this.tank = n;
    this.lanePos = l;
    this.lane = l;
    for (const item of this.track.items) if (item.d <= d + PICK.d) this.taken.add(item.id);
  }

  /**
   * Bir qadam. peer: { d, lanePos, v, z, model } | null.
   * onEvent('clean' | 'pickup' | 'finish' | 'bump' | 'jump' | 'land' | 'trick' | 'crash' | 'box' | 'slip' | 'block')
   */
  step(onEvent, peer = null) {
    this.steps++;
    if (this.finishTime !== null) {
      this.v -= this.v * 1.6 * STEP;
      this.d += this.v * STEP;
      return;
    }

    this.shot = Math.max(0, this.shot - STEP);
    const turn = turnAt(this.track, this.d);
    if (turn !== this.turn) {
      if (this.turn) this.#exit(onEvent);
      this.turn = turn;
    }
    for (const k of ['shield', 'magnet', 'spin', 'attack']) if (this[k]) this[k] = Math.max(0, this[k] - STEP);
    if (this.magnet && !(peer && peer.d - this.d > 7)) this.magnet = 0; // yetib oldi
    this.drafting = !this.air && this.isBehind(peer);
    if (this.drafting) {
      this.stats.draft += STEP;
      this.#fill(NITRO_DRAFT_FILL * this.model.draft * STEP);
    }
    this.v = Math.max(0, Math.min(MAX_SPEED, this.v + this.#pull(turn) * STEP));

    const from = this.lanePos, block = this.#touch(peer, onEvent);
    if (this.air) this.#fly(onEvent);
    else {
      if (this.wheel && !this.spin) this.lane = this.lanePos = Math.max(0, Math.min(LANES - 1, this.lanePos + this.wheel * WHEEL_SPEED * STEP));
      const shift = STEP / LANE_CHANGE_TIME, gap = this.lane - this.lanePos;
      this.lanePos += Math.abs(gap) <= shift ? gap : Math.sign(gap) * shift;
      if (block && (this.lanePos - from) * block > 0) this.lanePos = from; // raqib ichidan o'tib bo'lmaydi
      if (this.slide) {
        this.lane = this.lanePos = Math.max(0, Math.min(LANES - 1, this.lanePos + this.slide * STEP));
        this.slide *= 1 - 7 * STEP;
        if (Math.abs(this.slide) < 0.05) this.slide = 0;
      }
    }
    this.d += this.v * STEP;
    if (!this.air) this.#climb(onEvent);

    this.#collect(onEvent, peer);
    if (this.d >= TRACK_LENGTH) {
      this.finishTime = this.t - (this.d - TRACK_LENGTH) / this.v;
      this.shot = this.air = this.z = this.roll = this.magnet = this.spin = 0;
      this.drafting = false;
      onEvent('finish');
    }
  }

  /** Tezlanish, m/s². */
  #pull(turn) {
    const { v, model } = this;
    if (this.spin) return (SPIN_SPEED - v) * 4;
    if (this.air) return 0;
    if (this.magnet) return (MAGNET_SPEED - v) * 4;
    if (this.burning) return (NITRO_SPEED - v) * 5;
    if (!this.gas) return -v * COAST_RATE;
    const top = (turn ? this.limit(turn) : TOP_SPEED * model.top) + (this.drafting ? DRAFT_SPEED * model.draft : 0);
    return (top - v) * GAS_RATE * (v < 30 ? model.start : 1);
  }

  /** Burilish tugadi: ichkaridan chiqqan bo'lsa, mukofot. */
  #exit(onEvent) {
    this.stats.turns++;
    if ((this.lanePos - 1) * this.turn.side < INSIDE) return;
    this.stats.clean++;
    this.v = Math.min(MAX_SPEED, this.v + EXIT_KICK * this.model.exit);
    this.#fill(EXIT_NITRO * this.model.exit);
    onEvent('clean');
  }

  /** Yonma-yon tegish: ikkalasi itariladi, turtayotgani kamroq, og'iri ham kamroq. Qaytadi: qaysi tomonda yo'l yopiq (-1, 0, 1). */
  #touch(peer, onEvent) {
    if (!peer || this.z > 1.5 || (peer.z ?? 0) > 1.5) return 0;
    const dd = peer.d - this.d, dl = peer.lanePos - this.lanePos;
    if (Math.abs(dd) >= TOUCH.d || Math.abs(dl) >= TOUCH.lane) return 0;
    const to = Math.abs(dl) > 0.01 ? Math.sign(dl) : -this.home;
    const attacking = this.wheel * to > 0.15 || (this.attack > 0 && this.attackTo === to);
    let push = TOUCH.push * Math.max(0.5, Math.min(1.8, (peer.model?.mass ?? 1) / this.model.mass));
    if (attacking) push *= 0.35;
    if (this.shield) push *= 0.3;
    if (dd < -7.5) push *= 0.4; // orqadan tekkan kishi o'zi chetlaydi
    if (this.slide * to > -push) this.slide = -to * push;
    if (this.t - this.touchAt > 0.45) {
      if (attacking) this.stats.bumps++;
      onEvent('bump', { side: to, attacking });
    }
    this.touchAt = this.t;
    return to;
  }

  /** Tramplinga chiqish va undan uchish. */
  #climb(onEvent) {
    const ramp = (this.track.ramps ?? NONE).find((r) => r.d + 3 > this.d && r.d - RAMP.long <= this.d);
    this.z = 0;
    if (!ramp || this.spin || Math.abs(ramp.lane - this.lanePos) > RAMP.lane) return;
    this.z = RAMP.high * Math.max(0, Math.min(1, 1 - (ramp.d - this.d) / RAMP.long));
    if (this.d < ramp.d) return;
    this.air = RAMP.air;
    this.roll = this.rollTo = this.slide = 0;
    this.lane = this.lanePos;
    onEvent('jump');
  }

  /** Havoda: kuchli burish yoki tugma mashinani bir marta aylantiradi. Ulgurib tekis qo'nsa, mukofot; kech boshlasa, yonboshlaydi. */
  #fly(onEvent) {
    if (Math.abs(this.wheel) > RAMP.tilt) this.steer(Math.sign(this.wheel));
    const gap = this.rollTo - this.roll, most = RAMP.flip * STEP;
    this.roll += Math.abs(gap) < most ? gap : Math.sign(gap) * most;
    this.air = Math.max(0, this.air - STEP);
    const k = 1 - this.air / RAMP.air;
    this.z = RAMP.high * (1 - k) + RAMP.arc * 4 * k * (1 - k);
    if (this.air) return;
    const off = Math.abs(this.rollTo - this.roll), turned = this.rollTo !== 0;
    this.roll = this.rollTo = this.z = 0;
    if (off > 0.75) {
      this.v *= 0.75;
      onEvent('crash');
    } else if (turned) {
      this.stats.flips++;
      this.v = Math.min(MAX_SPEED, this.v + RAMP.kick);
      this.#fill(RAMP.trick);
      onEvent('trick');
    } else {
      this.#fill(0.06);
      onEvent('land');
    }
  }

  /** Quti ichidagisi: orqadagiga quvib yetadigan, oldindagiga himoya. gap: raqib necha metr oldinda */
  #gift(gap) {
    const r = this.rnd();
    if (gap > 25) return r < 0.7 ? 'magnet' : 'shield';
    if (gap < -25) return r < 0.6 ? 'peel' : 'shield';
    return r < 0.34 ? 'magnet' : r < 0.67 ? 'peel' : 'shield';
  }

  #fill(n) {
    this.tank = Math.min(1, this.tank + n);
  }

  #collect(onEvent, peer) {
    if (this.z > 1.5) return;
    if (!this.item) {
      const box = (this.track.boxes ?? NONE).find((b) => Math.abs(b.d - this.d) < 5 && Math.abs(b.lane - this.lanePos) < PICK.lane && !this.taken.has(b.id));
      if (box) {
        this.taken.add(box.id);
        this.item = this.#gift(peer ? peer.d - this.d : 0);
        onEvent('box', this.item);
      }
    }
    const at = this.peels.findIndex((p) => Math.abs(p.d - this.d) < 4 && Math.abs(p.l - this.lanePos) < 0.42);
    if (at >= 0) {
      const [peel] = this.peels.splice(at, 1);
      if (this.shield) this.shield = 0;
      else {
        this.spin = SPIN_TIME;
        this.shot = this.magnet = 0;
        this.stats.slips++;
      }
      onEvent(this.spin ? 'slip' : 'block', peel);
    }
    const { items } = this.track;
    while (this.next < items.length && items[this.next].d < this.d - PICK.d) this.next++;
    const item = items[this.next];
    if (!item || this.taken.has(item.id) || item.d > this.d + PICK.d) return;
    if (Math.abs(item.lane - this.lanePos) > PICK.lane) return;
    this.taken.add(item.id);
    this.#fill(NITRO_PICKUP);
    this.stats.pickups++;
    onEvent('pickup', item);
  }
}
