import { TRACK_LENGTH } from '../../shared/constants.js';
import { drawAvatar } from './draw.js';

const $ = (id) => document.getElementById(id);

/** Poyga ustidagi yozuvlar: masofalar, sanoq, xabarlar. */
export const hud = {
  start(me, peer) {
    this.peer = peer;
    for (const [side, p] of [['me', me], ['peer', peer]]) {
      const row = $(`hud-${side}`);
      row.hidden = !p;
      if (!p) continue;
      row.style.setProperty('--c', p.color);
      row.querySelector('.hud-name').textContent = side === 'me' ? 'Siz' : p.name;
      drawAvatar(row.querySelector('canvas'), p.gender, p.color);
    }
    this.big('');
    this.banner('');
    $('hud-toast').classList.remove('on');
  },

  update(mine, theirs) {
    this.row($('hud-me'), mine);
    if (theirs !== null) this.row($('hud-peer'), theirs);
  },

  /** Pastki panel: tezlik, o'rin, nitro baki. */
  dash({ v, tank, burning, place }) {
    const speed = String(Math.round(v * 4.5));
    if ($('dash-speed').textContent !== speed) $('dash-speed').textContent = speed;
    const label = place ? `${place}-o‘rin` : '';
    if ($('dash-place').textContent !== label) $('dash-place').textContent = label;
    $('dash-place').classList.toggle('first', place === 1);
    const n = $('pad-nitro');
    n.style.setProperty('--n', tank.toFixed(3));
    n.classList.toggle('burn', burning);
    n.classList.toggle('low', tank < 0.06);
  },

  row(row, left) {
    const m = Math.max(0, Math.round(left));
    const text = m ? `${m} m` : 'Marrada!';
    const label = row.querySelector('.hud-left');
    if (label.textContent !== text) label.textContent = text;
    row.style.setProperty('--p', Math.min(1, Math.max(0, 1 - left / TRACK_LENGTH)).toFixed(4));
  },

  big(text) {
    const el = $('hud-big');
    el.textContent = text;
    el.classList.remove('pop');
    void el.offsetWidth; // animatsiyani qayta boshlash
    el.classList.toggle('word', text.length > 1);
    if (text) el.classList.add('pop');
  },

  toast(text) {
    const el = $('hud-toast');
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('on'), 1700);
  },

  /** Doimiy xabar (aloqa uzilishi, sherikni kutish). Bo'sh matn yashiradi. */
  banner(text) {
    const el = $('hud-banner');
    el.textContent = text;
    el.hidden = !text;
  },
};
