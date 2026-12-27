import { NITRO_SHOTS, TRACK_LENGTH } from '../../shared/constants.js';
import { drawAvatar } from './draw.js';

const $ = (id) => document.getElementById(id);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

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
      drawAvatar(row.querySelector('canvas'), p.color);
    }
    this.flashUntil = 0;
    this.big('');
    this.banner('');
    $('hud-toast').classList.remove('on');
  },

  update(mine, theirs) {
    this.row($('hud-me'), mine);
    if (theirs !== null) this.row($('hud-peer'), theirs);
  },

  /** Pastki panel: tezlik, o'rin, uzatma, nitro zarbalari va aylanish/drift ko'rsatkichi. */
  dash({ v, gear, tank, burning, place, gauge }) {
    setText($('dash-speed'), String(Math.round(v * 4.5)));
    setText($('dash-place'), place ? `${place}-o‘rin` : '');
    setText($('dash-gear'), `${gear}-uzatma`);
    $('dash-place').classList.toggle('first', place === 1);

    const shots = Math.floor(tank * NITRO_SHOTS + 1e-4);
    const n = $('pad-nitro');
    n.style.setProperty('--n', tank.toFixed(3));
    n.classList.toggle('burn', burning);
    n.classList.toggle('low', !shots);
    n.querySelectorAll('i').forEach((dot, i) => dot.classList.toggle('on', i < shots));

    const meter = $('meter');
    meter.dataset.mode = gauge.mode;
    meter.classList.toggle('green', Boolean(gauge.green));
    meter.classList.toggle('red', Boolean(gauge.red));
    meter.style.setProperty('--v', Math.min(1, gauge.value).toFixed(3));
    if (gauge.zone) {
      meter.style.setProperty('--a', `${gauge.zone[0] * 100}%`);
      meter.style.setProperty('--b', `${gauge.zone[1] * 100}%`);
    }
    if (performance.now() > this.flashUntil) {
      meter.classList.remove('good', 'bad');
      setText($('meter-text'), gauge.hint ?? '');
    }
    const drift = gauge.mode === 'drift';
    $('pad-gas').classList.toggle('ready', gauge.mode === 'gas' && Boolean(gauge.green));
    for (const [id, side] of [['pad-left', -1], ['pad-right', 1]]) {
      const mine = drift && gauge.side === side;
      $(id).classList.toggle('call', mine && gauge.waiting);
      $(id).classList.toggle('ready', mine && gauge.green);
    }
  },

  /** Ko'rsatkich ustidagi qisqa baho. */
  flash(text, good) {
    this.flashUntil = performance.now() + 750;
    $('meter-text').textContent = text;
    $('meter').classList.toggle('good', good);
    $('meter').classList.toggle('bad', !good);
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
