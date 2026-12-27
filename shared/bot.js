import { GREEN } from './constants.js';

/** Kompyuter haydovchi. Har qadamdan oldin chaqiriladi. skill 0..1 */
export function driveBot(car, skill, rnd = Math.random) {
  if (car.finishTime !== null) return;
  const b = (car.bot ??= { gear: -1, thinkAt: 0, turn: null });
  const turn = car.turn;

  // GAZ: har uzatmada bir marta qaror qiladi: yashilda bosadimi yoki o'tkazib yuboradimi
  if (b.gear !== car.gear || turn !== b.turn) b.pressAt = rnd() < skill ? GREEN[0] + 0.03 + rnd() * 0.2 : 2;
  b.gear = car.gear;
  if (car.rpm >= b.pressAt) car.press();

  if (car.canShoot && !car.burning && !turn && rnd() < 0.002 + skill * 0.02) car.shoot();

  // Drift: qanchalik mohir bo'lsa, shunchalik erta ushlaydi
  if (turn !== b.turn) {
    b.turn = turn;
    b.driftAt = car.t + 0.2 + (1 - skill) * 3 * rnd();
    car.hold = 0;
  }
  if (turn) {
    if (!car.hold && car.t >= b.driftAt) {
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
