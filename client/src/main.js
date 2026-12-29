import '@fontsource/russo-one/latin.css';
import './style.css';
import { CARS } from '../../shared/cars.js';
import { COUNTDOWN_MS, PHOTO_FINISH_MS, THEMES } from '../../shared/constants.js';
import { duelTitles, pickTitles } from '../../shared/titles.js';
import { isMuted, sound, toggleMute, unlockAudio } from './audio.js';
import { ArcherGame } from './archergame.js';
import { paintVars, QUALITY, quality } from './grafika.js';
import { ArcherBackdrop, warmUp } from './archerview.js';
import { warmDuel } from './duelview.js';
import { DuelGame } from './duelgame.js';
import { freezeForfeit, initForfeit } from './forfeit.js';
import { canVibrate, isVibrating, toggleVibration } from './haptics.js';
import { canTilt, enableTilt, isTilt, tiltLive, toggleTilt } from './tilt.js';
import { hud } from './hud.js';
import { lockPage } from './input.js';
import { request, serverNow, session, socket, syncClock } from './net.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { closeRing, initRing, paintRing } from './ring.js';
import { Replay } from './replay.js';
import { resultImage, shareImage } from './share.js';
import {
  $, checkProfile, colorName, hexOf, initGames, initHome, initMaps, initPickers, initQuality, notice, paintGames, paintLobby, paintMaps, paintMute, paintResult, paintSoloResult, paintTilt, paintVibration,
  paintPicker, picture, profile, setInvite, show,
} from './ui.js';

const renderer = new Renderer($('game'));
let race = null; // hozirgi Race
let replay = null; // foto-finish
let room = null; // serverdan kelgan xona holati
let result = null;
let myId = null;
let unsentFinish = null; // server tasdiqlamagan marra vaqti
let solo = false;
const backdrop = new ArcherBackdrop(renderer); // kamon natijasi ortidagi manzara
paintVars(document.body);
initQuality(quality, QUALITY);
let soloGame = 'poyga';

// --- Chizish sikli: poyga bo'lmasa, menyu ortida yo'l sekin yuradi ---
let last = performance.now();
let idleD = 300;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (replay) replay.frame(dt);
  else if (race) race.frame(dt);
  else if (document.body.dataset.game === 'kamon' && document.body.dataset.screen === 'result') backdrop.draw(dt, now / 1000);
  else {
    if (!renderer.effects.calm) idleD += dt * 9;
    renderer.draw({ d: idleD, now: now / 1000, dt });
  }
  requestAnimationFrame(loop);
}

// --- Poyga ---

function toRacer(p) {
  return { name: p.name, color: hexOf(p.color), model: p.car, ring: Boolean(p.ring) };
}

function endRace() {
  race?.destroy();
  race = replay = null;
}

/** Farq juda kichik bo'lsa, avval foto-finish, keyin natija. times: [meniki, sherikniki] */
function finale(times, reveal) {
  const last = race;
  const close = last && times.every((t) => t !== null) && Math.abs(times[0] - times[1]) <= PHOTO_FINISH_MS;
  if (!close || document.hidden) {
    endRace();
    return reveal();
  }
  const [mine, theirs] = last.finishLanes();
  endRace();
  replay = new Replay({
    renderer, track: last.track, theme: last.theme, onEnd: () => {
      replay = null;
      reveal();
    },
    cars: [{ ...last.me, name: 'Siz', lanePos: mine, ms: times[0] }, { ...last.peer, lanePos: theirs, ms: times[1] }],
  });
  show('replay');
}

/** Kompyuter raqib: mahorati sizning oxirgi natijangizga moslashadi. */
let botSkill = 0.55;
let soloMap = -1; // navbat: birinchisi Qasr
let soloPick = null; // tanlangan xarita; null: navbat bilan
let soloTheme = Math.floor(Math.random() * THEMES.length);
let soloTitles = [];
let duelSkill = 0.2;
const adapt = (skill, won) => Math.max(0.05, Math.min(1, skill + (won ? 0.12 : -0.08)));

function startSolo() {
  solo = true;
  endRace();
  const rival = {
    id: 'bot', name: 'Robot', color: profile.color === 'yashil' ? 'olov' : 'yashil',
    car: CARS[Math.floor(Math.random() * CARS.length)].id,
  };
  document.body.dataset.game = soloGame;
  if (soloGame !== 'poyga') return soloDuel(rival);
  startTilt();
  show('race');
  race = new Race({
    renderer, hud, seed: Math.floor(Math.random() * 2 ** 31), startAt: Date.now() + COUNTDOWN_MS,
    theme: THEMES[soloTheme = (soloTheme + 1) % THEMES.length],
    clock: () => Date.now(), me: toRacer(profile), peer: toRacer(rival), bot: botSkill,
    onFinish: (ms, stats) => {
      const current = race;
      setTimeout(() => {
        if (race !== current) return;
        const botMs = current.botTime();
        const won = ms <= botMs;
        botSkill = Math.max(0.3, adapt(botSkill, won));
        const titles = pickTitles([
          { stats, won, last: soloTitles[0]?.name }, { stats: current.botStats(), won: !won, last: soloTitles[1]?.name },
        ]);
        soloTitles = titles;
        finale([ms, botMs], () => {
          paintSoloResult({
            me: profile, bot: rival, mine: { ms }, theirs: { ms: botMs }, won, titles, game: soloGame,
            hint: won ? 'Keyingi safar Robot kuchliroq haydaydi.' : 'Burilishda yashil strelkalar tomonda yuring!',
          });
          celebrate(won);
        });
      }, 1500);
    },
  });
}

function celebrate(won) {
  show('result');
  renderer.effects.clear();
  if (won) {
    renderer.effects.confetti(renderer.w, renderer.h);
    sound.win();
  } else if (won === false) sound.lose();
}

function soloDuel(rival) {
  show('duel');
  const archer = soloGame === 'kamon', Game = archer ? ArcherGame : DuelGame;
  const game = race = new Game({
    renderer, hud, mode: soloGame, map: archer ? 0 : (soloGame === 'boyoq' ? soloPick : null) ?? ++soloMap, seed: Math.floor(Math.random() * 2 ** 31), side: 0, startAt: Date.now() + COUNTDOWN_MS,
    clock: () => Date.now(), me: toRacer(profile), peer: toRacer(rival), bot: duelSkill,
    onEnd: (winner) => setTimeout(() => {
      if (race !== game) return;
      const won = winner === null ? null : winner === 0;
      const { players } = game.host;
      soloTitles = duelTitles(players, winner, soloTitles.map((t) => t.name), soloGame);
      if (won !== null) duelSkill = adapt(duelSkill, won);
      endRace();
      paintSoloResult({
        me: profile, bot: rival, mine: { hits: players[0].hits }, theirs: { hits: players[1].hits }, won, titles: soloTitles,
        game: soloGame, gift: game.host.by === 'gift',
        hint: won ? 'Keyingi safar Robot aniqroq otadi.' : archer ? 'Halqa to‘lsin, shamolga qarang va Robot turganda oting!' : game.host.by ? 'Soat raqibdami? U mini-xaritada ko‘rinadi: quvib yetib, 3 jonini tugating.' : 'Shar kelayotganda yo‘nalishni o‘zgartiring!',
      });
      celebrate(won);
    }, game.host.by === 'gift' ? 3400 : 1200),
  });
}

function startDuel(info, me, peer) {
  show('duel');
  race = new (info.game === 'kamon' ? ArcherGame : DuelGame)({
    renderer, hud, mode: info.game, map: info.map, seed: info.seed, side: info.side, startAt: info.startAt, clock: serverNow, resume: info.duel,
    me: toRacer(me), peer: toRacer(peer),
    onMove: (s) => { if (socket.connected) socket.volatile.emit('duel:move', s); },
    onFire: (s) => { if (socket.connected) socket.emit('duel:fire', s); },
    onReact: (i) => socket.volatile.emit('react', i),
  });
  if (info.staked && !info.duel) hud.toast('Ikki karra yoki hech narsa!');
  paintBanner();
}

function startOnline(info) {
  solo = false;
  endRace();
  closeRing();
  result = null;
  unsentFinish = null;
  const me = room.players.find((p) => p.id === myId);
  const peer = room.players.find((p) => p.id !== myId);
  if (!me || !peer) return;
  document.body.dataset.game = info.game;
  if (info.game !== 'poyga') return startDuel(info, me, peer);
  show('race');
  race = new Race({
    renderer, hud, seed: info.seed, theme: THEMES[info.theme], startAt: info.startAt, clock: serverNow,
    me: toRacer(me), peer: toRacer(peer), resume: info.you, side: info.side,
    onState: (s) => { if (socket.connected) socket.volatile.emit('state', s); },
    onReact: (i) => socket.volatile.emit('react', i),
    onPeel: (p) => socket.emit('race:peel', p), onSlip: (id) => socket.emit('race:slip', id),
    onFinish: (ms, stats) => {
      unsentFinish = { ms, stats };
      sendFinish();
      paintBanner();
    },
  });
  startTilt();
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
  hud.banner(race.car && race.car.finishTime !== null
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
    const warm = { kamon: warmUp, duel: warmDuel }[state.game]; // sahna oldindan tayyor tursin
    if (warm) setTimeout(warm, 250);
  } else if (state.phase === 'result' && result) {
    paintResult(state, result, myId);
    paintRing(state, myId);
  }
  paintBanner();
}

function goHome(message = '', code = '') {
  endRace();
  closeRing();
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
    if (race?.car && !solo && race.seed === answer.race.seed) sendFinish();
    else startOnline(answer.race);
    paintBanner();
  } else if (answer.result) {
    showResult(answer.result, false);
  }
}

function showResult(data, loud = true) {
  const peer = room.players.find((p) => p.id !== myId);
  if (loud && peer) finale([data.times[myId], data.times[peer.id]], () => revealResult(data, true));
  else {
    endRace();
    revealResult(data, false);
  }
}

function revealResult(data, loud) {
  if (!room) return;
  result = data;
  paintBanner();
  paintResult(room, result, myId);
  if (loud) celebrate(data.winnerId ? data.winnerId === myId : null);
  else show('result');
  paintRing(room, myId);
}

socket.on('connect', async () => {
  await rejoin();
  syncClock();
});
socket.on('disconnect', () => paintBanner());
socket.on('room:state', (state) => { if (state.players.some((p) => p.id === myId)) applyState(state); }); // eski xonadan kechikkan xabar o'tmasin
socket.on('race:start', (info) => startOnline(info));
socket.on('race:result', (data) => showResult(data));
socket.on('peer:state', (s) => race?.motion?.push(s));
socket.on('peer:peel', (p) => race?.car?.peels?.push(p));
socket.on('peer:slip', (id) => race?.peerSlipped?.(id));
socket.on('duel:peer', (s) => race?.peerMove?.(s));
socket.on('duel:event', (e) => race?.onEvent?.(e));
socket.on('peer:react', (i) => race?.showReaction('peer', i));
socket.on('peer:finish', () => { if (race?.car?.finishTime === null) hud.toast(`${race.peer.name} marraga yetdi!`); });
socket.on('peer:left', ({ name, reason, wasRacing }) => {
  const text = (reason === 'left' ? `${name} xonadan chiqdi.` : `${name} qayta ulanmadi.`)
    + (wasRacing ? ' O‘yin to‘xtatildi.' : '');
  notice('lobby-notice', text);
  closeRing();
  $('btn-ring').hidden = true;
  replay?.finish(); // natija ochilib ulgursin
  $('result-car').hidden = $('result-maps').hidden = $('result-games').hidden = true;
  if (result) { // shartni o'qib ulgursin: natija ekranida qoldiramiz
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
  const alone = { 'btn-solo': 'poyga', 'btn-solo-duel': 'boyoq', 'btn-solo-archer': 'kamon' }[action];
  if (alone) {
    soloGame = alone;
    if (soloGame === 'poyga') await enableTilt(); // sanoq ruxsat oynasi ortida o'tib ketmasin
    if (soloGame !== 'boyoq') return startSolo();
    paintMaps(soloPick);
    return show('maps');
  }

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
  if (room?.game === 'poyga') startTilt();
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
document.querySelectorAll('[data-quit]').forEach((b) => {
  b.onclick = () => {
    if (solo || Date.now() - quitAsked < 2500) return leaveRoom();
    quitAsked = Date.now();
    hud.toast('Chiqish uchun yana bir marta bosing');
  };
});

$('screen-replay').onclick = () => replay?.finish();

$('btn-picture').onclick = async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  const label = button.textContent;
  const outcome = await shareImage(await resultImage(picture)).catch(() => 'failed');
  button.textContent = { saved: 'Rasm saqlandi', failed: 'Rasm chiqmadi' }[outcome] ?? label;
  setTimeout(() => {
    button.textContent = 'Rasmini ulashish';
    button.disabled = false;
  }, 1500);
};

const inviteUrl = () => `${location.origin}${location.pathname}?xona=${room.code}`;
$('btn-share').onclick = async () => {
  if (!navigator.share) return copyInvite();
  try {
    await navigator.share({ title: 'Gazni bos!', text: 'Poygaga chiqamizmi? Yutqazgan shart bajaradi!', url: inviteUrl() });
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

$('btn-vibro').onclick = () => paintVibration(toggleVibration());
$('btn-tilt').onclick = () => {
  paintTilt(toggleTilt());
  startTilt();
};
/** Giroskopni yoqish: faqat tugma bosilganda (iPhone ruxsat so'raydi). Bo'lmasa, sababini aytadi. */
let tiltTold = false;
async function startTilt() {
  const got = await enableTilt();
  if (got === 'off') return;
  await new Promise((done) => { setTimeout(done, got === 'ok' && !race ? 0 : 600); }); // datchik uyg'onsin
  if (tiltTold || !race || tiltLive()) return;
  tiltTold = true;
  hud.toast({ http: 'Giroskop bu manzilda ishlamaydi: https kerak', denied: 'Datchikka ruxsat yo‘q: ◀ ▶' }[got] ?? 'Datchik topilmadi: ◀ ▶ bilan buring');
}
for (const id of ['pad', 'game']) $(id).addEventListener('click', () => { if (race?.car) startTilt(); }); // sahifa yangilangandan keyin
$('btn-mute').onclick = () => paintMute(toggleMute());
for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, unlockAudio);
document.addEventListener('click', (e) => { if (e.target.closest('.btn, .swatch, .picker button, .games button, .maps button')) sound.click(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && socket.connected) syncClock(3);
});

// --- Boshlash ---

lockPage();
initHome();
initPickers((id) => {
  if (room && !solo) socket.emit('car', id);
  else paintPicker($('result-car'), id, hexOf(profile.color));
});
initForfeit();
initRing();
initGames((id) => {
  if (room && !solo) return socket.emit('game', id);
  soloGame = id;
  paintGames(id);
  $('result-car').hidden = id !== 'poyga';
  $('result-maps').hidden = id !== 'boyoq';
});
initMaps((map, box) => {
  if (room && !solo) return socket.emit('map', map);
  soloPick = map;
  paintMaps(map);
  if (box === 'solo-maps') startSolo(); // robot bilan: tanlash bilan boshlanadi
});
$('btn-maps-back').onclick = () => show('home');
paintMute(isMuted());
paintVibration(isVibrating());
$('btn-vibro').hidden = !canVibrate;
$('btn-tilt').hidden = !canTilt;
paintTilt(isTilt());
const inviteCode = new URLSearchParams(location.search).get('xona');
if (/^\d{4}$/.test(inviteCode ?? '')) {
  if (session.get()?.code !== inviteCode) session.set(null); // yangi taklif eski xonadan ustun
  setInvite(inviteCode);
}
requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__poyga = { get race() { return race; }, get room() { return room; } };
