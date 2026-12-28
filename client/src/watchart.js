// Soatning katta rasmi (olgan o'yinchiga ko'rinadi): bir marta chiziladi, keyin nusxasi ishlatiladi.
export const ART_W = 400, ART_H = 640;
let art = null;

function metal(g, x0, y0, x1, y1, stops = ['#fbfcfe', '#c3cbd7', '#8b95a6', '#e6eaf1']) {
  const fill = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => fill.addColorStop(i / (stops.length - 1), c));
  return fill;
}

function plate(g, x, y, w, h, r, fill, stroke, line = 2) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (!stroke) return;
  g.strokeStyle = stroke;
  g.lineWidth = line;
  g.stroke();
}

function diamond(g, x, y, r) {
  const shine = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  for (const [at, c] of [[0, '#ffffff'], [0.45, '#e9f4ff'], [0.8, '#a9bfd6'], [1, '#74869c']]) shine.addColorStop(at, c);
  g.fillStyle = shine;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)';
  g.lineWidth = 0.9;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + 0.4;
    g.moveTo(x - Math.cos(a) * r * 0.75, y - Math.sin(a) * r * 0.75);
    g.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75);
  }
  g.stroke();
}

/** Bilaguzuk: besh qator halqa, korpusdan uzoqlashgan sari sal torayadi. way: -1 tepaga, 1 pastga */
function band(g, way) {
  const cx = 192, rows = 6, h = 32;
  for (let row = rows; row >= 0; row--) {
    const y = 320 + way * (142 + row * h) - (way < 0 ? h : 0), half = 78 - row * 2.2, one = half * 2 / 5;
    plate(g, cx - half - 2, y - 2, half * 2 + 4, h + 4, 5, '#4d5666');
    for (let col = 0; col < 5; col++) {
      const x = cx - half + col * one, shift = col % 2 ? h / 2 : 0;
      for (const top of shift ? [y, y + shift] : [y]) {
        const tall = shift ? h / 2 : h;
        plate(g, x + 1, top + 1, one - 2, tall - 2, 5, metal(g, x, top, x + one, top + tall));
      }
    }
  }
  // chetlari qorayib boradi: bilaguzuk orqaga buriladi
  const end = 320 + way * 340, fade = g.createLinearGradient(0, 320 + way * 200, 0, end);
  fade.addColorStop(0, 'rgba(14,20,36,0)');
  fade.addColorStop(1, 'rgba(14,20,36,.75)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = fade;
  g.fillRect(0, way < 0 ? 0 : 520, ART_W, 120);
  g.globalCompositeOperation = 'source-over';
}

export function watchArt() {
  if (art) return art;
  art = document.createElement('canvas');
  art.width = ART_W;
  art.height = ART_H;
  const g = art.getContext('2d'), cx = 192, cy = 320;
  band(g, -1);
  band(g, 1);
  // toj va ko'k tosh
  plate(g, cx + 128, cy - 17, 24, 34, 6, metal(g, 0, cy - 17, 0, cy + 17), '#6d7788');
  g.fillStyle = '#2438b8';
  g.beginPath();
  g.ellipse(cx + 154, cy, 9, 11, 0, 0, 7);
  g.fill();
  // korpus
  for (const x of [cx - 92, cx + 60]) plate(g, x, cy - 160, 32, 320, 14, metal(g, x, 0, x + 32, 0), '#7c8696');
  plate(g, cx - 132, cy - 138, 264, 276, 46, metal(g, cx - 132, cy - 138, cx + 132, cy + 138), '#6d7788', 3);
  plate(g, cx - 120, cy - 126, 240, 252, 38, '#8c97a8');
  // toshli hoshiya
  const w = 108, h = 114, step = 18;
  for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) {
    diamond(g, cx - w + i * (w * 2 / 12), cy + s * h, step / 2);
    if (i && i < 12) diamond(g, cx + s * w, cy - h + i * (h * 2 / 12), step / 2 + 0.6);
  }
  // siferblat
  plate(g, cx - 94, cy - 100, 188, 200, 12, metal(g, cx - 94, cy - 100, cx + 94, cy + 100, ['#fffdf7', '#f6f0e2', '#ebe3d0']), '#a48a52', 3);
  g.fillStyle = '#15171d';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 27px Georgia, "Times New Roman", serif';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
    const a = i * Math.PI / 6, sx = Math.sin(a), sy = -Math.cos(a), k = 1 / Math.max(Math.abs(sx) / 74, Math.abs(sy) / 80);
    g.save();
    g.translate(cx + sx * k, cy + sy * k);
    g.rotate(i > 3 && i < 9 ? a + Math.PI : a);
    g.fillText(n, 0, 0, 34);
    g.restore();
  });
  g.strokeStyle = '#15171d';
  g.lineWidth = 1.5;
  g.strokeRect(cx - 47, cy - 51, 94, 102);
  g.font = '600 13px Georgia, "Times New Roman", serif';
  g.fillText('Cartier', cx, cy - 32);
  // qilichsimon ko'k millar
  for (const [a, len, wide] of [[-0.95, 36, 6.5], [0.95, 56, 5]]) {
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.fillStyle = metal(g, -wide, 0, wide, 0, ['#4a66e8', '#1b2d9a', '#3853d6']);
    g.beginPath();
    g.moveTo(-2, 8);
    g.lineTo(-wide, -len * 0.62);
    g.lineTo(0, -len);
    g.lineTo(wide, -len * 0.62);
    g.lineTo(2, 8);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#1b2d9a';
  g.beginPath();
  g.arc(cx, cy, 6, 0, 7);
  g.fill();
  // oynadagi yaltirash
  g.save();
  g.beginPath();
  g.roundRect(cx - 94, cy - 100, 188, 200, 12);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.beginPath();
  g.moveTo(cx - 94, cy + 20);
  g.lineTo(cx + 26, cy - 100);
  g.lineTo(cx + 74, cy - 100);
  g.lineTo(cx - 94, cy + 68);
  g.fill();
  g.restore();
  return art;
}

/** Sahifadagi canvas'ga chizadi. */
export function paintWatch(canvas) {
  if (canvas.width === ART_W) return;
  canvas.width = ART_W;
  canvas.height = ART_H;
  canvas.getContext('2d').drawImage(watchArt(), 0, 0);
}
