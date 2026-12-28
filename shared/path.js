import { BODY, touches, WALK } from './duel.js';

const CELL = 3; // yo'l topish katagi

/** Maydonda yurib o'tsa bo'ladigan yo'l topadi: robot va ko'zni eshikka burish uchun. */
export class Paths {
  constructor(arena) {
    this.arena = arena;
  }

  /** Eng qisqa yo'l (kataklar bo'yicha kenglikka qidirish): [{ x, y }] */
  find(begin, goal) {
    const { w, h, blocks } = this.arena;
    const nx = Math.floor(w / CELL), ny = Math.floor(h / CELL);
    const crates = blocks.filter((b) => b.hp > 0).length;
    if (this.crates !== crates) { // quti sinsa, yangi yo'l ochiladi
      this.crates = crates;
      this.free = Array.from({ length: nx * ny }, (_, i) => {
        const x = (i % nx + 0.5) * CELL, y = (Math.floor(i / nx) + 0.5) * CELL;
        return x > BODY && y > BODY && x < w - BODY && y < h - BODY && !blocks.some((b) => touches(b, x, y, WALK + 0.1));
      });
    }
    const { free } = this;
    const at = (i) => ({ x: (i % nx + 0.5) * CELL, y: (Math.floor(i / nx) + 0.5) * CELL });
    const nearest = (p, other) => { // teng uzoqlikda bo'lsa, ikkinchi uchiga yaqinrog'i: tomonlar teng bo'lsin
      let best = -1, far = Infinity;
      for (let i = 0; i < free.length; i++) {
        if (!free[i]) continue;
        const c = at(i), d = Math.hypot(c.x - p.x, c.y - p.y) + Math.hypot(c.x - other.x, c.y - other.y) * 1e-3;
        if (d < far) [best, far] = [i, d];
      }
      return best;
    };
    const start = nearest(begin, goal), end = nearest(goal, begin);
    const from = new Int32Array(free.length).fill(-1);
    from[end] = end;
    const queue = [end]; // oxiridan boshlab: yo'l to'g'ri tartibda chiqadi
    for (let q = 0; q < queue.length && from[start] < 0; q++) {
      const i = queue[q], cx = i % nx;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const j = i + dx + dy * nx;
        if (cx + dx < 0 || cx + dx >= nx || !free[j] || from[j] >= 0) continue;
        if (dx && dy && !(free[i + dx] && free[i + dy * nx])) continue; // burchakni kesmaydi
        from[j] = i;
        queue.push(j);
      }
    }
    if (from[start] < 0) return [];
    const route = [];
    for (let i = start; i !== end; i = from[i]) route.push(at(from[i]));
    return route;
  }

  /** Yo'lda to'g'ri yurib borsa bo'ladigan eng uzoq nuqta (ko'pi bilan far birlik) yoki null. */
  ahead(from, to, far = 45) {
    let best = null;
    for (const p of this.find(from, to)) {
      const dx = p.x - from.x, dy = p.y - from.y, dist = Math.hypot(dx, dy), n = Math.ceil(dist);
      if (dist > far) break;
      let clear = true;
      for (let i = 1; i <= n && clear; i++) clear = !this.arena.blocks.some((b) => touches(b, from.x + dx * i / n, from.y + dy * i / n, WALK));
      if (!clear && best) break;
      best = p;
    }
    return best;
  }
}
