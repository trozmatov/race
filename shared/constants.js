// Server va brauzer uchun umumiy qoidalar. Balansni shu yerdan sozlang.

export const LANES = 3;
export const TRACK_LENGTH = 3150; // metr (taxminan 60 soniya)

export const TOP_SPEED = 54; // m/s, GAZ bilan
export const GAS_RATE = 1.15; // GAZda tezlashish keskinligi
export const COAST_RATE = 0.3; // hech narsa bosilmasa, sekinlashish
export const BRAKE = 42; // TORMOZ, m/s²

export const TURN_SPEED = 40; // burilishning xavfsiz tezligi: GAZ undan oshirmaydi, lekin tez kirilsa, mashina sirpanadi
export const TURN_BONUS = 0.08; // burilishda ichki yo'lak shuncha tez, tashqisi shuncha sekin
export const SLIP_MARGIN = 3; // xavfsiz tezlikdan shuncha oshsa ham ushlaydi
export const SLIP_TIME = 0.3; // undan tez kirgan mashina shuncha soniyada sirpanib ketadi
export const SKID_TIME = 0.8; // sirpanish davomi
export const SKID_SPEED = 22; // sirpanganda tushadigan tezlik
export const EXIT_KICK = 9; // toza burilishdan chiqishdagi turtki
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
