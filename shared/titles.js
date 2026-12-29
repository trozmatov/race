// Poygadan keyingi hazil unvonlar. Har biri: [belgi, nom, sabab, vazn]. Vazn 0 bo'lsa mos emas,
// kattasi yutadi. s: { won, start, clean, turns, shots, tank, pickups, draft, bumps, flips, slips, lead, reacts }
const RULES = [
  (s) => ['🚀', 'Raketa start', 'chiroq bilan birga otildi', s.start === 'perfect' ? 3 : 0],
  (s) => ['🐇', 'Shoshqaloq', 'sanoq tugashini kutmadi', s.start === 'early' ? 5 : 0],
  (s) => ['🌀', 'Burilish ustasi', `${s.turns} burilishning hammasini ichkaridan o‘tdi`, s.turns >= 5 && s.clean === s.turns ? 7 : 0],
  (s) => ['🧭', 'Aylanma yo‘l ishqibozi', `${s.turns - s.clean} burilishda ichkariga kirmadi`, s.turns >= 5 && s.clean <= 2 ? 8 : 0],
  (s) => ['🤸', 'Akrobat', `havoda ${s.flips} marta aylandi`, s.flips >= 3 ? 5 + s.flips / 2 : 0],
  (s) => ['🥊', 'Bamper ustasi', `raqibni ${s.bumps} marta turtdi`, s.bumps >= 4 ? 6 : 0],
  (s) => ['🍉', 'Tarvuz muxlisi', `po‘choqda ${s.slips} marta sirg‘aldi`, s.slips >= 2 ? 7 : 0],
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
// Bo'yoq jangi. s: { won, shots, landed, walls, crates, moved, taken, behind, gift }
const DUEL_RULES = [
  (s) => ['⌚', 'Soat egasi', 'soatni yigirma soniya qo‘ldan chiqarmadi', s.gift ? 20 : 0],
  (s) => ['🎯', 'Mergan', `${s.shots} otishdan ${s.landed} tasi tegdi`, s.landed >= 3 && s.landed / s.shots >= 0.3 ? 7 : 0],
  (s) => ['🖌️', 'Devor rassomi', `devorlarni ${s.walls} marta bo‘yadi`, s.walls >= 14 ? 3 + s.walls / 10 : 0],
  (s) => ['🚿', 'Bo‘yoq quvuri', `${s.shots} marta otdi`, s.shots >= 28 ? 5 : 0],
  (s) => ['🗿', 'Haykal', 'joyidan deyarli qimirlamadi', s.moved < 250 ? 6 : 0],
  (s) => ['🦋', 'Kapalak', 'bir joyda turmadi', s.moved > 1300 ? 4 : 0],
  (s) => ['📦', 'Quti kushandasi', `${s.crates} ta qutini sindirdi`, s.crates >= 3 ? 4.5 : 0],
  (s) => ['🧼', 'Top-toza', 'unga bitta ham bo‘yoq tegmadi', s.won && !s.taken ? 10 : 0],
  (s) => ['🔥', 'Kuldan chiqqan', `${s.behind} ochko ortda qolib, yutdi`, s.won && s.behind >= 2 ? 9 : 0],
  (s) => ['😴', 'Erta quvongan', 'oldinda edi, lekin boy berdi', !s.won && s.ahead >= 2 ? 9 : 0],
  (s) => ['🌈', 'Yuruvchi rasm', 'boshdan-oyoq bo‘yaldi', !s.won ? 2 : 0],
  (s) => ['😎', 'Sovuqqon', 'shoshmasdan ishini qildi', 1],
  (s) => ['🎨', 'Havaskor rassom', 'san’at qurbon talab qiladi', 1],
];
// Kamon. s: { won, shots, landed, heads, balloons, runs, taken, behind, ahead, held }
const ARCHER_RULES = [
  (s) => ['🍎', 'Vilgelm Tell', `${s.heads} marta naq boshidan`, s.heads >= 2 ? 6 + s.heads : 0],
  (s) => ['🏹', 'Robin Gud', `${s.shots} o‘qdan ${s.landed} tasi nishonda`, s.landed >= 3 && s.landed / s.shots >= 0.5 ? 8 : 0],
  (s) => ['🎈', 'Bayram buzar', `${s.balloons} ta sharni yordi`, s.balloons >= 2 ? 5 + s.balloons : 0],
  (s) => ['🐿️', 'Olmaxon', 'devor ortida tinim bilmadi', s.runs >= 10 ? 5 : 0],
  (s) => ['🌬️', 'Shamolga otuvchi', `${s.shots - s.landed - s.balloons} ta o‘q shamolga ketdi`, s.shots - s.landed - s.balloons >= 8 ? 4.5 : 0],
  (s) => ['🧘', 'Sabrli mergan', 'shoshmasdan nishonga oldi', s.shots >= 4 && s.held / s.shots > 1.8 ? 4 : 0],
  (s) => ['🛡️', 'Yengilmas', 'unga bitta ham o‘q tegmadi', s.won && !s.taken ? 10 : 0],
  (s) => ['🔥', 'Kuldan chiqqan', `${s.behind} ochko ortda qolib, yutdi`, s.won && s.behind >= 3 ? 9 : 0],
  (s) => ['😴', 'Erta quvongan', 'oldinda edi, lekin boy berdi', !s.won && s.ahead >= 3 ? 9 : 0],
  (s) => ['🦔', 'Tipratikan', `${s.taken} ta o‘q yopishdi`, s.taken >= 3 ? 3 : 0],
  (s) => ['😎', 'Sovuqqon', 'qo‘li titramadi', 1],
  (s) => ['🎓', 'Shogird kamonchi', 'keyingi safar albatta tegadi', 1],
];
const LOST = { emoji: '🐌', name: 'Yo‘lda qolib ketgan', why: 'marra hali ham kutyapti' };

/**
 * Ikki o'yinchiga ikki xil unvon. list: [{ stats | null, won, last }], last: oldingi unvoni (takrorlanmasin).
 */
export function pickTitles(list, rules = RULES) {
  const taken = new Set();
  return list.map(({ stats, won, last }) => {
    if (!stats) return LOST;
    const [emoji, name, why] = rules.map((rule) => rule({ ...stats, won }))
      .filter(([, title, , weight]) => weight > 0 && !taken.has(title))
      .sort((a, b) => score(b, last) - score(a, last))[0];
    taken.add(name);
    return { emoji, name, why };
  });
}
const score = ([, name, , weight], last) => weight - (name === last ? 4 : 0);

const NUMBERS = { clean: 40, turns: 40, shots: 60, tank: 1, pickups: 60, draft: 200, bumps: 99, flips: 30, slips: 30, lead: 1, reacts: 400 };

/** players: Duel yoki Archery o'yinchilari, winner: 0 | 1 | null, last: [oldingi unvonlar] */
export function duelTitles(players, winner, last = [], game = '') {
  return pickTitles(players.map((p, i) => ({
    stats: { ...p.stats, ahead: players[1 - i].stats.behind }, won: i === winner, last: last[i],
  })), game === 'kamon' ? ARCHER_RULES : DUEL_RULES);
}

/** Mijozdan kelgan statistika: faqat kutilgan sonlar qoladi. */
export function cleanStats(raw) {
  const s = { start: ['perfect', 'early'].includes(raw?.start) ? raw.start : null };
  for (const [key, max] of Object.entries(NUMBERS)) {
    const n = Number(raw?.[key]);
    s[key] = Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
  }
  return s;
}
