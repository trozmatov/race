import { randomInt, randomUUID } from 'node:crypto';
import { CUP_WINS, freeColor, GAMES, MAX_SPEED, REACT_GAP, REACTIONS, RING_TEXT_MAX, THEMES, TRACK_LENGTH } from '../shared/constants.js';
import { Archery } from '../shared/archery.js';
import { Duel, MODES } from '../shared/duel.js';
import { cleanStats, duelTitles, pickTitles } from '../shared/titles.js';
import { Forfeit } from './forfeit.js';
import { Deck } from './tasks.js';

export const DEFAULT_TIMING = {
  countdown: 3500, // sanoqgacha qisqa tayyorgarlik bilan
  raceGrace: 15_000, // poygada uzilgan o'yinchini kutish
  idleGrace: 5 * 60_000, // xona/natija ekranida: havola yuborish uchun boshqa ilovaga o'tishadi
  finishWait: 30_000, // birinchi marraga yetgach, ikkinchisini kutish
  raceLimit: 150_000, // poyganing eng uzun davomiyligi
  duelTick: 30, // jang hakami shuncha ms da bir hisoblaydi
  duelLag: 100, // va shuncha ms orqadan: xabari yo'lda bo'lgan chap berish ham hisobga olinadi
  duelEnd: 1200, // oxirgi bo'yoq tekkanini ko'rib ulgurishsin
  giftEnd: 3400, // soat bilan yutilganda: rasmini tomosha qilishsin
};

/**
 * Bitta xona. Bosqichlar: lobby -> racing (sanoq ham shunda) -> result -> racing ...
 * Sanoq vaqti, g'olib va hisobni faqat server belgilaydi.
 */
export class Room {
  constructor(code, { timing, onEmpty }) {
    this.code = code;
    this.timing = timing;
    this.onEmpty = onEmpty;
    this.players = [];
    this.phase = 'lobby';
    this.game = GAMES[0].id;
    this.race = null; // { seed, theme, startAt, duel? }
    this.result = null;
    this.forfeit = null; // oxirgi poyganing sharti
    this.ring = null; // berilgan uzuk: { from, to, text, stage: closed | open | yes | no }
    this.staked = false; // hozirgi poyga "ikki karra yoki hech narsa"mi
    this.cupOver = false; // oxirgi poyga kubokni hal qildi
    this.theme = randomInt(THEMES.length);
    this.mapPick = null; // tanlangan xarita; null: navbat bilan
    this.turn = -1; // navbat: birinchisi Qasr
    this.map = 0; // hozirgi jang xaritasi
    this.deck = new Deck();
  }

  // --- O'yinchilar ---

  add(profile, socket) {
    // Ikki mashina bir xil rangda bo'lmaydi: birinchi kirganniki o'zida qoladi.
    const color = freeColor(profile.color, this.players[0]?.color);
    const player = {
      id: randomUUID().slice(0, 8), token: randomUUID(), ...profile, color, socket,
      ready: false, score: 0, cups: 0, ring: false, ringSent: false, stats: null, title: null, reactedAt: 0, state: null, finish: null, timer: null,
    };
    this.players.push(player);
    this.broadcastState();
    return player;
  }

  peerOf(player) {
    return this.players.find((p) => p !== player);
  }

  reconnect(player, socket) {
    clearTimeout(player.timer);
    player.timer = null;
    player.offlineUntil = null;
    const old = player.socket;
    player.socket = socket;
    if (old && old !== socket) old.emit('replaced');
    this.broadcastState();
  }

  disconnect(player) {
    player.socket = null;
    if (this.phase !== 'racing') player.ready = false;
    this.#waitFor(player);
    this.broadcastState();
  }

  #waitFor(player) {
    clearTimeout(player.timer);
    const ms = this.phase === 'racing' ? this.timing.raceGrace : this.timing.idleGrace;
    player.offlineUntil = Date.now() + ms;
    player.timer = setTimeout(() => this.remove(player, 'timeout'), ms).unref();
  }

  /** reason: 'left' (o'zi chiqdi) | 'timeout' (qayta ulanmadi) */
  remove(player, reason) {
    clearTimeout(player.timer);
    if (!this.players.includes(player)) return;
    const wasRacing = this.phase === 'racing';
    this.players = this.players.filter((p) => p !== player);
    this.#stopTimers();
    this.phase = 'lobby';
    this.race = this.result = this.forfeit = this.ring = null;
    this.staked = false;
    if (!this.players.length) return this.onEmpty(this);
    const [rest] = this.players;
    rest.ready = rest.ringSent = false; // taqqan uzugi esa o'zida qoladi
    rest.score = rest.cups = 0; // yangi raqib bilan hisob noldan
    this.cupOver = false;
    if (!rest.socket) this.#waitFor(rest);
    rest.socket?.emit('peer:left', { name: player.name, reason, wasRacing });
    this.broadcastState();
  }

  /** Mashinani poygalar orasida almashtirish mumkin. */
  setCar(player, car) {
    if (this.phase === 'racing') return;
    player.car = car;
    this.broadcastState();
  }

  /** O'yin turi. Almashsa, ikkalasi qaytadan tayyorligini bildiradi. */
  setGame(game) {
    if (this.phase === 'racing' || this.forfeit?.open || game === this.game) return;
    this.game = game;
    for (const p of this.players) p.ready = false;
    this.broadcastState();
  }

  /** Jang xaritasi: raqami yoki null (navbat bilan). Almashsa, ikkalasi qaytadan rozi bo'ladi. */
  setMap(map) {
    if (this.phase === 'racing' || this.forfeit?.open || map === this.mapPick) return;
    this.mapPick = map;
    for (const p of this.players) p.ready = false;
    this.broadcastState();
  }

  // --- Poyga ---

  setReady(player, ready) {
    if (this.phase === 'racing' || this.forfeit?.open || this.ringPending) return; // avval shart va uzuk
    player.ready = ready;
    if (this.players.length === 2 && this.players.every((p) => p.ready && p.socket)) this.#startRace();
    this.broadcastState();
  }

  /** Shart bosqichidagi tugmalar. */
  act(player, data) {
    if (this.phase !== 'result' || !this.forfeit) return;
    if (data?.do === 'accept' && (this.ringPending || !this.players.every((p) => p.socket))) return;
    const outcome = this.forfeit.act(player, data);
    if (outcome === 'race') this.#startRace(true);
    if (outcome) this.broadcastState();
  }

  get ringPending() {
    return this.ring?.stage === 'closed' || this.ring?.stage === 'open';
  }

  /** Uzuk: give (natija ekranida, har o'yindan keyin bir marta), take (bergan qaytarib oladi); open, yes, no: oluvchi. */
  giveRing(player, data) {
    if (this.phase !== 'result') return;
    const action = data?.do;
    if (action === 'give') {
      const peer = this.peerOf(player);
      if (this.ringPending || player.ringSent || !peer?.socket || peer.ring) return;
      const text = String(data.text ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
      this.ring = { from: player.id, to: peer.id, text: [...text].slice(0, RING_TEXT_MAX).join(''), stage: 'closed' };
      player.ringSent = true;
      for (const p of this.players) p.ready = false;
    } else if (!this.ringPending) return;
    else if (action === 'take' && player.id === this.ring.from) this.ring = null;
    else if (player.id !== this.ring.to) return;
    else if (action === 'open' && this.ring.stage === 'closed') this.ring.stage = 'open';
    else if ((action === 'yes' || action === 'no') && this.ring.stage === 'open') {
      this.ring.stage = action;
      player.ring = action === 'yes';
    } else return;
    this.broadcastState();
  }

  #startRace(staked = false) {
    this.staked = staked;
    if (!staked) this.forfeit = null;
    const seed = randomInt(2 ** 31);
    this.phase = 'racing';
    this.result = this.ring = null;
    this.theme = (this.theme + 1) % THEMES.length;
    this.race = { seed, theme: this.theme, startAt: Date.now() + this.timing.countdown };
    for (const p of this.players) {
      p.ready = p.ringSent = false;
      p.state = p.finish = p.stats = null;
      if (this.cupOver) p.score = 0;
    }
    this.cupOver = false;
    if (MODES[this.game] || this.game === 'kamon') this.#startDuel();
    // Faqat ikkala holat ham tozalangach yuboramiz: aks holda eski masofa ketib qoladi.
    for (const p of this.players) p.socket.emit('race:start', this.raceInfo(p));
    if (!this.race.duel) this.limitTimer = setTimeout(() => this.#endRace(), this.timing.countdown + this.timing.raceLimit).unref();
  }

  raceInfo(player) {
    const peer = this.peerOf(player);
    const { duel } = this.race;
    return {
      game: this.game, side: this.players.indexOf(player), map: this.map,
      duel: duel && this.#elapsed > 0 ? duel.snapshot() : null,
      staked: this.staked, theme: this.race.theme, seed: this.race.seed, startAt: this.race.startAt, serverNow: Date.now(),
      you: player.state, finished: player.finish, peer: peer?.state ?? null,
    };
  }

  #startDuel() {
    const Referee = this.game === 'kamon' ? Archery : Duel;
    if (Referee === Duel) this.map = (this.game === 'boyoq' ? this.mapPick : null) ?? ++this.turn;
    const duel = new Referee(this.race.seed, {
      mode: this.game, map: this.map,
      lag: this.timing.duelLag / 1000,
      onEvent: (e) => {
        this.emit('duel:event', e);
        if (e.type === 'end') this.finishTimer = setTimeout(() => this.#endRace(), e.by === 'gift' ? this.timing.giftEnd : this.timing.duelEnd).unref();
      },
    });
    this.race.duel = duel;
    this.duelTimer = setInterval(() => duel.advance(this.#elapsed), this.timing.duelTick).unref();
  }

  duelMove(player, s) {
    const duel = this.phase === 'racing' && this.race.duel;
    if (!duel || !s || this.#elapsed < 0) return;
    if (duel.report(this.players.indexOf(player), s, this.#elapsed)) {
      this.peerOf(player)?.socket?.volatile.emit('duel:peer', { t: s.t, x: s.x, y: s.y, a: Number.isFinite(s.a) ? s.a : undefined });
    }
  }

  duelFire(player, s) {
    const duel = this.phase === 'racing' && this.race.duel;
    if (duel && s && this.#elapsed > 0) duel.fire(this.players.indexOf(player), s, this.#elapsed);
  }

  get #elapsed() {
    return (Date.now() - this.race.startAt) / 1000;
  }

  /** Sekundiga 15 marta keladigan holat: tekshirib, sherigiga uzatamiz. */
  updateState(player, s) {
    if (this.phase !== 'racing' || this.race.duel) return;
    if (![s?.t, s?.d, s?.l, s?.v, s?.n, s?.f].every(Number.isFinite)) return;
    if (s.t < 0 || s.t > this.#elapsed + 1.5) return;
    if (player.state && (s.t <= player.state.t || s.d < player.state.d - 1)) return;
    if (s.d < 0 || s.d > this.#maxDistance(player, s.t) + 5) return; // imkonsiz tezlik
    player.state = {
      t: s.t, d: s.d, l: clamp(s.l, 0, 2), v: clamp(s.v, 0, MAX_SPEED), n: clamp(s.n, 0, 1), f: s.f,
      z: clamp(Number(s.z) || 0, 0, 10), r: clamp(Number(s.r) || 0, -20, 20), h: s.h ? 1 : 0,
    };
    this.peerOf(player)?.socket?.volatile.emit('peer:state', player.state);
  }

  /** Po'choq: egasining yonida bo'lsa, raqibga uzatiladi. */
  dropPeel(player, p) {
    if (this.phase !== 'racing' || this.race.duel || !player.state || ![p?.id, p?.d, p?.l].every(Number.isFinite)) return;
    if (p.d > player.state.d + 60 || p.d < player.state.d - 60) return;
    this.race.peels ??= new Map();
    const mine = this.race.peels.get(player.id) ?? { n: 0, at: 0 }, now = Date.now();
    if (mine.n >= 20 || now - mine.at < 500) return;
    this.race.peels.set(player.id, { n: mine.n + 1, at: now });
    this.peerOf(player)?.socket?.emit('peer:peel', { id: p.id, d: p.d, l: clamp(p.l, 0, 2) });
  }

  /** Raqibning po'chog'iga tegdi: egasida ham yo'qolsin. */
  hitPeel(player, id) {
    if (this.phase === 'racing' && !this.race.duel && Number.isInteger(id)) this.peerOf(player)?.socket?.emit('peer:slip', id);
  }

  #maxDistance({ state }, t) {
    return (state?.d ?? 0) + (t - (state?.t ?? 0)) * MAX_SPEED;
  }

  /** Reaksiya: index REACTIONS bo'yicha. */
  react(player, index) {
    if (this.phase !== 'racing' || !Number.isInteger(index) || !REACTIONS[index]) return;
    if (Date.now() - player.reactedAt < REACT_GAP - 100) return;
    player.reactedAt = Date.now();
    this.peerOf(player)?.socket?.emit('peer:react', index);
  }

  finish(player, data) {
    const ms = data?.ms;
    if (this.phase !== 'racing' || this.race.duel || player.finish !== null || !Number.isFinite(ms)) return;
    const { d, t } = player.state ?? { d: 0, t: 0 };
    // Oxirgi ma'lum holatdan eng katta tezlikda ham bundan oldin yetib bo'lmaydi.
    const earliest = (t + (TRACK_LENGTH - Math.min(d, TRACK_LENGTH)) / MAX_SPEED) * 1000;
    const now = this.#elapsed * 1000;
    if (now < earliest - 1500) return;
    player.stats = cleanStats(data.stats);
    player.finish = Math.round(d < TRACK_LENGTH ? Math.max(ms, earliest) : ms);
    player.finish = Math.max(Math.min(player.finish, now + 1500), (TRACK_LENGTH / MAX_SPEED) * 1000);

    if (this.players.every((p) => p.finish !== null)) return this.#endRace();
    this.peerOf(player)?.socket?.emit('peer:finish', { ms: player.finish });
    this.finishTimer = setTimeout(() => this.#endRace(), this.timing.finishWait).unref();
  }

  #endRace() {
    this.#stopTimers();
    const [a, b] = this.players;
    const { duel } = this.race;
    const time = (p) => p.finish ?? Infinity;
    let winner = null;
    if (duel) winner = this.players[duel.winner] ?? null;
    else if (time(a) !== time(b)) winner = time(a) < time(b) ? a : b;
    if (winner) winner.score++;
    this.cupOver = winner?.score >= CUP_WINS;
    if (this.cupOver) winner.cups++;
    const titles = duel ? duelTitles(duel.players, duel.winner, [a.title, b.title], this.game) : pickTitles(this.players.map((p) => ({ stats: p.stats, won: p === winner, last: p.title })));
    this.players.forEach((p, i) => { p.title = titles[i].name; });
    this.#settle(winner, duel);
    this.phase = 'result';
    this.race = null;
    this.result = {
      winnerId: winner?.id ?? null, cup: this.cupOver, game: this.game,
      hits: duel && Object.fromEntries(this.players.map((p, i) => [p.id, duel.players[i].hits])),
      gift: duel?.by === 'gift', // g'olib soatni olib yutgan
      titles: Object.fromEntries(this.players.map((p, i) => [p.id, titles[i]])),
      times: Object.fromEntries(this.players.map((p) => [p.id, p.finish])),
    };
    for (const p of this.players) if (!p.socket) this.#waitFor(p);
    this.broadcastState();
    this.emit('race:result', this.result);
  }

  /** Kim qanday shart bajaradi. */
  #settle(winner, duel) {
    const stake = this.staked ? this.forfeit : null;
    this.staked = false;
    if (!winner) return stake?.resume();
    const voided = stake?.loser === winner;
    if (voided && !this.cupOver) return stake.cancel();
    const loser = this.peerOf(winner);
    // Jangda bir ochko farq "zo'rg'a yutdi" hisoblanadi
    const close = duel && Math.abs(duel.players[0].hits - duel.players[1].hits) <= 1;
    const gapMs = duel ? (close ? 0 : null) : loser.finish === null ? null : loser.finish - winner.finish;
    this.forfeit = new Forfeit({ winner, loser, gapMs, deck: this.deck, stake: voided ? null : stake, cup: this.cupOver, voided });
  }

  #stopTimers() {
    clearInterval(this.duelTimer);
    clearTimeout(this.limitTimer);
    clearTimeout(this.finishTimer);
  }

  // --- Xabarlar ---

  emit(event, data) {
    for (const p of this.players) p.socket?.emit(event, data);
  }

  publicState() {
    return {
      code: this.code, phase: this.phase, game: this.game, map: this.mapPick,
      forfeit: this.phase === 'result' ? this.forfeit?.view() ?? null : null,
      ring: this.ring,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, car: p.car, ready: p.ready, score: p.score, cups: p.cups, ring: p.ring, ringSent: p.ringSent,
        connected: Boolean(p.socket),
        waitMs: p.socket ? 0 : Math.max(0, (p.offlineUntil ?? 0) - Date.now()),
      })),
    };
  }

  broadcastState() {
    this.emit('room:state', this.publicState());
  }
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
