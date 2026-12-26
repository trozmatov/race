// Barcha rasmlar kod bilan chiziladi. Tez ishlashi uchun har biri bir marta
// yashirin canvas'ga (sprite) chizilib, keyin qayta ishlatiladi.

const cache = new Map();

function sprite(key, w, h, paint) {
  const id = `${key}|${Math.round(w)}|${Math.round(h)}`;
  let c = cache.get(id);
  if (!c) {
    if (cache.size > 200) cache.clear();
    c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    paint(c.getContext('2d'), w, h);
    cache.set(id, c);
  }
  return c;
}

function box(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
}

/** Mashina, yuqoridan ko'rinish. Atrofida nur uchun joy qoldirilgan (CAR_PAD). */
export const CAR_PAD = 1.4;
export function carSprite(color, len) {
  const size = len * CAR_PAD;
  return sprite(`car${color}`, size, size, (g) => {
    g.translate(size / 2, size / 2);
    const l = len, w = len * 0.54;
    const X = -w / 2, Y = -l / 2;
    // g'ildiraklar
    for (const [x, y] of [[X - w * 0.03, Y + l * 0.13], [-X - w * 0.17, Y + l * 0.13], [X - w * 0.03, Y + l * 0.67], [-X - w * 0.17, Y + l * 0.67]]) {
      box(g, x, y, w * 0.2, l * 0.2, w * 0.06, '#05070d');
    }
    // kuzov
    g.shadowColor = color;
    g.shadowBlur = len * 0.16;
    g.beginPath();
    g.moveTo(X + w * 0.22, Y);
    g.quadraticCurveTo(0, Y - l * 0.03, -X - w * 0.22, Y);
    g.quadraticCurveTo(-X, Y + l * 0.05, -X - w * 0.02, Y + l * 0.22);
    g.lineTo(-X - w * 0.07, Y + l * 0.5);
    g.lineTo(-X, Y + l * 0.72);
    g.quadraticCurveTo(-X, Y + l * 0.97, -X - w * 0.16, Y + l * 0.97);
    g.lineTo(X + w * 0.16, Y + l * 0.97);
    g.quadraticCurveTo(X, Y + l * 0.97, X, Y + l * 0.72);
    g.lineTo(X + w * 0.07, Y + l * 0.5);
    g.lineTo(X + w * 0.02, Y + l * 0.22);
    g.quadraticCurveTo(X, Y + l * 0.05, X + w * 0.22, Y);
    g.fillStyle = color;
    g.fill();
    g.shadowBlur = 0;
    // yon soya
    const shade = g.createLinearGradient(X, 0, -X, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.38)');
    shade.addColorStop(0.3, 'rgba(255,255,255,.14)');
    shade.addColorStop(0.7, 'rgba(255,255,255,.06)');
    shade.addColorStop(1, 'rgba(0,0,0,.42)');
    g.fillStyle = shade;
    g.fill();
    // sport chiziqlari
    g.fillStyle = 'rgba(7,11,22,.8)';
    g.fillRect(-w * 0.13, Y + l * 0.01, w * 0.09, l * 0.94);
    g.fillRect(w * 0.04, Y + l * 0.01, w * 0.09, l * 0.94);
    // oynalar
    g.fillStyle = '#0a1326';
    g.beginPath();
    g.moveTo(X + w * 0.2, Y + l * 0.36);
    g.quadraticCurveTo(0, Y + l * 0.26, -X - w * 0.2, Y + l * 0.36);
    g.lineTo(-X - w * 0.24, Y + l * 0.47);
    g.lineTo(X + w * 0.24, Y + l * 0.47);
    g.fill();
    box(g, X + w * 0.24, Y + l * 0.68, w * 0.52, l * 0.07, w * 0.05, '#0a1326');
    g.fillStyle = 'rgba(190,225,255,.5)';
    g.fillRect(X + w * 0.28, Y + l * 0.37, w * 0.12, l * 0.06);
    // faralar va orqa qanot
    box(g, X + w * 0.09, Y + l * 0.035, w * 0.2, l * 0.045, w * 0.04, '#fffbe0');
    box(g, -X - w * 0.29, Y + l * 0.035, w * 0.2, l * 0.045, w * 0.04, '#fffbe0');
    box(g, X - w * 0.04, Y + l * 0.88, w * 1.08, l * 0.08, w * 0.04, '#0b1122');
    box(g, X + w * 0.04, Y + l * 0.965, w * 0.24, l * 0.03, 2, '#ff3f4a');
    box(g, -X - w * 0.28, Y + l * 0.965, w * 0.24, l * 0.03, 2, '#ff3f4a');
  });
}

function bolt(g, s, fill) {
  g.beginPath();
  g.moveTo(s * 0.12, -s * 0.5);
  g.lineTo(-s * 0.3, s * 0.08);
  g.lineTo(-s * 0.04, s * 0.08);
  g.lineTo(-s * 0.14, s * 0.5);
  g.lineTo(s * 0.3, -s * 0.12);
  g.lineTo(s * 0.04, -s * 0.12);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function badge(g, s, color) {
  g.shadowColor = color;
  g.shadowBlur = s * 0.16;
  g.beginPath();
  g.arc(0, 0, s * 0.36, 0, 7);
  g.fillStyle = '#0a1326';
  g.fill();
  g.lineWidth = s * 0.055;
  g.strokeStyle = color;
  g.stroke();
  g.shadowBlur = 0;
  bolt(g, s * 0.5, color);
}

export function nitroSprite(size) {
  return sprite('nitro', size, size, (g) => {
    g.translate(size / 2, size / 2);
    badge(g, size, '#ffe14a');
  });
}

export function puffSprite(size, rgb = '176,190,214') {
  return sprite(`puff${rgb}`, size, size, (g) => {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.55, `rgba(${rgb},.88)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
}

/** Haydovchi avatari: mashina rangidagi dubulg'a. canvas'ning o'z o'lchamiga moslashadi. */
export function drawAvatar(canvas, color = '#22b8ff') {
  const css = canvas.clientWidth || Number(canvas.dataset.size) || 64;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = Math.round(css * dpr);
  const g = canvas.getContext('2d');
  g.scale(canvas.width / 100, canvas.height / 100);

  g.beginPath();
  g.arc(50, 50, 50, 0, 7);
  g.clip();
  g.fillStyle = '#18233f';
  g.fillRect(0, 0, 100, 100);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let y = 0; y < 5; y++) for (let x = y % 2; x < 5; x += 2) g.fillRect(x * 20, y * 20, 20, 20);

  // kombinezon
  box(g, 15, 80, 70, 40, 18, color);
  g.fillStyle = 'rgba(7,11,22,.7)';
  g.fillRect(45, 80, 10, 30);
  // dubulg'a
  g.beginPath();
  g.moveTo(21, 52);
  g.bezierCurveTo(19, 4, 81, 4, 79, 52);
  g.lineTo(76, 74);
  g.quadraticCurveTo(74, 84, 62, 84);
  g.lineTo(38, 84);
  g.quadraticCurveTo(26, 84, 24, 74);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = 'rgba(7,11,22,.75)';
  g.fillRect(41, 10, 6, 28);
  g.fillRect(53, 10, 6, 28);
  g.fillStyle = 'rgba(0,0,0,.2)';
  g.fillRect(20, 70, 60, 16);
  g.restore();
  // oyna va yaltirash
  box(g, 23, 38, 54, 25, 11, '#0a1020');
  g.fillStyle = 'rgba(140,205,255,.6)';
  g.beginPath();
  g.moveTo(32, 42);
  g.lineTo(47, 42);
  g.lineTo(39, 59);
  g.lineTo(30, 56);
  g.fill();
  // nafas teshiklari
  for (const x of [41, 47.5, 54]) box(g, x, 72, 4, 7, 2, '#0a1020');
}
