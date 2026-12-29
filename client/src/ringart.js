// Uzuk rasmlari: quticha, olmosli uzuk va jangdagi qo'l. Hammasi kod bilan chiziladi.
const SIZE = 400;
const GOLD = ['#fff3c4', '#e9bd55', '#9a6a1c', '#f6d67e', '#b98a2e'];
let art = null;

function shade(g, x0, y0, x1, y1, stops) {
  const fill = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => fill.addColorStop(i / (stops.length - 1), c));
  return fill;
}

function shape(g, points, fill) {
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** Yon tomondan ko'rinadigan olmos: tepasi yassi, pasti uchli. r: yarim eni */
function gem(g, x, y, r) {
  const p = (dx, dy) => [x + dx * r, y + dy * r];
  const top = [-0.55, -0.18, 0.18, 0.55].map((dx) => p(dx, -0.42)), belt = [-1, -0.45, 0, 0.45, 1].map((dx) => p(dx, 0)), tip = p(0, 0.95);
  ['#d5ecff', '#ffffff', '#b9dcf7'].forEach((c, i) => shape(g, [top[i], top[i + 1], belt[i + 1]], c));
  ['#9cc6ea', '#f4fbff', '#e2f3ff', '#86b3da'].forEach((c, i) => shape(g, [top[i], belt[i], belt[i + 1]], c));
  ['#7fb0dc', '#e9f6ff', '#b4d8f4', '#6b9ccb'].forEach((c, i) => shape(g, [belt[i], belt[i + 1], tip], c));
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = r * 0.03;
  g.stroke();
}

function sparkle(g, x, y, r) {
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = i % 2 ? r * 0.14 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.fill();
}

/** Uzukning o'zi, shaffof fonda 400x400. */
export function ringArt() {
  if (art) return art;
  art = document.createElement('canvas');
  art.width = art.height = SIZE;
  const g = art.getContext('2d'), cx = 200, cy = 262;
  for (const [r, line, fill] of [
    [104, 26, '#6d4a12'], [104, 22, shade(g, 90, 160, 310, 370, GOLD)], [110, 4, 'rgba(255,248,214,.8)'],
  ]) {
    g.strokeStyle = fill;
    g.lineWidth = line;
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.stroke();
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // yelkasidagi mayda toshlar
    const a = -Math.PI / 2 + s * (0.42 + i * 0.17), x = cx + Math.cos(a) * 104, y = cy + Math.sin(a) * 104;
    g.fillStyle = shade(g, x - 7, y - 7, x + 7, y + 7, ['#ffffff', '#cfe8fb', '#7fa9cc']);
    g.beginPath();
    g.arc(x, y, 8 - i * 0.7, 0, 7);
    g.fill();
  }
  shape(g, [[cx - 40, 92], [cx - 30, 92], [cx - 2, 160], [cx + 2, 160], [cx + 30, 92], [cx + 40, 92], [cx + 18, 172], [cx - 18, 172]], shade(g, 160, 0, 240, 0, GOLD));
  gem(g, cx, 88, 62);
  for (const x of [-46, 46]) { // ushlagichlar
    g.fillStyle = '#f6d67e';
    g.beginPath();
    g.arc(cx + x, 84, 7, 0, 7);
    g.fill();
  }
  sparkle(g, cx + 34, 62, 26);
  sparkle(g, cx - 82, 190, 16);
  return art;
}

/** Quticha old tomondan. k: 0 yopiq .. 1 ochiq; ring: ichida uzuk bormi */
export function drawBox(g, k, ring = true) {
  const velvet = shade(g, 80, 0, 320, 0, ['#1c1f2c', '#343a50', '#1a1d29']);
  const gold = shade(g, 80, 0, 320, 0, GOLD);
  const plate = (x, y, w, h, r, fill) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
  };
  g.clearRect(0, 0, SIZE, SIZE);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.beginPath();
  g.ellipse(200, 372, 138, 14, 0, 0, 7);
  g.fill();
  const inside = Math.max(0, k * 2 - 1), front = Math.max(0, 1 - k * 2);
  if (inside) { // ko'tarilgan qopqoqning ichi
    const h = 190 * inside, y = 252 - h;
    shape(g, [[84, 252], [84 - 8 * inside, y], [316 + 8 * inside, y], [316, 252]], '#1c1f2c');
    shape(g, [[96, 252], [92, y + 12 * inside], [308, y + 12 * inside], [304, 252]], shade(g, 0, y, 0, 252, ['#fff6e2', '#e8d5ab']));
    if (ring) {
      const glow = g.createRadialGradient(200, 165, 8, 200, 165, 120);
      glow.addColorStop(0, `rgba(255,255,255,${0.95 * inside})`);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow;
      g.fillRect(96, y + 12 * inside, 208, h - 12 * inside);
      g.save();
      g.beginPath();
      g.rect(0, 0, SIZE, 262);
      g.clip();
      g.drawImage(ringArt(), 88, 78 + (1 - inside) * 150, 224, 224);
      g.restore();
    }
    plate(88, 250, 224, 22, 6, '#cdb98a'); // yostiqcha
  }
  plate(80, 260, 240, 108, 14, velvet);
  plate(80, 260, 240, 7, 3, gold);
  if (front) {
    const h = 84 * front;
    plate(74, 260 - h, 252, h, 14 * front, velvet);
    plate(74, 254, 252, 7, 3, gold);
  }
  plate(184, 254, 32, 24, 6, gold); // qulf
}

export function prepare(canvas) {
  canvas.width = canvas.height = SIZE;
  return canvas.getContext('2d');
}

/** Birinchi shaxs ko'rinishida qurol yoki kamonni ushlagan chap qo'l. Boshi qurol markazida. */
export function ringHand(g, now, sleeve, ring = true) {
  const skin = shade(g, -46, 0, 20, 0, ['#b67f5b', '#d8a17a', '#e9b893']);
  g.lineCap = 'round';
  g.strokeStyle = '#b67f5b';
  g.lineWidth = 27;
  g.beginPath(); // kaft va bilak
  g.moveTo(-27, -40);
  g.lineTo(-48, 14);
  g.stroke();
  for (const [color, width] of [['rgba(8,13,26,.55)', 42], [sleeve, 37]]) { // kurtka yengi, ekran chetigacha
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(-51, 24);
    g.lineTo(-112, 210);
    g.stroke();
  }
  for (let i = 0; i < 4; i++) { // quroldan oshib o'tgan barmoqlar
    const y = -62 + i * 11.5;
    for (const [color, width] of [['#8d5c3e', 12.5], [skin, 10.5]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(-26, y + 5);
      g.lineTo(9 - i * 1.5, y);
      g.stroke();
    }
  }
  if (!ring) return;
  g.lineCap = 'butt';
  g.strokeStyle = shade(g, 0, -58, 0, -44, GOLD);
  g.lineWidth = 6.5;
  g.beginPath();
  g.moveTo(-8.5, -42);
  g.lineTo(-11, -56);
  g.stroke();
  g.save();
  g.translate(-10, -51);
  g.rotate(-0.1);
  gem(g, 0, 0, 10);
  sparkle(g, 5, -6, 6 + Math.sin(now * 3) * 4);
  g.restore();
}
