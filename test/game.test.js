import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, makeRandom } from '../shared/track.js';
import { Car } from '../shared/car.js';
import { CARS } from '../shared/cars.js';
import { driveBot } from '../shared/bot.js';
import { NITRO_START, TOP_SPEED, TRACK_LENGTH, TURN_SPEED } from '../shared/constants.js';

function drive(seed, skill) {
  const car = new Car(buildTrack(seed));
  const rnd = makeRandom(seed + 1);
  let pickups = 0;
  while (car.finishTime === null) {
    if (skill !== null) driveBot(car, skill, rnd);
    else car.gas = true; // tormozni bilmaydigan haydovchi
    car.step((e) => { if (e === 'pickup') pickups++; });
  }
  return { time: car.finishTime, pickups };
}
const EMPTY = { turns: [], items: [] };
const run = (car, s, peer) => { car.gas = true; for (let i = 0; i < s * 120; i++) car.step(() => {}, peer?.()); return car; };

test('bir xil seed bir xil yo‘l beradi', () => {
  assert.deepEqual(buildTrack(42), buildTrack(42));
  assert.notDeepEqual(buildTrack(42), buildTrack(43));
});

test('yo‘lda burilish va nitro bor, narsalar yo‘ldan chiqmaydi', () => {
  for (let seed = 0; seed < 200; seed++) {
    const { turns, items } = buildTrack(seed);
    assert.ok(turns.length >= 6 && turns.at(-1).to < TRACK_LENGTH);
    assert.ok(items.every((i) => i.d < TRACK_LENGTH && i.lane >= 0 && i.lane <= 2));
  }
});

test('poyga taxminan 60 soniya, mahorat g‘alaba beradi', (t) => {
  const avg = [1, 0.7, 0.4, null].map((skill) => {
    const runs = Array.from({ length: 40 }, (_, s) => drive(s, skill));
    const mean = (k) => runs.reduce((a, r) => a + r[k], 0) / runs.length;
    t.diagnostic(`mahorat ${skill}: ${mean('time').toFixed(1)}s, nitro ${mean('pickups').toFixed(1)}`);
    for (const r of runs) assert.ok(r.time > 50 && r.time < 80, `vaqt ${r.time}`);
    return mean('time');
  });
  assert.ok(avg[0] < avg[1] && avg[1] < avg[2] && avg[2] < avg[3]);
});

test('GAZ tezlashtiradi, TORMOZ to‘xtatadi, qo‘yib yuborilsa sekinlashadi', () => {
  const car = new Car(EMPTY);
  for (let i = 0; i < 120; i++) car.step(() => {});
  assert.equal(car.d, 0); // o'zi yurmaydi
  run(car, 6);
  assert.ok(Math.abs(car.v - TOP_SPEED) < 1);
  car.gas = false;
  for (let i = 0; i < 120; i++) car.step(() => {});
  assert.ok(car.v < TOP_SPEED - 8 && car.v > 30);
  car.gas = car.brake = true; // tormoz ustun
  for (let i = 0; i < 150; i++) car.step(() => {});
  assert.equal(car.v, 0);
});

test('burilish: tormozlagan toza o‘tadi, tez kirgan sirpanadi, nitro ham sirpantiradi', () => {
  const track = { turns: [{ from: 200, to: 330, side: 1 }], items: [] };
  const go = (brake, nitro) => {
    const car = new Car(track);
    const list = [];
    let warned = false;
    while (car.d < 331) {
      const next = car.ahead();
      warned ||= Boolean(next?.brake);
      car.gas = true;
      car.brake = brake && !(nitro && car.turn) && car.v > TURN_SPEED && Boolean(next?.brake || car.brake);
      if (nitro && car.turn && !car.stats.shots) car.shoot();
      car.step((e) => list.push(e));
    }
    return { car, list, warned };
  };
  const clean = go(true), late = go(false), fire = go(true, true);
  assert.deepEqual([clean.list, late.list, fire.list], [['clean'], ['skid'], ['skid']]);
  assert.ok(clean.warned && clean.car.t < late.car.t - 0.2);
  assert.ok(clean.car.v > late.car.v && clean.car.tank > NITRO_START && late.car.tank === NITRO_START);
  assert.equal(late.car.lane, 0); // tashqi yo'lakka
});

test('nitro: har bosish bitta zarba, bo‘sh bakda ishlamaydi', () => {
  const car = new Car(EMPTY);
  assert.ok(car.shoot());
  assert.equal(car.shoot(), false);
  run(car, 2);
  assert.ok(!car.burning && car.tank < 0.01);
  assert.ok(car.d > run(new Car(EMPTY), 2).d + 15);
});

test('burilishda ichki yo‘lak tez, sherik orqasida tezlashadi', () => {
  const track = { turns: [{ from: 0, to: 9999, side: 1 }], items: [] };
  const lane = (dir) => { const c = new Car(track); c.steer(dir); return run(c, 6).d; };
  assert.ok(lane(1) > lane(-1) + 15);
  const c = new Car(EMPTY);
  run(c, 5, () => ({ d: c.d + 20, lanePos: 1 }));
  assert.ok(c.drafting && c.tank > NITRO_START && c.d > run(new Car(EMPTY), 5).d + 10);
});

test('sahifa yangilansa, o‘sha joy va tezlikdan davom etadi', () => {
  const car = new Car(EMPTY);
  car.restore({ t: 20, d: 800, l: 2, v: 45, n: 0.5 });
  assert.deepEqual([car.v, car.lane, Math.round(car.t)], [45, 2, 20]);
});

test('mashinalar teng: hech biri doim yutmaydi', (t) => {
  const wins = Object.fromEntries(CARS.map((c) => [c.id, 0]));
  const times = Object.fromEntries(CARS.map((c) => [c.id, 0]));
  const N = 60;
  for (let seed = 0; seed < N; seed++) {
    for (const one of CARS) {
      for (const two of CARS) {
        if (one === two) continue;
        const track = buildTrack(seed);
        const rnd = makeRandom(seed * 991 + CARS.indexOf(one) * 31 + CARS.indexOf(two));
        const a = new Car(track, one.id);
        const b = new Car(track, two.id);
        while (a.finishTime === null || b.finishTime === null) {
          driveBot(a, 0.8, rnd);
          driveBot(b, 0.8, rnd);
          const before = { d: a.d, lanePos: a.lanePos };
          a.step(() => {}, b);
          b.step(() => {}, before);
        }
        wins[a.finishTime < b.finishTime ? one.id : two.id]++;
        times[one.id] += a.finishTime;
        times[two.id] += b.finishTime;
      }
    }
  }
  const races = N * 8;
  const list = CARS.map(({ id }) => ({ id, share: wins[id] / races, time: times[id] / races }));
  t.diagnostic(list.map((c) => `${c.id} ${c.time.toFixed(1)}s ${Math.round(c.share * 100)}%`).join(', '));
  for (const c of list) assert.ok(c.share > 0.38 && c.share < 0.62, `${c.id}: ${c.share}`);
  const all = list.map((c) => c.time);
  assert.ok(Math.max(...all) - Math.min(...all) < 0.7);
});
