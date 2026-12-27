import {
  BRAKE, COAST_RATE, DRAFT_RANGE, DRAFT_SPEED, EXIT_KICK, EXIT_NITRO, GAS_RATE, LANE_CHANGE_TIME, LANES, MAX_SPEED,
  NITRO_DRAFT_FILL, NITRO_PICKUP, NITRO_SHOTS, NITRO_SHOT_TIME, NITRO_SPEED, NITRO_START, SKID_SPEED, SKID_TIME,
  SLIP_MARGIN, SLIP_TIME, START_SPEED, TOP_SPEED, TRACK_LENGTH, TURN_BONUS, TURN_SPEED,
} from './constants.js';
import { carById } from './cars.js';
import { turnAt } from './track.js';

// Fizika qat'iy qadam bilan hisoblanadi: natija telefon tezligiga bog'liq emas.
export const STEP = 1 / 120;
const PICK = { d: 6, lane: 0.6 };
const NEAR = 30; // metr: burilishga shuncha qolganda GAZ xavfsiz tezlikdan oshirmaydi
const REACTION = 0.5; // soniya: "TORMOZ!" ogohlantirishi shuncha zaxira bilan chiqadi

/**
 * Ikki pedal: gas va brake (ushlab turiladi). Burilishga xavfsiz tezlikdan tez kirgan mashina sirpanib ketadi,
 * vaqtida sekinlagani esa chiqishda turtki va nitro oladi.
 */
export class Car {
  constructor(track, modelId = 'sport') {
    this.model = carById(modelId);
    this.track = track;
    this.steps = 0;
    this.d = 0; // bosib o'tilgan masofa
    this.v = 0;
    this.lane = 1; // borayotgan yo'lak
    this.lanePos = 1; // hozirgi (kasrli) joylashuv
    this.gas = this.brake = false; // pedallar
    // Burilish
    this.turn = null; // hozirgi burilish
    this.slip = 0; // shu burilishda necha soniya haddan tez yurdi
    this.skid = 0; // sirpanishning qolgan vaqti
    this.skidded = false; // shu burilishda sirpandimi
    // Nitro
    this.tank = NITRO_START; // 0..1
    this.shot = 0; // yonib turgan zarbaning qolgan vaqti
    this.drafting = false; // sherikning havo oqimida
    this.finishTime = null; // soniya
    this.taken = new Set();
    this.next = 0;
    // Unvonlar uchun (shared/titles.js)
    this.stats = { clean: 0, skids: 0, turns: 0, braked: 0, shots: 0, pickups: 0, draft: 0 };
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

  /** Burilishdagi xavfsiz tezlik: ichki yo'lakda kattaroq. */
  limit(turn) {
    return TURN_SPEED * this.model.grip * (1 + turn.side * (this.lanePos - 1) * TURN_BONUS);
  }

  /** Hozirgi yoki keyingi burilish: { turn, dist, brake: hozir tormoz bosish kerakmi } yoki null */
  ahead() {
    const turn = this.track.turns.find((t) => t.to > this.d);
    if (!turn) return null;
    const dist = Math.max(0, turn.from - this.d), limit = this.limit(turn);
    const need = (this.v ** 2 - limit ** 2) / (2 * BRAKE * this.model.brake);
    return { turn, dist, brake: this.v > limit + SLIP_MARGIN && dist < need + this.v * REACTION };
  }

  /** Marradagi yakuniy statistika. */
  summary() {
    return { ...this.stats, tank: this.tank };
  }

  steer(dir) {
    if (this.finishTime !== null || this.skid) return false;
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
    this.lane = Math.round(l);
    for (const item of this.track.items) if (item.d <= d + PICK.d) this.taken.add(item.id);
  }

  /**
   * Bir qadam. peer: { d, lanePos } | null.
   * onEvent('clean' | 'skid' | 'pickup' | 'finish')
   */
  step(onEvent, peer = null) {
    this.steps++;
    if (this.finishTime !== null) {
      this.v -= this.v * 1.6 * STEP;
      this.d += this.v * STEP;
      return;
    }

    this.shot = Math.max(0, this.shot - STEP);
    this.skid = Math.max(0, this.skid - STEP);
    const turn = turnAt(this.track, this.d);
    if (turn !== this.turn) {
      if (this.turn) this.#exit(onEvent);
      this.turn = turn;
      this.slip = 0;
    }
    if (turn && !this.skid) this.#grip(turn, onEvent);
    this.drafting = !turn && this.isBehind(peer);
    if (this.drafting) {
      this.stats.draft += STEP;
      this.#fill(NITRO_DRAFT_FILL * this.model.draft * STEP);
    }
    this.v = Math.max(0, Math.min(MAX_SPEED, this.v + this.#pull(turn) * STEP));

    const shift = STEP / LANE_CHANGE_TIME;
    const gap = this.lane - this.lanePos;
    this.lanePos += Math.abs(gap) <= shift ? gap : Math.sign(gap) * shift;
    this.d += this.v * STEP;

    this.#collect(onEvent);
    if (this.d >= TRACK_LENGTH) {
      this.finishTime = this.t - (this.d - TRACK_LENGTH) / this.v;
      this.shot = this.skid = 0;
      this.drafting = false;
      onEvent('finish');
    }
  }

  /** Tezlanish, m/s². */
  #pull(turn) {
    const { v, model } = this;
    if (this.skid) return (SKID_SPEED - v) * 4;
    if (this.brake) {
      this.stats.braked += STEP;
      return -BRAKE * model.brake;
    }
    if (this.burning) return (NITRO_SPEED - v) * 5;
    if (!this.gas) return -v * COAST_RATE;
    const near = turn ?? turnAt(this.track, this.d + NEAR);
    const top = near ? this.limit(near) : TOP_SPEED * model.top + (this.drafting ? DRAFT_SPEED * model.draft : 0);
    if (near && v > top) return 0; // o'zi sekinlashmaydi: tormoz kerak
    return (top - v) * GAS_RATE * (v < 30 ? model.start : 1);
  }

  /** Haddan tez kirgan mashina tashqi yo'lakka sirpanib ketadi. */
  #grip(turn, onEvent) {
    if (this.v <= this.limit(turn) + SLIP_MARGIN) return;
    this.slip += STEP;
    if (this.slip < SLIP_TIME) return;
    this.slip = 0;
    this.skidded = true;
    this.skid = SKID_TIME;
    this.shot = 0;
    this.lane = turn.side > 0 ? 0 : LANES - 1;
    this.stats.skids++;
    onEvent('skid');
  }

  /** Burilish tugadi: sirpanmagan bo'lsa, mukofot. */
  #exit(onEvent) {
    this.stats.turns++;
    const clean = !this.skidded;
    this.skidded = false;
    if (!clean) return;
    this.stats.clean++;
    this.v = Math.min(MAX_SPEED, this.v + EXIT_KICK * this.model.exit);
    this.#fill(EXIT_NITRO * this.model.exit);
    onEvent('clean');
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
