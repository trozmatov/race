/**
 * Mashinalar. Sonlar "sport"ga nisbatan ko'paytma: grip burilishdagi tezlik, mass turtishdagi og'irlik, exit burilishdan chiqishdagi turtki.
 * O'zgartirsangiz, testdagi "mashinalar teng" sinovi muvozanatni tekshiradi.
 */
const BASE = { top: 1, start: 1, grip: 1, exit: 1, shot: 1, draft: 1, mass: 1 };
export const CARS = [
  { id: 'sport', name: 'Sport', plus: 'Hammasi o‘rtacha, boshlashga qulay', minus: '' },
  { id: 'matiz', name: 'Matiz', plus: 'Burilishda tezroq yuradi', minus: 'yengil, to‘g‘ri yo‘lda biroz sekin', mass: 0.8, grip: 1.04, top: 0.975 },
  { id: 'drift', name: 'Drift', plus: 'Burilishdan otilib chiqadi', minus: 'nitrosi qisqaroq', exit: 1.3, shot: 0.8 },
  { id: 'muskul', name: 'Muskul', plus: 'Nitrosi uzunroq', minus: 'burilishdan sekinroq chiqadi', shot: 1.15, mass: 1.15, exit: 0.7 },
  { id: 'yuk', name: 'Yuk mashinasi', plus: 'Og‘ir: raqibni itaradi, orqasida tez', minus: 'sekin jo‘naydi', draft: 1.25, mass: 1.5, start: 0.8 },
].map((c) => ({ ...BASE, ...c }));

export const carById = (id) => CARS.find((c) => c.id === id) ?? CARS[0];
