import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { io as connect } from 'socket.io-client';
import { createApp } from '../server/app.js';
import { Deck, fillNames, levelOf, TASKS } from '../server/tasks.js';
import { cleanStats, pickTitles } from '../shared/titles.js';
import { CAR_COLORS, TRACK_LENGTH } from '../shared/constants.js';

const ALI = { name: 'Ali', color: 'kok' };
const LOLA = { name: 'Lola', color: 'yashil' };

async function setup(t, timing) {
  const srv = createApp({ timing });
  srv.http.listen(0);
  await once(srv.http, 'listening');
  const clients = [];
  t.after(() => {
    clients.forEach((c) => c.disconnect());
    srv.io.close();
  });
  const client = async () => {
    const c = connect(`http://localhost:${srv.http.address().port}`, { forceNew: true, transports: ['websocket'] });
    clients.push(c);
    c.on('room:state', (s) => { c.state = s; });
    await once(c, 'connect');
    c.ask = (event, data) => c.timeout(2000).emitWithAck(event, data);
    return c;
  };
  return { srv, client };
}

async function pair(env) {
  const a = await env.client();
  const b = await env.client();
  const ra = await a.ask('room:create', ALI);
  const rb = await b.ask('room:join', { ...LOLA, code: ra.state.code });
  return { a, b, ra, rb, code: ra.state.code };
}

async function begin(a, b) {
  const starts = Promise.all([once(a, 'race:start'), once(b, 'race:start')]);
  a.emit('ready', true);
  b.emit('ready', true);
  return (await starts).map(([x]) => x);
}

/** Vaqtni kutmaslik uchun poyga boshini orqaga suramiz. */
const rewind = (srv, code, s) => { srv.rooms.get(code).race.startAt -= s * 1000; };

test('kirish: majburiy maydonlar, topilmagan va to‘la xona', async (t) => {
  const env = await setup(t);
  const { code } = await pair(env);
  assert.match(code, /^\d{4}$/);
  const c = await env.client();
  assert.match((await c.ask('room:join', { ...ALI, code })).error, /to‘la/);
  assert.match((await c.ask('room:join', { ...ALI, code: '0000' })).error, /topilmadi/);
  assert.ok((await c.ask('room:create', { ...ALI, name: '  ' })).error);
  assert.ok((await c.ask('room:create', { ...ALI, color: '' })).error);
  assert.ok((await c.ask('room:create', null)).error);
});

test('poyga: bir xil seed, holat uzatish, g‘olib, hisob va qayta boshlash', async (t) => {
  const env = await setup(t);
  const { a, b, ra, rb, code } = await pair(env);
  const [sa, sb] = await begin(a, b);
  assert.equal(sa.seed, sb.seed);
  assert.equal(sa.startAt, sb.startAt);

  rewind(env.srv, code, 70);
  const got = once(b, 'peer:state');
  a.emit('state', { t: 1, d: 30, l: 1, v: 40, n: 0.5, f: 0 });
  assert.equal((await got)[0].d, 30);

  // imkonsiz sakrash va buzuq ma'lumot rad etiladi
  a.emit('state', { t: 1.1, d: 2000, l: 1, v: 40, n: 0.5, f: 0 });
  a.emit('state', null);
  a.emit('state', { t: 'x' });
  await sleep(40);
  assert.equal(env.srv.rooms.get(code).players[0].state.d, 30);

  for (const c of [a, b]) c.emit('state', { t: 57, d: TRACK_LENGTH - 5, l: 1, v: 40, n: 0.5, f: 0 });
  const res = once(a, 'race:result');
  await b.ask('finish', { ms: 61000 }); // birinchi yetib kelgan xabar g'olib degani emas
  await a.ask('finish', { ms: 58500 });
  const [r] = await res;
  assert.equal(r.winnerId, ra.id);
  assert.deepEqual(r.times, { [ra.id]: 58500, [rb.id]: 61000 });
  assert.equal(a.state.forfeit.level, 'orta');
  assert.deepEqual(a.state.players.map((p) => p.score), [1, 0]);

  a.emit('ready', true);
  b.emit('ready', true);
  await sleep(40);
  assert.equal(a.state.phase, 'result'); // shart hal bo'lmaguncha yangi poyga yo'q
  a.emit('forfeit', { do: 'forgive' });
  await sleep(40);
  assert.equal(b.state.forfeit.outcome, 'forgiven');

  a.emit('ready', true);
  await sleep(40);
  assert.equal(a.state.phase, 'result'); // bitta odam bossa boshlanmaydi
  const [again, againB] = await begin(a, b);
  assert.deepEqual([again.you, again.peer, againB.you, againB.peer], [null, null, null, null]);
  assert.notEqual(again.seed, sa.seed);
  assert.deepEqual(a.state.players.map((p) => p.score), [1, 0]);
});

test('ikki mashina bir xil rangda bo‘lmaydi', async (t) => {
  const env = await setup(t);
  for (const { id } of CAR_COLORS) {
    const a = await env.client();
    const b = await env.client();
    const { state } = await a.ask('room:create', { ...ALI, color: id });
    const joined = await b.ask('room:join', { ...LOLA, color: id, code: state.code });
    const [first, second] = joined.state.players.map((p) => p.color);
    assert.equal(first, id);
    assert.notEqual(second, id);
    assert.ok(CAR_COLORS.some((c) => c.id === second));
  }
});

test('aldab tez marraga yetib bo‘lmaydi', async (t) => {
  const env = await setup(t);
  const { a, b, code } = await pair(env);
  await begin(a, b);
  await a.ask('finish', { ms: 1000 });
  assert.equal(env.srv.rooms.get(code).players[0].finish, null);
});

test('ikkinchi o‘yinchi marraga yetmasa ham poyga tugaydi', async (t) => {
  const env = await setup(t, { finishWait: 60 });
  const { a, b, ra, rb, code } = await pair(env);
  await begin(a, b);
  rewind(env.srv, code, 70);
  a.emit('state', { t: 57, d: TRACK_LENGTH - 5, l: 1, v: 40, n: 0.5, f: 0 });
  a.emit('finish', { ms: 58000 });
  const [r] = await once(a, 'race:result');
  assert.equal(r.winnerId, ra.id);
  assert.equal(r.times[rb.id], null);
});

test('uzilgan o‘yinchi holati bilan qaytadi', async (t) => {
  const env = await setup(t, { raceGrace: 500 });
  const { a, b, ra, code } = await pair(env);
  const [sa] = await begin(a, b);
  rewind(env.srv, code, 20);
  a.emit('state', { t: 10, d: 300, l: 2, v: 40, n: 0.5, f: 0 });
  await sleep(30);
  a.disconnect();
  await sleep(50);
  assert.equal(b.state.players[0].connected, false);
  const a2 = await env.client();
  const back = await a2.ask('room:rejoin', { code, token: ra.token });
  assert.equal(back.id, ra.id);
  assert.equal(back.race.seed, sa.seed);
  assert.equal(back.race.you.d, 300);
  await sleep(600);
  assert.equal(b.state.players.length, 2);
});

test('qaytmagan o‘yinchi haqida xabar chiqadi, bo‘sh xona o‘chadi', async (t) => {
  const env = await setup(t, { raceGrace: 80, idleGrace: 80 });
  const { a, b, ra, code } = await pair(env);
  await begin(a, b);
  const left = once(b, 'peer:left');
  a.disconnect();
  const [msg] = await left;
  assert.deepEqual(msg, { name: 'Ali', reason: 'timeout', wasRacing: true });
  const c = await env.client();
  assert.ok((await c.ask('room:rejoin', { code, token: ra.token })).error);
  b.disconnect();
  await sleep(160);
  assert.equal(env.srv.rooms.size, 0);
});

/** Poygani berilgan vaqtlar bilan tugatadi (null = yetib kelmadi). */
async function finishRace(env, code, a, b, ta, tb) {
  rewind(env.srv, code, 90);
  const res = once(a, 'race:result');
  for (const [c, ms] of [[a, ta], [b, tb]]) {
    if (ms === null) continue;
    c.emit('state', { t: ms / 1000 - 0.2, d: TRACK_LENGTH - 5, l: 1, v: 40, n: 0.5, f: 0 });
    await c.ask('finish', { ms: ms });
  }
  await res;
  await sleep(20);
}

async function act(c, action, extra) {
  c.emit('forfeit', { do: action, ...extra });
  await sleep(30);
  return c.state.forfeit;
}

test('shart: g‘olib karta ochadi, yutqazgan bajaradi, g‘olib tasdiqlaydi', async (t) => {
  const env = await setup(t);
  const { a, b, code, rb } = await pair(env);
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 58600);
  assert.equal(a.state.forfeit.level, 'yengil');
  assert.ok(!('cards' in b.state.forfeit)); // yopiq kartalar mijozga ketmaydi

  // navbati bo'lmagan yoki buzuq harakatlar o'tmaydi
  assert.equal((await act(b, 'card', { card: 0 })).stage, 'pick');
  assert.equal((await act(a, 'card', { card: 7 })).stage, 'pick');
  assert.equal((await act(a, 'constructor')).stage, 'pick');
  assert.equal((await act(a, 'custom', { text: ' <> ' })).stage, 'pick');
  a.emit('forfeit', null);

  let f = await act(a, 'card', { card: 1 });
  assert.equal(f.stage, 'offer');
  assert.match(f.tasks[0].text, /Lola/);
  assert.equal((await act(a, 'approve')).stage, 'offer');
  f = await act(b, 'start');
  assert.equal(f.stage, 'doing');
  assert.ok(Math.abs(f.endAt - Date.now() - f.tasks[0].sec * 1000) < 500);
  assert.equal((await act(b, 'approve')).stage, 'doing'); // o'zini o'zi tasdiqlay olmaydi

  // qayta ulangan o'yinchi shartni ko'radi
  const b2 = await env.client();
  const back = await b2.ask('room:rejoin', { code, token: rb.token });
  assert.equal(back.state.forfeit.stage, 'doing');

  for (let i = 0; i < 2; i++) {
    f = await act(a, 'redo');
    assert.equal(f.stage, 'offer');
    assert.equal(f.canGamble, false); // boshlagach tavakkal yo'q
    await act(b2, 'start');
  }
  assert.equal((await act(a, 'redo')).stage, 'doing'); // ko'pi bilan ikki marta
  f = await act(a, 'approve');
  assert.deepEqual([f.stage, f.outcome], ['done', 'done']);
});

test('shart: g‘olib o‘zi yozadi', async (t) => {
  const env = await setup(t);
  const { a, b, code } = await pair(env);
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 58600);
  await act(a, 'writing', { on: true });
  assert.equal(b.state.forfeit.writing, true);
  const f = await act(a, 'custom', { text: `  <b>Qo‘shiq\n ayt!${'x'.repeat(200)}` });
  assert.ok(f.tasks[0].text.startsWith('b Qo‘shiq ayt!x'));
  assert.equal(f.tasks[0].text.length, 100);
});

test('ikki karra yoki hech narsa: yutqazsa qo‘shiladi, yutsa bekor, ko‘pi bilan ikki marta', async (t) => {
  const env = await setup(t);
  const { a, b, ra, code } = await pair(env);
  const stake = async () => {
    assert.equal((await act(b, 'gamble')).stage, 'asked');
    const start = once(b, 'race:start');
    a.emit('forfeit', { do: 'accept' });
    assert.equal((await start)[0].staked, true);
  };
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 60000);
  await act(a, 'card', { card: 0 });
  await stake();
  await finishRace(env, code, a, b, 58000, 64000);
  let f = await act(a, 'card', { card: 0 });
  assert.deepEqual(f.tasks.map((x) => x.level), ['orta', 'orta']);
  await stake();
  await finishRace(env, code, a, b, 58000, 58500);
  f = await act(a, 'card', { card: 0 });
  assert.equal(f.tasks.length, 3);
  assert.equal(f.canGamble, false);
  assert.equal((await act(b, 'gamble')).stage, 'offer');
  for (let i = 0; i < 3; i++) {
    await act(b, 'start');
    f = await act(a, 'approve');
  }
  assert.equal(f.outcome, 'done');

  // yangi poyga: avval rad etish, keyingi safar tavakkal yutadi
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 60000);
  await act(a, 'card', { card: 0 });
  await act(b, 'gamble');
  f = await act(a, 'refuse');
  assert.deepEqual([f.stage, f.canGamble], ['offer', false]);
  await act(a, 'forgive');
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 60000);
  await act(a, 'card', { card: 0 });
  await stake();
  await finishRace(env, code, a, b, 60000, 58000);
  assert.equal(b.state.forfeit.outcome, 'cancelled');
  assert.equal(b.state.forfeit.winnerId, ra.id);
  const [again] = await begin(a, b);
  assert.equal(again.staked, false);
});

test('kubok: uchinchi g‘alabada og‘ir shart, tavakkalsiz, keyin hisob noldan', async (t) => {
  const env = await setup(t);
  const { a, b, ra, code } = await pair(env);
  const themes = new Set();
  for (let i = 1; i <= 3; i++) {
    const [info] = await begin(a, b);
    themes.add(info.theme);
    await finishRace(env, code, a, b, 58000, 58100);
    assert.equal(a.state.players[0].score, i);
    assert.equal(a.state.forfeit.cup, i === 3);
    if (i < 3) await act(a, 'forgive');
  }
  assert.equal(themes.size, 3); // manzara har safar boshqa
  assert.equal(a.state.forfeit.level, 'ogir');
  assert.equal(a.state.players[0].cups, 1);
  assert.equal(env.srv.rooms.get(code).result.cup, true);
  assert.equal((await act(a, 'card', { card: 0 })).canGamble, false);
  await act(a, 'forgive');
  await begin(a, b);
  await sleep(20);
  assert.deepEqual(a.state.players.map((p) => [p.score, p.cups]), [[0, 1], [0, 0]]);
  assert.equal(a.state.players[0].id, ra.id);
});

test('kubok tavakkal poygasida hal bo‘lsa: eski shart bekor, yangi shart sobiq g‘olibga', async (t) => {
  const env = await setup(t);
  const { a, b, rb, code } = await pair(env);
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 58100);
  await act(a, 'card', { card: 0 });
  env.srv.rooms.get(code).players[1].score = 2;
  await act(b, 'gamble');
  await act(a, 'accept');
  await finishRace(env, code, a, b, 58100, 58000);
  const f = b.state.forfeit;
  assert.deepEqual([f.winnerId, f.stage, f.cup, f.voided, f.tasks.length], [rb.id, 'pick', true, true, 0]);
});

test('mashina: noto‘g‘risi sportga tushadi, poygalar orasida almashadi, poygada yo‘q', async (t) => {
  const env = await setup(t);
  const a = await env.client();
  const b = await env.client();
  const { state } = await a.ask('room:create', { ...ALI, car: 'tank' });
  assert.equal(state.players[0].car, 'sport');
  await b.ask('room:join', { ...LOLA, car: 'yuk', code: state.code });
  a.emit('car', 'matiz');
  a.emit('car', 'constructor');
  await sleep(40);
  assert.deepEqual(b.state.players.map((p) => p.car), ['matiz', 'yuk']);
  await begin(a, b);
  a.emit('car', 'drift');
  await sleep(40);
  assert.equal(env.srv.rooms.get(state.code).players[0].car, 'matiz');
});

test('reaksiya raqibga boradi, tez-tez va noto‘g‘risi o‘tmaydi', async (t) => {
  const env = await setup(t);
  const { a, b } = await pair(env);
  const got = [];
  b.on('peer:react', (i) => got.push(i));
  a.emit('react', 0); // poygadan tashqarida
  await begin(a, b);
  for (const i of [9, 'constructor', null, 2, 1]) a.emit('react', i);
  await sleep(50);
  assert.deepEqual(got, [2]);
});

test('po‘choq raqibga boradi, uzoqdagi va juda tez-tez kelgani o‘tmaydi', async (t) => {
  const env = await setup(t);
  const { a, b } = await pair(env);
  const got = [], back = [];
  b.on('peer:peel', (p) => got.push(p));
  a.on('peer:slip', (id) => back.push(id));
  await begin(a, b);
  rewind(env.srv, [...env.srv.rooms.keys()][0], 70);
  a.emit('state', { t: 1, d: 30, l: 1, v: 40, n: 0.5, f: 0, z: 3, r: 99, h: 1 });
  for (const p of [null, { id: 1, d: 900, l: 1 }, { id: 2, d: 21, l: 7 }, { id: 3, d: 21, l: 1 }]) a.emit('race:peel', p);
  b.emit('race:slip', 'x');
  b.emit('race:slip', 2);
  await sleep(60);
  assert.deepEqual([got, back], [[{ id: 2, d: 21, l: 2 }], [2]]);
  const { z, r, h } = [...env.srv.rooms.values()][0].players[0].state;
  assert.deepEqual([z, r, h], [3, 20, 1]);
});

test('unvonlar: ikki xil, statistikaga mos, buzuq ma’lumotga chidamli', () => {
  const base = { start: null, clean: 6, turns: 9, shots: 8, tank: 0.2, pickups: 8, draft: 1, lead: 0.5, reacts: 0 };
  const names = (x, y) => pickTitles([{ stats: x && { ...base, ...x }, won: true }, { stats: y && { ...base, ...y }, won: false }]).map((v) => v.name);
  assert.deepEqual(names({ lead: 0.1 }, { lead: 0.9 }), ['Oxirgi soniya qahramoni', 'Erta quvongan']);
  assert.deepEqual(names({ clean: 9 }, null), ['Burilish ustasi', 'Yo‘lda qolib ketgan']);
  const same = names({ clean: 9 }, { clean: 9 });
  assert.notEqual(same[0], same[1]);
  const odd = cleanStats({ clean: 'x', shots: 1e9, tank: -4, start: '<b>' });
  assert.deepEqual([odd.clean, odd.shots, odd.tank, odd.start], [0, 60, 0, null]);
  assert.equal(pickTitles([{ stats: cleanStats(null), won: false }]).length, 1);
});

test('tavakkal poygasi durang bo‘lsa shart va tavakkal qoladi; sherik chiqsa bekor', async (t) => {
  const env = await setup(t);
  const { a, b, code } = await pair(env);
  await begin(a, b);
  await finishRace(env, code, a, b, 58000, 60000);
  await act(a, 'card', { card: 0 });
  await act(b, 'gamble');
  await act(a, 'accept');
  await finishRace(env, code, a, b, 59000, 59000);
  assert.deepEqual([b.state.forfeit.stage, b.state.forfeit.canGamble], ['offer', true]);
  a.emit('room:leave');
  await sleep(30);
  assert.deepEqual([b.state.phase, b.state.forfeit], ['lobby', null]);
});

test('shartlar: farqqa qarab og‘irlik, ism bilan, takrorlanmaydi', () => {
  assert.deepEqual([0, 999, 1000, 9000, null].map((g) => levelOf(g)), ['yengil', 'yengil', 'orta', 'orta', 'orta']);
  assert.equal(levelOf(10, true), 'ogir');
  for (const [level, list] of Object.entries(TASKS)) {
    assert.ok(list.length >= 10);
    const deck = new Deck();
    const seen = new Set();
    for (let i = 0; i < list.length - 2; i++) {
      const hand = deck.deal(level);
      assert.equal(new Set(hand).size, 3);
      deck.use(hand[0]);
      seen.add(hand[0]);
    }
    assert.equal(seen.size, list.length - 2);
    assert.equal(deck.deal(level).length, 3);
    for (const { text } of list) {
      const s = fillNames(text, 'Lola', 'Ali');
      assert.ok(s.includes('Lola') && !s.includes('{'));
    }
  }
});

test('bo‘yoq jangi: tanlash, otish, natija, kubok hisobi umumiy', async (t) => {
  const env = await setup(t, { duelEnd: 20 });
  const { a, b, ra, rb, code } = await pair(env);
  a.emit('ready', true);
  b.emit('game', 'tezkor');
  b.emit('game', 'shaxmat');
  await sleep(40);
  assert.equal(a.state.game, 'tezkor');
  assert.equal(a.state.players[0].ready, false); // o'yin almashdi: qaytadan rozilik kerak
  const [sa, sb] = await begin(a, b);
  assert.deepEqual([sa.game, sa.side, sb.side, sa.duel], ['tezkor', 0, 1, null]);
  a.emit('game', 'poyga');
  rewind(env.srv, code, 5);
  const room = env.srv.rooms.get(code);
  room.race.duel.arena.blocks = [];

  const moved = once(b, 'duel:peer');
  a.emit('duel:move', { t: 1, x: 50, y: 119, a: 0.5 });
  a.emit('duel:move', null);
  assert.deepEqual((await moved)[0], { t: 1, x: 50, y: 119, a: 0.5 });
  assert.ok((await a.ask('finish', { ms: 60000 }).catch(() => ({}))).error !== undefined || room.phase === 'racing');

  room.race.duel.players[0].hits = 4;
  const now = (Date.now() - room.race.startAt) / 1000;
  const shot = once(b, 'duel:event');
  const result = once(b, 'race:result');
  a.emit('duel:fire', { t: now, dx: 0, dy: -1, n: 7 });
  const [e] = await shot;
  assert.deepEqual([e.type, e.side, e.n], ['shot', 0, 7]);
  const [r] = await result;
  assert.equal(r.winnerId, ra.id);
  assert.deepEqual(r.hits, { [ra.id]: 5, [rb.id]: 0 });
  assert.equal(b.state.forfeit.level, 'orta');
  assert.deepEqual([b.state.game, b.state.players.map((p) => p.score)], ['tezkor', [1, 0]]);
});

test('bo‘yoq jangi: uzilgan o‘yinchi hisob va joyi bilan qaytadi', async (t) => {
  const env = await setup(t);
  const { a, b, ra, code } = await pair(env);
  a.emit('game', 'tezkor');
  await sleep(30);
  await begin(a, b);
  rewind(env.srv, code, 5);
  const { duel } = env.srv.rooms.get(code).race;
  duel.players[1].hits = 2;
  a.emit('duel:move', { t: 1, x: 50, y: 118 });
  await sleep(40);
  a.disconnect();
  const c = await env.client();
  const back = await c.ask('room:rejoin', { code, token: ra.token });
  assert.equal(back.race.game, 'tezkor');
  assert.deepEqual([back.race.duel.hits, back.race.duel.at[0].y], [[0, 2], 118]);
});

test('bo‘yoq jangi: soatni olgan yutadi, natijada aytiladi; uzilgan o‘yinchi soatni ko‘radi', async (t) => {
  const env = await setup(t, { giftEnd: 20 });
  const { a, b, ra, rb, code } = await pair(env);
  a.emit('game', 'boyoq');
  await sleep(30);
  await begin(a, b);
  rewind(env.srv, code, 36);
  const { duel } = env.srv.rooms.get(code).race;
  const { x, y } = duel.gift;
  duel.players[0].hits = 6; // ochkoda a oldinda
  const events = [];
  a.on('duel:event', (e) => events.push(e));
  b.emit('duel:move', { t: 30, x, y: y + 7 });
  await sleep(60);
  assert.deepEqual([events[0].type, events[0].holder], ['gift', 1]);
  a.disconnect();
  const c = await env.client();
  const back = await c.ask('room:rejoin', { code, token: ra.token });
  assert.deepEqual([back.race.duel.gift.holder, back.race.duel.gift.x], [1, x]);
  const result = once(b, 'race:result');
  rewind(env.srv, code, 11);
  const [r] = await result;
  assert.deepEqual([r.winnerId, r.gift, r.hits[ra.id], r.titles[rb.id].name], [rb.id, true, 6, 'Soat egasi']);
});

test('bo‘yoq jangi: xaritani tanlash, navbat, noto‘g‘ri raqam', async (t) => {
  const env = await setup(t);
  const { a, b, code } = await pair(env);
  a.emit('game', 'boyoq');
  a.emit('ready', true);
  b.emit('map', 2);
  for (const bad of [9, -1, 'x', 1.5]) b.emit('map', bad);
  await sleep(40);
  assert.deepEqual([a.state.map, a.state.players[0].ready], [2, false]); // xarita almashdi: qaytadan rozilik
  const [sa, sb] = await begin(a, b);
  assert.deepEqual([sa.map, sb.map], [2, 2]);
  const room = env.srv.rooms.get(code);
  assert.equal(room.race.duel.arena.name, 'Tungi shahar');
  b.emit('map', 1); // jang paytida almashmaydi
  await sleep(40);
  assert.equal(room.mapPick, 2);
});

test('uzuk: natijada bir marta beriladi, oluvchi ochib javob beradi, keyingi o‘yinda saqlanadi', async (t) => {
  const env = await setup(t);
  const { a, b, ra, rb, code } = await pair(env);
  const ring = async (c, action, text) => {
    c.emit('ring', { do: action, text });
    await sleep(30);
    return a.state.ring;
  };
  assert.equal(await ring(a, 'give'), null); // o'yindan oldin yo'q
  await begin(a, b);
  await sleep(30); // xona holati start xabaridan keyin keladi
  assert.equal(await ring(a, 'give'), null);
  await finishRace(env, code, a, b, 58000, 61000);
  a.emit('ring', null);
  assert.equal(await ring(b, 'yes'), null);

  const given = await ring(a, 'give', `  <b>Rahmat\n${'x'.repeat(80)}`);
  assert.deepEqual([given.from, given.to, given.stage], [ra.id, rb.id, 'closed']);
  assert.equal(given.text.length, 60);
  assert.match(given.text, /^bRahmat/);
  assert.equal((await ring(b, 'give')).from, ra.id); // javob kutilyapti: ikkinchisi o'tmaydi
  assert.equal((await ring(b, 'yes')).stage, 'closed'); // avval ochiladi
  assert.equal((await ring(a, 'open')).stage, 'closed'); // bergan o'zi ocholmaydi
  await act(a, 'forgive');
  a.emit('ready', true);
  b.emit('ready', true);
  await sleep(30);
  assert.equal(a.state.phase, 'result'); // javobgacha yangi o'yin boshlanmaydi

  assert.equal((await ring(b, 'open')).stage, 'open');
  assert.equal((await ring(b, 'no')).stage, 'no');
  assert.equal(b.state.players[1].ring, false);
  assert.equal((await ring(a, 'give')).stage, 'no'); // shu o'yindan keyin ikkinchi marta yo'q

  await begin(a, b);
  await sleep(30); // xona holati start xabaridan keyin keladi
  assert.equal(a.state.ring, null);
  await finishRace(env, code, a, b, 58000, 61000);
  await ring(a, 'give', '');
  await ring(b, 'open');
  assert.equal((await ring(b, 'yes')).stage, 'yes');
  assert.deepEqual(a.state.players.map((p) => p.ring), [false, true]);
  await act(a, 'forgive');
  await begin(a, b);
  await sleep(30); // xona holati start xabaridan keyin keladi
  assert.deepEqual(a.state.players.map((p) => p.ring), [false, true]);
  await finishRace(env, code, a, b, 58000, 61000);
  assert.equal(await ring(a, 'give'), null); // uzugi bor
  assert.equal((await ring(b, 'give')).to, ra.id); // u ham bera oladi
  assert.equal(await ring(b, 'take'), null);

  const left = once(b, 'peer:left');
  a.emit('room:leave');
  await left;
  await sleep(30);
  assert.equal(b.state.players[0].ring, true);
});

test('kamon: amallar raqibga boradi, hakam ochko beradi, uzilgan o‘yinchi qaytadi, natija chiqadi', async (t) => {
  const env = await setup(t, { duelEnd: 30 });
  const { a, b, rb, code } = await pair(env);
  a.emit('game', 'kamon');
  await sleep(30);
  const [sa, sb] = await begin(a, b);
  assert.deepEqual([sa.game, sa.side, sb.side], ['kamon', 0, 1]);
  const events = [];
  b.on('duel:event', (e) => events.push(e));
  rewind(env.srv, code, 5);
  const room = env.srv.rooms.get(code);
  const now = () => (Date.now() - room.race.startAt) / 1000;
  a.emit('duel:move', { t: 1, x: 1, y: 1 }); // bu o'yinda yo'q: e'tiborsiz
  a.emit('duel:fire', null);
  a.emit('duel:fire', { do: 'shot', t: now(), a: 0, p: 0 }); // tortmasdan otib bo'lmaydi
  a.emit('duel:fire', { do: 'run', t: now(), way: 1 });
  await sleep(30);
  b.emit('duel:fire', { do: 'up', t: now() });
  await sleep(500);
  a.emit('duel:fire', { do: 'run', t: now(), way: -1 });
  await sleep(500);
  a.emit('duel:fire', { do: 'up', t: now() });
  await sleep(900);
  a.emit('duel:fire', { do: 'shot', t: now(), a: 0, p: -0.03, n: 1 });
  await sleep(900);
  assert.deepEqual(events.map((e) => e.do ?? e.type), ['run', 'up', 'run', 'up', 'shot', 'hit']);
  assert.deepEqual([events.at(-1).side, events.at(-1).zone, events.at(-1).hits], [0, 'body', [1, 0]]);

  b.disconnect();
  await sleep(30);
  const c = await env.client();
  const back = await c.ask('room:rejoin', { code, token: rb.token });
  assert.deepEqual([back.race.game, back.race.duel.hits, back.race.duel.slots], ['kamon', [1, 0], [1, 1]]);
  const over = once(c, 'race:result');
  rewind(env.srv, code, 100);
  const [res] = await over;
  const [first, second] = back.state.players.map((p) => p.id); // faqat raqamli id obyektda oldinga o'tib ketadi: tartibga ishonmaymiz
  assert.deepEqual([res.game, res.winnerId, res.hits[first], res.hits[second]], ['kamon', first, 1, 0]);
});
