import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { io as connect } from 'socket.io-client';
import { createApp } from '../server/app.js';
import { TASKS, makeTaskPicker } from '../server/tasks.js';
import { CAR_COLORS, TRACK_LENGTH } from '../shared/constants.js';

const ALI = { name: 'Ali', gender: 'yigit', color: 'kok' };
const LOLA = { name: 'Lola', gender: 'qiz', color: 'yashil' };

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
  assert.ok((await c.ask('room:create', { ...ALI, gender: '' })).error);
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
  assert.match(r.task, /Lola/);
  assert.deepEqual(a.state.players.map((p) => p.score), [1, 0]);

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

test('topshiriqlar: kamida 20 ta, ism bilan, takrorlanmaydi', () => {
  assert.ok(TASKS.length >= 20);
  const pick = makeTaskPicker();
  const seen = new Set(TASKS.map(() => pick('Lola', 'Ali')));
  assert.equal(seen.size, TASKS.length);
  for (const s of seen) assert.ok(s.includes('Lola') && !s.includes('{'));
});
