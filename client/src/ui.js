import { CAR_COLORS } from '../../shared/constants.js';
import { carSprite, drawAvatar } from './draw.js';

export const $ = (id) => document.getElementById(id);
export const hexOf = (id) => CAR_COLORS.find((c) => c.id === id)?.hex ?? CAR_COLORS[0].hex;
export const colorName = (id) => CAR_COLORS.find((c) => c.id === id).name;
const PROFILE = 'poyga.haydovchi';

export const profile = { name: '', gender: '', color: CAR_COLORS[0].id };

export function show(name) {
  document.body.dataset.screen = name;
  for (const id of ['home', 'lobby', 'race', 'result']) $(`screen-${id}`).hidden = id !== name;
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
    if (['yigit', 'qiz'].includes(saved.gender)) profile.gender = saved.gender;
    if (CAR_COLORS.some((c) => c.id === saved.color)) profile.color = saved.color;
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
  for (const b of document.querySelectorAll('.gender')) {
    b.onclick = () => {
      profile.gender = b.dataset.gender;
      paintHome();
    };
  }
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
  for (const b of document.querySelectorAll('.gender')) {
    b.setAttribute('aria-pressed', b.dataset.gender === profile.gender);
    b.classList.remove('bad');
    drawAvatar(b.querySelector('canvas'), b.dataset.gender, hex);
  }
  for (const b of document.querySelectorAll('.swatch')) b.setAttribute('aria-checked', b.dataset.color === profile.color);
  $('color-name').textContent = colorName(profile.color);
  const g = $('car-preview').getContext('2d');
  g.clearRect(0, 0, 140, 200);
  g.drawImage(carSprite(hex, 170), 70 - 119, 100 - 119);
}

/** Ism va jins majburiy. Xato bo'lsa matnini qaytaradi. */
export function checkProfile() {
  if (!profile.name) {
    $('name').classList.add('bad');
    $('name').focus();
    return 'Avval ismingizni yozing.';
  }
  if (!profile.gender) {
    document.querySelectorAll('.gender').forEach((b) => b.classList.add('bad'));
    return 'Kim haydashini tanlang: «Yigit» yoki «Qiz».';
  }
  try { localStorage.setItem(PROFILE, JSON.stringify(profile)); } catch { /* e'tiborsiz */ }
  return null;
}

export function setInvite(code) {
  $('btn-invite').hidden = !code;
  $('btn-invite').textContent = code ? `${code}-xonaga kirish` : '';
  $('join-row').hidden = Boolean(code);
  $('btn-create').className = `btn ${code ? 'plain' : 'yellow'}`;
}

// --- Xona va natija ---

function playerCard(p, status, right = '', on = false) {
  const el = document.createElement('div');
  el.className = `player${on ? ' on' : ''}`;
  el.innerHTML = '<canvas data-size="50"></canvas><div><b></b><small></small></div><strong></strong>';
  el.querySelector('b').textContent = p.name;
  el.querySelector('small').textContent = status;
  el.querySelector('strong').textContent = right;
  requestAnimationFrame(() => drawAvatar(el.querySelector('canvas'), p.gender, hexOf(p.color)));
  return el;
}

export function paintLobby(state, myId) {
  const me = state.players.find((p) => p.id === myId);
  const peer = state.players.find((p) => p.id !== myId);
  $('lobby-code').textContent = state.code;
  $('lobby-invite').hidden = Boolean(peer);
  const cards = [me, peer].filter(Boolean).map((p) => playerCard(
    p, !p.connected ? 'Aloqasi uzildi, kutyapmiz…' : p.ready ? 'Tayyor!' : 'Tayyorlanmoqda', p === me ? 'Siz' : '', p.ready,
  ));
  if (!peer) {
    const empty = document.createElement('div');
    empty.className = 'player empty';
    empty.textContent = 'Sherik hali kirmadi';
    cards.push(empty);
  }
  document.querySelector('[data-players]').replaceChildren(...cards);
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
  $('result-title').textContent = winner
    ? `G‘olib: ${winner.name}!`
    : times.every((t) => t === null) ? 'Hech kim marraga yetmadi' : 'Durang! Soniyama-soniya';
  const order = [...state.players].sort((a, b) => (result.times[a.id] ?? 1e9) - (result.times[b.id] ?? 1e9));
  const best = result.times[order[0].id];
  $('result-times').replaceChildren(...order.map((p) => {
    const t = result.times[p.id];
    const gap = t !== null && t > best ? `+${((t - best) / 1000).toFixed(2)} s ortda` : p === winner ? 'Birinchi' : '';
    return playerCard(p, t === null ? 'Ulgurmadi' : gap, t === null ? '—' : formatTime(t), p === winner);
  }));
  $('result-score').querySelector('span').textContent = `Hisob: ${me.name} – ${peer.name}`;
  $('result-score').querySelector('strong').textContent = `${me.score}:${peer.score}`;
  $('result-score').hidden = false;
  $('result-task').hidden = !result.task;
  if (result.task) {
    $('result-task').querySelector('span').textContent = winner === me ? 'Sherigingizning topshirig‘i' : 'Sizning topshirig‘ingiz';
    $('result-task').querySelector('p').textContent = result.task;
  }
  notice('result-notice', peer.connected ? '' : `${peer.name} bilan aloqa uzildi, qaytishini kutyapmiz…`);
  readyButton($('btn-again'), $('result-hint'), me, peer, 'Yana bir bor', '');
}

export function paintSoloResult(me, ms, bot, botMs) {
  const won = ms <= botMs;
  const gap = `+${(Math.abs(ms - botMs) / 1000).toFixed(2)} s ortda`;
  $('result-title').textContent = won ? 'Siz yutdingiz!' : 'Robot yutdi!';
  const cards = [playerCard(me, won ? 'Birinchi' : gap, formatTime(ms), won), playerCard(bot, won ? gap : 'Birinchi', formatTime(botMs), !won)];
  $('result-times').replaceChildren(...(won ? cards : cards.reverse()));
  $('result-score').hidden = $('result-task').hidden = true;
  notice('result-notice', '');
  $('btn-again').disabled = false;
  $('btn-again').classList.remove('waiting');
  $('btn-again').textContent = 'Yana bir bor';
  $('result-hint').textContent = won ? 'Keyingi safar Robot kuchliroq haydaydi.' : 'Burilishda yashil yo‘lakni tanlang!';
}

const formatTime = (ms) => `${(ms / 1000).toFixed(2)} s`;

const SPEAKER = '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>';
export function paintMute(muted) {
  const b = $('btn-mute');
  b.setAttribute('aria-label', muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${SPEAKER}${
    muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>'}</svg>`;
}
