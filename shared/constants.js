// Server va brauzer uchun umumiy qoidalar. Balansni shu yerdan sozlang.

export const LANES = 3;
export const TRACK_LENGTH = 3150; // metr (taxminan 60 soniya)

// Uzatmalar: [eng katta tezlik m/s, motor aylanishi to'lguncha soniya]
export const GEARS = [[26, 1.3], [36, 1.6], [45, 2], [54, 1]];
export const TURN_GEAR = 2; // burilishda shu uzatmagacha tushadi (0 dan sanaladi: 3-uzatma)
export const GREEN = [0.6, 0.9]; // aylanishning yashil zonasi: shu yerda GAZ bosilsa, toza almashadi
export const REDLINE_WAIT = 0.4; // qizilda shuncha soniya turgach, uzatma o'zi (mukofotsiz) almashadi
export const SHIFT_KICK = 10; // toza almashtirish qo'shadigan tezlik
export const SHIFT_NITRO = 0.12;

export const TURN_SPEED = 42;
export const TURN_BONUS = 0.08; // burilishda ichki yo'lak shuncha tez, tashqisi shuncha sekin
export const DRIFT_TIME = 1.7; // burilishda jami shuncha soniya ushlansa, drift to'la
export const DRIFT_MIN = 0.25; // bundan kam ulushi hisobga olinmaydi
export const DRIFT_KICK = 14; // burilishdan chiqishdagi turtki
export const DRIFT_NITRO = 0.18;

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
export const LANE_CHANGE_TIME = 0.16; // bitta qatorga o'tish vaqti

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
];
export const CUP_WINS = 3; // kubok uchun g'alabalar soni
export const PHOTO_FINISH_MS = 400; // farq shundan kam bo'lsa, marra sekin ko'rsatiladi
export const REACTIONS = ['😂', '😱', '👋', '🐢'];
export const REACT_GAP = 600; // ms: reaksiyalar orasidagi eng kam vaqt
export const THEMES = ['shahar', 'chol', 'qor', 'samarqand']; // yo'l manzaralari, navbat bilan

export const NAME_MAX = 14;
export const TASK_MAX = 100; // g'olib o'zi yozadigan shart uzunligi
