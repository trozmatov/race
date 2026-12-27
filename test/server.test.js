import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { io as connect } from 'socket.io-client';
import { createApp } from '../server/app.js';
import { Deck, fillNames, levelOf, TASKS } from '../server/tasks.js';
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
  await b.ask('finish', 61000); // birinchi yetib kelgan xabar g'olib degani emas
  await a.ask('finish', 58500);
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
  await a.ask('finish', 1000);
  assert.equal(env.srv.rooms.get(code).players[0].finish, null);
});

test('ikkinchi o‘yinchi marraga yetmasa ham poyga tugaydi', async (t) => {
  const env = await setup(t, { finishWait: 60 });
  const { a, b, ra, rb, code } = await pair(env);
  await begin(a, b);
  rewind(env.srv, code, 70);
  a.emit('state', { t: 57, d: TRACK_LENGTH - 5, l: 1, v: 40, n: 0.5, f: 0 });
  a.emit('finish', 58000);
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
    await c.ask('finish', ms);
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
  assert.deepEqual(f.tasks.map((x) => x.level), ['orta', 'ogir']);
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
  assert.deepEqual([0, 999, 1000, 4000, 4001, null].map(levelOf), ['yengil', 'yengil', 'orta', 'orta', 'ogir', 'ogir']);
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
