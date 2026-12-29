// Ovozlar WebAudio bilan jonli hosil qilinadi, tashqi fayl yo'q.
const KEY = 'poyga.ovozsiz';
let ctx = null;
let out = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* xotira yopiq bo'lishi mumkin */ }

/** Brauzer ovozga faqat foydalanuvchi bosganidan keyin ruxsat beradi. */
export function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (!ctx) {
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* e'tiborsiz */ }
  if (out) out.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}

function tone(freq, dur, { type = 'square', at = 0, to = freq, vol = 0.2 } = {}) {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  amp.gain.setValueAtTime(vol, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + dur);
}

function noise(dur, { freq = 800, to = freq, vol = 0.4, type = 'lowpass' } = {}) {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(vol, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(amp).connect(out);
  src.start(t);
}

export const sound = {
  click: () => tone(520, 0.07, { vol: 0.12 }),
  count: () => tone(440, 0.16),
  go: () => tone(880, 0.45, { vol: 0.24 }),
  lane: () => tone(300, 0.05, { type: 'triangle', to: 380, vol: 0.1 }),
  pickup: () => [700, 1050].forEach((f, i) => tone(f, 0.09, { at: i * 0.06, vol: 0.13 })),
  empty: () => tone(200, 0.15, { type: 'triangle', to: 120, vol: 0.2 }),
  nitro() {
    tone(180, 0.55, { type: 'sawtooth', to: 1100, vol: 0.16 });
    noise(0.5, { freq: 500, to: 5000, vol: 0.16, type: 'bandpass' });
  },
  box: () => [520, 780, 660, 990].forEach((f, i) => tone(f, 0.08, { type: 'triangle', at: i * 0.05, vol: 0.2 })),
  bump() {
    noise(0.14, { freq: 700, to: 160, vol: 0.5 });
    tone(150, 0.12, { type: 'triangle', to: 70, vol: 0.3 });
  },
  jump: () => tone(260, 0.5, { type: 'sine', to: 760, vol: 0.2 }),
  land: () => noise(0.18, { freq: 420, to: 110, vol: 0.5 }),
  slip: () => tone(1300, 0.6, { type: 'sine', to: 260, vol: 0.2 }),
  peel: () => tone(420, 0.16, { type: 'sine', to: 180, vol: 0.28 }),
  shield: () => [520, 780, 1170].forEach((f, i) => tone(f, 0.3, { type: 'sine', at: i * 0.05, vol: 0.14 })),
  magnet: () => tone(120, 0.8, { type: 'sawtooth', to: 420, vol: 0.14 }),
  shift() {
    [600, 900].forEach((f, i) => tone(f, 0.08, { type: 'triangle', at: i * 0.05, vol: 0.22 }));
    noise(0.12, { freq: 1800, to: 500, vol: 0.12, type: 'bandpass' });
  },
  clean() {
    [700, 940, 1250].forEach((f, i) => tone(f, 0.1, { type: 'triangle', at: i * 0.06, vol: 0.2 }));
    noise(0.25, { freq: 2600, to: 900, vol: 0.12, type: 'bandpass' });
  },
  weak: () => tone(330, 0.1, { type: 'triangle', to: 260, vol: 0.14 }),
  shoot(vol = 1) {
    tone(520, 0.09, { type: 'square', to: 190, vol: 0.13 * vol });
    noise(0.06, { freq: 1500, vol: 0.14 * vol, type: 'bandpass' });
  },
  hurt() {
    noise(0.22, { freq: 900, to: 200, vol: 0.4 });
    tone(260, 0.25, { type: 'triangle', to: 110, vol: 0.24 });
  },
  twang(vol = 1) { // kamon ipi
    tone(190, 0.28, { type: 'triangle', to: 120, vol: 0.3 * vol });
    noise(0.18, { freq: 2600, to: 700, vol: 0.2 * vol, type: 'bandpass' });
  },
  stick: () => { tone(300, 0.07, { type: 'sine', to: 140, vol: 0.3 }); tone(520, 0.09, { type: 'sine', at: 0.05, to: 900, vol: 0.14 }); }, // so'rg'ich yopishdi
  pop: () => { noise(0.08, { freq: 3000, vol: 0.5, type: 'highpass' }); tone(900, 0.12, { type: 'square', to: 200, vol: 0.14 }); },
  crate: () => noise(0.25, { freq: 1200, to: 250, vol: 0.3, type: 'bandpass' }),
  react: () => tone(620, 0.12, { type: 'sine', to: 980, vol: 0.2 }),
  sparkle: () => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.35, { type: 'sine', at: i * 0.09, vol: 0.13 })),
  photo() {
    noise(0.09, { freq: 5000, vol: 0.3, type: 'highpass' });
    tone(1200, 0.5, { type: 'triangle', at: 0.08, to: 300, vol: 0.16 });
  },
  finish: () => [660, 880].forEach((f, i) => tone(f, 0.18, { at: i * 0.12 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.16, { at: i * 0.13, vol: 0.18 })),
  lose: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 0.6 : 0.2, { type: 'triangle', at: i * 0.2, vol: 0.26 })),
};

// --- Motor: ohang tezlik va aylanishga bog'liq ---
let motor = null;

export function setEngine(speed, rpm, nitro) {
  if (ctx?.state !== 'running') return;
  if (!motor) {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'square';
    filter.type = 'lowpass';
    amp.gain.value = 0;
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(amp).connect(out);
    osc.start();
    sub.start();
    motor = { osc, sub, filter, amp };
  }
  const t = ctx.currentTime;
  const hz = 45 + speed * 0.8 + rpm * 95;
  motor.osc.frequency.setTargetAtTime(hz, t, 0.06);
  motor.sub.frequency.setTargetAtTime(hz / 2, t, 0.06);
  motor.filter.frequency.setTargetAtTime(nitro ? 900 : 380, t, 0.08);
  motor.amp.gain.setTargetAtTime(nitro ? 0.13 : 0.08, t, 0.1);
}

export function stopEngine() {
  if (!motor) return;
  const { osc, sub, amp } = motor;
  motor = null;
  amp.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  osc.stop(ctx.currentTime + 0.5);
  sub.stop(ctx.currentTime + 0.5);
}
