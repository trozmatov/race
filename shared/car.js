import {
  BASE_SPEED, DRAFT_RANGE, DRAFT_SPEED, LANE_CHANGE_TIME, LANES, NITRO_BURN_TIME, NITRO_DRAFT_FILL,
  NITRO_PICKUP, NITRO_SPEED, NITRO_START, TRACK_LENGTH, TURN_BONUS,
} from './constants.js';
import { turnAt } from './track.js';

// Fizika qat'iy qadam bilan hisoblanadi: natija telefon tezligiga bog'liq emas.
export const STEP = 1 / 120;
const PICK = { d: 6, lane: 0.6 };

export class Car {
  constructor(track) {
    this.track = track;
    this.steps = 0;
    this.d = 0; // bosib o'tilgan masofa
    this.v = 0;
    this.lane = 1; // borayotgan yo'lak
    this.lanePos = 1; // hozirgi (kasrli) joylashuv
    this.tank = NITRO_START; // nitro baki 0..1
    this.wantNitro = false; // tugma bosib turilibdi
    this.burning = false;
    this.drafting = false; // sherikning havo oqimida
    this.finishTime = null; // soniya
    this.taken = new Set();
    this.next = 0;
  }

  get t() {
    return this.steps * STEP;
  }

  steer(dir) {
    if (this.finishTime !== null) return false;
    const lane = Math.max(0, Math.min(LANES - 1, this.lane + dir));
    if (lane === this.lane) return false;
    this.lane = lane;
    return true;
  }

  /** Zo'r start: mashina birdan to'liq tezlikda jo'naydi. */
  launch() {
    this.v = NITRO_SPEED;
    this.tank = Math.min(1, this.tank + NITRO_PICKUP);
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

  /** Bir qadam. peer: { d, lanePos } | null. onEvent('pickup' | 'empty' | 'finish') */
  step(onEvent, peer = null) {
    this.steps++;
    if (this.finishTime !== null) {
      this.v -= this.v * 1.6 * STEP;
      this.d += this.v * STEP;
      return;
    }

    if (!this.wantNitro) this.burning = false;
    else if (this.tank >= 0.06) this.burning = true;
    if (this.burning) {
      this.tank = Math.max(0, this.tank - STEP / NITRO_BURN_TIME);
      if (this.tank === 0) {
        this.burning = false;
        onEvent('empty');
      }
    }

    let target = this.burning ? NITRO_SPEED : BASE_SPEED;
    const turn = turnAt(this.track, this.d);
    if (turn) target *= 1 + turn.side * (this.lanePos - 1) * TURN_BONUS;
    this.drafting = this.isBehind(peer);
    if (this.drafting) {
      target += DRAFT_SPEED;
      if (!this.burning) this.tank = Math.min(1, this.tank + NITRO_DRAFT_FILL * STEP);
    }
    this.v += (target - this.v) * Math.min(1, (target > this.v ? 4 : 2.5) * STEP);

    const shift = STEP / LANE_CHANGE_TIME;
    const gap = this.lane - this.lanePos;
    this.lanePos += Math.abs(gap) <= shift ? gap : Math.sign(gap) * shift;
    this.d += this.v * STEP;

    this.#collect(onEvent);
    if (this.d >= TRACK_LENGTH) {
      this.finishTime = this.t - (this.d - TRACK_LENGTH) / this.v;
      this.burning = this.drafting = false;
      onEvent('finish');
    }
  }

  #collect(onEvent) {
    const { items } = this.track;
    while (this.next < items.length && items[this.next].d < this.d - PICK.d) this.next++;
    const item = items[this.next];
    if (!item || this.taken.has(item.id) || item.d > this.d + PICK.d) return;
    if (Math.abs(item.lane - this.lanePos) > PICK.lane) return;
    this.taken.add(item.id);
    this.tank = Math.min(1, this.tank + NITRO_PICKUP);
    onEvent('pickup', item);
  }
}
