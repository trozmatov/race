// Mashina shakllari, yuqoridan. Har biri g markazida, uzunligi l atrofida chiziladi.
const DARK = '#0a1326';

function box(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}
/** Kuzov: nur, rang va yon soya. path(g) shaklni chizadi, w eni. */
function body(g, color, l, w, path) {
  g.shadowColor = color;
  g.shadowBlur = l * 0.16;
  g.beginPath();
  path(g);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  const shade = g.createLinearGradient(-w / 2, 0, w / 2, 0);
  shade.addColorStop(0, 'rgba(0,0,0,.38)');
  shade.addColorStop(0.3, 'rgba(255,255,255,.14)');
  shade.addColorStop(0.7, 'rgba(255,255,255,.06)');
  shade.addColorStop(1, 'rgba(0,0,0,.42)');
  g.fillStyle = shade;
  g.fill();
}
function wheels(g, l, w, front, rear, size = 0.19) {
  for (const y of [front, rear]) {
    for (const s of [-1, 1]) box(g, s * w * 0.46 - w * 0.09, y * l - size * l / 2, w * 0.18, size * l, w * 0.05, '#05070d');
  }
}
function lights(g, l, w, front, rear, dx = 0.32) {
  for (const s of [-1, 1]) {
    box(g, s * w * dx - w * 0.1, front * l, w * 0.2, l * 0.045, w * 0.04, '#fffbe0');
    box(g, s * w * dx - w * 0.12, rear * l, w * 0.24, l * 0.03, 2, '#ff3f4a');
  }
}
/** Old yoki orqa oyna: trapetsiya. */
function glass(g, l, w, y0, y1, top, bottom) {
  g.fillStyle = DARK;
  g.beginPath();
  g.moveTo(-w * top, y0 * l);
  g.lineTo(w * top, y0 * l);
  g.lineTo(w * bottom, y1 * l);
  g.lineTo(-w * bottom, y1 * l);
  g.fill();
}
const glint = (g, l, w, x, y) => {
  g.fillStyle = 'rgba(190,225,255,.5)';
  g.fillRect(x * w, y * l, w * 0.12, l * 0.05);
};

export const SHAPES = {
  sport(g, color, l) {
    const w = l * 0.54, X = -w / 2, Y = -l / 2;
    wheels(g, l, w, -0.27, 0.27, 0.2);
    body(g, color, l, w, () => {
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
    });
    g.fillStyle = 'rgba(7,11,22,.8)';
    g.fillRect(-w * 0.13, Y + l * 0.01, w * 0.09, l * 0.94);
    g.fillRect(w * 0.04, Y + l * 0.01, w * 0.09, l * 0.94);
    glass(g, l, w, -0.16, -0.03, 0.28, 0.28);
    box(g, -w * 0.26, l * 0.18, w * 0.52, l * 0.07, w * 0.05, DARK);
    glint(g, l, w, -0.22, -0.13);
    lights(g, l, w, -0.465, 0.465);
    box(g, X - w * 0.04, l * 0.38, w * 1.08, l * 0.08, w * 0.04, '#0b1122');
  },

  // Kichkina va dumaloq, katta "ko'zli" faralar
  matiz(g, color, len) {
    const l = len * 0.8, w = len * 0.5;
    wheels(g, l, w, -0.3, 0.31, 0.2);
    body(g, color, l, w, () => g.roundRect(-w / 2, -l / 2, w, l, [w * 0.42, w * 0.42, w * 0.24, w * 0.24]));
    glass(g, l, w, -0.24, -0.1, 0.27, 0.38);
    glint(g, l, w, -0.24, -0.2);
    box(g, -w * 0.36, -l * 0.07, w * 0.72, l * 0.36, w * 0.14, 'rgba(255,255,255,.2)');
    g.fillStyle = 'rgba(7,11,22,.55)';
    for (const y of [0, 0.09, 0.18]) g.fillRect(-w * 0.28, l * y, w * 0.56, l * 0.025);
    glass(g, l, w, 0.33, 0.41, 0.34, 0.28);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * w * 0.27, -l * 0.41, w * 0.12, 0, 7);
      g.fillStyle = '#fffbe0';
      g.fill();
      box(g, s * w * 0.32 - w * 0.09, l * 0.455, w * 0.18, l * 0.035, 2, '#ff3f4a');
    }
  },

  // O'tkir burun, keng orqa, ulkan qanot va qiya chiziq
  drift(g, color, l) {
    const w = l * 0.56;
    wheels(g, l, w, -0.26, 0.26, 0.21);
    body(g, color, l, w, () => {
      g.moveTo(-w * 0.12, -l * 0.52);
      g.lineTo(w * 0.12, -l * 0.52);
      g.lineTo(w * 0.42, -l * 0.36);
      g.lineTo(w * 0.42, -l * 0.08);
      g.lineTo(w * 0.36, l * 0.04);
      g.lineTo(w * 0.52, l * 0.16);
      g.lineTo(w * 0.5, l * 0.44);
      g.lineTo(-w * 0.5, l * 0.44);
      g.lineTo(-w * 0.52, l * 0.16);
      g.lineTo(-w * 0.36, l * 0.04);
      g.lineTo(-w * 0.42, -l * 0.08);
      g.lineTo(-w * 0.42, -l * 0.36);
    });
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const y of [-0.3, 0.2]) {
      g.beginPath();
      g.moveTo(-w * 0.4, l * (y + 0.1));
      g.lineTo(w * 0.4, l * (y - 0.06));
      g.lineTo(w * 0.4, l * (y - 0.015));
      g.lineTo(-w * 0.4, l * (y + 0.145));
      g.fill();
    }
    glass(g, l, w, -0.17, -0.02, 0.2, 0.31);
    glint(g, l, w, -0.2, -0.13);
    box(g, -w * 0.24, l * 0.1, w * 0.48, l * 0.05, w * 0.04, DARK);
    lights(g, l, w, -0.4, 0.42, 0.28);
    for (const s of [-1, 1]) box(g, s * w * 0.3 - w * 0.04, l * 0.36, w * 0.08, l * 0.12, 1, '#0b1122');
    box(g, -w * 0.62, l * 0.45, w * 1.24, l * 0.07, w * 0.03, '#0b1122');
    box(g, -w * 0.62, l * 0.45, w * 0.08, l * 0.1, 1, color);
    box(g, w * 0.54, l * 0.45, w * 0.08, l * 0.1, 1, color);
  },

  // Uzun kapot, chiqib turgan motor, burchakli kuzov
  muskul(g, color, l) {
    const w = l * 0.57;
    wheels(g, l, w, -0.29, 0.3, 0.22);
    body(g, color, l, w, () => g.roundRect(-w * 0.48, -l * 0.5, w * 0.96, l * 0.98, [w * 0.1, w * 0.1, w * 0.07, w * 0.07]));
    box(g, -w * 0.42, -l * 0.5, w * 0.84, l * 0.05, 2, DARK);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(-w * 0.17, -l * 0.44, w * 0.1, l * 0.92);
    g.fillRect(w * 0.07, -l * 0.44, w * 0.1, l * 0.92);
    box(g, -w * 0.2, -l * 0.32, w * 0.4, l * 0.2, w * 0.04, '#1a2238');
    for (const y of [-0.3, -0.24, -0.18]) box(g, -w * 0.16, l * y, w * 0.32, l * 0.035, 2, '#c8d3e6');
    glass(g, l, w, -0.06, 0.05, 0.36, 0.4);
    glint(g, l, w, -0.3, -0.03);
    glass(g, l, w, 0.25, 0.32, 0.36, 0.32);
    lights(g, l, w, -0.495, 0.455);
  },

  // Kabina va yo'l-yo'l yukxona
  yuk(g, color, len) {
    const l = len * 1.1, w = len * 0.55;
    wheels(g, l, w, -0.34, 0.2, 0.15);
    wheels(g, l, w, 0.36, 0.36, 0.15);
    body(g, color, l, w, () => g.roundRect(-w * 0.43, -l * 0.5, w * 0.86, l * 0.3, [w * 0.16, w * 0.16, 3, 3]));
    glass(g, l, w, -0.41, -0.32, 0.36, 0.32);
    glint(g, l, w, -0.28, -0.39);
    for (const s of [-1, 1]) box(g, s * w * 0.5 - w * 0.05, -l * 0.38, w * 0.1, l * 0.05, 2, DARK);
    g.fillStyle = '#05070d';
    g.fillRect(-w * 0.2, -l * 0.21, w * 0.4, l * 0.05);
    body(g, color, l, w, () => g.roundRect(-w * 0.5, -l * 0.17, w, l * 0.66, w * 0.05));
    box(g, -w * 0.42, -l * 0.14, w * 0.84, l * 0.6, w * 0.03, 'rgba(255,255,255,.72)');
    g.fillStyle = color;
    for (const y of [-0.08, 0.06, 0.2, 0.34]) g.fillRect(-w * 0.42, l * y, w * 0.84, l * 0.06);
    lights(g, l, w, -0.495, 0.47, 0.3);
  },
};
