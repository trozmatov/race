import { TRACK_LENGTH } from '../../shared/constants.js';
import { sound } from './audio.js';
import { buzz } from './haptics.js';
import { formatGap } from './ui.js';

const RATE = 0.2; // vaqt shuncha marta sekin
const SPEED = 52; // m/s: farq masofada to'g'ri ko'rinsin
const HOLD = 0.7; // g'olib marrani kesganda to'xtab turish, haqiqiy soniya

/** Foto-finish: marradagi kichik farqni sekin va yaqindan ko'rsatadi. */
export class Replay {
  /** cars: [{ name, color, model, lanePos, ms }]; onEnd bir marta chaqiriladi. */
  constructor({ renderer, track, theme, cars, onEnd }) {
    Object.assign(this, { renderer, track, theme, onEnd });
    this.cars = [...cars].sort((a, b) => a.ms - b.ms);
    const [first, second] = this.cars.map((c) => c.ms / 1000);
    this.t = first - 0.32;
    this.end = second + 0.12;
    this.first = first;
    this.hold = HOLD;
    this.crossed = false;
    if (Math.abs(this.cars[0].lanePos - this.cars[1].lanePos) < 0.6) {
      this.cars[0] = { ...this.cars[0], lanePos: this.cars[0].lanePos - 0.3 };
      this.cars[1] = { ...this.cars[1], lanePos: this.cars[1].lanePos + 0.3 };
    }
    this.caption = document.getElementById('replay-text');
    this.caption.textContent = 'FOTO-FINISH';
    renderer.effects.clear();
  }

  frame(dt) {
    if (!this.crossed && this.t >= this.first) {
      this.crossed = true;
      this.t = this.first;
      this.caption.textContent = `${formatGap(this.cars[1].ms - this.cars[0].ms)} soniya!`;
      sound.photo();
      buzz('photo');
    }
    if (this.crossed && this.hold > 0) this.hold -= dt;
    else this.t += dt * RATE;

    const [a, b] = this.cars.map((c) => ({
      d: TRACK_LENGTH - 4.8 + (this.t - c.ms / 1000) * SPEED, // mashina burni chiziqqa tegadi
      lanePos: c.lanePos, color: c.color, model: c.model, name: c.name,
    }));
    this.renderer.draw({
      d: TRACK_LENGTH - 3, now: performance.now() / 1000, dt, track: this.track, theme: this.theme,
      close: 1.6, me: a, peer: b, peerAlpha: 1, flash: this.crossed ? Math.max(0, this.hold / HOLD - 0.55) * 2 : 0,
    });
    if (this.t >= this.end) this.finish();
  }

  finish() {
    const { onEnd } = this;
    this.onEnd = null;
    onEnd?.();
  }
}
