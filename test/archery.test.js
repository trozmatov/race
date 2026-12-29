import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Archery, arrowAt, balloonAt, DRAW, EYE, makeArrow, POINTS, reachTime, RISE, RUN, SLOT, solve, Stance, STUN, TIME, wallAt, windAt, SILL, MERLON, zone,
} from '../shared/archery.js';
import { ArcheryBot } from '../shared/archerybot.js';
import { duelTitles } from '../shared/titles.js';
import { makeRandom } from '../shared/track.js';

const start = (seed = 1) => {
  const events = [];
  return { events, duel: new Archery(seed, { onEvent: (e) => events.push(e) }) };
};

/** side otadi; raqib tik turibdi. Qaytadi: keyingi bo'sh vaqt */
function shoot(duel, side, t, z = 10.5, stand = true) {
  const foe = duel.players[1 - side].stance;
  if (stand) duel.fire(1 - side, { do: 'up', t }, t);
  duel.fire(side, { do: 'up', t }, t);
  const at = t + DRAW, me = duel.players[side].stance;
  const aim = solve(side, me.x(at), { x: foe.x(at), z }, 1, windAt(duel.seed, at));
  assert.ok(duel.fire(side, { do: 'shot', t: at, ...aim }, at));
  duel.advance(at + 1);
  duel.fire(1 - side, { do: 'down', t: at + 1 }, at + 1);
  return at + 2.5;
}

test('kamon: to‘la tortilgan o‘q shamolsiz markazga boradi, chala tortilgani pastga tushadi', () => {
  for (const side of [0, 1]) {
    const full = makeArrow(side, 0, 0, 0, 0, 1, 0), weak = makeArrow(side, 0, 0, 0, 0, 0.4, 0);
    assert.ok(Math.abs(arrowAt(full, reachTime(full)).z - EYE) < 0.01);
    assert.ok(arrowAt(weak, reachTime(weak)).z < EYE - 4);
    const right = makeArrow(side, 0, 0, 0.1, 0, 1, 0);
    assert.equal(Math.sign(arrowAt(right, 0.3).x), side ? -1 : 1);
    const blown = makeArrow(side, 0, 0, 0, 0, 1, 12);
    assert.ok(arrowAt(blown, reachTime(blown)).x > 2); // shamol ikkalasiga bir xil tomonga
  }
});

test('kamon: gavda 1, bosh 2 ochko; yashiringanga tegmaydi; tekkan o‘yinchi biroz tura olmaydi', () => {
  const { duel, events } = start();
  let t = shoot(duel, 0, 1);
  assert.deepEqual([duel.players[0].hits, events.findLast((e) => e.type === 'hit').zone], [1, 'body']);
  t = shoot(duel, 1, t, 14.3);
  assert.deepEqual([duel.players[1].hits, events.findLast((e) => e.type === 'hit').zone], [2, 'head']);
  t = shoot(duel, 0, t, 10.5, false);
  assert.equal(duel.players[0].hits, 1);
  const s = new Stance();
  s.rise(5);
  s.hit(6);
  assert.equal(s.up, false);
  assert.equal(s.rise(6 + STUN - 0.1), false);
  assert.equal(s.rise(6 + STUN), true);
});

test('kamon: turib yugurib bo‘lmaydi, chetdan nari o‘tmaydi, erta qo‘yib yuborilsa otilmaydi', () => {
  const { duel } = start();
  assert.ok(duel.fire(0, { do: 'run', t: 1, way: 1 }, 1));
  assert.equal(duel.fire(0, { do: 'run', t: 1.1, way: 1 }, 1.1), false);
  assert.equal(duel.fire(0, { do: 'up', t: 1.1 }, 1.1), false);
  assert.equal(duel.fire(0, { do: 'run', t: 2, way: 1 }, 2), false);
  assert.equal(duel.players[0].stance.x(1 + RUN), SLOT);
  duel.fire(0, { do: 'up', t: 3 }, 3);
  assert.equal(duel.fire(0, { do: 'run', t: 3.1, way: -1 }, 3.1), false);
  assert.equal(duel.fire(0, { do: 'shot', t: 3.1, a: 0, p: 0 }, 3.1), false);
  assert.ok(duel.players[0].stance.stand(3 + RISE) === 1);
  for (const bad of [{}, { do: 'shot', t: 4 }, { do: 'shot', t: NaN, a: 0, p: 0 }, { do: 'run', t: 4, way: 9 }, { do: 'x', t: 4 }]) assert.equal(duel.fire(0, bad, 4), false);
});

test('kamon: devor, zonalar, shar ochkosi', () => {
  assert.equal(wallAt(0), SILL);
  assert.equal(wallAt(SLOT / 2), MERLON);
  assert.equal(wallAt(SLOT * 2), MERLON);
  const s = new Stance();
  s.rise(0);
  assert.equal(zone(s, { x: 0, z: 14 }, 1), 'head');
  assert.equal(zone(s, { x: 2.4, z: 14 }, 1), null);
  assert.equal(zone(s, { x: 2.4, z: 10 }, 1), 'body');
  assert.equal(zone(s, { x: 0, z: 7 }, 1), null);

  const { duel, events } = start(4);
  const t = 14, at = t + DRAW;
  duel.fire(1, { do: 'up', t }, t);
  let aim = null;
  for (let i = 0, late = at + 0.3; i < 5; i++) {
    aim = solve(1, 0, balloonAt(4, late), 1, windAt(4, at), 0.5);
    late = reachTime(makeArrow(1, 0, at, aim.a, aim.p, 1, 0), 0.5);
  }
  duel.fire(1, { do: 'shot', t: at, ...aim }, at);
  duel.advance(at + 2);
  assert.equal(events.findLast((e) => e.type === 'hit')?.zone, 'balloon');
  assert.deepEqual([duel.players[1].hits, duel.popped], [1, [0]]);
});

test('kamon: g‘alaba, vaqt tugashi va durang', () => {
  const { duel, events } = start();
  let t = 1;
  while (!duel.over) t = shoot(duel, 0, t, 14.3);
  assert.deepEqual([duel.winner, duel.players[0].hits, events.at(-1).type], [0, POINTS, 'end']);
  const late = start().duel;
  shoot(late, 1, 1);
  late.advance(TIME + 1);
  assert.equal(late.winner, 1);
  const even = start().duel;
  even.advance(TIME + 1);
  assert.equal(even.over, false); // oltin ochko
  even.advance(TIME + 60);
  assert.deepEqual([even.over, even.winner], [true, null]);
  const titles = duelTitles(duel.players, 0, [], 'kamon');
  assert.notEqual(titles[0].name, titles[1].name);
});

test('kamon robotlari: o‘yin tugaydi, tomonlar teng, kuchlisi ko‘proq yutadi', (t) => {
  const run = (a, b, n) => {
    let wins = 0, time = 0, draws = 0, shots = 0, hits = 0;
    for (let s = 0; s < n; s++) {
      const rnd = makeRandom(s * 77 + 5), duel = new Archery(s * 13 + 1);
      const bots = [new ArcheryBot(duel, 0, a, rnd), new ArcheryBot(duel, 1, b, rnd)];
      if (s % 2) bots.reverse();
      let now = 0;
      while (!duel.over) {
        now += 1 / 60;
        for (const bot of bots) bot.step(now);
        duel.advance(now);
      }
      wins += duel.winner === 0;
      draws += duel.winner === null;
      time += now;
      for (const p of duel.players) { shots += p.stats.shots; hits += p.stats.landed; }
    }
    return { share: wins / n, time: time / n, draws, acc: hits / shots };
  };
  const even = run(0.6, 0.6, 400), strong = run(1, 0.3, 200), weak = run(0.2, 0.2, 100);
  for (const [name, r] of Object.entries({ even, strong, weak })) t.diagnostic(`${name}: ${Math.round(r.share * 100)}%, ${r.time.toFixed(0)} s, durang ${r.draws}, aniqlik ${Math.round(r.acc * 100)}%`);
  assert.ok(even.share > 0.4 && even.share < 0.6);
  assert.ok(strong.share > 0.75);
  assert.ok(even.time > 25 && even.time < 85);
});
