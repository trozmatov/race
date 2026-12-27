// Poygadan keyingi hazil unvonlar. Har biri: [belgi, nom, sabab, vazn]. Vazn 0 bo'lsa mos emas,
// kattasi yutadi. s: { won, start, clean, early, late, turns, drift, shots, tank, pickups, draft, lead, reacts }
const RULES = [
  (s) => ['🚀', 'Raketa start', 'chiroq bilan birga otildi', s.start === 'perfect' ? 3 : 0],
  (s) => ['🐇', 'Shoshqaloq', 'sanoq tugashini kutmadi', s.start === 'early' ? 5 : 0],
  (s) => ['⚙️', 'Soat mexanizmi', `${s.clean} ta toza uzatma, xatosiz`, s.clean >= 8 && !s.early && !s.late ? 8 : 0],
  (s) => ['🔧', 'Uzatma dushmani', `${s.early + s.late} marta adashdi`, s.early + s.late >= 5 ? 3 + s.early + s.late - 5 : 0],
  (s) => ['🌀', 'Drift ustasi', `${s.turns} burilishning hammasida sirpandi`, s.turns >= 5 && s.drift > 0.95 ? 6 : 0],
  (s) => ['🧱', 'Burilishni ko‘rmagan', 'strelkalar begona bo‘lib qoldi', s.turns >= 5 && s.drift < 0.3 ? 6 : 0],
  (s) => ['🔥', 'Nitro ochko‘zi', `${s.shots} ta zarba`, s.shots >= 13 ? 5 : 0],
  (s) => ['🐿️', 'Nitro xasisi', 'marraga to‘la bak bilan keldi', s.tank > 0.66 ? 6 : 0],
  (s) => ['⚡', 'Chaqmoq ovchisi', `${s.pickups} ta ⚡ yig‘di`, s.pickups >= 13 ? 4 : 0],
  (s) => ['👤', 'Raqib soyasi', `${Math.round(s.draft)} soniya orqadan ergashdi`, s.draft >= 5 ? 5 : 0],
  (s) => ['😜', 'Emoji ustasi', `${s.reacts} ta reaksiya yubordi`, s.reacts >= 6 ? 7 : 0],
  (s) => ['👑', 'Yo‘l egasi', 'deyarli boshidan oxirigacha oldinda', s.won && s.lead > 0.85 ? 5 : 0],
  (s) => ['🎬', 'Oxirgi soniya qahramoni', 'orqada kelib, marrada yutdi', s.won && s.lead < 0.3 ? 9 : 0],
  (s) => ['😴', 'Erta quvongan', 'oldinda edi, lekin marrani boy berdi', !s.won && s.lead > 0.65 ? 9 : 0],
  (s) => ['🏁', 'Halol haydovchi', 'qoidani buzmadi, shoshilmadi', 1],
  (s) => ['🎵', 'Sayrga chiqqan', 'yo‘ldan zavq oldi', s.won ? 0 : 1.5],
];
const LOST = { emoji: '🐌', name: 'Yo‘lda qolib ketgan', why: 'marra hali ham kutyapti' };

/**
 * Ikki o'yinchiga ikki xil unvon. list: [{ stats | null, won, last }], last: oldingi unvoni (takrorlanmasin).
 */
export function pickTitles(list) {
  const taken = new Set();
  return list.map(({ stats, won, last }) => {
    if (!stats) return LOST;
    const [emoji, name, why] = RULES.map((rule) => rule({ ...stats, won }))
      .filter(([, title, , weight]) => weight > 0 && !taken.has(title))
      .sort((a, b) => score(b, last) - score(a, last))[0];
    taken.add(name);
    return { emoji, name, why };
  });
}
const score = ([, name, , weight], last) => weight - (name === last ? 4 : 0);

const NUMBERS = { clean: 40, early: 40, late: 40, turns: 40, drift: 1, shots: 60, tank: 1, pickups: 60, draft: 200, lead: 1, reacts: 400 };

/** Mijozdan kelgan statistika: faqat kutilgan sonlar qoladi. */
export function cleanStats(raw) {
  const s = { start: ['perfect', 'early'].includes(raw?.start) ? raw.start : null };
  for (const [key, max] of Object.entries(NUMBERS)) {
    const n = Number(raw?.[key]);
    s[key] = Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
  }
  return s;
}
