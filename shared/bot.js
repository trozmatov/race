import { BRAKE, SLIP_MARGIN } from './constants.js';

/** Kompyuter haydovchi. Har qadamdan oldin chaqiriladi. skill 0..1 */
export function driveBot(car, skill, rnd = Math.random) {
  if (car.finishTime !== null) return;
  const b = (car.bot ??= { thinkAt: 0, turn: null, early: 0 });
  const next = car.ahead();
  car.gas = true;

  // Tormoz: har burilish uchun bir marta qaror qiladi. Mohiri kech bosadi, uquvsizi juda erta yoki kechikib
  if (next && next.turn !== b.turn) {
    b.turn = next.turn;
    b.early = rnd() < (1 - skill) * 0.45 ? -20 : 3 + (1 - skill) * 40 * rnd(); // metr
  }
  const over = next ? car.v - car.limit(next.turn) : 0;
  const need = next ? (car.v ** 2 - car.limit(next.turn) ** 2) / (2 * BRAKE * car.model.brake) : 0;
  car.brake = over > (car.brake ? 0 : SLIP_MARGIN) && next.turn.from - car.d < need + b.early;

  const far = !next || next.dist > 95;
  if (car.canShoot && !car.burning && !car.turn && far && rnd() < 0.002 + skill * 0.02) car.shoot();

  // Burilish yaqin bo'lsa ichki yo'lakka, to'g'ri yo'lda ⚡ tomon
  if (car.t < b.thinkAt) return;
  b.thinkAt = car.t + 0.35 + (1 - skill) * 0.8 * rnd();
  if (rnd() > skill) return;
  if (next && next.dist < 25) return car.steer(next.turn.side);
  const item = car.track.items.find((i) => i.d > car.d + 4);
  if (item && item.d - car.d < 60) car.steer(Math.sign(item.lane - car.lane));
}
