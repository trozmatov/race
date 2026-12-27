/**
 * Mashinalar. Sonlar "sport"ga nisbatan ko'paytma: grip burilishdagi xavfsiz tezlik, exit burilishdan chiqishdagi turtki.
 * O'zgartirsangiz, testdagi "mashinalar teng" sinovi muvozanatni tekshiradi.
 */
const BASE = { top: 1, start: 1, brake: 1, grip: 1, exit: 1, shot: 1, draft: 1 };
export const CARS = [
  { id: 'sport', name: 'Sport', plus: 'Hammasi o‘rtacha, boshlashga qulay', minus: '' },
  { id: 'matiz', name: 'Matiz', plus: 'Burilishda tezroq yuradi', minus: 'to‘g‘ri yo‘lda biroz sekin', grip: 1.02, top: 0.945 },
  { id: 'drift', name: 'Drift', plus: 'Burilishdan otilib chiqadi', minus: 'nitrosi qisqaroq', exit: 1.35, shot: 0.85 },
  { id: 'muskul', name: 'Muskul', plus: 'Nitrosi uzunroq', minus: 'tormozi sustroq', shot: 1.15, brake: 0.87 },
  { id: 'yuk', name: 'Yuk mashinasi', plus: 'Raqib orqasida juda tez', minus: 'sekin jo‘naydi', draft: 1.25, start: 0.8 },
].map((c) => ({ ...BASE, ...c }));

export const carById = (id) => CARS.find((c) => c.id === id) ?? CARS[0];
