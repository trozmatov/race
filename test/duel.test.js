import test from 'node:test';
import assert from 'node:assert/strict';
import { aim, aimCone, BALL_SPEED, BODY, BONUS_GAP, buildArena, Duel, firstBlock, HITS_TO_WIN, Magazine, MODES, move, RUN_SPEED, SAFE_TIME, touches, TRIPLE_SHOTS } from '../shared/duel.js';
import { DuelBot } from '../shared/duelbot.js';
import { makeRandom } from '../shared/track.js';

/** Bo'sh maydonli hakam. */
function open() {
  const events = [];
  const duel = new Duel(1, { onEvent: (e) => events.push(e) });
  duel.arena.blocks = [];
  return { duel, events };
}

/** Ikkinchi o'yinchi joyida turadi, birinchisi to'g'ri otadi. */
function hitOnce(duel, t) {
  assert.ok(duel.fire(0, { t, dx: 0, dy: -1 }, t));
  const end = t + 110 / BALL_SPEED + 0.05;
  duel.advance(end);
  return end;
}

test('maydonlar: ikkala tomonga teng, boshlanish joyi ochiq', () => {
  for (let seed = 0; seed < 40; seed++) {
    for (const mode of ['tezkor', 'boyoq']) {
      const arena = buildArena(seed, mode, seed);
      const key = (b) => [b.x, b.y, b.w, b.h, b.hp].join();
      const all = new Set(arena.blocks.map(key));
      const x = (b) => (arena.big ? b.x : arena.w - b.x - b.w); // katta xarita ko'zgudagi aks, kichigi burilgan
      for (const b of arena.blocks) assert.ok(all.has(key({ ...b, x: x(b), y: arena.h - b.y - b.h })), key(b));
      for (const s of arena.spawn) {
        const p = { ...s };
        move(p, 1, 0, 0.1, arena);
        assert.ok(p.x > s.x);
      }
    }
  }
});

for (const map of MODES.boyoq.maps.keys()) test(`katta xarita ${map + 1}: har joyga yetsa bo‘ladi, boshlanishda raqib ko‘rinmaydi`, () => {
  const arena = buildArena(1, 'boyoq', map);
  assert.ok(firstBlock(...arena.spawn, arena.blocks));
  const free = (x, y) => x >= BODY && y >= BODY && x <= arena.w - BODY && y <= arena.h - BODY && !arena.blocks.some((b) => touches(b, x, y, BODY));
  const seen = new Set(), queue = [arena.spawn[0]];
  for (const { x, y } of queue) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = { x: x + dx, y: y + dy }, key = `${p.x},${p.y}`;
      if (seen.has(key) || !free(p.x, p.y)) continue;
      seen.add(key);
      queue.push(p);
    }
  }
  let all = 0;
  for (let x = 0; x <= arena.w; x++) for (let y = 0; y <= arena.h; y++) all += free(x, y);
  assert.equal(seen.size, all);
  for (const { x, y } of [arena.spawn[1], arena.bonus, ...arena.back.map(([x, y]) => ({ x, y }))]) assert.ok(seen.has(`${x},${y}`));
});

test('bonuslar: birinchi yetgan oladi, qalqon bitta sharni qaytaradi, uch tomonga otish tugaydi', () => {
  const events = [];
  const duel = new Duel(1, { mode: 'boyoq', onEvent: (e) => events.push(e) });
  duel.arena.blocks = [];
  duel.arena.range = Infinity;
  const { x, y } = duel.arena.bonus;
  duel.report(0, { t: 6, x, y: y + 5 }, 6);
  duel.advance(7.9);
  assert.equal(events.length, 0); // hali chiqmagan
  duel.advance(8.1);
  assert.deepEqual([events[0].type, events[0].side, events[0].kind, duel.players[0].shield], ['bonus', 0, 'shield', true]);
  duel.fire(1, { t: 9, dx: 0, dy: 1 }, 9);
  duel.advance(11);
  assert.deepEqual([duel.players[1].hits, duel.players[0].shield], [0, false]);
  assert.ok(events.some((e) => e.type === 'block' && e.side === 0));
  duel.fire(1, { t: 12, dx: 0, dy: 1 }, 12);
  duel.advance(14);
  assert.equal(duel.players[1].hits, 1);
  const { to } = events.at(-1); // bo'yoq tekkach raqibdan uzoqqa qaytadi, eski joydan kelgan xabar o'tmaydi
  assert.ok(Math.hypot(to.x - 75, to.y - 12) > 150);
  assert.equal(duel.report(0, { t: 14, x, y: y + 5 }, 14), false);
  assert.equal(duel.report(0, { t: 14.1, x: to.x, y: to.y }, 14.1), true);
  duel.report(0, { t: 20, x, y }, 20);
  duel.advance(8.1 + BONUS_GAP + 0.1);
  assert.equal(duel.players[0].triple, TRIPLE_SHOTS);
  for (let i = 0; i <= TRIPLE_SHOTS; i++) {
    events.length = 0;
    duel.fire(0, { t: 30 + i * 3, dx: 1, dy: 0 }, 30 + i * 3);
    assert.equal(events.filter((e) => e.type === 'shot').length, i < TRIPLE_SHOTS ? 3 : 1);
  }
});

test('katta xaritada shar uzoqqa uchmaydi', () => {
  const duel = new Duel(1, { mode: 'boyoq' });
  duel.arena.blocks = [];
  duel.fire(0, { t: 1, dx: 0, dy: -1 }, 1); // raqib 192 birlik narida
  duel.advance(1.6);
  assert.equal(duel.balls.length, 1);
  duel.advance(4);
  assert.deepEqual([duel.balls.length, duel.players[0].hits], [0, 0]);
});

test('yurish: devordan o‘tmaydi va maydondan chiqmaydi', () => {
  const wall = { w: 100, h: 130, blocks: [{ id: 0, x: 40, y: 60, w: 20, h: 6, hp: Infinity }] };
  const p = { x: 50, y: 100 };
  for (let i = 0; i < 300; i++) move(p, 0, -1, 1 / 60, wall);
  assert.ok(p.y >= 66 + BODY - 0.6, String(p.y));
  for (let i = 0; i < 600; i++) move(p, 1, 1, 1 / 60, wall);
  assert.deepEqual([p.x, p.y], [100 - BODY, 130 - BODY]);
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
  duel.arena.blocks = [];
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
  duel.arena.blocks = [{ id: 0, x: 40, y: 60, w: 20, h: 6, hp: 3 }];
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
  const { dx, dy } = aim({ x: 50, y: 100 }, { x: 50, y: 20, vx: 20, vy: 0 }, { w: 100, h: 130 });
  assert.ok(dx > 0.05 && dy < -0.9); // yurayotgan raqibning oldiga otadi
});

test('robotlar: jang tugaydi, tomonlar teng, kuchlisi ko‘proq yutadi', (t) => {
  const run = (a, b, n, mode) => {
    let wins = 0, time = 0;
    for (let s = 0; s < n; s++) {
      const rnd = makeRandom(s * 77 + 5);
      const duel = new Duel(s * 13 + 1, { mode, map: mode && s >> 1 });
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
  const big = run(0.7, 0.7, 120, 'boyoq'), better = run(1, 0.3, 60, 'boyoq');
  t.diagnostic(`katta xarita: pastdagi ${Math.round(big.share * 100)}%, ${big.time.toFixed(1)} s; kuchli: ${Math.round(better.share * 100)}%`);
  assert.ok(big.share > 0.35 && big.share < 0.65);
  assert.ok(better.share > 0.62);
});
