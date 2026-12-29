import { carById, CARS } from '../../shared/cars.js';
import { CAR_COLORS, CUP_WINS, GAMES } from '../../shared/constants.js';
import { MAPS } from '../../shared/duel.js';
import { carSprite, drawAvatar } from './draw.js';
import { paintForfeit } from './forfeit.js';
import { paintWatch } from './watchart.js';

export const $ = (id) => document.getElementById(id);
export const hexOf = (id) => CAR_COLORS.find((c) => c.id === id)?.hex ?? CAR_COLORS[0].hex;
export const colorName = (id) => CAR_COLORS.find((c) => c.id === id).name;
const PROFILE = 'poyga.haydovchi';

/** Uzuk taqqan o'yinchining ismi yonida uzuk turadi. */
export const nameOf = (p) => (p.ring ? `${p.name} 💍` : p.name);

export const profile = { name: '', color: CAR_COLORS[0].id, car: CARS[0].id };

export function show(name) {
  document.body.dataset.screen = name;
  for (const id of ['home', 'maps', 'lobby', 'race', 'duel', 'replay', 'result']) $(`screen-${id}`).hidden = id !== name;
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

/** Grafika sifati: Avto yoki qo'lda tanlangan daraja. Uchala o'yinga umumiy */
export function initQuality(quality, levels) {
  const paint = () => {
    for (const b of document.querySelectorAll('.grafika button')) b.setAttribute('aria-pressed', b.value === (quality.picked ?? ''));
  };
  for (const box of document.querySelectorAll('.grafika')) {
    box.append(Object.assign(document.createElement('span'), { textContent: 'Grafika' }));
    for (const [id, { name }] of [['', { name: 'Avto' }], ...Object.entries(levels)]) {
      const b = Object.assign(document.createElement('button'), { type: 'button', value: id, textContent: name });
      b.addEventListener('click', () => { quality.pick(id); paint(); });
      box.append(b);
    }
  }
  paint();
}

/** O'yin turi tugmalari (xona va natija). onPick(id) */
export function initGames(onPick) {
  for (const box of document.querySelectorAll('.games')) {
    box.replaceChildren(...GAMES.map((game) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.game = game.id;
      b.textContent = `${game.icon} ${game.name}`;
      b.onclick = () => onPick(game.id);
      return b;
    }));
  }
}

export function paintGames(id) {
  document.body.dataset.game = id;
  for (const b of document.querySelectorAll('.games button')) b.setAttribute('aria-pressed', b.dataset.game === id);
  for (const list of document.querySelectorAll('.tips')) list.hidden = list.dataset.game !== id;
}

/** Xarita tanlash tugmalari: xonada, natijada va robot bilan jangdan oldin. onPick(raqami yoki null) */
export function initMaps(onPick) {
  for (const box of document.querySelectorAll('.maps')) {
    box.replaceChildren(...[{ name: 'Navbat bilan', icon: '🔀' }, ...MAPS].map(({ name, icon }, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.map = i - 1;
      b.textContent = `${icon} ${name}`;
      b.onclick = () => onPick(i ? i - 1 : null, box.id);
      return b;
    }));
  }
}

export function paintMaps(map) {
  for (const b of document.querySelectorAll('.maps button')) b.setAttribute('aria-pressed', Number(b.dataset.map) === (map ?? -1));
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
  el.querySelector('b').textContent = nameOf(p);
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
    p, !p.connected ? 'Aloqasi uzildi, kutyapmiz…' : p.ready ? 'Tayyor!' : 'Tayyorlanmoqda', p === me ? 'Siz' : state.game === 'poyga' ? carById(p.car).name : '', p.ready,
  ));
  if (!peer) {
    const empty = document.createElement('div');
    empty.className = 'player empty';
    empty.textContent = 'Sherik hali kirmadi';
    cards.push(empty);
  }
  document.querySelector('[data-players]').replaceChildren(...cards);
  paintGames(state.game);
  paintMaps(state.map);
  $('lobby-maps').hidden = state.game !== 'boyoq';
  $('lobby-car').hidden = state.game !== 'poyga';
  paintPicker($('lobby-car'), me.car, hexOf(me.color));
  readyButton($('btn-ready'), $('lobby-hint'), me, peer, 'Tayyorman', 'Sherigingiz kodni yoki havolani ochsin.');
}

function readyButton(btn, hint, me, peer, label, aloneText) {
  btn.disabled = !peer;
  btn.classList.toggle('waiting', me.ready);
  btn.textContent = me.ready ? 'Bekor qilish' : label;
  hint.textContent = !peer ? aloneText
    : me.ready ? `${peer.name} tugmani bosishini kutyapmiz…`
      : peer.ready ? `${peer.name} tayyor, sizni kutyapti!` : 'Ikkalangiz bossangiz, o‘yin boshlanadi.';
}

export function paintResult(state, result, myId) {
  const me = state.players.find((p) => p.id === myId);
  const peer = state.players.find((p) => p.id !== myId);
  if (!peer) return;
  const winner = state.players.find((p) => p.id === result.winnerId);
  const { hits } = result; // faqat bo'yoq jangida
  const times = state.players.map((p) => result.times[p.id]);
  const title = winner
    ? `${result.cup ? '🏆 Kubok' : 'G‘olib'}: ${winner.name}!`
    : hits ? 'Durang!' : times.every((t) => t === null) ? 'Hech kim marraga yetmadi' : 'Durang! Soniyama-soniya';
  const first = (p) => Number(p === winner); // soat bilan yutgan kamroq ochkoda ham tepada
  const order = [...state.players].sort((a, b) => (hits
    ? first(b) - first(a) || hits[b.id] - hits[a.id] : (result.times[a.id] ?? 1e9) - (result.times[b.id] ?? 1e9)));
  paintCards(title, order.map((p) => ({ ...p, hits: hits?.[p.id], ms: result.times[p.id], title: result.titles[p.id] })), winner, result.gift, winner?.id === myId);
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
  $('btn-again').hidden = $('result-hint').hidden = $('result-games').hidden = paintForfeit(state.forfeit, state.players, myId);
  $('result-car').hidden = $('btn-again').hidden || state.game !== 'poyga';
  paintGames(state.game);
  paintMaps(state.map);
  $('result-maps').hidden = $('btn-again').hidden || state.game !== 'boyoq';
  paintPicker($('result-car'), me.car, hexOf(me.color));
}

/** order: birinchi yetgan oldinda. */
function paintCards(title, order, winner, gift = false, mine = false) {
  $('result-watch').hidden = !(gift && mine); // rasmi faqat olganga
  if (gift && mine) paintWatch($('result-watch'));
  $('result-title').textContent = title;
  const best = order[0].ms;
  const ring = order.map((p) => Boolean(p.ring));
  const rows = order.map((p) => (p.hits !== undefined ? {
    name: p.name, color: hexOf(p.color), model: p.car, time: `${p.hits} ochko`, note: p.id === winner?.id ? (gift ? '⌚ soatni oldi' : 'g‘olib') : '',
    badge: `${p.title.emoji} ${p.title.name}`, why: p.title.why, watch: gift && p.id === winner?.id,
  } : {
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
  picture = { title, rows: rows.map((r, i) => ({ ...r, ring: ring[i], note: `${r.note ? `${r.note} · ` : ''}${r.why}` })) };
}

/** mine/theirs: { ms } yoki { hits }; won: null = durang; hint: keyingi safar uchun maslahat */
export function paintSoloResult({ me, bot, mine, theirs, won, titles, game, hint, gift }) {
  const cards = [{ ...me, id: 'me', ...mine, title: titles[0] }, { ...bot, ...theirs, title: titles[1] }];
  if (won === false) cards.reverse();
  paintCards(won === null ? 'Durang!' : won ? 'Siz yutdingiz!' : 'Robot yutdi!', cards, won === null ? null : cards[0], gift, won);
  paintGames(game);
  $('result-score').hidden = $('forfeit').hidden = $('btn-ring').hidden = true;
  $('btn-again').hidden = $('result-hint').hidden = $('result-games').hidden = false;
  $('result-car').hidden = game !== 'poyga';
  $('result-maps').hidden = game !== 'boyoq';
  paintPicker($('result-car'), me.car, hexOf(me.color));
  notice('result-notice', '');
  $('btn-again').disabled = false;
  $('btn-again').classList.remove('waiting');
  $('btn-again').textContent = 'Yana bir bor';
  $('result-hint').textContent = hint;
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

export function paintTilt(on) {
  const b = $('btn-tilt');
  b.setAttribute('aria-label', on ? 'Qiyshaytirib burishni o‘chirish' : 'Qiyshaytirib burishni yoqish');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="5" width="8" height="14" rx="2" transform="rotate(20 12 12)"/>${
    on ? '<path d="M3 9a10 10 0 0 1 4-5M3 4.5V9h4.5M21 15a10 10 0 0 1-4 5M21 19.5V15h-4.5"/>' : '<path d="M3 3l18 18"/>'}</svg>`;
}

const SPEAKER = '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>';
export function paintMute(muted) {
  const b = $('btn-mute');
  b.setAttribute('aria-label', muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${SPEAKER}${
    muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>'}</svg>`;
}
