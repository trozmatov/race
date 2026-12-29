// Telefonni rul kabi qiyshaytirib burish (giroskop). Faqat https manzilda ishlaydi: brauzerlar qoidasi.
const KEY = 'poyga.giroskop';
const DEAD = 2.5, FULL = 20; // gradus: shungacha to'g'ri yuradi; shunda rul to'la buriladi
const SMOOTH = 0.4;

const touch = window.matchMedia('(pointer: coarse)').matches;
/** Telefon yoki planshetmi: tugma faqat shularda ko'rinadi */
export const canTilt = touch && (!window.isSecureContext || 'DeviceOrientationEvent' in window);
let on = true, listening = false, granted = false, seenAt = -1e9, wheel = 0;
try { on = localStorage.getItem(KEY) !== '0'; } catch { /* xotira yopiq */ }

export const isTilt = () => on;
/** Datchik hozir haqiqatan ma'lumot beryaptimi */
export const tiltLive = () => on && performance.now() - seenAt < 1000;
/** Rul: -1 chapga .. 1 o'ngga */
export const tiltWheel = () => (tiltLive() ? wheel : 0);

/** Telefon og'ishi (gradus, o'ngga musbat). Tik yoki yotiq ushlansa ham bir xil: og'irlik yo'nalishidan olinadi. */
export function leanOf(beta, gamma, angle = 0) {
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b); // "tepa" yo'nalishi telefon o'qlarida
  const right = { 0: x, 90: -y, 180: -x, 270: y }[(angle + 360) % 360] ?? x;
  return -Math.asin(Math.max(-1, Math.min(1, right))) * 180 / Math.PI;
}
export const wheelOf = (lean) => Math.sign(lean) * Math.min(1, Math.max(0, Math.abs(lean) - DEAD) / (FULL - DEAD)) ** 1.25;

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('deviceorientation', (e) => {
    if (e.beta === null || e.gamma === null) return; // datchik yo'q
    const target = wheelOf(leanOf(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0));
    wheel = tiltLive() ? wheel + (target - wheel) * SMOOTH : target;
    seenAt = performance.now();
  });
}

/** Tugma bosilganda chaqiriladi: iPhone ruxsatni faqat bosish paytida so'raydi. Qaytadi: 'ok' | 'http' | 'denied' | 'off' */
export async function enableTilt() {
  if (!canTilt || !on) return 'off';
  if (!window.isSecureContext) return 'http';
  if (granted) return 'ok';
  listen(); // ba'zi brauzerlar ruxsatsiz ham beradi
  try {
    const ask = DeviceOrientationEvent.requestPermission;
    if (ask && await ask.call(DeviceOrientationEvent) !== 'granted') return 'denied';
  } catch { return tiltLive() ? 'ok' : 'denied'; }
  granted = true;
  return 'ok';
}

export function toggleTilt() {
  on = !on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* e'tiborsiz */ }
  return on;
}
