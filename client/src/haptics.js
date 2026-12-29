// Vibratsiya: Android brauzerlarida ishlaydi, iPhone'da Safari ruxsat bermaydi (tugma ham ko'rinmaydi).
// "TORMOZ!" ogohlantirishida ATAYLAB yo'q: faqat bitta telefonda ishlasa, adolatsiz ustunlik bo'lardi.
const KEY = 'poyga.vibratsiya';
const PATTERNS = { // ms: titrash, tanaffus, titrash...
  shift: 25, clean: [25, 45, 25], skid: 160, nitro: 130, react: 15, finish: [70, 50, 160], photo: 90, ring: [60, 70, 60],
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
