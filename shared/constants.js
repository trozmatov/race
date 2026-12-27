// Server va brauzer uchun umumiy qoidalar. Balansni shu yerdan sozlang.

export const LANES = 3;
export const TRACK_LENGTH = 3150; // metr (taxminan 60 soniya)

// Uzatmalar: [eng katta tezlik m/s, motor aylanishi to'lguncha soniya]
export const GEARS = [[24, 0.9], [33, 1.05], [40, 1.25], [47, 1.5], [53, 1]];
export const TURN_GEAR = 2; // burilishda shu uzatmagacha tushadi (0 dan sanaladi: 3-uzatma)
export const ROLL_SPEED = 21; // gaz bosilmasa ham mashina shuncha tezlikda dumalaydi
export const GREEN = [0.66, 0.88]; // aylanishning yashil zonasi: shu yerda gaz qo'yib yuborilsa, toza almashadi
export const REDLINE_WAIT = 0.7; // qizilda shuncha soniya ushlansa, uzatma o'zi (sekinlashib) almashadi
export const SHIFT_KICK = 7; // toza almashtirish qo'shadigan tezlik
export const SHIFT_NITRO = 0.07;

export const TURN_SPEED = 42;
export const TURN_BONUS = 0.08; // burilishda ichki yo'lak shuncha tez, tashqisi shuncha sekin
export const DRIFT_TIME = 1.5; // shundan uzoq ushlansa, mashina sirpanib chiqadi
export const DRIFT_MIN = 0.35; // DRIFT_TIME ulushi: bundan qisqasi hisobga olinmaydi
export const DRIFT_KICK = 9;
export const DRIFT_NITRO = 0.09;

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

export const NAME_MAX = 14;
export const TASK_MAX = 100; // g'olib o'zi yozadigan shart uzunligi
