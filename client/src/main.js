import '@fontsource/russo-one/latin.css';
import './style.css';
import { COUNTDOWN_MS } from '../../shared/constants.js';
import { isMuted, sound, toggleMute, unlockAudio } from './audio.js';
import { freezeForfeit, initForfeit } from './forfeit.js';
import { hud } from './hud.js';
import { lockPage } from './input.js';
import { request, serverNow, session, socket, syncClock } from './net.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import {
  $, checkProfile, colorName, hexOf, initHome, notice, paintLobby, paintMute, paintResult, paintSoloResult,
  profile, setInvite, show,
} from './ui.js';

const renderer = new Renderer($('game'));
let race = null; // hozirgi Race
let room = null; // serverdan kelgan xona holati
let result = null;
let myId = null;
let unsentFinish = null; // server tasdiqlamagan marra vaqti
let solo = false;

// --- Chizish sikli: poyga bo'lmasa, menyu ortida yo'l sekin yuradi ---
let last = performance.now();
let idleD = 300;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (race) race.frame(dt);
  else {
    if (!renderer.effects.calm) idleD += dt * 9;
    renderer.draw({ d: idleD, now: now / 1000, dt });
  }
  requestAnimationFrame(loop);
}

// --- Poyga ---

function toRacer(p) {
  return { name: p.name, color: hexOf(p.color) };
}

function endRace() {
  race?.destroy();
  race = null;
}

/** Kompyuter raqib: mahorati sizning oxirgi natijangizga moslashadi. */
let botSkill = 0.55;
function startSolo() {
  solo = true;
  endRace();
  show('race');
  const rival = {
    id: 'bot', name: 'Robot', color: profile.color === 'yashil' ? 'olov' : 'yashil',
  };
  race = new Race({
    renderer, hud, seed: Math.floor(Math.random() * 2 ** 31), startAt: Date.now() + COUNTDOWN_MS,
    clock: () => Date.now(), me: toRacer(profile), peer: toRacer(rival), bot: botSkill,
    onFinish: (ms) => {
      const current = race;
      setTimeout(() => {
        if (race !== current) return;
        const botMs = current.botTime();
        const won = ms <= botMs;
        botSkill = Math.max(0.3, Math.min(1, botSkill + (won ? 0.12 : -0.08)));
        endRace();
        paintSoloResult(profile, ms, rival, botMs);
        show('result');
        renderer.effects.clear();
        if (won) {
          renderer.effects.confetti(renderer.w, renderer.h);
          sound.win();
        } else sound.lose();
      }, 1500);
    },
  });
}

function startOnline(info) {
  solo = false;
  endRace();
  result = null;
  unsentFinish = null;
  const me = room.players.find((p) => p.id === myId);
  const peer = room.players.find((p) => p.id !== myId);
  if (!me || !peer) return;
  show('race');
  race = new Race({
    renderer, hud, seed: info.seed, startAt: info.startAt, clock: serverNow,
    me: toRacer(me), peer: toRacer(peer), resume: info.you,
    onState: (s) => { if (socket.connected) socket.volatile.emit('state', s); },
    onFinish: (ms) => {
      unsentFinish = ms;
      sendFinish();
      paintBanner();
    },
  });
  if (info.staked && !info.you) hud.toast('Ikki karra yoki hech narsa!');
  if (info.finished !== null) race.car.finishTime = info.finished / 1000;
  if (info.peer) race.motion.push(info.peer);
  paintBanner();
}

async function sendFinish() {
  if (unsentFinish === null || !socket.connected) return;
  const answer = await request('finish', unsentFinish);
  if (answer?.ok) unsentFinish = null;
}

let bannerTimer = null;
function paintBanner() {
  clearInterval(bannerTimer);
  if (!race || solo) return;
  if (!socket.connected) return hud.banner('Aloqa uzildi, qayta ulanyapmiz…');
  const peer = room?.players.find((p) => p.id !== myId);
  if (peer && !peer.connected) {
    const until = Date.now() + peer.waitMs;
    const tick = () => hud.banner(`${peer.name} uzildi, kutyapmiz: ${Math.max(0, Math.ceil((until - Date.now()) / 1000))} s`);
    bannerTimer = setInterval(tick, 500);
    return tick();
  }
  hud.banner(race.car.finishTime !== null
    ? `Marra: ${race.car.finishTime.toFixed(2)} s. ${race.peer.name} kelishini kutyapmiz…` : '');
}

// --- Xona ---

function applyState(state) {
  const before = room?.forfeit?.stage;
  const now = state.forfeit?.stage;
  room = state;
  if (result && before && now && before !== now) {
    if (now === 'done') {
      sound.finish();
      renderer.effects.confetti(renderer.w, renderer.h);
    } else sound.pickup();
  }
  if (state.phase === 'lobby') {
    paintLobby(state, myId);
  } else if (state.phase === 'result' && result) {
    paintResult(state, result, myId);
  }
  paintBanner();
}

function goHome(message = '', code = '') {
  endRace();
  session.set(null);
  room = result = myId = null;
  solo = false;
  unsentFinish = null;
  history.replaceState(null, '', location.pathname);
  setInvite('');
  $('code').value = code;
  notice('home-notice', message);
  show('home');
}

function enterRoom(answer) {
  myId = answer.id;
  session.set({ code: answer.state.code, token: answer.token });
  history.replaceState(null, '', location.pathname);
  setInvite('');
  notice('home-notice', '');
  notice('lobby-notice', '');
  room = answer.state;
  if (room.phase === 'lobby') {
    endRace();
    applyState(room);
    show('lobby');
  }
}

async function rejoin() {
  const saved = session.get();
  if (!saved) return;
  const answer = await request('room:rejoin', saved);
  if (answer.error) {
    if (!socket.connected) return; // keyingi ulanishda yana urinamiz
    return goHome(answer.error, saved.code);
  }
  enterRoom(answer);
  if (answer.race) {
    await syncClock(3);
    if (room?.phase !== 'racing') return;
    if (race && !solo && race.seed === answer.race.seed) sendFinish();
    else startOnline(answer.race);
    paintBanner();
  } else if (answer.result) {
    showResult(answer.result, false);
  }
}

function showResult(data, loud = true) {
  result = data;
  endRace();
  paintBanner();
  paintResult(room, result, myId);
  show('result');
  if (!loud) return;
  renderer.effects.clear();
  if (data.winnerId === myId) {
    sound.win();
    renderer.effects.confetti(renderer.w, renderer.h);
  } else if (data.winnerId) sound.lose();
}

socket.on('connect', async () => {
  await rejoin();
  syncClock();
});
socket.on('disconnect', () => paintBanner());
socket.on('room:state', (state) => { if (myId) applyState(state); });
socket.on('race:start', (info) => startOnline(info));
socket.on('race:result', (data) => showResult(data));
socket.on('peer:state', (s) => race?.motion.push(s));
socket.on('peer:finish', () => { if (race?.car.finishTime === null) hud.toast(`${race.peer.name} marraga yetdi!`); });
socket.on('peer:left', ({ name, reason, wasRacing }) => {
  const text = (reason === 'left' ? `${name} xonadan chiqdi.` : `${name} qayta ulanmadi.`)
    + (wasRacing ? ' Poyga to‘xtatildi.' : '');
  notice('lobby-notice', text);
  if (result) { // topshiriqni o'qib ulgursin: natija ekranida qoldiramiz
    result = null;
    freezeForfeit();
    $('btn-again').hidden = false;
    notice('result-notice', text);
    $('btn-again').disabled = false;
    $('btn-again').textContent = 'Xonaga qaytish';
    $('btn-again').classList.remove('waiting');
    $('result-hint').textContent = '';
    return;
  }
  endRace();
  show('lobby');
});
socket.on('replaced', () => goHome('Bu xona boshqa oynada ochildi.'));

// --- Tugmalar ---

$('home-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const invite = new URLSearchParams(location.search).get('xona');
  const typed = $('code').value;
  const action = e.submitter?.id;
  const error = checkProfile();
  if (error) return notice('home-notice', error);
  notice('home-notice', '');
  if (action === 'btn-solo') return startSolo();

  const joining = action !== 'btn-create';
  const code = action === 'btn-invite' ? invite : typed;
  if (joining && !/^\d{4}$/.test(code)) {
    $('code').classList.add('bad');
    return notice('home-notice', 'Xona kodi 4 ta raqamdan iborat.');
  }
  const buttons = $('home-form').querySelectorAll('.btn');
  buttons.forEach((b) => { b.disabled = true; });
  const answer = await request(joining ? 'room:join' : 'room:create', { ...profile, code });
  buttons.forEach((b) => { b.disabled = false; });
  if (answer.error) {
    if (action === 'btn-invite') setInvite('');
    return notice('home-notice', answer.error);
  }
  enterRoom(answer);
  const mine = room.players.find((p) => p.id === myId);
  if (mine.color !== profile.color) {
    notice('lobby-notice', `Sherigingiz ham shu rangni tanlagan. Sizning mashinangiz endi: ${colorName(mine.color)}.`);
  }
});

// Klaviaturadagi Enter: ismda klaviaturani yopadi, kodda xonaga kiradi.
for (const id of ['name', 'code']) {
  $(id).addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.target.blur();
    if (id === 'code') $('btn-join').click();
  });
}

$('btn-ready').onclick = () => {
  notice('lobby-notice', '');
  toggleReady();
};
$('btn-again').onclick = () => {
  if (solo) startSolo();
  else if (room?.phase === 'lobby') show('lobby');
  else toggleReady();
};
function toggleReady() {
  const me = room?.players.find((p) => p.id === myId);
  if (!me) return;
  if (!socket.connected) return;
  socket.emit('ready', !me.ready);
}

function leaveRoom() {
  if (!solo && socket.connected) socket.emit('room:leave');
  goHome();
}
document.querySelectorAll('[data-leave]').forEach((b) => { b.onclick = leaveRoom; });

let quitAsked = 0;
$('btn-quit').onclick = () => {
  if (solo || Date.now() - quitAsked < 2500) return leaveRoom();
  quitAsked = Date.now();
  hud.toast('Chiqish uchun yana bir marta bosing');
};

const inviteUrl = () => `${location.origin}${location.pathname}?xona=${room.code}`;
$('btn-share').onclick = async () => {
  if (!navigator.share) return copyInvite();
  try {
    await navigator.share({ title: 'Juftlik poygasi', text: 'Poygaga chiqamizmi? Yutqazgan topshiriq bajaradi!', url: inviteUrl() });
  } catch (err) {
    if (err.name !== 'AbortError') copyInvite();
  }
};
$('btn-copy').onclick = copyInvite;
async function copyInvite() {
  const url = inviteUrl();
  let ok = true;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // http manzilda (masalan, uy Wi-Fi'da) clipboard API ishlamaydi
    const area = document.createElement('textarea');
    area.value = url;
    document.body.append(area);
    area.select();
    ok = document.execCommand('copy');
    area.remove();
  }
  notice('lobby-notice', ok ? 'Havola nusxalandi. Uni sherigingizga yuboring!' : `Havola: ${url}`);
}

$('btn-mute').onclick = () => paintMute(toggleMute());
for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, unlockAudio);
document.addEventListener('click', (e) => { if (e.target.closest('.btn, .swatch')) sound.click(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && socket.connected) syncClock(3);
});

// --- Boshlash ---

lockPage();
initHome();
initForfeit();
paintMute(isMuted());
const inviteCode = new URLSearchParams(location.search).get('xona');
if (/^\d{4}$/.test(inviteCode ?? '')) {
  if (session.get()?.code !== inviteCode) session.set(null); // yangi taklif eski xonadan ustun
  setInvite(inviteCode);
}
requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__poyga = { get race() { return race; }, get room() { return room; } };
