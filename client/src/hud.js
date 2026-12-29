import { GIFTS, NITRO_SHOTS, TRACK_LENGTH } from '../../shared/constants.js';
import { drawAvatar } from './draw.js';
import { paintWatch } from './watchart.js';

const $ = (id) => document.getElementById(id);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/** Poyga ustidagi yozuvlar: masofalar, sanoq, xabarlar. */
export const hud = {
  start(me, peer) {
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
    clearTimeout(this.prizeTimer);
    $('prize').hidden = true;
  },

  update(mine, theirs) {
    this.row($('hud-me'), mine);
    if (theirs !== null) this.row($('hud-peer'), theirs);
  },

  /** Pastki panel: tezlik, o'rin, nitro zarbalari. gauge: { value, gas, hint }; wheel: rul -1..1 yoki null */
  dash({ v, tank, burning, place, gauge, wheel, item, shield }) {
    setText($('dash-speed'), String(Math.round(v * 4.5)));
    setText($('dash-place'), place ? `${place}-o‘rin` : '');
    $('dash-place').classList.toggle('first', place === 1);

    const shots = Math.floor(tank * NITRO_SHOTS + 1e-4);
    const n = $('pad-nitro');
    n.style.setProperty('--n', tank.toFixed(3));
    n.classList.toggle('burn', burning);
    n.classList.toggle('low', !shots);
    n.querySelectorAll('i').forEach((dot, i) => dot.classList.toggle('on', i < shots));

    const box = $('pad-item'), key = item ?? (shield ? 'on' : '');
    if (box.dataset.item !== key) {
      box.dataset.item = key;
      const gift = GIFTS[item ?? 'shield'];
      box.hidden = !key;
      box.querySelector('b').textContent = gift[0];
      box.querySelector('span').textContent = gift[1];
    }
    if (key === 'on') setText(box.querySelector('span'), `${Math.ceil(shield)} s`);

    const meter = $('meter');
    meter.style.setProperty('--v', Math.min(1, gauge.value).toFixed(3));
    if (performance.now() > this.flashUntil) {
      meter.classList.remove('good', 'bad');
      setText($('meter-text'), gauge.hint ?? '');
    }
    $('pad').classList.toggle('tilting', wheel !== null); // rul ishlayotganda ◀ ▶ o'rnida turadi
    if (wheel !== null) $('pad-wheel').style.setProperty('--w', `${(wheel * 75).toFixed(1)}deg`);
    $('pad-gas').classList.toggle('call', Boolean(gauge.gas));
  },

  /** Ko'rsatkich ustidagi qisqa baho. */
  flash(text, bad = false) {
    this.flashUntil = performance.now() + 750;
    $('meter-text').textContent = text;
    $('meter').classList.add('good');
    $('meter').classList.toggle('bad', bad);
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

  /** Soatning rasmi, faqat olgan o'yinchiga. big: jang tugadi, butun ekranda qoladi; aks holda bir zumlik kartochka. */
  prize(title, text, big = false) {
    const el = $('prize');
    paintWatch(el.querySelector('canvas'));
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = text;
    el.classList.toggle('won', big);
    el.hidden = true;
    void el.offsetWidth; // animatsiyani qayta boshlash
    el.hidden = false;
    clearTimeout(this.prizeTimer);
    $('hud-toast').classList.remove('on');
    if (!big) this.prizeTimer = setTimeout(() => { el.hidden = true; }, 2000);
  },

  /** Doimiy xabar (aloqa uzilishi, sherikni kutish). Bo'sh matn yashiradi. */
  banner(text) {
    const el = $('hud-banner');
    el.textContent = text;
    el.hidden = !text;
  },
};
