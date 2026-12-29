// Natija rasmi (1080x1350): Telegram va boshqalarga yuborish uchun.
import { CAR_PAD, carSprite } from './draw.js';
import { ringArt } from './ringart.js';
import { watchArt } from './watchart.js';

const W = 1080, H = 1350;
const DISPLAY = '"Russo One", system-ui, sans-serif';
const TEXT = 'system-ui, -apple-system, sans-serif';

/**
 * o: { title, rows: [{ name, color, model, time, note, badge }], score, task }
 * rows: birinchi yetgan tepada. Qaytadi: Blob (png)
 */
export async function resultImage(o) {
  await document.fonts?.load('40px "Russo One"').catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.fillStyle = '#070b16';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 27; i++) {
    for (let r = 0; r < 2; r++) {
      g.fillStyle = (i + r) % 2 ? '#070b16' : '#ffffff';
      g.fillRect(i * 40, r * 40, 40, 40);
    }
  }
  const text = (str, x, y, { font, color = '#eef4ff', align = 'left', max = W }) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(str, x, y, max);
  };
  text('GAZNI', 70, 190, { font: `84px ${DISPLAY}` });
  const wide = g.measureText('GAZNI ').width;
  text('BOS!', 70 + wide, 190, { font: `84px ${DISPLAY}`, color: '#ffe14a' });
  if (o.score) text(o.score, W - 70, 190, { font: `84px ${DISPLAY}`, align: 'right' });
  text(o.title, W / 2, 310, { font: `68px ${DISPLAY}`, color: '#ffe14a', align: 'center', max: W - 140 });

  o.rows.forEach((row, i) => {
    const y = 370 + i * 290;
    g.beginPath();
    g.roundRect(70, y, W - 140, 260, 36);
    g.fillStyle = '#10182c';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = i ? '#2a3859' : '#35f28a';
    g.stroke();
    const s = 200 * CAR_PAD;
    if (row.watch) g.drawImage(watchArt(), 100, y + 10, 150, 240);
    else g.drawImage(carSprite(row.color, 200, row.model), 175 - s / 2, y + 130 - s / 2, s, s);
    const max = W - (row.ring ? 510 : 380); // uzuk rasmiga joy
    text(row.name, 270, y + 85, { font: `700 52px ${TEXT}`, max: 380 });
    text(row.time, W - 110, y + 85, { font: `54px ${DISPLAY}`, align: 'right', max: 280 });
    if (row.badge) text(row.badge, 270, y + 155, { font: `700 40px ${TEXT}`, color: '#ffe14a', max });
    text(row.note, 270, y + 212, { font: `500 32px ${TEXT}`, color: '#a6b6d6', max });
    if (row.ring) g.drawImage(ringArt(), W - 220, y + 105, 130, 130);
  });

  if (o.task) {
    g.beginPath();
    g.roundRect(70, 960, W - 140, 270, 36);
    g.fillStyle = '#ffe14a';
    g.fill();
    text('Shart', 115, 1022, { font: `600 34px ${TEXT}`, color: '#4d430f' });
    g.font = `700 44px ${TEXT}`;
    wrap(g, o.task, W - 230).slice(0, 3).forEach((line, i) => {
      text(line, 115, 1084 + i * 56, { font: `700 44px ${TEXT}`, color: '#14120a', max: W - 230 });
    });
  }
  text('Yutqazgan shart bajaradi!', W / 2, 1300, { font: `600 34px ${TEXT}`, color: '#a6b6d6', align: 'center' });
  return new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
}

function wrap(g, str, max) {
  const lines = [''];
  for (const word of str.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (g.measureText(next).width <= max) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}

/** Telefonda ulashish oynasi, bo'lmasa faylni saqlash. Qaytadi: 'shared' | 'saved' | 'cancelled' */
export async function shareImage(blob) {
  const file = new File([blob], 'gazni-bos.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Gazni bos!' });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return 'saved';
}
