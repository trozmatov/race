// "Oltin soat": Kamon o'yinining ranglari, yorug'ligi, effektlari va grafika sozlamasi. Ko'rinishni shu yerdan sozlang.
// O'yin qoidalari bu yerda EMAS: ular shared/archery.js da.

export const PALETTE = {
  night: '#22335c', // osmon tepasi, soyalar, panellar
  haze: '#8c7ba8', // tog'lar, uzoqdagi narsalar
  gold: '#ffc36b', // quyosh nuri, to'la kuch
  stone: '#cbb694', // qal'a
  forest: '#3f6b52', // archalar, o't
  ember: '#e4503a', // o'q uchi, shar, tegish
  // yordamchi tuslar
  peach: '#f6b48a', cream: '#fff1d6', ink: '#141c33', grass: '#8f9a55', roof: '#9c4a3c', wood: '#9a6233', leather: '#6b3f26', skin: '#bd7d56', hair: '#3a261b', iron: '#aab2c4', river: '#6f8fb4', ivy: '#4e7346',
};

export const LIGHT = {
  // quyosh: o'yinchining yon-orqasidan, past. x dunyoda bir xil: bir o'yinchiga o'ngdan, ikkinchisiga chapdan tushadi
  dir: [0.74, 0.46, 0.5],
  sun: [2.3, 1.62, 0.98], sky: [0.36, 0.41, 0.62], ground: [0.3, 0.22, 0.19],
  rim: 0.75, // raqibning chetki yorug'ligi
  fog: 0.0042, fogFrom: 45, fogMax: 0.86,
};

export const FX = {
  hit: 26, head: 44, wall: 16, balloon: 40, // zarralar soni
  motes: 22, // havodagi barg va changlar
  trail: 0.16, // soniya: o'q izining uzunligi
  slowTime: 0.45, slowRate: 0.3, // boshga tekkanda effektlar shuncha vaqt shuncha sekin yuradi (o'yin vaqti o'zgarmaydi)
  shakeHead: 0.5, shakeHurt: 0.7,
  popup: 1.15, // "+1" yozuvi necha soniya suzadi
  stringTime: 0.55, // ip titrashi
  wobble: 0.6, // sanchilgan o'q titrashi
};

/** dpr: piksel zichligi chegarasi; shadow: soya xaritasi; taps: soya yumshoqligi; relief: tosh va yog'och bo'rtmasi; plants, particles: 0..1 */
export const QUALITY = {
  past: { name: 'Past', dpr: 1, shadow: 0, taps: 0, relief: false, plants: 0.35, particles: 0.4 },
  orta: { name: 'O‘rta', dpr: 1.5, shadow: 1024, taps: 4, relief: true, plants: 0.7, particles: 0.7 },
  yuqori: { name: 'Yuqori', dpr: 2, shadow: 2048, taps: 9, relief: true, plants: 1, particles: 1 },
};
const LEVELS = Object.keys(QUALITY);
const SLOW_FPS = 38; // "Avto" shundan sekinlashsa, bir daraja pasaytiradi

const KEY = 'kamon.grafika';
let picked = null;
try { picked = localStorage.getItem(KEY); } catch { /* xotira yopiq */ }
if (!QUALITY[picked]) picked = null;
let auto = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'orta' : 'yuqori';

export const quality = {
  /** Tanlangan daraja yoki null (Avto) */
  get picked() { return picked; },
  get id() { return picked ?? auto; },
  pick(id) {
    picked = QUALITY[id] ? id : null;
    try { picked ? localStorage.setItem(KEY, picked) : localStorage.removeItem(KEY); } catch { /* e'tiborsiz */ }
  },
  /** Avto rejimda o'rtacha FPS past bo'lsa, bir daraja tushadi. */
  measure(fps) {
    const i = LEVELS.indexOf(auto);
    if (!picked && fps < SLOW_FPS && i > 0) auto = LEVELS[i - 1];
  },
};

/** HTML qismi (hisob, tugmalar, natija) ham shu ranglardan foydalanadi. */
export function paintVars(el) {
  for (const [name, color] of Object.entries(PALETTE)) el.style.setProperty(`--k-${name}`, color);
}
