import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, makeRandom, turnAt } from '../shared/track.js';
import { Car } from '../shared/car.js';
import { CARS } from '../shared/cars.js';
import { driveBot } from '../shared/bot.js';
import { NITRO_START, TOP_SPEED, TRACK_LENGTH } from '../shared/constants.js';

function drive(seed, skill) {
  const car = new Car(buildTrack(seed));
  const rnd = makeRandom(seed + 1);
  let pickups = 0;
  while (car.finishTime === null) {
    if (skill !== null) driveBot(car, skill, rnd);
    else car.gas = true; // burilmaydigan va nitro yoqmaydigan haydovchi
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
    const { turns, items, boxes, ramps } = buildTrack(seed);
    assert.ok(boxes.length >= 6 && ramps.length >= 3 && [...boxes, ...ramps].every((i) => i.d < TRACK_LENGTH && i.lane >= 0 && i.lane <= 2 && !turnAt({ turns }, i.d)));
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

test('GAZ tezlashtiradi, qo‘yib yuborilsa sekinlashadi', () => {
  const car = new Car(EMPTY);
  for (let i = 0; i < 120; i++) car.step(() => {});
  assert.equal(car.d, 0); // o'zi yurmaydi
  run(car, 6);
  assert.ok(Math.abs(car.v - TOP_SPEED) < 1);
  car.gas = false;
  for (let i = 0; i < 120; i++) car.step(() => {});
  assert.ok(car.v < TOP_SPEED - 8 && car.v > 30);
});

test('burilishdan ichkarida chiqqan turtki va nitro oladi, tashqarida chiqqan sekinlamaydi', () => {
  const track = { turns: [{ from: 200, to: 330, side: 1 }], items: [] };
  const go = (dir) => {
    const car = new Car(track), list = [];
    car.gas = true;
    car.steer(dir);
    while (car.d < 331) car.step((e) => list.push(e));
    return { car, list };
  };
  const inside = go(1), outside = go(-1);
  assert.deepEqual([inside.list, outside.list], [['clean'], []]);
  assert.ok(inside.car.t < outside.car.t && inside.car.v > outside.car.v + 5);
  assert.ok(inside.car.tank > NITRO_START && outside.car.tank === NITRO_START);
  assert.ok(outside.car.v > TOP_SPEED * 0.9); // jazo yo'q
});

test('rul: mashina silliq buriladi, yo‘ldan chiqmaydi, to‘g‘rilansa joyida qoladi', () => {
  const car = new Car(EMPTY);
  car.wheel = 0.5;
  run(car, 0.2);
  const at = car.lanePos;
  assert.ok(at > 1.2 && at < 1.6);
  car.wheel = 0;
  run(car, 1);
  assert.equal(car.lanePos, at);
  car.steer(1);
  run(car, 1);
  assert.equal(car.lanePos, 2); // tugma keyingi yo'lakka qo'yadi
  car.wheel = -1;
  run(car, 3);
  assert.equal(car.lanePos, 0);
});

test('telefon og‘ishi: tik ham, yotiq ham bir xil, o‘ngga musbat', async () => {
  globalThis.window ??= { matchMedia: () => ({ matches: false }) };
  const { leanOf, wheelOf } = await import('../client/src/tilt.js');
  assert.ok(Math.abs(leanOf(0, 15) - 15) < 0.01 && Math.abs(leanOf(0, -15) + 15) < 0.01);
  assert.ok(Math.abs(leanOf(60, 0)) < 0.01 && leanOf(60, 30) > 10);
  assert.ok(leanOf(15, 0, 90) > 14 && leanOf(15, 0, 270) < -14);
  assert.deepEqual([wheelOf(1), wheelOf(40), wheelOf(-40)], [0, 1, -1]);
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

test('turtish: ikkalasi chetlaydi, turtgan va og‘ir mashina kamroq', () => {
  const push = (one, two, attack) => {
    const a = new Car(EMPTY, one), b = new Car(EMPTY, two), hits = [];
    Object.assign(a, { v: 50, lane: 0.8, lanePos: 0.8 });
    Object.assign(b, { v: 50, lane: 1.25, lanePos: 1.25 });
    a.wheel = attack;
    for (let i = 0; i < 60; i++) {
      const before = { d: a.d, lanePos: a.lanePos, model: a.model };
      a.step((e) => hits.push(e), b);
      b.step((e) => hits.push(e), before);
    }
    return { a: a.lanePos, b: b.lanePos, hits };
  };
  const even = push('sport', 'sport', 0);
  assert.ok(even.hits.includes('bump') && even.b - even.a >= 0.56);
  assert.ok(push('sport', 'sport', 0.5).b > even.b + 0.1);
  assert.ok(push('yuk', 'matiz', 0).b > even.b);
});

test('tramplin: uchadi, aylansa nitro, kech aylansa sekinlashadi', () => {
  const jump = (act) => {
    const car = new Car({ ...EMPTY, ramps: [{ id: 'r', d: 100, lane: 1 }] }), list = [];
    Object.assign(car, { v: 54, gas: true });
    let top = 0;
    for (let i = 0; i < 420; i++) {
      act?.(car);
      car.step((e) => list.push(e));
      top = Math.max(top, car.z);
    }
    return { car, list, top };
  };
  const plain = jump(), flip = jump((c) => { if (c.air > 1.1 && !c.rollTo) c.steer(1); }), tilted = jump((c) => { c.wheel = c.air ? 0.6 : 0; }), shaky = jump((c) => { c.wheel = c.air ? 0.3 : 0; }), bad = jump((c) => { if (c.air && c.air < 0.4 && !c.rollTo) c.steer(1); });
  assert.deepEqual([plain.list, flip.list, bad.list], [['jump', 'land'], ['jump', 'trick'], ['jump', 'crash']]);
  assert.deepEqual([tilted.list, shaky.list], [['jump', 'trick'], ['jump', 'land']]); // giroskop: mayda og'ish hisobga olinmaydi
  assert.ok(plain.top > 5 && plain.car.z === 0);
  assert.ok(flip.car.tank > plain.car.tank + 0.2 && flip.car.d > plain.car.d && bad.car.d < plain.car.d);
});

test('sirli quti: magnit, qalqon va po‘choq', () => {
  const car = new Car({ ...EMPTY, boxes: [{ id: 'b', d: 100, lane: 1 }] });
  car.rnd = () => 0;
  run(car, 4, () => ({ d: car.d + 60, lanePos: 0 }));
  assert.equal(car.item, 'magnet'); // orqadagiga
  assert.equal(car.use({ d: car.d - 50 }), null); // oldinda hech kim yo'q
  assert.equal(car.use({ d: car.d + 60 }), 'magnet');
  const slip = (shield) => {
    const c = new Car(EMPTY), list = [];
    Object.assign(c, { v: 54, gas: true, shield });
    c.peels.push({ id: 1, d: 60, l: 1.2 });
    for (let i = 0; i < 300; i++) c.step((e) => list.push(e));
    return { c, list };
  };
  const hit = slip(0), safe = slip(5);
  assert.deepEqual([hit.list, safe.list], [['slip'], ['block']]);
  assert.ok(safe.c.d > hit.c.d + 12 && safe.c.shield === 0 && !hit.c.peels.length);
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
        const a = new Car(track, one.id, 0);
        const b = new Car(track, two.id, 1);
        a.rnd = b.rnd = rnd;
        a.onDrop = (p) => b.peels.push(p);
        b.onDrop = (p) => a.peels.push(p);
        while (a.finishTime === null || b.finishTime === null) {
          driveBot(a, 0.8, rnd, b);
          driveBot(b, 0.8, rnd, a);
          const before = { d: a.d, lanePos: a.lanePos, z: a.z, v: a.v, model: a.model };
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
