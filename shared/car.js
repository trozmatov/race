import {
  DRAFT_RANGE, DRAFT_SPEED, DRIFT_KICK, DRIFT_MIN, DRIFT_NITRO, DRIFT_TIME, GEARS, GREEN, LANE_CHANGE_TIME, LANES,
  MAX_SPEED, NITRO_DRAFT_FILL, NITRO_PICKUP, NITRO_SHOTS, NITRO_SHOT_TIME, NITRO_SPEED, NITRO_START, REDLINE_WAIT,
  ROLL_SPEED, SHIFT_KICK, SHIFT_NITRO, TRACK_LENGTH, TURN_BONUS, TURN_GEAR, TURN_SPEED,
} from './constants.js';
import { turnAt } from './track.js';

// Fizika qat'iy qadam bilan hisoblanadi: natija telefon tezligiga bog'liq emas.
export const STEP = 1 / 120;
const PICK = { d: 6, lane: 0.6 };
const TOP = GEARS.length - 1;

/**
 * Haydash ritmi: to'g'ri yo'lda GAZ bosib turiladi va yashil zonada qo'yib yuboriladi (uzatma almashadi),
 * burilishda esa burilish tomonidagi tugma bosib turiladi va yashilda qo'yib yuboriladi (drift).
 */
export class Car {
  constructor(track) {
    this.track = track;
    this.steps = 0;
    this.d = 0; // bosib o'tilgan masofa
    this.v = 0;
    this.lane = 1; // borayotgan yo'lak
    this.lanePos = 1; // hozirgi (kasrli) joylashuv
    // Boshqaruv: tugmalar holati
    this.gas = false;
    this.hold = 0; // bosib turilgan yo'nalish: -1, 0, 1
    // Motor
    this.gear = 0;
    this.rpm = 0; // 0..1
    this.redFor = 0; // qizilda necha soniya
    this.hadGas = false;
    // Drift
    this.turn = null; // hozirgi burilish
    this.drift = 0; // necha soniyadan beri sirpanyapti
    this.driftUsed = false; // tugma qo'yib yuborilmaguncha yangi drift boshlanmaydi
    // Nitro
    this.tank = NITRO_START; // 0..1
    this.shot = 0; // yonib turgan zarbaning qolgan vaqti
    this.drafting = false; // sherikning havo oqimida
    this.finishTime = null; // soniya
    this.taken = new Set();
    this.next = 0;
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
    this.shot += NITRO_SHOT_TIME;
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
   * onEvent('shift' | 'late' | 'drift' | 'weak' | 'spin' | 'pickup' | 'finish')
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
      if (this.drift) this.#endDrift(onEvent);
      this.turn = turn;
      this.driftUsed = false;
      this.gear = Math.min(this.gear, TURN_GEAR);
      this.rpm = this.redFor = 0;
    }
    if (turn) this.#corner(turn, onEvent);
    else this.#engine(onEvent);
    this.hadGas = this.gas;

    let target = this.#cruise(turn);
    let rate = target > this.v ? 2.6 : 1.3;
    if (this.burning) {
      target = NITRO_SPEED;
      rate = 5;
    } else if (!this.gas) rate = target > this.v ? 2.6 : 0.4;
    if (turn) target *= 1 + turn.side * (this.lanePos - 1) * TURN_BONUS;
    this.drafting = this.isBehind(peer);
    if (this.drafting) {
      target += DRAFT_SPEED;
      this.#fill(NITRO_DRAFT_FILL * STEP);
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
    if (!this.gas) return ROLL_SPEED;
    if (turn) return Math.min(TURN_SPEED, GEARS[this.gear][0] + 2);
    if (this.rpm >= 1) return GEARS[this.gear][0] * 0.9; // motor bo'g'ilyapti
    const low = this.gear ? GEARS[this.gear - 1][0] : ROLL_SPEED;
    return low + (GEARS[this.gear][0] - low) * (this.gear === TOP ? 1 : Math.min(1, this.rpm / GREEN[0]));
  }

  #engine(onEvent) {
    if (this.gear === TOP) {
      this.rpm += (0.6 - this.rpm) * 3 * STEP;
      return;
    }
    if (this.gas) {
      this.rpm = Math.min(1, this.rpm + STEP / GEARS[this.gear][1]);
      if (this.rpm < 1) return;
      this.redFor += STEP;
      if (this.redFor >= REDLINE_WAIT) this.#shift(false, onEvent);
    } else if (this.hadGas && this.rpm >= GREEN[0]) this.#shift(this.rpm <= GREEN[1], onEvent);
    else this.rpm = Math.max(0, this.rpm - 0.5 * STEP);
  }

  #shift(clean, onEvent) {
    this.gear++;
    this.rpm = this.redFor = 0;
    if (clean) {
      this.v = Math.min(MAX_SPEED, this.v + SHIFT_KICK);
      this.#fill(SHIFT_NITRO);
    }
    onEvent(clean ? 'shift' : 'late');
  }

  #corner(turn, onEvent) {
    if (this.hold !== turn.side) {
      if (this.drift) this.#endDrift(onEvent);
      this.driftUsed = false;
      return;
    }
    if (this.driftUsed) return;
    this.drift += STEP;
    if (this.drift < DRIFT_TIME) return;
    // Ortiqcha ushlandi: tashqariga sirpanib, sekinlashadi.
    this.drift = 0;
    this.driftUsed = true;
    this.v *= 0.74;
    this.steer(-turn.side);
    onEvent('spin');
  }

  /** Drift qancha uzoq bo'lsa, mukofoti shuncha katta; yashil zonada to'liq. */
  #endDrift(onEvent) {
    const power = this.drift / DRIFT_TIME;
    this.drift = 0;
    this.driftUsed = true;
    if (power < DRIFT_MIN) return;
    const gain = power >= GREEN[0] ? 1 : power * 0.6;
    this.v = Math.min(MAX_SPEED, this.v + DRIFT_KICK * gain);
    this.#fill(DRIFT_NITRO * gain);
    onEvent(gain === 1 ? 'drift' : 'weak');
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
    onEvent('pickup', item);
  }
}
