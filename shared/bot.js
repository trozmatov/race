import { DRIFT_TIME, GREEN } from './constants.js';

/** Kompyuter haydovchi. Har qadamdan oldin chaqiriladi. skill 0..1 */
export function driveBot(car, skill, rnd = Math.random) {
  if (car.finishTime !== null) return;
  const b = (car.bot ??= { gear: -1, gasAt: 0, thinkAt: 0, turn: null });
  const turn = car.turn;

  // GAZ: har uzatmada bir marta qaror qiladi: yashilda qo'yib yuboradimi yoki kechikadimi
  if (b.gear !== car.gear) {
    b.gear = car.gear;
    b.release = rnd() < skill ? GREEN[0] + 0.02 + rnd() * 0.16 : 2;
  }
  if (!turn && car.gas && car.rpm >= b.release && car.gear < 4) {
    car.gas = false;
    b.gasAt = car.t + 0.09 + rnd() * 0.12;
  } else if (car.t >= b.gasAt) car.gas = true;

  if (car.canShoot && !car.burning && !turn && rnd() < 0.002 + skill * 0.02) car.shoot();

  // Drift
  if (turn !== b.turn) {
    b.turn = turn;
    b.driftAt = car.t + 0.15 + (1 - skill) * rnd();
    b.driftFor = DRIFT_TIME * (rnd() < skill ? 0.72 + rnd() * 0.2 : 0.3 + rnd() * 0.8);
    b.drifts = rnd() < skill + 0.2 ? 2 : 0;
    car.hold = 0;
  }
  if (turn) {
    if (car.hold && (car.drift >= b.driftFor || car.driftUsed)) {
      car.hold = 0;
      b.drifts--;
      b.driftAt = car.t + 0.15 + (1 - skill) * 0.5;
    } else if (!car.hold && b.drifts > 0 && car.t >= b.driftAt) {
      car.hold = turn.side;
      car.steer(turn.side);
    }
    return;
  }

  // To'g'ri yo'lda ⚡ tomon
  if (car.t < b.thinkAt) return;
  b.thinkAt = car.t + 0.35 + (1 - skill) * 0.8 * rnd();
  if (rnd() > skill) return;
  const item = car.track.items.find((i) => i.d > car.d + 4);
  if (item && item.d - car.d < 60) car.steer(Math.sign(item.lane - car.lane));
}
