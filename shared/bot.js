/** Kompyuter haydovchi. Har qadamdan oldin chaqiriladi. skill 0..1; peer: raqib mashina */
export function driveBot(car, skill, rnd = Math.random, peer = null) {
  if (car.finishTime !== null) return;
  const b = (car.bot ??= { thinkAt: 0, flew: false });
  const next = car.ahead(), gap = peer ? peer.d - car.d : 0;
  car.gas = true;
  if (car.air) { // uchgan zahoti bir marta aylanadi, uquvsizi ba'zan kechikadi
    if (!b.flew && rnd() < 0.004 + skill * 0.03) {
      b.flew = true;
      car.steer(rnd() < 0.5 ? -1 : 1);
    }
    return;
  }
  b.flew = false;
  if (car.canShoot && !car.burning && !car.magnet && rnd() < 0.001 + skill * 0.02) car.shoot();
  if (car.item && rnd() < 0.002 + skill * 0.012) {
    if (car.item === 'peel' ? gap < -10 && gap > -90 : true) car.use(peer);
  }

  if (car.t < b.thinkAt) return;
  b.thinkAt = car.t + 0.35 + (1 - skill) * 1.2 * rnd();
  if (rnd() > skill) return;
  const peel = car.peels.find((p) => p.d > car.d && p.d - car.d < 45 && Math.abs(p.l - car.lane) < 0.5);
  if (peel) return car.steer(car.lane >= 1.5 ? -1 : car.lane <= 0.5 ? 1 : rnd() < 0.5 ? -1 : 1);
  if (peer && Math.abs(gap) < 8 && Math.abs(peer.lanePos - car.lanePos) < 1.2 && rnd() < 0.3) return car.steer(Math.sign(peer.lanePos - car.lanePos) || 1); // turtadi
  // Burilish yaqin bo'lsa ichki yo'lakka, to'g'ri yo'lda eng yaqin foydali narsa tomon
  if (next && next.dist < 25) return car.steer(next.turn.side);
  const { items, ramps = [], boxes = [] } = car.track;
  let best = null;
  for (const list of [items, ramps, car.item ? [] : boxes]) for (const i of list) {
    if (i.d <= car.d + 8) continue;
    if (i.d > car.d + 60) break;
    if (!best || i.d < best.d || (i.d === best.d && Math.abs(i.lane - car.lane) < Math.abs(best.lane - car.lane))) best = i;
  }
  if (best && Math.abs(best.lane - car.lane) > 0.3) car.steer(Math.sign(best.lane - car.lane));
}
