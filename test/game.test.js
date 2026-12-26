import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, makeRandom, turnAt } from '../shared/track.js';
import { Car } from '../shared/car.js';
import { driveBot } from '../shared/bot.js';
import { NITRO_START, TRACK_LENGTH } from '../shared/constants.js';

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
    assert.ok(turns.length >= 7 && turns.at(-1).to < TRACK_LENGTH);
    assert.ok(items.every((i) => i.d < TRACK_LENGTH && i.lane >= 0 && i.lane <= 2));
  }
});

test('poyga taxminan 60 soniya, mahorat g‘alaba beradi', (t) => {
  const avg = [1, 0.7, 0.4, null].map((skill) => {
    const runs = Array.from({ length: 40 }, (_, s) => drive(s, skill));
    const mean = (k) => runs.reduce((a, r) => a + r[k], 0) / runs.length;
    t.diagnostic(`mahorat ${skill}: ${mean('time').toFixed(1)}s, nitro ${mean('pickups').toFixed(1)}`);
    for (const r of runs) assert.ok(r.time > 48 && r.time < 80, `vaqt ${r.time}`);
    return mean('time');
  });
  assert.ok(avg[0] < avg[1] && avg[1] < avg[2] && avg[2] < avg[3]);
});

test('nitro bosib turilganda ishlaydi va tugaydi', () => {
  const a = run(new Car(EMPTY), 5);
  assert.equal(a.tank, NITRO_START);
  const b = new Car(EMPTY);
  b.wantNitro = true;
  run(b, 5);
  assert.equal(b.tank, 0);
  assert.ok(b.d > a.d + 15);
});

test('burilishda ichki yo‘lak tez, sherik orqasida tezlashadi', () => {
  const track = { turns: [{ from: 0, to: 9999, side: 1 }], items: [] };
  assert.ok(turnAt(track, 5));
  const lane = (dir) => { const c = new Car(track); c.steer(dir); return run(c, 5).d; };
  assert.ok(lane(1) > lane(-1) + 30);
  const c = new Car(EMPTY);
  run(c, 5, () => ({ d: c.d + 20, lanePos: 1 }));
  assert.ok(c.drafting && c.tank > NITRO_START && c.d > run(new Car(EMPTY), 5).d + 15);
});
