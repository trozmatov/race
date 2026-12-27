// Server va brauzer uchun umumiy qoidalar. Balansni shu yerdan sozlang.

export const LANES = 3;
export const TRACK_LENGTH = 2900; // metr (taxminan 60 soniya)

export const BASE_SPEED = 40; // m/s
export const NITRO_SPEED = 62;
export const TURN_BONUS = 0.13; // burilishda ichki yo'lak shuncha tez, tashqisi shuncha sekin
export const DRAFT_SPEED = 6; // sherik orqasida (havo oqimida) qo'shimcha tezlik
export const DRAFT_RANGE = [5, 42]; // metr
export const MAX_SPEED = NITRO_SPEED * (1 + TURN_BONUS) + DRAFT_SPEED;

export const NITRO_BURN_TIME = 3; // to'la bak shuncha soniyaga yetadi
export const NITRO_START = 0.35; // poyga boshidagi bak (0..1)
export const NITRO_PICKUP = 0.2;
export const NITRO_DRAFT_FILL = 0.1; // havo oqimida soniyasiga
export const PERFECT_START = 0.35; // "KETDIK!" dan keyin shuncha soniya ichida NITRO bosilsa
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

export const NAME_MAX = 14;
export const TASK_MAX = 100; // g'olib o'zi yozadigan shart uzunligi
