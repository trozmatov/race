// Yo'l manzaralari. Yangisini qo'shish: shu yerga uslub, shared/constants.js dagi THEMES ga nom.
import { sprite } from './draw.js';

export const STYLES = {
  shahar: { name: 'Tungi shahar', bg: '#070b16', road: '#141b2e', curb: ['#dfeaff', '#22b8ff'] },
  chol: { name: 'Qizilqum', bg: '#1d120a', road: '#2b211b', curb: ['#ffe9c4', '#ff8a1f'], items: [cactus, dune, rock] },
  qor: { name: 'Qorli dovon', bg: '#101d30', road: '#22304a', curb: ['#ffffff', '#ff4a55'], items: [fir, fir, snowman], snow: true },
  samarqand: { name: 'Samarqand', bg: '#081425', road: '#17203a', curb: ['#ffe14a', '#1fd6d0'], items: [dome, star, minaret] },
};

/** r: 0..1 tasodifiy son, joyga bog'liq. (x, y) markaz. */
export function drawItem(g, style, r, x, y, size) {
  const i = Math.floor(r * 97) % style.items.length;
  const paint = style.items[i];
  const s = size * 1.7;
  const img = sprite(`${style.name}${i}`, 180, 180, (c) => {
    c.translate(90, 90);
    c.scale(1.6, 1.6); // chizish maydoni: -56..56
    c.lineJoin = c.lineCap = 'round';
    paint(c);
  });
  g.drawImage(img, x - s / 2, y - s / 2, s, s);
}

export function drawSnow(g, w, h, now) {
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    const a = hash(i), b = hash(i + 100);
    const x = ((a + Math.sin(now * 0.8 + i) * 0.02) % 1) * w;
    const y = ((b + now * (0.35 + a * 0.35)) % 1) * h;
    const s = 1 + b * 2;
    g.moveTo(x + s, y);
    g.arc(x, y, s, 0, 7);
  }
  g.fill();
}

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const poly = (g, fill, ...pts) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
};
const disc = (g, fill, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = fill;
  g.fill();
};

function cactus(g) {
  g.strokeStyle = '#2f8a55';
  g.lineWidth = 15;
  g.beginPath();
  g.moveTo(0, 44);
  g.lineTo(0, -36);
  g.stroke();
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(0, 14);
  g.lineTo(-24, 14);
  g.lineTo(-24, -12);
  g.moveTo(0, 0);
  g.lineTo(24, 0);
  g.lineTo(24, -26);
  g.stroke();
  disc(g, '#ff7aa8', 0, -44, 5);
}
function dune(g) {
  g.fillStyle = '#6b4522';
  g.beginPath();
  g.moveTo(-54, 26);
  g.quadraticCurveTo(-14, -34, 12, -10);
  g.quadraticCurveTo(26, 14, 54, 26);
  g.fill();
  g.fillStyle = '#8f6231';
  g.beginPath();
  g.moveTo(-54, 26);
  g.quadraticCurveTo(-14, -34, 12, -10);
  g.quadraticCurveTo(-8, 4, -4, 26);
  g.fill();
}
function rock(g) {
  poly(g, '#59432f', [-34, 26], [-26, -10], [2, -26], [30, -8], [38, 26]);
  poly(g, '#7a5d42', [-26, -10], [2, -26], [8, 4], [-14, 12]);
}
function fir(g) {
  g.fillStyle = '#5b4230';
  g.fillRect(-5, 34, 10, 14);
  for (const [y, w] of [[36, 34], [14, 27], [-8, 19]]) {
    poly(g, '#1f6b58', [-w, y], [0, y - 38], [w, y]);
    poly(g, '#dcecff', [-w * 0.42, y - 22], [0, y - 38], [w * 0.42, y - 22], [w * 0.12, y - 17], [-w * 0.14, y - 18]);
  }
}
function snowman(g) {
  disc(g, '#c9dcf5', 0, 24, 24);
  disc(g, '#dcebff', 0, -8, 17);
  disc(g, '#eef6ff', 0, -32, 12);
  disc(g, '#0a1326', -4, -35, 2);
  disc(g, '#0a1326', 4, -35, 2);
  poly(g, '#ff8a1f', [0, -32], [13, -29], [0, -28]);
  g.fillStyle = '#ff4a55';
  g.fillRect(-13, -23, 26, 6);
}
function dome(g) {
  g.fillStyle = '#a8793f';
  g.fillRect(-36, 4, 72, 42);
  g.fillStyle = '#15325c';
  g.beginPath();
  g.moveTo(-14, 46);
  g.lineTo(-14, 24);
  g.quadraticCurveTo(-12, 12, 0, 8);
  g.quadraticCurveTo(12, 12, 14, 24);
  g.lineTo(14, 46);
  g.fill();
  g.fillStyle = '#1b6fa8';
  g.fillRect(-26, -6, 52, 10);
  g.fillStyle = '#1fbfc0';
  g.beginPath();
  g.moveTo(-26, -6);
  g.bezierCurveTo(-36, -34, -10, -42, 0, -54);
  g.bezierCurveTo(10, -42, 36, -34, 26, -6);
  g.fill();
  g.strokeStyle = '#0f8c98';
  g.lineWidth = 2;
  for (const x of [-16, -6, 6, 16]) {
    g.beginPath();
    g.moveTo(x, -6);
    g.quadraticCurveTo(x * 1.35, -30, 0, -52);
    g.stroke();
  }
  g.fillStyle = '#ffd24a';
  for (const x of [-30, -22, 18, 26]) g.fillRect(x, 14, 4, 26);
}
function star(g) {
  for (const [fill, r] of [['#1b6fa8', 40], ['#ffd24a', 31], ['#1fbfc0', 25]]) {
    g.fillStyle = fill;
    for (const a of [0, Math.PI / 4]) {
      g.save();
      g.rotate(a);
      g.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
      g.restore();
    }
  }
  disc(g, '#15325c', 0, 0, 11);
}
function minaret(g) {
  poly(g, '#a8793f', [-13, 48], [-8, -30], [8, -30], [13, 48]);
  g.fillStyle = '#1fbfc0';
  for (const y of [-18, 4, 26]) g.fillRect(-11, y, 22, 6);
  g.fillStyle = '#c99a55';
  g.fillRect(-13, -38, 26, 9);
  g.fillStyle = '#1b8fa8';
  g.beginPath();
  g.arc(0, -38, 9, Math.PI, 0);
  g.fill();
}
