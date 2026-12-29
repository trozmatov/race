import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { CARS } from '../shared/cars.js';
import { CAR_COLORS, GAMES, NAME_MAX } from '../shared/constants.js';
import { MAPS } from '../shared/duel.js';
import { DEFAULT_TIMING, Room } from './room.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const MAX_ROOMS = 4000;

export const ERRORS = {
  notFound: 'Bunday xona topilmadi. Kodni tekshiring yoki yangi xona yarating.',
  full: 'Bu xona to‘la: ikki o‘yinchi allaqachon ichkarida.',
  name: 'Ismingizni yozing.',
  color: 'Mashina rangini tanlang.',
  busy: 'Hozir xonalar juda ko‘p. Birozdan keyin urinib ko‘ring.',
  expired: 'Qayta ulanish vaqti tugadi yoki xona yopilgan.',
};

const carId = (id) => CARS.find((c) => c.id === id)?.id;

function readProfile(data) {
  const name = String(data?.name ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
  const short = [...name].slice(0, NAME_MAX).join('');
  if (!short) return { error: ERRORS.name };
  if (!CAR_COLORS.some((c) => c.id === data.color)) return { error: ERRORS.color };
  return { profile: { name: short, color: data.color, car: carId(data.car) ?? CARS[0].id } };
}

/** Server ilovasi. Sinovlarda vaqtlarni qisqartirish uchun timing beriladi. */
export function createApp({ timing } = {}) {
  const app = express();
  const http = createServer(app);
  const io = new Server(http, { pingInterval: 5000, pingTimeout: 5000, maxHttpBufferSize: 10_000 });
  const rooms = new Map();
  const roomOptions = {
    timing: { ...DEFAULT_TIMING, ...timing },
    onEmpty: (room) => rooms.delete(room.code),
  };

  app.disable('x-powered-by');
  app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));
  if (existsSync(DIST)) {
    app.use('/assets', express.static(`${DIST}/assets`, { immutable: true, maxAge: '1y' }));
    app.use('/assets', (_req, res) => res.sendStatus(404)); // eski fayl o'rniga index.html ketmasin
    app.use(express.static(DIST));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: DIST }));
  } else {
    app.get('/', (_req, res) => res.status(503).send('Frontend yig‘ilmagan: avval "npm run build" ni ishga tushiring.'));
  }

  function newCode() {
    let code;
    do code = String(randomInt(1000, 10000)); while (rooms.has(code));
    return code;
  }

  io.on('connection', (socket) => {
    let room = null;
    let player = null;
    const active = () => player?.socket === socket;

    const enter = (r, p) => {
      room = r;
      player = p;
      return { ok: true, id: p.id, token: p.token, state: r.publicState() };
    };
    const leave = () => {
      if (active()) room.remove(player, 'left');
      room = player = null;
    };
    // Har bir hodisa: noto'g'ri ma'lumot serverni to'xtatib qo'ymasin.
    const on = (event, handler) => socket.on(event, (data, reply) => {
      const answer = typeof data === 'function' ? data : reply;
      try {
        const result = handler(data);
        if (typeof answer === 'function') answer(result);
      } catch (err) {
        console.error(`${event}:`, err);
        if (typeof answer === 'function') answer({ error: 'Serverda xatolik yuz berdi. Qayta urinib ko‘ring.' });
      }
    });

    on('time', () => Date.now());

    on('room:create', (data) => {
      const { profile, error } = readProfile(data);
      if (error) return { error };
      if (rooms.size >= MAX_ROOMS) return { error: ERRORS.busy };
      leave();
      const r = new Room(newCode(), roomOptions);
      rooms.set(r.code, r);
      return enter(r, r.add(profile, socket));
    });

    on('room:join', (data) => {
      const { profile, error } = readProfile(data);
      if (error) return { error };
      const r = rooms.get(String(data.code ?? ''));
      if (!r) return { error: ERRORS.notFound };
      if (r === room && active()) return enter(r, player);
      if (r.players.length >= 2) return { error: ERRORS.full };
      leave();
      return enter(r, r.add(profile, socket));
    });

    on('room:rejoin', (data) => {
      const r = rooms.get(String(data?.code ?? ''));
      const p = r?.players.find((x) => x.token === data.token);
      if (!p) return { error: ERRORS.expired };
      r.reconnect(p, socket);
      return {
        ...enter(r, p),
        race: r.phase === 'racing' ? r.raceInfo(p) : null,
        result: r.result,
      };
    });

    on('room:leave', leave);
    on('car', (id) => { if (active() && carId(id)) room.setCar(player, id); });
    on('game', (id) => { if (active() && GAMES.some((g) => g.id === id)) room.setGame(id); });
    on('map', (id) => { if (active() && (id === null || (Number.isInteger(id) && MAPS[id]))) room.setMap(id); });
    on('duel:move', (s) => { if (active()) room.duelMove(player, s); });
    on('duel:fire', (s) => { if (active()) room.duelFire(player, s); });
    on('ready', (value) => { if (active()) room.setReady(player, value === true); });
    on('forfeit', (data) => { if (active()) room.act(player, data); });
    on('ring', (data) => { if (active()) room.giveRing(player, data); });
    on('state', (s) => { if (active()) room.updateState(player, s); });
    on('race:peel', (p) => { if (active()) room.dropPeel(player, p); });
    on('race:slip', (id) => { if (active()) room.hitPeel(player, id); });
    on('react', (index) => { if (active()) room.react(player, index); });
    on('finish', (data) => { // { ms, stats }
      if (active()) room.finish(player, data);
      return { ok: true };
    });
    socket.on('disconnect', () => { if (active()) room.disconnect(player); });
  });

  return { app, http, io, rooms };
}
