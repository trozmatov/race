import { GREEN } from './constants.js';

/**
 * Mashinalar. Sonlar "sport"ga nisbatan ko'paytma, green esa yashil zonaning har tomonga kengayishi.
 * O'zgartirsangiz, testdagi "mashinalar teng" sinovi muvozanatni tekshiradi.
 */
const BASE = { green: 0, top: 1, start: 1, drift: 1, shot: 1, draft: 1 };
export const CARS = [
  { id: 'sport', name: 'Sport', plus: 'Hammasi o‘rtacha, boshlashga qulay', minus: '' },
  { id: 'matiz', name: 'Matiz', plus: 'Yashil zonasi keng', minus: 'tezligi biroz past', green: 0.07, top: 0.99 },
  { id: 'drift', name: 'Drift', plus: 'Driftdan kuchli turtki', minus: 'nitrosi qisqaroq', drift: 1.35, shot: 0.85 },
  { id: 'muskul', name: 'Muskul', plus: 'Nitrosi uzunroq', minus: 'driftdan foydasi kam', shot: 1.15, drift: 0.8 },
  { id: 'yuk', name: 'Yuk mashinasi', plus: 'Raqib orqasida juda tez', minus: 'sekin jo‘naydi', draft: 1.25, start: 0.6 },
].map((c) => ({ ...BASE, ...c }));

export const carById = (id) => CARS.find((c) => c.id === id) ?? CARS[0];
export const greenOf = (model) => [GREEN[0] - model.green, GREEN[1] + model.green];
