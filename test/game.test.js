import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, makeRandom } from '../shared/track.js';
import { Car } from '../shared/car.js';
import { CARS } from '../shared/cars.js';
import { driveBot } from '../shared/bot.js';
import { GEARS, GREEN, NITRO_START, TRACK_LENGTH } from '../shared/constants.js';

function drive(seed, skill) {
  const car = new Car(buildTrack(seed));
  const rnd = makeRandom(seed + 1);
  let pickups = 0;
  while (car.finishTime === null) {
    if (skill !== null) driveBot(car, skill, rnd);
    car.step((e) => { if (e === 'pickup') pickups++; });
  }
  return { time: car.finishTime, pickups };
}
const EMPTY = { turns: [], items: [] };
const run = (car, s, peer) => { for (let i = 0; i < s * 120; i++) car.step(() => {}, peer?.()); return car; };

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

/** n soniya davomida hodisalarni yig'ib haydaydi. */
function events(car, s) {
  const list = [];
  for (let i = 0; i < Math.round(s * 120); i++) car.step((e) => list.push(e));
  return list;
}

test('GAZ: yashilda toza, erta bosilsa imkoniyat ketadi, bosilmasa o‘zi almashadi', () => {
  const at = (rpm) => {
    const car = new Car(EMPTY);
    events(car, GEARS[0][1] * rpm);
    return car;
  };
  const clean = at((GREEN[0] + GREEN[1]) / 2);
  const { v } = clean;
  assert.equal(clean.press(), 'shift');
  assert.ok(clean.gear === 1 && clean.v > v && clean.tank > NITRO_START);
  const early = at(0.3);
  assert.equal(early.press(), 'early');
  events(early, GEARS[0][1] * 0.45);
  assert.equal(early.press(), null); // ketma-ket bosib yashilni ovlab bo'lmaydi
  const late = at(0.95);
  assert.equal(late.press(), 'late');
  assert.equal(late.tank, NITRO_START);
  const idle = new Car(EMPTY);
  assert.deepEqual(events(idle, 15), ['late', 'late', 'late']);
  assert.equal(idle.gear, GEARS.length - 1);
  assert.equal(idle.press(), null);
});

test('drift: burilish oxirida ushlangan vaqtga qarab mukofot, jazo yo‘q', () => {
  const track = { turns: [{ from: 0, to: 100, side: 1 }], items: [] };
  const drift = (s, side = 1) => {
    const car = new Car(track);
    const list = [];
    for (let i = 0; car.d < 101; i++) {
      car.hold = i < s * 120 ? side : 0;
      car.step((e) => list.push(e));
    }
    return { car, list };
  };
  const none = drift(0);
  const half = drift(0.9);
  const full = drift(99);
  assert.deepEqual([none.list, half.list, full.list], [[], ['weak'], ['drift']]);
  assert.ok(full.car.v > half.car.v && half.car.v > none.car.v);
  assert.ok(full.car.tank > half.car.tank && half.car.tank > NITRO_START);
  assert.deepEqual(drift(99, -1).list, []); // teskari tomonga drift bo'lmaydi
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

test('sahifa yangilansa, tezlikka mos uzatmadan davom etadi', () => {
  const car = new Car(EMPTY);
  car.restore({ t: 20, d: 800, l: 2, v: 45, n: 0.5 });
  assert.deepEqual([car.gear, car.lane, Math.round(car.t)], [2, 2, 20]);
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
