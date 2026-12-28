import { REACT_GAP, REACTIONS } from '../../shared/constants.js';
import {
  AMMO, aim, aimCone, BALL, ballAt, BODY, BONUS_FIRST, buildArena, Duel, firstBlock, flyBall, GIFT_AT, GIFT_TIME, Magazine, move, spread, TRIPLE_SHOTS,
} from '../../shared/duel.js';
import { DuelBot } from '../../shared/duelbot.js';
import { Paths } from '../../shared/path.js';
import { sound } from './audio.js';
import { DuelView } from './duelview.js';
import { buzz } from './haptics.js';
import { listenDuel } from './input.js';

const $ = (id) => document.getElementById(id);
const SEND_HZ = 30;
const TURN = 0.0095; // radian / piksel
const AUTO_TURN = 2.8; // radian/s: ko'z raqibga o'zi buriladigan eng katta tezlik
const AUTO_WAIT = 0.7; // soniya: o'zi qaragandan keyin avtomatik burilish shuncha kutadi
const LOST_WAIT = 1; // soniya: raqib devor ortiga o'tsa, shuncha vaqt hali o'sha tomonga qaraydi
const ROUTE_GAP = 0.3; // soniya: raqibga yo'l shuncha vaqtda qayta topiladi
const KEY_TURN = 2.4; // radian/s, klaviaturada
const SPOT_TIME = 1.6; // soniya: otgan raqib mini-xaritada shuncha ko'rinib turadi
const PEER_DELAY = 0.1; // sherik harakatini silliqlash zaxirasi

/**
 * Bitta "Bo'yoq jangi": birinchi shaxs ko'rinishida. O'z o'yinchimizni darhol yurgizadi, tegish va hisobni hakamdan (Duel) oladi:
 * onlaynda hakam serverda, robot bilan o'ynaganda shu yerda (host).
 */
export class DuelGame {
  /** o: { renderer, hud, mode, map, seed, side, startAt, clock, me, peer, bot, resume, onMove, onFire, onReact, onEnd } */
  constructor(o) {
    Object.assign(this, o);
    this.arena = buildArena(o.seed, o.mode, o.map);
    this.pos = { ...this.arena.spawn[o.side] };
    this.yaw = o.side ? Math.PI : 0; // 0: maydon tepasiga qaraydi
    this.sees = this.locked = false;
    this.theirs = { ...this.arena.spawn[1 - o.side], vx: 0, vy: 0 };
    this.known = !this.arena.big; // raqib mini-xaritada chiqadimi: ko'rinib turibdi yoki hozirgina otdi
    this.shotAt = this.sawAt = -9;
    this.shield = [false, false];
    this.triple = [0, 0];
    this.life = [this.arena.lives, this.arena.lives];
    this.bonus = this.arena.bonus ? { kind: null, at: BONUS_FIRST } : null;
    this.gift = this.arena.gift ? { ...this.arena.gift, at: GIFT_AT, holder: null, since: 0, held: [0, 0] } : null;
    this.path = [];
    this.magazine = new Magazine();
    this.balls = [];
    this.hits = [0, 0];
    this.safe = [0, 0];
    this.over = false;
    this.input = { x: 0, y: 0, turn: 0, fire: false, looking: false };
    this.lookedAt = this.seenAt = this.routeAt = -9;
    this.paths = this.arena.big && new Paths(this.arena);
    this.way = null; // raqibga olib boradigan yo'ldagi eng yaqin joy
    this.shots = 0;
    this.reactions = {};
    this.reactedAt = 0;
    this.lastCount = null;
    if (o.bot) {
      this.host = new Duel(o.seed, { mode: o.mode, map: o.map, onEvent: (e) => this.onEvent(e) });
      this.bonus = this.host.bonus;
      this.robot = new DuelBot(this.host, 1 - o.side, o.bot);
    }
    if (o.resume) this.#resume(o.resume);

    this.renderer.effects.clear();
    this.view = new DuelView(this.renderer, this);
    this.hud.start(this.me, null);
    this.#paintHud();
    if (this.arena.name && this.time < 0) this.hud.toast(`Xarita: ${this.arena.name}`);
    if (!this.view.ok) this.hud.banner('Brauzeringiz 3D ni ko‘rsata olmaydi, yangilab ko‘ring.');
    this.stopInput = listenDuel(this.renderer.canvas, this.input, {
      onLook: (dx) => this.turn(dx * TURN), onReact: (i) => this.react(i), onFire: () => { if (!this.over && this.time > 0 && this.magazine.count(this.time) < 1) sound.empty(); },
    });
    this.timer = setInterval(() => this.#send(), 1000 / SEND_HZ);
  }

  destroy() {
    clearInterval(this.timer);
    this.stopInput();
  }

  get blocks() {
    return this.arena.blocks;
  }

  get time() {
    return (this.clock() - this.startAt) / 1000;
  }

  #resume({ hits, at, blocks, safe, ammo, shield, triple, bonus, gift, life }) {
    Object.assign(this, { shield, triple, bonus, gift, life });
    this.hits = hits;
    this.safe = safe;
    this.pos = { x: at[this.side].x, y: at[this.side].y };
    this.path = [at[1 - this.side]];
    this.yaw = this.#bearing(this.arena.big ? this.arena.bonus : this.path[0]);
    Object.assign(this.magazine, ammo[this.side]);
    for (const [id, hp] of blocks) this.blocks[id].hp = hp;
  }

  #send() {
    if (this.time > 0 && !this.over) this.onMove?.({ t: round(this.time), x: round(this.pos.x), y: round(this.pos.y), a: round(this.yaw) });
  }

  // --- Nishon ---

  turn(angle) {
    if (!this.over) this.yaw += angle;
  }

  /** Ko'z qayerga burilsin: raqib ko'rinmasa, unga (soat chiqqan bo'lsa, soatga) olib boradigan eshik yoki yo'lakka. */
  #interest(t) {
    if (!this.paths || t - this.seenAt < LOST_WAIT) return this.theirs;
    const goal = this.gift && this.gift.holder === null && t > this.gift.at - 3 ? this.gift : this.theirs; // soat chiqqan bo'lsa, yo'l unga
    if (t - this.routeAt > ROUTE_GAP) {
      this.routeAt = t;
      this.way = this.paths.ahead(this.pos, goal);
    }
    const { way, pos } = this;
    return way && Math.hypot(way.x - pos.x, way.y - pos.y) > 4 ? way : this.theirs;
  }

  /** Ko'z raqib tomonga o'zi buriladi; o'yinchi o'zi qarayotgan bo'lsa, aralashmaydi. */
  #follow(t, dt) {
    if (this.input.looking || this.input.turn) this.lookedAt = t;
    if (t - this.lookedAt < AUTO_WAIT) return;
    const at = this.#bearing(this.#interest(t));
    const off = Math.atan2(Math.sin(at - this.yaw), Math.cos(at - this.yaw));
    const step = Math.min(AUTO_TURN, Math.abs(off) * 7) * dt;
    this.turn(Math.sign(off) * Math.min(Math.abs(off), step));
  }

  #bearing({ x, y }) {
    return Math.atan2(x - this.pos.x, this.pos.y - y);
  }

  /** Raqib nishondami. Nishonda bo'lsa, u yursa ko'z ham unga biroz ergashadi. */
  #sight(t) {
    const { pos, theirs } = this;
    const at = this.#bearing(theirs);
    const off = Math.atan2(Math.sin(at - this.yaw), Math.cos(at - this.yaw));
    const was = this.locked && this.lastBearing;
    this.sees = !firstBlock(pos, theirs, this.blocks);
    if (this.sees) this.seenAt = t;
    const dist = Math.hypot(theirs.x - pos.x, theirs.y - pos.y);
    this.locked = this.sees && dist < (this.arena.range ?? Infinity) && Math.abs(off) < aimCone(dist);
    if (this.arena.big) {
      const heard = t - this.shotAt < SPOT_TIME;
      if (this.sees && (Math.abs(off) < 1.1 || dist < 22 || heard)) this.sawAt = t;
      this.known = heard || this.gift?.holder === 1 - this.side || t - this.sawAt < 0.4;
    }
    if (this.locked && was !== false) this.yaw += Math.atan2(Math.sin(at - was), Math.cos(at - was)) * 0.55;
    this.lastBearing = at;
  }

  // --- Sherik ---

  peerMove(s) {
    if (this.path.length && s.t <= this.path.at(-1).t) return;
    this.path.push(s);
    if (this.path.length > 30) this.path.shift();
  }

  #trackPeer(t, dt) {
    const at = (time) => {
      const { path } = this;
      let i = path.length - 1;
      while (i > 0 && path[i].t > time) i--;
      const a = path[i], b = path[i + 1];
      if (!a) return this.arena.spawn[1 - this.side];
      if (!b || time <= a.t) return a;
      const k = (time - a.t) / (b.t - a.t);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    };
    const now = at(t - PEER_DELAY), was = at(t - PEER_DELAY - 0.12);
    const vx = (now.x - was.x) / 0.12, vy = (now.y - was.y) / 0.12;
    const k = Math.min(1, dt * 18);
    const { theirs } = this;
    theirs.x += (now.x + vx * PEER_DELAY - theirs.x) * k;
    theirs.y += (now.y + vy * PEER_DELAY - theirs.y) * k;
    theirs.vx = vx;
    theirs.vy = vy;
    theirs.a = this.path.at(-1)?.a;
  }

  // --- Reaksiyalar ---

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
  #paintReactions() {
    for (const who of ['me', 'peer']) {
      const r = this.reactions[who];
      const text = r && r.until > performance.now() ? r.symbol : '';
      const el = $(`duel-${who}-react`);
      if (el.textContent !== text) el.textContent = text;
    }
  }

  // --- Hakam xabarlari ---

  onEvent(e) {
    if (e.type === 'shot') {
      this.triple[e.side] = e.triple;
      const mine = e.side === this.side && this.balls.find((b) => b.n === e.n && b.k === e.k && b.side === e.side);
      if (mine) mine.id = e.id;
      else if (e.side !== this.side || e.k) this.balls.push({ ...e, at: e.t }); // e.k: bonus bizga hozirgina yetgan
      if (e.side !== this.side && !e.k) {
        this.shotAt = this.time;
        sound.shoot(0.5);
      }
    } else if (e.type === 'bonus') {
      const mine = e.side === this.side;
      this.bonus = e.next;
      if (e.kind === 'shield') this.shield[e.side] = true;
      else this.triple[e.side] = TRIPLE_SHOTS;
      const { x, y } = this.arena.bonus;
      this.view.burst(x, y, ['#ffe14a', '#ffffff'], 26);
      const what = e.kind === 'shield' ? 'Qalqon' : 'Uch tomonga otish';
      this.hud.toast(mine ? `${what} sizda!` : `${what} raqibda!`);
      if (mine) sound.pickup();
      else sound.weak();
      if (mine) buzz('shift');
    } else if (e.type === 'gift') {
      const was = this.gift.holder;
      const { holder, since, held, x, y } = e, mine = holder === this.side;
      Object.assign(this.gift, { holder, since, held, x, y });
      if (holder === null) {
        this.dropped = was === this.side;
        if (!this.dropped) this.hud.toast('Soat tushib qoldi, tez oling!');
        return sound.weak();
      }
      if (mine) {
        this.hud.prize('Soat sizda!', `Qoching! ${Math.ceil(GIFT_TIME - held[holder])} soniya saqlang`);
        sound.pickup();
      } else {
        this.hud.toast(`${this.peer.name} soatni oldi! Quvib yeting!`);
        sound.weak();
      }
      this.view.burst(x, y, ['#ffe14a', '#ffffff', '#bfe3ff'], 26);
      buzz(mine ? 'shift' : 'photo');
    } else if (e.type === 'block') {
      this.shield[e.side] = false;
      this.safe[e.side] = e.safe;
      this.balls = this.balls.filter((b) => b.id !== e.id);
      const at = e.side === this.side ? this.pos : this.theirs;
      this.view.burst(at.x, at.y, ['#9fe8ff', '#ffffff'], 26);
      this.hud.toast(e.side === this.side ? 'Qalqon saqlab qoldi!' : 'Raqibning qalqoni sindi!');
      sound.crate();
    } else if (e.type === 'crate') {
      const block = this.blocks[e.block];
      block.hp = e.hp;
      if (!e.hp) {
        this.view.burst(block.x + block.w / 2, block.y + block.h / 2, ['#c98b45', '#8a5a2a', '#ffe1b0'], 20);
        sound.crate();
      }
    } else if (e.type === 'hit') {
      const lost = e.side !== this.side;
      this.hits = e.hits;
      this.life = e.life;
      this.safe[1 - e.side] = e.safe;
      this.balls = this.balls.filter((b) => b.id !== e.id);
      const at = lost ? this.pos : this.theirs;
      this.view.floorSplat(at.x, at.y, this.#color(e.side));
      if (!lost) this.view.burst(at.x, at.y, [this.#color(e.side), '#ffffff'], 30);
      if (lost) {
        this.view.hurt(this.#color(e.side));
        sound.hurt();
        buzz('photo');
      } else {
        sound.shift();
        buzz('shift');
      }
      if (e.to) this.#sendBack(1 - e.side, e.to);
      else if (lost && this.arena.lives && e.life[this.side] === 1) this.hud.toast('Bitta joningiz qoldi!');
      const left = this.arena.hits - Math.max(...e.hits);
      if (left === 1) this.hud.toast(e.hits[this.side] >= e.hits[1 - this.side] ? 'Yana bitta kerak!' : 'Ehtiyot bo‘ling: raqibga bitta qoldi!');
      // Robot ham jim turmaydi
      if (this.robot && Math.random() < 0.5) this.showReaction('peer', lost ? 0 : 1);
      this.#paintHud();
    } else if (e.type === 'end') {
      this.over = true;
      this.balls = [];
      const won = e.winner === this.side;
      if (e.by === 'gift') {
        if (won) this.hud.prize('Cartier Panthère sizniki!', 'YUTDINGIZ!', true);
        else this.hud.toast(`Soatni ${this.peer.name} olib ketdi!`);
      }
      this.hud.big(won && e.by === 'gift' ? '' : e.winner === null ? 'DURANG!' : won ? 'YUTDINGIZ!' : 'TUGADI!');
      sound.finish();
      buzz('finish');
      this.onEnd?.(e.winner);
    }
  }

  /** Joni tugagan o'yinchi raqibdan uzoqdagi joyga qaytadi (katta xarita). */
  #sendBack(side, to) {
    if (side !== this.side) {
      this.path = [to];
      Object.assign(this.theirs, { x: to.x, y: to.y, vx: 0, vy: 0 });
      this.shotAt = this.sawAt = -9;
      return;
    }
    this.pos = { x: to.x, y: to.y };
    this.yaw = this.#bearing(this.arena.bonus);
    this.shotAt = this.sawAt = -9;
    this.view.jump();
    this.hud.toast(this.dropped ? 'Yiqildingiz, soat tushib qoldi!' : 'Yiqildingiz! Boshqa joydan davom eting.');
    this.dropped = false;
  }

  #color(side) {
    return side === this.side ? this.me.color : this.peer.color;
  }

  // --- Har kadr ---

  frame(dt) {
    const t = this.time;
    this.#countdown(t);
    this.#announce(t);
    if (t > 0 && !this.over) this.#play(t, dt);
    this.#trackPeer(Math.max(0, t), dt);
    this.#sight(t);
    this.ammo = this.magazine.count(Math.max(0, t)) / AMMO;
    this.#paintReactions();
    this.view.draw(dt, t);
    this.#paintClock(t);
  }

  /** Bonus chiqqanini bir marta aytadi. */
  #announce(t) {
    const { gift } = this;
    if (gift && !this.over) {
      if (!this.giftTold && t >= gift.at && t < gift.at + 1) this.hud.toast('Soatni birinchi bo‘lib oling!');
      this.giftTold = t >= gift.at;
    }
    const { bonus } = this;
    if (!bonus || this.over || t < bonus.at || this.told === bonus.at) return;
    this.told = bonus.at;
    if (t - bonus.at > 1) return; // qayta ulanganda eskisi
    this.hud.toast(bonus.kind === 'shield' ? 'Markazda qalqon!' : 'Markazda bonus!');
    sound.react();
  }

  #play(t, dt) {
    const { input, pos, host } = this;
    if (input.turn) this.turn(input.turn * KEY_TURN * dt);
    this.#follow(t, dt);
    if (input.x || input.y) { // joystik ko'z qaragan tomonga nisbatan
      const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
      move(pos, input.x * cos - input.y * sin, input.x * sin + input.y * cos, dt, this.arena);
    }
    if (input.fire) this.#shoot(t);
    if (host) {
      host.report(this.side, { t, ...pos }, t);
      this.robot.step(t, dt);
      host.advance(t);
      if (this.over) return;
      this.path = host.players[1 - this.side].path;
    }
    this.balls = this.balls.filter((ball) => {
      const target = ball.side === this.side ? this.theirs : pos;
      const safe = this.safe[1 - ball.side];
      const end = flyBall(ball, t, this.arena, (x, y) => t > safe && Math.hypot(x - target.x, y - target.y) < BODY + BALL);
      if (!end) return true;
      if (end !== 'body') {
        const { x, y } = ballAt(ball, ball.at);
        if (end === 'floor') this.view.floorSplat(x, y, this.#color(ball.side), 1);
        else this.view.splat(x, y, this.#color(ball.side), end);
      }
      return false;
    });
  }

  #shoot(t) {
    if (!this.magazine.take(t)) return;
    const { dx, dy } = this.locked ? aim(this.pos, this.theirs, this.arena) : { dx: Math.sin(this.yaw), dy: -Math.cos(this.yaw) };
    this.view.shoot();
    const n = ++this.shots;
    const fan = this.triple[this.side] > 0;
    if (fan) this.triple[this.side]--;
    for (const [k, dir] of spread(dx, dy, fan)) this.balls.push({ n, k, side: this.side, x: this.pos.x, y: this.pos.y, ...dir, t, at: t });
    sound.shoot();
    const shot = { t: round(t), dx, dy, n };
    if (this.host) {
      this.host.report(this.side, { t, ...this.pos }, t);
      this.host.fire(this.side, { ...shot, t }, t);
    } else {
      this.#send(); // hakam otish paytidagi aniq o'rnimizni bilsin
      this.onFire?.(shot);
    }
  }

  #countdown(t) {
    const label = t < 0 ? String(Math.min(3, Math.ceil(-t))) : t < 0.8 ? 'JANG!' : null;
    if (label === this.lastCount) return;
    this.lastCount = label;
    if (label === null) return;
    this.hud.big(label);
    if (t < 0) sound.count();
    else sound.go();
  }

  #paintHud() {
    for (const [who, side, p] of [['me', this.side, this.me], ['peer', 1 - this.side, this.peer]]) {
      const el = $(`duel-${who}`);
      el.style.setProperty('--c', p.color);
      el.querySelector('b').textContent = who === 'me' ? 'Siz' : p.name;
      el.querySelector('span').innerHTML = Array.from({ length: this.arena.hits }, (_, i) => `<i${i < this.hits[side] ? ' class="on"' : ''}></i>`).join('');
      el.setAttribute('aria-label', `${who === 'me' ? 'Siz' : p.name}: ${this.hits[side]} ochko`);
    }
  }

  #paintClock(t) {
    const left = Math.ceil(this.arena.time - Math.max(0, t));
    const text = left > 0 ? String(left) : 'Oltin!';
    const clock = $('duel-clock');
    if (clock.textContent !== text) {
      clock.textContent = text;
      clock.classList.toggle('hot', left <= 10);
      if (left === 0 && !this.over) this.hud.toast('Kim birinchi tekkizsa, o‘sha yutadi!');
    }
    const have = Math.floor(this.magazine.count(Math.max(0, t)) + 1e-6);
    const fire = $('pad-fire');
    fire.classList.toggle('low', !have);
    fire.style.setProperty('--n', (this.magazine.count(Math.max(0, t)) / AMMO).toFixed(3));
    fire.querySelectorAll('i').forEach((dot, i) => dot.classList.toggle('on', i < have));
  }
}

const round = (n) => Math.round(n * 1000) / 1000;
