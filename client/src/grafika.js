// Uchala o'yinning ranglari, yorug'ligi, effektlari va grafika darajalari. Ko'rinishni shu yerdan sozlang.
// O'yin qoidalari bu yerda EMAS: ular shared/ papkasida.

// --- Kamon: "Oltin soat" ---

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

/**
 * Kayfiyatlar: har manzaraning quyoshi va osmoni.
 * dir: quyoshga yo'nalish; sun, sky, ground: yorug'lik kuchi; haze, peach, gold: ufq ranglari; cream: bulut va quyosh; night: osmon tepasi.
 * fog: quyuqligi; clouds, hills, stars, disc: 0..1; windows: tungi derazalar yonishi; headlights: mashina chiroqlari.
 */
export const MOODS = {
  kamon: { ...LIGHT, haze: PALETTE.haze, peach: PALETTE.peach, gold: PALETTE.gold, cream: PALETTE.cream, night: PALETTE.night, clouds: 0.85, hills: 1, grain: true },

  // Poyga: kamera -y tomonga qaraydi
  shahar: {
    dir: [-0.55, -0.4, 0.75], sun: [0.5, 0.6, 1.02], sky: [0.27, 0.3, 0.52], ground: [0.2, 0.16, 0.25],
    haze: '#39377a', peach: '#6a4a94', gold: '#a06ab8', cream: '#e6ecff', night: '#0a1030',
    fog: 0.0062, fogFrom: 70, fogMax: 0.9, clouds: 0.3, hills: 0, stars: 1, disc: 0.9, windows: 3, headlights: 1,
  },
  chol: {
    dir: [-0.66, -0.36, 0.5], sun: [2.7, 1.85, 1.05], sky: [0.46, 0.45, 0.58], ground: [0.46, 0.3, 0.19],
    haze: '#d79f80', peach: '#f4bd8a', gold: '#ffd590', cream: '#fff4da', night: '#4a6fae',
    fog: 0.0045, fogFrom: 70, fogMax: 0.85, clouds: 0.4, hills: 0.4, disc: 1,
  },
  qor: {
    dir: [0.62, -0.42, 0.55], sun: [1.75, 1.6, 1.42], sky: [0.5, 0.6, 0.84], ground: [0.42, 0.47, 0.6],
    haze: '#8fabd2', peach: '#c3d3ea', gold: '#f6dfc4', cream: '#ffffff', night: '#3f6bb0',
    fog: 0.0062, fogFrom: 60, fogMax: 0.88, clouds: 0.7, hills: 1.35, disc: 0.5,
  },
  samarqand: {
    dir: [0.68, -0.3, 0.68], sun: [2.45, 2.05, 1.45], sky: [0.42, 0.52, 0.72], ground: [0.36, 0.3, 0.24],
    haze: '#a3bcd4', peach: '#eccfa6', gold: '#ffe0a4', cream: '#fff8e6', night: '#2a66b8',
    fog: 0.0036, fogFrom: 90, fogMax: 0.8, clouds: 0.75, hills: 0.5, disc: 0.8,
  },

  // Jang xaritalari
  jangQasr: {
    dir: [0.62, 0.38, 0.62], sun: [2.5, 1.75, 1.05], sky: [0.44, 0.47, 0.66], ground: [0.32, 0.27, 0.22],
    haze: '#a98fae', peach: '#f3b98c', gold: '#ffcf88', cream: '#fff3da', night: '#33548f',
    fog: 0.0026, fogFrom: 90, fogMax: 0.6, clouds: 0.85, hills: 0.55, disc: 0.8,
  },
  jangOmbor: {
    dir: [0.7, 0.32, 0.5], sun: [2.3, 1.42, 0.95], sky: [0.4, 0.4, 0.6], ground: [0.28, 0.23, 0.25],
    haze: '#8a6f9c', peach: '#e59a7c', gold: '#ffba78', cream: '#ffe9cc', night: '#2a3468',
    fog: 0.0036, fogFrom: 70, fogMax: 0.6, clouds: 0.9, hills: 0.3, disc: 0.9,
  },
  jangShahar: {
    dir: [0.5, 0.42, 0.76], sun: [0.55, 0.65, 1.05], sky: [0.25, 0.28, 0.47], ground: [0.19, 0.16, 0.25],
    haze: '#33357a', peach: '#61478e', gold: '#9a68b4', cream: '#e9efff', night: '#0a1030',
    fog: 0.0046, fogFrom: 60, fogMax: 0.7, clouds: 0.3, hills: 0, stars: 1, disc: 1, windows: 3,
  },
  jangQor: {
    dir: [0.6, 0.4, 0.55], sun: [1.75, 1.55, 1.35], sky: [0.48, 0.58, 0.82], ground: [0.4, 0.45, 0.58],
    haze: '#92add2', peach: '#c6d5ea', gold: '#f7e0c6', cream: '#ffffff', night: '#3f6bb0',
    fog: 0.0046, fogFrom: 50, fogMax: 0.7, clouds: 0.7, hills: 1.1, disc: 0.5,
  },
};

/** Poyga: kamera va effektlar */
export const RACE = {
  back: 17, high: 15.6, pitch: 0.3, horizon: 0.46, zoom: 1.12, lens: 0.82, // kamera mashinadan shuncha orqada va tepada; lens: keng ekranda ham shundan kattalashmaydi
  follow: 0.45, // kamera yo'lak almashganda qanchalik ergashadi
  nitroBack: 4, nitroZoom: 0.9, // nitroda uzoqlashadi, ko'rish kengayadi
  photo: { side: 8, ahead: 12.5, high: 9, pitch: 0.42 }, // foto-finish kamerasi
  rim: 0.5, view: 330, // metr: narsalar shu masofada paydo bo'ladi
};

/** Jang: to'pponcha va bo'yoq */
export const DUEL = { rim: 0.6, splash: 22, shake: 0.5, gun: { x: 1.0, y: 3.9, z: -3.15, size: 0.48 } }; // gun: qo'ldagi to'pponchaning o'rni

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

let time = 0, frames = 0;

export const quality = {
  /** Tanlangan daraja yoki null (Avto) */
  get picked() { return picked; },
  get id() { return picked ?? auto; },
  pick(id) {
    picked = QUALITY[id] ? id : null;
    try { picked ? localStorage.setItem(KEY, picked) : localStorage.removeItem(KEY); } catch { /* e'tiborsiz */ }
  },
  /** Har kadrda chaqiriladi: 2 soniyalik o'rtacha FPS ni o'lchaydi */
  tick(dt) {
    if (dt >= 0.05) return; // sahifa to'xtab turgan bo'lishi mumkin
    time += dt;
    if (++frames && time < 2) return;
    this.fps = frames / time;
    this.measure(this.fps);
    time = frames = 0;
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
