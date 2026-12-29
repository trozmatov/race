// Server va brauzer uchun umumiy qoidalar. Balansni shu yerdan sozlang.

export const LANES = 3;
export const TRACK_LENGTH = 3150; // metr (taxminan 60 soniya)

export const TOP_SPEED = 54; // m/s, GAZ bilan
export const GAS_RATE = 1.15; // GAZda tezlashish keskinligi
export const COAST_RATE = 0.3; // hech narsa bosilmasa, sekinlashish

export const TURN_BONUS = 0.08; // burilishda ichki yo'lak shuncha tez, tashqisi shuncha sekin
export const INSIDE = 0.5; // burilishdan chiqishda o'rtadan shuncha ichkarida bo'lsa, mukofot (1: ichki yo'lak o'rtasi)
export const EXIT_KICK = 6; // ichkaridan o'tilgan burilishdan chiqishdagi turtki
export const EXIT_NITRO = 0.22;
export const START_SPEED = 26; // zo'r start

export const DRAFT_SPEED = 5; // sherik orqasida (havo oqimida) qo'shimcha tezlik
export const DRAFT_RANGE = [5, 42]; // metr
export const NITRO_SPEED = 64;
export const MAX_SPEED = NITRO_SPEED * (1 + TURN_BONUS) + DRAFT_SPEED;

export const NITRO_SHOTS = 3; // to'la bakdagi zarbalar
export const NITRO_SHOT_TIME = 1.1; // bitta zarba, soniya
export const NITRO_START = 1 / 3; // poyga boshidagi bak (0..1)
export const NITRO_PICKUP = 0.1;
export const NITRO_DRAFT_FILL = 0.06; // havo oqimida soniyasiga
export const PERFECT_START = 0.35; // "KETDIK!" dan keyin shuncha soniya ichida GAZ bosilsa
export const LANE_CHANGE_TIME = 0.16; // tugma bilan bitta qatorga o'tish vaqti
export const WHEEL_SPEED = 3.4; // rul to'la burilganda soniyasiga necha yo'lak

// Turtish: mashinalar shu yaqinlikda tegadi (metr va yo'lak ulushi)
export const TOUCH = { d: 10.5, lane: 0.56, push: 2.4 }; // push: itarilish, soniyasiga yo'lak
// Tramplin
export const RAMP = { long: 9, high: 2.6, lane: 0.55, air: 1.2, arc: 5, tilt: 0.45, flip: 9, trick: 0.34, kick: 6 }; // air: soniya; flip: aylanish, radian/soniya; tilt: rul shundan oshsa, aylanadi
// Sirli quti
export const SPIN_TIME = 0.7; // po'choqda sirg'alish
export const SPIN_SPEED = 28;
export const SHIELD_TIME = 9;
export const MAGNET_TIME = 2.2;
export const MAGNET_SPEED = 66;
export const GIFTS = { peel: ['🍉', 'Po‘choq'], shield: ['🛡️', 'Qalqon'], magnet: ['🧲', 'Magnit'] };

export const COUNTDOWN_MS = 3000;
export const STATE_HZ = 15; // holat sekundiga necha marta yuboriladi

export const CAR_COLORS = [
  { id: 'kok', name: 'Ko‘k', hex: '#22b8ff' },
  { id: 'yashil', name: 'Yashil', hex: '#35f28a' },
  { id: 'sariq', name: 'Sariq', hex: '#ffe14a' },
  { id: 'olov', name: 'To‘q sariq', hex: '#ff8a1f' },
  { id: 'qizil', name: 'Qizil', hex: '#ff3f4a' },
  { id: 'binafsha', name: 'Binafsha', hex: '#9b6bff' },
  { id: 'firuza', name: 'Firuza', hex: '#1fe5d0' },
  { id: 'oq', name: 'Oq', hex: '#eef3ff' },
];

/** Rang band bo'lsa, undan yaxshi ajralib turadigan boshqasi. */
const CONTRAST = {
  kok: 'sariq', yashil: 'olov', sariq: 'kok', olov: 'kok',
  qizil: 'yashil', binafsha: 'sariq', firuza: 'qizil', oq: 'qizil',
};
export const freeColor = (wanted, taken) => (wanted === taken ? CONTRAST[wanted] : wanted);

export const GAMES = [
  { id: 'poyga', name: 'Poyga', icon: '🏎️' },
  { id: 'boyoq', name: 'Bo‘yoq jangi', icon: '🎨' }, // katta xarita
  { id: 'tezkor', name: 'Tezkor jang', icon: '⚡' }, // kichik maydonlar
  { id: 'kamon', name: 'Kamon', icon: '🏹' }, // ikki minora
];
export const CUP_WINS = 3; // kubok uchun g'alabalar soni
export const PHOTO_FINISH_MS = 400; // farq shundan kam bo'lsa, marra sekin ko'rsatiladi
export const REACTIONS = ['😂', '😱', '👋', '🐢'];
export const REACT_GAP = 600; // ms: reaksiyalar orasidagi eng kam vaqt
export const THEMES = ['shahar', 'chol', 'qor', 'samarqand']; // yo'l manzaralari, navbat bilan

export const NAME_MAX = 14;
export const RING_TEXT_MAX = 60; // uzukka qo'shib yoziladigan so'z
export const TASK_MAX = 100; // g'olib o'zi yozadigan shart uzunligi
