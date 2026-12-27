import test from 'node:test';
import assert from 'node:assert/strict';
import { aim, aimCone, ARENA, BALL_SPEED, BODY, buildArena, Duel, HITS_TO_WIN, Magazine, move, RUN_SPEED, SAFE_TIME, SPAWN } from '../shared/duel.js';
import { DuelBot } from '../shared/duelbot.js';
import { makeRandom } from '../shared/track.js';

/** Bo'sh maydonli hakam. */
function open() {
  const events = [];
  const duel = new Duel(1, { onEvent: (e) => events.push(e) });
  duel.blocks = [];
  return { duel, events };
}

/** Ikkinchi o'yinchi joyida turadi, birinchisi to'g'ri otadi. */
function hitOnce(duel, t) {
  assert.ok(duel.fire(0, { t, dx: 0, dy: -1 }, t));
  const end = t + 110 / BALL_SPEED + 0.05;
  duel.advance(end);
  return end;
}

test('maydon: ikkala tomonga teng, boshlanish joyi ochiq', () => {
  for (let seed = 0; seed < 40; seed++) {
    const blocks = buildArena(seed);
    const key = (b) => [b.x, b.y, b.w, b.h, b.hp].join();
    const all = new Set(blocks.map(key));
    for (const b of blocks) assert.ok(all.has(key({ ...b, x: ARENA.w - b.x - b.w, y: ARENA.h - b.y - b.h })), key(b));
    for (const s of SPAWN) {
      const p = { ...s };
      move(p, 1, 0, 0.1, blocks);
      assert.ok(p.x > s.x);
    }
  }
});

test('yurish: devordan o‘tmaydi va maydondan chiqmaydi', () => {
  const wall = [{ id: 0, x: 40, y: 60, w: 20, h: 6, hp: Infinity }];
  const p = { x: 50, y: 100 };
  for (let i = 0; i < 300; i++) move(p, 0, -1, 1 / 60, wall);
  assert.ok(p.y >= 66 + BODY - 0.6, String(p.y));
  for (let i = 0; i < 600; i++) move(p, 1, 1, 1 / 60, wall);
  assert.deepEqual([p.x, p.y], [ARENA.w - BODY, ARENA.h - BODY]);
});

test('tegish: ochko, daxlsizlik va g‘alaba', () => {
  const { duel, events } = open();
  let t = hitOnce(duel, 1);
  assert.equal(duel.players[0].hits, 1);
  hitOnce(duel, t); // hali daxlsiz
  assert.equal(duel.players[0].hits, 1);
  t += 3;
  while (!duel.over) t = hitOnce(duel, t) + SAFE_TIME + 1;
  assert.equal(duel.players[0].hits, HITS_TO_WIN);
  assert.equal(duel.winner, 0);
  assert.equal(events.at(-1).type, 'end');
  assert.equal(duel.fire(0, { t: t + 5, dx: 0, dy: -1 }, t + 5), false);
});

test('chap berish: yo‘ldan chiqqan qutuladi, xabari kechiksa ham', () => {
  const duel = new Duel(1, { lag: 0.1 });
  duel.blocks = [];
  duel.fire(0, { t: 1, dx: 0, dy: -1 }, 1);
  for (let t = 1; t < 2.5; t += 1 / 30) {
    duel.advance(t);
    const at = t - 0.08; // xabar 80 ms kechikadi
    if (at > 1) duel.report(1, { t: at, x: Math.min(90, 50 + RUN_SPEED * (at - 1)), y: 10 }, t);
  }
  assert.equal(duel.players[0].hits, 0);
});

test('quti sinadi, devor sinmaydi', () => {
  const { duel } = open();
  duel.blocks = [{ id: 0, x: 40, y: 60, w: 20, h: 6, hp: 3 }];
  for (let i = 0; i < 3; i++) hitOnce(duel, 1 + i * 3);
  assert.equal(duel.blocks[0].hp, 0);
  assert.equal(duel.players[0].hits, 0);
  hitOnce(duel, 12);
  assert.equal(duel.players[0].hits, 1);
  duel.blocks[0].hp = Infinity;
  hitOnce(duel, 20);
  assert.equal(duel.players[0].hits, 1);
});

test('aldash rad etiladi: sakrash, kelajak, tez otish, buzuq ma’lumot', () => {
  const { duel } = open();
  assert.equal(duel.report(0, { t: 0.1, x: 90, y: 20 }, 0.1), false);
  assert.equal(duel.report(0, { t: 5, x: 50, y: 119 }, 1), false);
  assert.equal(duel.report(0, { t: 'x', x: 1, y: 1 }, 1), false);
  assert.equal(duel.report(0, { t: 1, x: 50, y: 119 }, 1), true);
  assert.equal(duel.fire(0, { t: 1, dx: 0, dy: 0 }, 1), false);
  let shots = 0;
  for (let t = 1; t < 2; t += 0.01) shots += duel.fire(0, { t, dx: 1, dy: 0 }, t);
  assert.ok(shots <= 4, String(shots));
  const m = new Magazine();
  let n = 0;
  for (let t = 1; t < 11; t += 0.02) n += m.take(t);
  assert.ok(n <= 13, String(n));
});

test('vaqt tugasa: oldindagi yutadi, teng bo‘lsa durang', () => {
  const one = open().duel;
  hitOnce(one, 1);
  one.advance(75.1);
  assert.equal(one.winner, 0);
  const two = open().duel;
  two.advance(80);
  assert.equal(two.over, false); // oltin tegish kutilmoqda
  two.advance(95.1);
  assert.deepEqual([two.over, two.winner], [true, null]);
});

test('nishon: yaqinda kengroq, uzoqda ham barmoq bilan ushlasa bo‘ladi', () => {
  assert.ok(aimCone(15) > aimCone(60));
  assert.ok(aimCone(120) >= 0.07 && aimCone(5) <= 0.3);
  const { dx, dy } = aim({ x: 50, y: 100 }, { x: 50, y: 20, vx: 20, vy: 0 });
  assert.ok(dx > 0.05 && dy < -0.9); // yurayotgan raqibning oldiga otadi
});

test('robotlar: jang tugaydi, tomonlar teng, kuchlisi ko‘proq yutadi', (t) => {
  const run = (a, b, n) => {
    let wins = 0, time = 0;
    for (let s = 0; s < n; s++) {
      const rnd = makeRandom(s * 77 + 5);
      const duel = new Duel(s * 13 + 1);
      const bots = [new DuelBot(duel, 0, a, rnd), new DuelBot(duel, 1, b, rnd)];
      if (s % 2) bots.reverse();
      let now = 0;
      while (!duel.over) {
        now += 1 / 60;
        for (const bot of bots) bot.step(now, 1 / 60);
        duel.advance(now);
      }
      wins += duel.winner === 0;
      time += now;
    }
    return { share: wins / n, time: time / n };
  };
  const even = run(0.7, 0.7, 240), strong = run(1, 0.3, 120);
  t.diagnostic(`teng: pastdagi ${Math.round(even.share * 100)}%, ${even.time.toFixed(1)} s; kuchli: ${Math.round(strong.share * 100)}%`);
  assert.ok(even.share > 0.4 && even.share < 0.6);
  assert.ok(strong.share > 0.62);
});
