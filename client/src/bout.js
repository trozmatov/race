// Yakkama-yakka o'yinlarning umumiy qismi (bo'yoq jangi va kamon): ismlar, ochkolar, vaqt, sanoq, reaksiyalar.
import { REACT_GAP, REACTIONS } from '../../shared/constants.js';
import { sound } from './audio.js';
import { buzz } from './haptics.js';

const $ = (id) => document.getElementById(id);

/** Merosxo'rda: side, me, peer, hits, hud, clock, startAt, over; goal (g'alaba ochkosi), limit (soniya) */
export class Bout {
  constructor(o) {
    Object.assign(this, o);
    this.hits = [0, 0];
    this.over = false;
    this.reactions = {};
    this.reactedAt = 0;
    this.lastCount = null;
  }

  get time() {
    return (this.clock() - this.startAt) / 1000;
  }

  colorOf(side) {
    return side === this.side ? this.me.color : this.peer.color;
  }

  react(i) {
    const now = performance.now();
    if (now - this.reactedAt < REACT_GAP) return;
    this.reactedAt = now;
    this.showReaction('me', i);
    this.onReact?.(i);
  }

  showReaction(who, i) {
    this.reactions[who] = { symbol: REACTIONS[i], until: performance.now() + 1600 };
    sound.react();
    if (who === 'peer') buzz('react');
  }

  /** Reaksiyalar ismlar yonida ko'rinadi: raqib devor ortida bo'lishi mumkin. */
  paintReactions() {
    for (const who of ['me', 'peer']) {
      const r = this.reactions[who];
      const text = r && r.until > performance.now() ? r.symbol : '';
      const el = $(`duel-${who}-react`);
      if (el.textContent !== text) el.textContent = text;
    }
  }

  countdown(t) {
    const label = t < 0 ? String(Math.min(3, Math.ceil(-t))) : t < 0.8 ? 'JANG!' : null;
    if (label === this.lastCount) return;
    this.lastCount = label;
    if (label === null) return;
    this.hud.big(label);
    if (t < 0) sound.count();
    else sound.go();
  }

  paintHud() {
    for (const [who, side, p] of [['me', this.side, this.me], ['peer', 1 - this.side, this.peer]]) {
      const el = $(`duel-${who}`);
      el.style.setProperty('--c', p.color);
      el.querySelector('b').textContent = who === 'me' ? 'Siz' : p.ring ? `${p.name} 💍` : p.name;
      el.querySelector('span').innerHTML = Array.from({ length: this.goal }, (_, i) => `<i${i < this.hits[side] ? ' class="on"' : ''}></i>`).join('');
      el.setAttribute('aria-label', `${who === 'me' ? 'Siz' : p.name}: ${this.hits[side]} ochko`);
    }
  }

  paintClock(t) {
    const left = Math.ceil(this.limit - Math.max(0, t));
    const text = left > 0 ? String(left) : 'Oltin!';
    const clock = $('duel-clock');
    if (clock.textContent === text) return;
    clock.textContent = text;
    clock.classList.toggle('hot', left <= 10);
    if (left === 0 && !this.over) this.hud.toast('Kim birinchi tekkizsa, o‘sha yutadi!');
  }
}
