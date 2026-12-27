import { carById, CARS } from '../../shared/cars.js';
import { CAR_COLORS, CUP_WINS } from '../../shared/constants.js';
import { carSprite, drawAvatar } from './draw.js';
import { paintForfeit } from './forfeit.js';

export const $ = (id) => document.getElementById(id);
export const hexOf = (id) => CAR_COLORS.find((c) => c.id === id)?.hex ?? CAR_COLORS[0].hex;
export const colorName = (id) => CAR_COLORS.find((c) => c.id === id).name;
const PROFILE = 'poyga.haydovchi';

export const profile = { name: '', color: CAR_COLORS[0].id, car: CARS[0].id };

export function show(name) {
  document.body.dataset.screen = name;
  for (const id of ['home', 'lobby', 'race', 'replay', 'result']) $(`screen-${id}`).hidden = id !== name;
  document.activeElement?.blur();
}

export function notice(id, text) {
  $(id).textContent = text || '';
  $(id).hidden = !text;
  if (text) $(id).scrollIntoView({ block: 'nearest' });
}

// --- Kirish ekrani ---

export function initHome() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE)) ?? {};
    profile.name = String(saved.name ?? '');
    if (CAR_COLORS.some((c) => c.id === saved.color)) profile.color = saved.color;
    profile.car = carById(saved.car).id;
  } catch { /* birinchi kirish */ }

  $('name').value = profile.name;
  $('name').addEventListener('input', (e) => {
    profile.name = e.target.value.trim();
    e.target.classList.remove('bad');
  });
  $('code').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
    e.target.classList.remove('bad');
  });
  $('colors').setAttribute('role', 'radiogroup');
  for (const c of CAR_COLORS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.setProperty('--c', c.hex);
    b.dataset.color = c.id;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', c.name);
    b.onclick = () => {
      profile.color = c.id;
      paintHome();
    };
    $('colors').append(b);
  }
  paintHome();
}

function paintHome() {
  const hex = hexOf(profile.color);
  for (const b of document.querySelectorAll('.swatch')) b.setAttribute('aria-checked', b.dataset.color === profile.color);
  $('color-name').textContent = colorName(profile.color);
  paintPicker($('home-car'), profile.car, hex);
}

/** Mashina tanlagichlari (bosh ekran, xona, natija). onPick(id) */
export function initPickers(onPick) {
  for (const box of document.querySelectorAll('.picker')) {
    box.innerHTML = `<button type="button" aria-label="Oldingi mashina">◀</button><canvas width="96" height="96" aria-hidden="true"></canvas>
      <div role="status"><b></b><small class="plus"></small><small class="minus"></small></div><button type="button" aria-label="Keyingi mashina">▶</button>`;
    const [prev, next] = box.querySelectorAll('button');
    const move = (step) => {
      const at = CARS.findIndex((c) => c.id === box.dataset.car);
      const { id } = CARS[(at + step + CARS.length) % CARS.length];
      profile.car = id;
      saveProfile();
      paintHome();
      onPick(id);
    };
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
  }
  paintHome();
}

export function paintPicker(box, id, hex) {
  if (!box.firstChild) return;
  const car = carById(id);
  box.dataset.car = car.id;
  box.querySelector('b').textContent = car.name;
  box.querySelector('.plus').textContent = `+ ${car.plus}`;
  box.querySelector('.minus').textContent = car.minus && `− ${car.minus}`;
  const g = box.querySelector('canvas').getContext('2d');
  g.clearRect(0, 0, 96, 96);
  g.drawImage(carSprite(hex, 78, car.id), 48 - 54.6, 48 - 54.6);
}

function saveProfile() {
  try { localStorage.setItem(PROFILE, JSON.stringify(profile)); } catch { /* e'tiborsiz */ }
}

/** Ism majburiy. Xato bo'lsa matnini qaytaradi. */
export function checkProfile() {
  if (!profile.name) {
    $('name').classList.add('bad');
    $('name').focus();
    return 'Avval ismingizni yozing.';
  }
  saveProfile();
  return null;
}

export function setInvite(code) {
  $('btn-invite').hidden = !code;
  $('btn-invite').textContent = code ? `${code}-xonaga kirish` : '';
  $('join-row').hidden = Boolean(code);
  $('btn-create').className = `btn ${code ? 'plain' : 'yellow'}`;
}

// --- Xona va natija ---

/** Ulashiladigan rasm uchun oxirgi chizilgan natija. */
export let picture = null;

function playerCard(p, status, right = '', on = false) {
  const el = document.createElement('div');
  el.className = `player${on ? ' on' : ''}`;
  el.innerHTML = '<canvas data-size="50"></canvas><div><b></b><small></small></div><strong></strong>';
  el.querySelector('b').textContent = p.name;
  el.querySelector('small').textContent = status;
  el.querySelector('strong').textContent = right;
  requestAnimationFrame(() => drawAvatar(el.querySelector('canvas'), hexOf(p.color)));
  return el;
}

export function paintLobby(state, myId) {
  const me = state.players.find((p) => p.id === myId);
  const peer = state.players.find((p) => p.id !== myId);
  $('lobby-code').textContent = state.code;
  $('lobby-invite').hidden = Boolean(peer);
  const cards = [me, peer].filter(Boolean).map((p) => playerCard(
    p, !p.connected ? 'Aloqasi uzildi, kutyapmiz…' : p.ready ? 'Tayyor!' : 'Tayyorlanmoqda', p === me ? 'Siz' : carById(p.car).name, p.ready,
  ));
  if (!peer) {
    const empty = document.createElement('div');
    empty.className = 'player empty';
    empty.textContent = 'Sherik hali kirmadi';
    cards.push(empty);
  }
  document.querySelector('[data-players]').replaceChildren(...cards);
  paintPicker($('lobby-car'), me.car, hexOf(me.color));
  readyButton($('btn-ready'), $('lobby-hint'), me, peer, 'Tayyorman', 'Sherigingiz kodni yoki havolani ochsin.');
}

function readyButton(btn, hint, me, peer, label, aloneText) {
  btn.disabled = !peer;
  btn.classList.toggle('waiting', me.ready);
  btn.textContent = me.ready ? 'Bekor qilish' : label;
  hint.textContent = !peer ? aloneText
    : me.ready ? `${peer.name} tugmani bosishini kutyapmiz…`
      : peer.ready ? `${peer.name} tayyor, sizni kutyapti!` : 'Ikkalangiz bossangiz, poyga boshlanadi.';
}

export function paintResult(state, result, myId) {
  const me = state.players.find((p) => p.id === myId);
  const peer = state.players.find((p) => p.id !== myId);
  if (!peer) return;
  const winner = state.players.find((p) => p.id === result.winnerId);
  const times = state.players.map((p) => result.times[p.id]);
  const title = winner
    ? `${result.cup ? '🏆 Kubok' : 'G‘olib'}: ${winner.name}!`
    : times.every((t) => t === null) ? 'Hech kim marraga yetmadi' : 'Durang! Soniyama-soniya';
  const order = [...state.players].sort((a, b) => (result.times[a.id] ?? 1e9) - (result.times[b.id] ?? 1e9));
  paintCards(title, order.map((p) => ({ ...p, ms: result.times[p.id], title: result.titles[p.id] })), winner);
  const cups = me.cups + peer.cups ? `  🏆 ${me.cups}:${peer.cups}` : '';
  $('result-score').querySelector('span').textContent = result.cup ? `Kubok hal bo‘ldi!${cups}` : `${CUP_WINS} g‘alabagacha${cups}`;
  $('result-score').querySelector('strong').textContent = `${me.score}:${peer.score}`;
  $('result-score').hidden = false;
  const task = state.forfeit?.tasks.at(-1)?.text;
  picture.score = `${order[0].score}:${order[1].score}`;
  picture.task = state.forfeit?.outcome === 'cancelled' ? '' : task;
  notice('result-notice', peer.connected ? '' : `${peer.name} bilan aloqa uzildi, qaytishini kutyapmiz…`);
  readyButton($('btn-again'), $('result-hint'), me, peer, 'Yana bir bor', '');
  // Avval shart, keyin yangi poyga
  $('btn-again').hidden = $('result-hint').hidden = $('result-car').hidden = paintForfeit(state.forfeit, state.players, myId);
  paintPicker($('result-car'), me.car, hexOf(me.color));
}

/** order: birinchi yetgan oldinda. */
function paintCards(title, order, winner) {
  $('result-title').textContent = title;
  const best = order[0].ms;
  const rows = order.map((p) => ({
    name: p.name, color: hexOf(p.color), model: p.car, time: p.ms === null ? '—' : formatTime(p.ms),
    note: p.ms === null ? 'ulgurmadi' : p.ms > best ? `+${formatGap(p.ms - best)} s` : winner ? 'birinchi' : '',
    badge: `${p.title.emoji} ${p.title.name}`, why: p.title.why,
  }));
  $('result-times').replaceChildren(...order.map((p, i) => playerCard(
    p, rows[i].note, rows[i].time, p.id === winner?.id,
  )));
  $('result-times').querySelectorAll('.player').forEach((el, i) => {
    const line = document.createElement('p');
    const badge = document.createElement('b');
    badge.textContent = rows[i].badge;
    line.append(badge, ` ${rows[i].why}`);
    el.append(line);
  });
  picture = { title, rows: rows.map((r) => ({ ...r, note: `${r.note ? `${r.note} · ` : ''}${r.why}` })) };
}

export function paintSoloResult(me, ms, bot, botMs, titles) {
  const won = ms <= botMs;
  const cards = [{ ...me, id: 'me', ms, title: titles[0] }, { ...bot, ms: botMs, title: titles[1] }];
  if (!won) cards.reverse();
  paintCards(won ? 'Siz yutdingiz!' : 'Robot yutdi!', cards, cards[0]);
  $('result-score').hidden = $('forfeit').hidden = true;
  $('btn-again').hidden = $('result-hint').hidden = $('result-car').hidden = false;
  paintPicker($('result-car'), me.car, hexOf(me.color));
  notice('result-notice', '');
  $('btn-again').disabled = false;
  $('btn-again').classList.remove('waiting');
  $('btn-again').textContent = 'Yana bir bor';
  $('result-hint').textContent = won ? 'Keyingi safar Robot kuchliroq haydaydi.' : 'Burilishda yashil yo‘lakni tanlang!';
}

/** Juda kichik farq 0.00 bo'lib qolmasin. */
export const formatGap = (ms) => (ms / 1000).toFixed(ms < 10 ? 3 : 2);
const formatTime = (ms) => `${(ms / 1000).toFixed(2)} s`;

export function paintVibration(on) {
  const b = $('btn-vibro');
  b.setAttribute('aria-label', on ? 'Vibratsiyani o‘chirish' : 'Vibratsiyani yoqish');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="8" y="4" width="8" height="16" rx="2"/>${
    on ? '<path d="M4.5 9v6M1.5 10.5v3M19.5 9v6M22.5 10.5v3"/>' : '<path d="M3 3l18 18"/>'}</svg>`;
}

const SPEAKER = '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>';
export function paintMute(muted) {
  const b = $('btn-mute');
  b.setAttribute('aria-label', muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${SPEAKER}${
    muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>'}</svg>`;
}
