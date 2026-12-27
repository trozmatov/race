// Vibratsiya: Android brauzerlarida ishlaydi, iPhone'da Safari ruxsat bermaydi (tugma ham ko'rinmaydi).
// Yashil zona boshlanganda ATAYLAB yo'q: faqat bitta telefonda ishlasa, adolatsiz ustunlik bo'lardi.
const KEY = 'poyga.vibratsiya';
const PATTERNS = { // ms: titrash, tanaffus, titrash...
  shift: 25, drift: [25, 45, 25], nitro: 130, react: 15, finish: [70, 50, 160], photo: 90,
};

export const canVibrate = 'vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches;
let on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch { /* xotira yopiq */ }

export const isVibrating = () => on;

export function buzz(name) {
  if (canVibrate && on) navigator.vibrate(PATTERNS[name]);
}

export function toggleVibration() {
  on = !on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* e'tiborsiz */ }
  if (on) buzz('shift');
  else navigator.vibrate(0);
  return on;
}
