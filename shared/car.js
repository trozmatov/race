import {
  DRAFT_RANGE, DRAFT_SPEED, DRIFT_KICK, DRIFT_MIN, DRIFT_NITRO, DRIFT_TIME, GEARS, LANE_CHANGE_TIME, LANES,
  MAX_SPEED, NITRO_DRAFT_FILL, NITRO_PICKUP, NITRO_SHOTS, NITRO_SHOT_TIME, NITRO_SPEED, NITRO_START, REDLINE_WAIT,
  SHIFT_KICK, SHIFT_NITRO, TRACK_LENGTH, TURN_BONUS, TURN_GEAR, TURN_SPEED,
} from './constants.js';
import { carById, greenOf } from './cars.js';
import { turnAt } from './track.js';

// Fizika qat'iy qadam bilan hisoblanadi: natija telefon tezligiga bog'liq emas.
export const STEP = 1 / 120;
const PICK = { d: 6, lane: 0.6 };
const TOP = GEARS.length - 1;

/**
 * Mashina o'zi yuradi. To'g'ri yo'lda yashil zonada GAZ bir marta bosiladi (uzatma toza almashadi),
 * burilishda esa burilish tomonidagi tugma ushlab turiladi (drift). Xatoga jazo yo'q, faqat mukofot kamayadi.
 */
export class Car {
  constructor(track, modelId = 'sport') {
    this.model = carById(modelId);
    this.green = greenOf(this.model);
    this.track = track;
    this.steps = 0;
    this.d = 0; // bosib o'tilgan masofa
    this.v = 0;
    this.lane = 1; // borayotgan yo'lak
    this.lanePos = 1; // hozirgi (kasrli) joylashuv
    this.hold = 0; // bosib turilgan yo'nalish: -1, 0, 1
    // Motor
    this.gear = 0;
    this.rpm = 0; // 0..1
    this.redFor = 0; // qizilda necha soniya
    this.missed = false; // bu uzatmada GAZ erta bosilgan
    // Drift
    this.turn = null; // hozirgi burilish
    this.drift = 0; // shu burilishda jami necha soniya ushlandi
    // Nitro
    this.tank = NITRO_START; // 0..1
    this.shot = 0; // yonib turgan zarbaning qolgan vaqti
    this.drafting = false; // sherikning havo oqimida
    this.finishTime = null; // soniya
    this.taken = new Set();
    this.next = 0;
    // Unvonlar uchun (shared/titles.js)
    this.stats = { clean: 0, early: 0, late: 0, turns: 0, drift: 0, shots: 0, pickups: 0, draft: 0 };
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

  /** Hozir sirpanyaptimi. */
  get sliding() {
    return this.turn !== null && this.hold === this.turn.side;
  }

  /** GAZ bosildi. Qaytadi: 'shift' (toza) | 'early' | null (hozir uzatma almashmaydi) */
  press() {
    if (this.finishTime !== null || this.turn || this.gear === TOP || this.missed) return null;
    if (this.rpm > this.green[1]) {
      this.#shift();
      this.stats.late++;
      return 'late';
    }
    if (this.rpm < this.green[0]) {
      this.missed = true; // tez-tez bosib yashilni "ovlab" bo'lmaydi
      this.stats.early++;
      return 'early';
    }
    this.#shift();
    this.#boost(SHIFT_KICK, SHIFT_NITRO);
    this.stats.clean++;
    return 'shift';
  }

  /** Marradagi yakuniy statistika. */
  summary() {
    const { turns, drift } = this.stats;
    return { ...this.stats, drift: turns ? drift / turns : 0, tank: this.tank };
  }

  steer(dir) {
    if (this.finishTime !== null) return false;
    const lane = Math.max(0, Math.min(LANES - 1, this.lane + dir));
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

  /** Zo'r start: mashina birdan 2-uzatmada jo'naydi. */
  launch() {
    this.v = GEARS[1][0];
    this.gear = 1;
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
    this.lane = Math.round(l);
    while (this.gear < TOP && GEARS[this.gear][0] < v) this.gear++;
    for (const item of this.track.items) if (item.d <= d + PICK.d) this.taken.add(item.id);
  }

  /**
   * Bir qadam. peer: { d, lanePos } | null.
   * onEvent('late' | 'drift' | 'weak' | 'pickup' | 'finish')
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
      if (this.turn) this.#endDrift(onEvent);
      this.turn = turn;
      this.gear = Math.min(this.gear, TURN_GEAR);
      this.rpm = this.redFor = 0;
      this.missed = false;
    }
    if (!turn) this.#engine(onEvent);
    else if (this.sliding) this.drift = Math.min(DRIFT_TIME, this.drift + STEP);

    let target = this.#cruise(turn) * this.model.top;
    let rate = target > this.v ? 2.6 : 1.3;
    if (this.gear < 2) rate *= this.model.start;
    if (this.burning) {
      target = NITRO_SPEED;
      rate = 5;
    }
    if (turn) target *= 1 + turn.side * (this.lanePos - 1) * TURN_BONUS;
    this.drafting = this.isBehind(peer);
    if (this.drafting) {
      target += DRAFT_SPEED * this.model.draft;
      this.stats.draft += STEP;
      this.#fill(NITRO_DRAFT_FILL * this.model.draft * STEP);
    }
    this.v = Math.min(MAX_SPEED, this.v + (target - this.v) * rate * STEP);

    const shift = STEP / LANE_CHANGE_TIME;
    const gap = this.lane - this.lanePos;
    this.lanePos += Math.abs(gap) <= shift ? gap : Math.sign(gap) * shift;
    this.d += this.v * STEP;

    this.#collect(onEvent);
    if (this.d >= TRACK_LENGTH) {
      this.finishTime = this.t - (this.d - TRACK_LENGTH) / this.v;
      this.shot = this.drift = 0;
      this.drafting = false;
      onEvent('finish');
    }
  }

  /** Motor intilayotgan tezlik. */
  #cruise(turn) {
    if (turn) return Math.min(TURN_SPEED, GEARS[this.gear][0] + 2);
    const low = this.gear ? GEARS[this.gear - 1][0] : 16;
    return low + (GEARS[this.gear][0] - low) * (this.gear === TOP ? 1 : Math.min(1, this.rpm / this.green[0]));
  }

  #engine(onEvent) {
    if (this.gear === TOP) {
      this.rpm += (0.6 - this.rpm) * 3 * STEP;
      return;
    }
    this.rpm = Math.min(1, this.rpm + STEP / GEARS[this.gear][1]);
    if (this.rpm < 1) return;
    this.redFor += STEP;
    if (this.redFor < REDLINE_WAIT) return;
    this.#shift();
    this.stats.late++;
    onEvent('late');
  }

  #shift() {
    this.gear++;
    this.rpm = this.redFor = 0;
    this.missed = false;
  }

  /** Burilish tugadi: qancha uzoq ushlangan bo'lsa, turtki shuncha kuchli. */
  #endDrift(onEvent) {
    const power = this.drift / DRIFT_TIME;
    this.drift = 0;
    this.stats.turns++;
    this.stats.drift += power;
    if (power < DRIFT_MIN) return;
    this.#boost(DRIFT_KICK * this.model.drift * power, DRIFT_NITRO * this.model.drift * power);
    onEvent(power > 0.99 ? 'drift' : 'weak');
  }

  #boost(speed, nitro) {
    this.v = Math.min(MAX_SPEED, this.v + speed);
    this.#fill(nitro);
  }

  #fill(n) {
    this.tank = Math.min(1, this.tank + n);
  }

  #collect(onEvent) {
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
