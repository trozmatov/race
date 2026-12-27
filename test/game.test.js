import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, makeRandom, turnAt } from '../shared/track.js';
import { Car } from '../shared/car.js';
import { driveBot } from '../shared/bot.js';
import { GEARS, GREEN, NITRO_START, TRACK_LENGTH } from '../shared/constants.js';

function drive(seed, skill) {
  const car = new Car(buildTrack(seed));
  const rnd = makeRandom(seed + 1);
  car.gas = true;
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
const withGas = (track = EMPTY) => Object.assign(new Car(track), { gas: true });

test('uzatma: yashilda toza, erta qo‘yilsa almashmaydi, qizilda kechikadi', () => {
  const [, full] = GEARS[0];
  const release = (rpm) => {
    const car = withGas();
    events(car, full * rpm);
    car.gas = false;
    return { car, list: events(car, 0.05) };
  };
  const clean = release((GREEN[0] + GREEN[1]) / 2);
  assert.deepEqual(clean.list, ['shift']);
  assert.ok(clean.car.gear === 1 && clean.car.tank > NITRO_START);
  assert.deepEqual(release(0.4).list, []);
  const late = release(0.95);
  assert.deepEqual(late.list, ['late']);
  assert.equal(late.car.tank, NITRO_START);
  assert.ok(late.car.v < clean.car.v);
  // umuman qo'yib yuborilmasa ham o'zi almashadi va mashina oxirgi uzatmagacha boradi
  const held = withGas();
  assert.deepEqual(events(held, 15), ['late', 'late', 'late', 'late']);
  assert.equal(held.gear, GEARS.length - 1);
  assert.ok(run(new Car(EMPTY), 5).d < run(withGas(), 5).d);
});

test('drift: yashilda mukofot, qisqasi befoyda, ortiqchasi sirpantiradi', () => {
  const track = { turns: [{ from: 0, to: 9999, side: 1 }], items: [] };
  assert.ok(turnAt(track, 5));
  const drift = (s, side = 1) => {
    const car = withGas(track);
    events(car, 2);
    car.hold = side;
    const list = events(car, s);
    car.hold = 0;
    return { car, list: list.concat(events(car, 0.02)) };
  };
  const good = drift(1.2);
  assert.deepEqual(good.list, ['drift']);
  assert.ok(good.car.tank > NITRO_START);
  assert.deepEqual(drift(0.2).list, []);
  assert.deepEqual(drift(0.8).list, ['weak']);
  assert.deepEqual(drift(1.2, -1).list, []); // teskari tomonga drift bo'lmaydi
  const spun = drift(4);
  assert.deepEqual(spun.list, ['spin']); // ushlab turish takroriy drift bermaydi
  assert.equal(spun.car.lane, 0);
});

test('nitro: har bosish bitta zarba, bo‘sh bakda ishlamaydi', () => {
  const car = withGas();
  assert.ok(car.shoot());
  assert.equal(car.shoot(), false);
  run(car, 2);
  assert.ok(!car.burning && car.tank < 0.01);
  assert.ok(car.d > run(withGas(), 2).d + 15);
});

test('burilishda ichki yo‘lak tez, sherik orqasida tezlashadi', () => {
  const track = { turns: [{ from: 0, to: 9999, side: 1 }], items: [] };
  const lane = (dir) => { const c = withGas(track); c.steer(dir); return run(c, 6).d; };
  assert.ok(lane(1) > lane(-1) + 15);
  const c = withGas();
  run(c, 5, () => ({ d: c.d + 20, lanePos: 1 }));
  assert.ok(c.drafting && c.tank > NITRO_START && c.d > run(withGas(), 5).d + 10);
});

test('sahifa yangilansa, tezlikka mos uzatmadan davom etadi', () => {
  const car = new Car(EMPTY);
  car.restore({ t: 20, d: 800, l: 2, v: 45, n: 0.5 });
  assert.deepEqual([car.gear, car.lane, Math.round(car.t)], [3, 2, 20]);
});
