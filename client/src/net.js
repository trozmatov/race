import { io } from 'socket.io-client';

const SESSION = 'poyga.xona';
export const socket = io({ reconnectionDelay: 400, reconnectionDelayMax: 2000, timeout: 8000 });

// --- Server soati: sanoq ikkala telefonda bir vaqtda tugashi uchun ---
let offset = 0;
export const serverNow = () => Date.now() + offset;

export async function syncClock(rounds = 5) {
  let best = Infinity;
  for (let i = 0; i < rounds; i++) {
    try {
      const sent = Date.now();
      const time = await socket.timeout(2000).emitWithAck('time', null);
      const rtt = Date.now() - sent;
      if (rtt < best) {
        best = rtt;
        offset = time + rtt / 2 - Date.now();
      }
    } catch { return; }
  }
}

export async function request(event, data) {
  try {
    return await socket.timeout(8000).emitWithAck(event, data);
  } catch {
    return { error: 'Server javob bermayapti. Internetni tekshirib, qayta urining.' };
  }
}

// --- Seans: sahifa yangilansa ham xonaga qaytish uchun (har oyna alohida) ---
export const session = {
  get() {
    try { return JSON.parse(sessionStorage.getItem(SESSION)); } catch { return null; }
  },
  set(value) {
    try {
      if (value) sessionStorage.setItem(SESSION, JSON.stringify(value));
      else sessionStorage.removeItem(SESSION);
    } catch { /* xotira yopiq bo'lishi mumkin */ }
  },
};
