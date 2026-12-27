// Natija ekranidagi shart bloki. Qoidalar serverda (server/forfeit.js), bu yerda faqat ko'rsatiladi.
import { TASK_MAX } from '../../shared/constants.js';
import { sound } from './audio.js';
import { serverNow, socket } from './net.js';

const $ = (id) => document.getElementById(id);
const LEVELS = { yengil: 'Yengil shart', orta: 'O‘rtacha shart', ogir: 'Kubok sharti', maxsus: 'Maxsus shart' };
const RULES = {
  yengil: 'Farq 1 soniyadan kam: yengil shart',
  orta: 'Farq 1 soniyadan ko‘p: o‘rtacha shart',
  ogir: '🏆 Kubok sharti: eng og‘iri!',
};
const send = (action, extra) => { if (socket.connected) socket.emit('forfeit', { do: action, ...extra }); };

let ticker = null;
let composing = false; // g'olib o'z shartini yozyapti

export function initForfeit() {
  $('ff-cards').querySelectorAll('button').forEach((b, card) => { b.onclick = () => send('card', { card }); });
  $('ff-text').maxLength = TASK_MAX;
  $('ff-form').onsubmit = (e) => {
    e.preventDefault();
    const text = $('ff-text').value.trim();
    if (!text) return $('ff-text').focus();
    send('custom', { text });
  };
}

function compose(on) {
  composing = on;
  send('writing', { on });
}

/** Sherik chiqib ketsa: shart matni o'qish uchun qoladi, tugmalar yo'qoladi. */
export function freezeForfeit() {
  clearInterval(ticker);
  $('ff-cards').hidden = $('ff-form').hidden = $('ff-timer').hidden = true;
  $('ff-head').textContent = '';
  $('ff-actions').replaceChildren();
}

/** Shart hali tugamagan bo'lsa true qaytaradi. */
export function paintForfeit(f, players, myId) {
  clearInterval(ticker);
  $('forfeit').hidden = !f;
  if (!f) return false;
  const iWon = f.winnerId === myId;
  const winner = players.find((p) => p.id === f.winnerId)?.name;
  const loser = players.find((p) => p.id === f.loserId)?.name;
  if (f.stage !== 'pick' || !iWon) composing = false;
  if (f.stage !== 'pick') $('ff-text').value = '';

  const task = f.tasks[Math.min(f.at, f.tasks.length - 1)];
  const picking = f.stage === 'pick';
  const count = f.tasks.length;
  $('ff-rule').textContent = picking ? RULES[f.level] + (f.voided ? ' Eski shart bekor.' : '') : '';
  $('ff-rule').hidden = !picking;
  $('ff-cards').hidden = !picking || composing;
  $('ff-cards').querySelectorAll('button').forEach((b) => { b.disabled = !iWon; });
  $('ff-form').hidden = !composing;
  $('ff-task').hidden = picking || !task;
  if (!picking && task) {
    $('ff-label').textContent = LEVELS[task.level] + (count > 1 ? ` · ${Math.min(f.at + 1, count)}/${count}` : '');
    if ($('ff-task-text').textContent !== task.text) $('ff-task-text').textContent = task.text;
    $('ff-task').classList.toggle('off', f.stage === 'done');
  }

  const doubled = count + 1;
  let head = '';
  let actions = [];
  if (picking) {
    const extra = count ? ` Oldingi ${count} ta shart ham qoladi.` : '';
    if (iWon) {
      head = (composing ? `${loser} uchun shart yozing.` : `Bitta kartani oching: ${loser} uchun shart.`) + extra;
      if (!composing) actions = [['O‘zim yozaman', 'plain', () => { compose(true); repaint(); $('ff-text').focus(); }]];
      else actions = [['Kartalarga qaytish', 'plain', () => { compose(false); repaint(); }]];
      actions.push(['Kechirdim', 'plain', () => send('forgive')]);
    } else head = (f.writing ? `${winner} sizga o‘zi shart yozyapti… ✍️` : `${winner} sizga karta tanlayapti…`) + extra;
  } else if (f.stage === 'offer') {
    if (iWon) {
      head = f.redo ? `${loser} qaytadan bajaradi.` : f.canGamble ? `${loser} qaror qilyapti…` : `${loser} boshlashini kutyapmiz…`;
      actions = [['Kechirdim', 'plain', () => send('forgive')]];
    } else {
      head = f.redo ? `${winner} qaytadan so‘radi!` : f.refused ? `${winner} revanshga rozi bo‘lmadi.` : '';
      actions = [[task.sec ? `Boshladim (${clock(task.sec)})` : 'Va’da beraman!', 'green', () => send('start')]];
      if (f.canGamble) {
        actions.push(['Ikki karra yoki hech narsa!', 'blue', () => send('gamble')]);
        head = `Tavakkal qilsangiz: yutsangiz shart bekor, yutqazsangiz ${doubled} ta bo‘ladi.`;
      }
    }
  } else if (f.stage === 'asked') {
    if (iWon) {
      head = `${loser} tavakkal qilyapti! Siz yutsangiz ${doubled} ta shart, yutqazsangiz shart bekor.`;
      actions = [['Qabul, poygaga!', 'green', () => send('accept')], ['Yo‘q, shartni bajar', 'plain', () => send('refuse')]];
    } else head = `${winner} javobini kutyapmiz…`;
  } else if (f.stage === 'doing') {
    if (iWon) {
      head = f.endAt ? `${loser} bajaryapti. Siz hakamsiz!` : `${loser} va’da berdi. Ishonasizmi?`;
      actions = [[f.endAt ? 'Bajarildi!' : 'Ishondim!', 'green', () => send('approve')]];
      if (f.canRedo) actions.push(['Qayta!', 'plain', () => send('redo')]);
      actions.push(['Kechirdim', 'plain', () => send('forgive')]);
    } else head = f.endAt ? `Qani, boshlang! ${winner} baholaydi.` : `${winner} javobini kutyapmiz…`;
  } else {
    head = {
      done: iWon ? `${loser} qarzini uzdi!` : 'Barakalla, qarz uzildi!',
      forgiven: iWon ? `Siz ${loser}ni kechirdingiz.` : `${winner} sizni kechirdi. Omadingiz bor ekan!`,
      cancelled: iWon ? `${loser} tavakkal qilib yutdi: shart bekor!` : 'Tavakkal o‘zini oqladi: shart bekor!',
    }[f.outcome];
  }
  $('ff-head').textContent = head;
  $('ff-head').hidden = !head;
  $('ff-actions').replaceChildren(...actions.map(([label, kind, run]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${kind}`;
    b.textContent = label;
    b.onclick = run;
    return b;
  }));
  paintTimer(f, task);
  return f.stage !== 'done';

  function repaint() { paintForfeit(f, players, myId); }
}

function paintTimer(f, task) {
  const el = $('ff-timer');
  el.hidden = !(f.stage === 'doing' && f.endAt);
  if (el.hidden) return;
  let before = Infinity;
  const tick = () => {
    const left = Math.max(0, Math.ceil((f.endAt - serverNow()) / 1000));
    el.querySelector('b').textContent = left ? clock(left) : 'Vaqt tugadi!';
    el.querySelector('i').style.setProperty('--p', Math.min(1, left / task.sec));
    if (left !== before && before !== Infinity) {
      if (!left) sound.go();
      else if (left <= 3) sound.count();
    }
    before = left;
    if (!left) clearInterval(ticker);
  };
  ticker = setInterval(tick, 200);
  tick();
}

const clock = (sec) => (sec < 60 ? `${sec} s` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
