import { turnAt } from './track.js';

/** Kompyuter haydovchi. Har qadamdan oldin chaqiriladi. skill 0..1 */
export function driveBot(car, skill, rnd = Math.random) {
  if (car.finishTime !== null) return;
  car.wantNitro = car.burning ? car.tank > 0.02 : car.tank > 1.15 - skill * 0.45;
  if (car.t < (car.thinkAt ?? 0)) return;
  car.thinkAt = car.t + 0.35 + (1 - skill) * 0.8 * rnd();
  if (rnd() > skill) return;
  const turn = turnAt(car.track, car.d + 10);
  const item = car.track.items.find((i) => i.d > car.d + 4);
  let goal = turn ? turn.side + 1 : car.lane;
  if (item && item.d - car.d < 34 && Math.abs(item.lane - goal) < 2) goal = item.lane;
  car.steer(Math.sign(goal - car.lane));
}
