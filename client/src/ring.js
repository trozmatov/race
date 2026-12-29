// Uzuk berish oynasi. Qoidalar serverda (server/room.js, giveRing), bu yerda faqat ko'rsatiladi.
import { RING_TEXT_MAX } from '../../shared/constants.js';
import { sound } from './audio.js';
import { Effects } from './effects.js';
import { buzz } from './haptics.js';
import { socket } from './net.js';
import { drawBox, prepare } from './ringart.js';

const $ = (id) => document.getElementById(id);
const SPARKS = ['#ffe14a', '#f6d67e', '#ffffff', '#e2b650'];
const send = (action, extra) => { if (socket.connected) socket.emit('ring', { do: action, ...extra }); };

let box = null; // quticha rasmi
let lid = 0; // 0 yopiq .. 1 ochiq
let frame = 0;
let stage = null; // oxirgi ko'rsatilgan bosqich
let effects = null;

export function initRing() {
  box = prepare($('ring-box').querySelector('canvas'));
  effects = new Effects();
  $('ring-input').maxLength = RING_TEXT_MAX;
  $('btn-ring').onclick = compose;
  $('ring-box').onclick = () => send('open');
  $('ring-form').onsubmit = (e) => {
    e.preventDefault();
    send('give', { text: $('ring-input').value });
  };
  $('ring').addEventListener('cancel', (e) => { // Esc: javob kutilayotgan bo'lsa yopilmaydi
    e.preventDefault();
    if (!pending(stage)) closeRing();
  });
}

const pending = (s) => s === 'closed' || s === 'open';

export function closeRing() {
  cancelAnimationFrame(frame);
  effects?.clear();
  stage = null;
  if ($('ring').open) $('ring').close();
}

function compose() {
  stage = 'compose';
  $('ring-input').value = '';
  view({ title: 'Uzuk berish', hint: 'Raqibingizga quticha boradi. Uni o‘zi ochadi va javob beradi.', form: true, open: 1, actions: [['Orqaga', 'plain', closeRing]] });
}

/** Har bir xona holatidan keyin (natija ekranida) chaqiriladi. */
export function paintRing(state, myId) {
  const me = state.players.find((p) => p.id === myId);
  const peer = state.players.find((p) => p.id !== myId);
  const { ring } = state;
  $('btn-ring').hidden = !peer || peer.ring || me.ringSent || pending(ring?.stage);
  $('btn-ring').disabled = !peer?.connected;
  if (!ring || !peer) {
    if (stage === 'compose' ? !peer?.connected || peer.ring : stage) closeRing();
    return;
  }
  const before = stage;
  if (ring.stage === before) return; // o'zgarmadi: animatsiya qaytadan boshlanmasin
  // Oldingi javob: faqat kutib turganda ko'rsatiladi, sahifa yangilansa qaytmaydi
  if (!pending(ring.stage) && !pending(before)) return;
  stage = ring.stage;

  if (ring.to === myId) {
    if (stage === 'closed') {
      view({ title: `${peer.name} sizga nimadir berdi`, hint: 'Ochish uchun qutichani bosing', tap: true });
      sound.pickup();
      buzz('ring');
    } else if (stage === 'open') {
      view({
        title: 'Bu uzuk sizga!', text: ring.text, open: 1, from: before ? 0 : 1,
        actions: [['Qabul qilaman', 'yellow', () => send('yes')], ['Hozir emas', 'plain', () => send('no')]],
      });
      sound.sparkle();
      buzz('ring');
    } else if (stage === 'yes') accepted('Uzuk sizniki!', ring.text, 'Ismingiz yonida 💍 turadi, jangda qo‘lingizda ko‘rinadi.');
    else closeRing();
    return;
  }
  const back = [['Qaytarib olish', 'plain', () => send('take')]];
  if (stage === 'closed') view({ title: 'Quticha yuborildi', text: ring.text, hint: `${peer.name} ochishini kutyapmiz…`, actions: back });
  else if (stage === 'open') {
    view({ title: `${peer.name} qutichani ochdi`, text: ring.text, hint: 'Javobini kutyapmiz…', open: 1, from: 0, actions: back });
    sound.pickup();
  } else if (stage === 'yes') accepted(`${peer.name} qabul qildi!`, ring.text, 'Endi uning ismi yonida 💍 turadi.');
  else view({ title: `${peer.name}: hozir emas`, hint: 'Uzuk o‘zingizda qoldi.', from: 1, actions: [['Yaxshi', 'plain', closeRing]] });
}

function accepted(title, text, hint) {
  view({ title, text, hint, open: 1, from: 1, sparks: true, actions: [['Yopish', 'plain', closeRing]] });
  sound.win();
  buzz('finish');
}

/** open: qopqoq holati; from: harakat qayerdan boshlanadi (berilmasa, darhol) */
function view({ title, text = '', hint = '', form = false, tap = false, open = 0, from = open, sparks = false, actions = [] }) {
  $('ring-title').textContent = title;
  $('ring-text').textContent = text;
  $('ring-text').hidden = !text;
  $('ring-hint').textContent = hint;
  $('ring-hint').hidden = !hint;
  $('ring-form').hidden = !form;
  $('ring-box').disabled = !tap;
  $('ring-actions').replaceChildren(...actions.map(([label, kind, run]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${kind}`;
    b.textContent = label;
    b.onclick = run;
    return b;
  }));
  $('ring-actions').hidden = !actions.length;
  if (!$('ring').open) $('ring').showModal();
  document.activeElement?.blur(); // telefonda klaviatura o'zi chiqmasin, Enter tasodifan javob bermasin
  animate(from, open, sparks);
}

function animate(from, to, sparks) {
  cancelAnimationFrame(frame);
  effects.clear();
  lid = effects.calm ? to : from;
  drawBox(box, lid);
  const canvas = $('ring-sparks'), g = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  g.scale(ratio, ratio);
  let last = performance.now(), next = 0, left = !sparks ? 0 : effects.calm ? 1 : 9;
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (lid !== to) {
      lid = to > lid ? Math.min(to, lid + dt * 1.1) : Math.max(to, lid - dt * 1.6);
      drawBox(box, lid);
    }
    if (left && (next -= dt) <= 0) { // salyut
      next = 0.32;
      left--;
      effects.burst(w * (0.15 + Math.random() * 0.7), h * (0.1 + Math.random() * 0.4), SPARKS, 36, Math.min(w, 520) * 0.6);
    }
    g.clearRect(0, 0, w, h);
    effects.draw(g, dt);
    if (lid !== to || left || effects.list.length) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
