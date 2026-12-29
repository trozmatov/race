// Kichkina 3D chizgich (WebGL2): faqat to'rtburchaklar, bitta rasm-atlas, tuman. Kutubxonasiz.
const CELL = 128, INSET = 8, GRID = 6, SHARP = 2; // SHARP: rasm shuncha marta aniqroq
export const TEX = { plain: 0, floor: 1, wall: 2, crate: 3, cracked: 4, splat: 5, ball: 6, fence: 7, shadow: 8, container: 9, windows: 10, windows2: 11, snow: 12, ice: 13, log: 14,
  grass: 15, brick: 16, cobble: 17, slate: 18, paper: 19, panel: 20, parquet: 21, marble: 22, hedge: 23, leaf: 24, facade: 25, books: 26, concrete: 27, ceiling: 28, rug: 29, art: 30, art2: 31, bark: 32, watch: 33, link: 34 };
const NEAR = 0.8, FAR = 460;
const FLOATS = 9; // x y z u v r g b a

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 uv; layout(location=2) in vec4 c;
uniform vec3 eye; uniform vec2 turn; uniform vec3 lens;
out vec2 vUv; out vec4 vC; out float vD;
void main() {
  vec3 d = p - eye;
  float side = d.x * turn.x + d.y * turn.y, depth = d.x * turn.y - d.y * turn.x;
  gl_Position = vec4(side * lens.x, d.z * lens.y + depth * lens.z, depth * ${((FAR + NEAR) / (FAR - NEAR)).toFixed(6)} - ${(2 * FAR * NEAR / (FAR - NEAR)).toFixed(6)}, depth);
  vUv = uv; vC = c; vD = depth;
}`;
const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv; in vec4 vC; in float vD; uniform sampler2D tex; uniform vec3 fog; out vec4 o;
void main() {
  vec4 t = texture(tex, vUv);
  float a = t.a * vC.a;
  if (a < .02) discard;
  vec3 rgb = mix(t.rgb * vC.rgb * vC.a, fog * a, clamp((vD - 45.) / 220., 0., .35));
  o = vec4(rgb, a);
}`;

function atlas() {
  const c = document.createElement('canvas');
  c.width = c.height = CELL * GRID * SHARP;
  const g = c.getContext('2d');
  g.scale(SHARP, SHARP);
  const cell = (id, paint) => {
    g.save();
    g.translate((id % GRID) * CELL, Math.floor(id / GRID) * CELL);
    g.beginPath();
    g.rect(0, 0, CELL, CELL);
    g.clip();
    paint();
    g.restore();
  };
  const fill = (color, x = 0, y = 0, w = CELL, h = CELL) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const frame = (color, t) => {
    g.strokeStyle = color;
    g.lineWidth = t * 2;
    g.strokeRect(0, 0, CELL, CELL);
  };
  const disc = (x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  /** Mayda dog'lar: yuzani jonlantiradi. */
  const speckle = (colors, n, size) => {
    for (let i = 0; i < n; i++) fill(colors[i % colors.length], (i * 53.7) % CELL, (i * 91.3 + i * i * 0.37) % CELL, size * (0.5 + i % 3 * 0.5), size);
  };
  cell(TEX.plain, () => fill('#fff'));
  cell(TEX.floor, () => { fill('#3a3f4b'); speckle(['#444a58', '#333843', '#3f4553'], 260, 3); frame('#525967', 10); });
  cell(TEX.wall, () => {
    fill('#b9bcc4');
    fill('#a3a7b1', 0, 64, CELL, 64);
    g.strokeStyle = '#7d818c';
    g.lineWidth = 4;
    g.beginPath();
    for (const [x0, y0, x1, y1] of [[0, 64, 128, 64], [64, 0, 64, 64], [32, 64, 32, 128], [96, 64, 96, 128]]) {
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
    }
    g.stroke();
  });
  const crate = () => {
    fill('#c98b45');
    for (let y = 30; y < 110; y += 24) fill('#a56d31', 0, y, CELL, 3);
    g.strokeStyle = '#8a5a2a';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(14, 114);
    g.lineTo(114, 14);
    g.stroke();
    frame('#8a5a2a', 22);
  };
  cell(TEX.crate, crate);
  cell(TEX.cracked, () => {
    crate();
    g.strokeStyle = '#2c1a0a';
    g.lineWidth = 5;
    g.beginPath();
    for (const line of [[20, 20, 52, 48, 44, 74, 78, 112], [110, 34, 84, 56, 92, 88], [52, 48, 84, 56]]) {
      g.moveTo(line[0], line[1]);
      for (let i = 2; i < line.length; i += 2) g.lineTo(line[i], line[i + 1]);
    }
    g.stroke();
  });
  cell(TEX.splat, () => {
    g.fillStyle = '#fff';
    disc(64, 64, 27);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, d = 24 + (i * 37 % 23);
      disc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 4 + (i * 13 % 9));
    }
  });
  cell(TEX.ball, () => {
    const shade = g.createRadialGradient(50, 46, 4, 64, 64, 54);
    shade.addColorStop(0, '#fff');
    shade.addColorStop(0.35, '#eee');
    shade.addColorStop(1, '#999');
    g.fillStyle = shade;
    disc(64, 64, 52);
  });
  cell(TEX.fence, () => { fill('#5b5f6b'); fill('#747987', 0, 0, CELL, 26); fill('#4a4d58', 0, 96, CELL, 32); frame('#3d404a', 11); });
  cell(TEX.container, () => {
    fill('#d9dce2');
    for (let x = 4; x < CELL; x += 20) fill('#aab0ba', x, 0, 9, CELL);
    frame('#8b919c', 9);
  });
  const windows = (lit) => () => { // tungi uy: ba'zi derazalarda chiroq yoniq
    fill('#222c4d');
    for (let i = 0; i < 6; i++) {
      const x = 14 + (i % 2) * 58, y = 10 + Math.floor(i / 2) * 40;
      fill('#151c36', x - 3, y - 3, 48, 32);
      fill(lit.includes(i) ? '#ffd98a' : '#34416d', x, y, 42, 26);
      fill('#151c36', x + 19, y, 4, 26);
    }
  };
  cell(TEX.windows, windows([1, 4]));
  cell(TEX.windows2, windows([2]));
  cell(TEX.snow, () => {
    fill('#e3ecfa');
    for (let i = 0; i < 70; i++) {
      g.fillStyle = i % 3 ? 'rgba(200,214,238,.5)' : '#ffffff';
      disc((i * 53) % 128, (i * 89) % 128, i % 3 ? 1.6 : 1.1);
    }
  });
  cell(TEX.ice, () => {
    fill('#a9c6ea');
    fill('#bdd6f4', 0, 0, CELL, 64);
    g.strokeStyle = '#7f9fca';
    g.lineWidth = 5;
    g.strokeRect(-8, 0, 72, 64);
    g.strokeRect(64, 0, 72, 64);
    g.strokeRect(24, 64, 76, 64);
    fill('#f1f6ff', 0, 0, CELL, 12);
  });
  cell(TEX.log, () => {
    for (let y = 0; y < CELL; y += 32) {
      fill('#8c5f3b', 0, y, CELL, 32);
      fill('#a87749', 0, y + 5, CELL, 9);
      fill('#54361f', 0, y + 27, CELL, 5);
    }
  });
  cell(TEX.grass, () => {
    fill('#5f8646');
    speckle(['#6d9650', '#537a3d', '#7aa359', '#5a8142'], 900, 2.4);
    for (let i = 0; i < 240; i++) fill(i % 2 ? '#86ad60' : '#4c7038', (i * 37.3) % 128, (i * 71.9) % 128, 1, 5);
  });
  cell(TEX.brick, () => {
    fill('#c9b8a4');
    for (let row = 0; row < 8; row++) for (let i = -1; i < 4; i++) {
      fill(['#a9604a', '#b56c52', '#9c5642', '#b0664f'][(row * 3 + i * 5 + 8) % 4], i * 32 + (row % 2) * 16 + 1.2, row * 16 + 1.2, 29.6, 13.6);
    }
    speckle(['rgba(255,235,210,.14)', 'rgba(60,20,10,.14)'], 240, 2);
  });
  cell(TEX.cobble, () => {
    fill('#8b8478');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 176 + (i * 37 + j * 23) % 44;
      g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
      g.beginPath();
      g.roundRect(i * 32 + 2 + (i * j % 3), j * 32 + 2, 28 - (j % 2) * 2, 28 - (i % 2) * 2, 7);
      g.fill();
    }
    speckle(['rgba(255,255,255,.18)', 'rgba(50,40,30,.16)'], 260, 2);
  });
  cell(TEX.slate, () => {
    fill('#38404f');
    for (let row = 0; row < 6; row++) for (let i = -1; i < 5; i++) {
      fill(['#56607a', '#4c566d', '#5f6a84'][(row + i * 2 + 6) % 3], i * 26 + (row % 2) * 13 + 1, row * 21.4 + 1, 24, 18);
    }
  });
  cell(TEX.paper, () => { // gulqog'oz
    fill('#efefef');
    for (let x = 0; x < CELL; x += 32) fill('#e0e0e0', x, 0, 16, CELL);
    g.fillStyle = '#cfcfcf';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 32 + 8, y = j * 32 + 8 + (i % 2) * 16;
      for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) disc(x + dx, y + dy, 2.6);
    }
  });
  cell(TEX.panel, () => { // yog'och panel
    fill('#e9e9e9');
    fill('#ffffff', 0, 0, CELL, 14);
    fill('#b9b9b9', 0, 14, CELL, 3);
    fill('#c2c2c2', 0, 114, CELL, 14);
    for (const x of [8, 72]) {
      fill('#b4b4b4', x, 26, 48, 78);
      fill('#f8f8f8', x + 3, 29, 45, 75);
      fill('#dedede', x + 6, 32, 38, 68);
    }
  });
  cell(TEX.parquet, () => {
    for (let row = 0; row < 8; row++) for (let i = -1; i < 3; i++) {
      const x = i * 64 + (row % 2) * 32;
      fill(['#b98553', '#a87546', '#c28e5b', '#b07c4b'][(row * 3 + i * 5 + 8) % 4], x, row * 16, 64, 16);
      fill('#6f4926', x, row * 16, 1.4, 16);
      fill('rgba(80,45,18,.28)', x + 8, row * 16 + 5 + i % 3, 40, 1);
    }
    for (let y = 0; y < CELL; y += 16) fill('#7d532d', 0, y, CELL, 1.4);
  });
  cell(TEX.marble, () => {
    fill('#ece7dd');
    fill('#a39685', 0, 0, 64, 64);
    fill('#a39685', 64, 64, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(i * 17, 0);
      g.bezierCurveTo(i * 17 + 30, 40, i * 17 - 30, 80, i * 17 + 14, 128);
      g.stroke();
    }
    frame('rgba(90,75,60,.4)', 1);
  });
  const leaves = (base, colors, n, r) => () => {
    fill(base);
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[i % colors.length];
      disc((i * 47.3) % 128, (i * 83.9 + i * i * 0.21) % 128, r * (0.6 + (i % 4) * 0.2));
    }
  };
  cell(TEX.hedge, leaves('#35542f', ['#4c7a40', '#5d8f4c', '#3d6334', '#6ea158'], 420, 4.4));
  cell(TEX.leaf, leaves('#9aa98a', ['#c8d8b0', '#e4f0cc', '#aebd98', '#f4ffdc'], 190, 7));
  cell(TEX.facade, () => { // yoritilgan katta deraza, atrofi g'isht
    fill('#a9604a');
    for (let y = 0; y < CELL; y += 16) fill('#c9b8a4', 0, y, CELL, 2);
    fill('#f3ead9', 22, 6, 84, 116);
    fill('#d8cbb4', 16, 114, 96, 9);
    const warm = g.createLinearGradient(0, 14, 0, 110);
    warm.addColorStop(0, '#ffdf92');
    warm.addColorStop(1, '#f0a950');
    fill(warm, 30, 14, 68, 96);
    g.fillStyle = 'rgba(150,60,50,.55)'; // pardalar
    for (const [x, d] of [[30, 22], [98, -22]]) {
      g.beginPath();
      g.moveTo(x, 14);
      g.lineTo(x + d, 14);
      g.quadraticCurveTo(x + d, 70, x + d * 0.35, 110);
      g.lineTo(x, 110);
      g.fill();
    }
    fill('#f3ead9', 61, 14, 6, 96);
    fill('#f3ead9', 30, 52, 68, 5);
  });
  cell(TEX.books, () => {
    fill('#4a2e1c');
    const spines = ['#8c3b34', '#35577a', '#c09a4a', '#4a7050', '#d9cdb4', '#6a4777', '#a8623a'];
    for (let row = 0; row < 4; row++) {
      fill('#2c1a10', 6, row * 31 + 5, 116, 25);
      for (let x = 8, i = row * 3; x < 116; i++) {
        const bw = 5 + (i * 7) % 6, tall = 17 + (i * 5) % 7;
        fill(spines[i % 7], x, row * 31 + 30 - tall, bw - 1, tall);
        fill('rgba(255,235,180,.5)', x + 1, row * 31 + 34 - tall, bw - 3, 1.6);
        x += bw;
      }
    }
  });
  cell(TEX.concrete, () => { fill('#9a9ea4'); speckle(['#a8acb2', '#8d9197', '#a1a5ab'], 620, 3); frame('rgba(70,74,80,.5)', 1.2); });
  cell(TEX.ceiling, () => { fill('#f4f4f4'); frame('#d6d6d6', 5); g.strokeStyle = '#e2e2e2'; g.lineWidth = 3; g.strokeRect(16, 16, 96, 96); });
  cell(TEX.rug, () => {
    fill('#ffffff');
    frame('#f2dca6', 14);
    g.strokeStyle = '#c9c9c9';
    g.lineWidth = 4;
    g.strokeRect(20, 20, 88, 88);
    for (let i = 0; i < 9; i++) {
      const x = 36 + (i % 3) * 28, y = 36 + Math.floor(i / 3) * 28;
      g.fillStyle = i % 2 ? '#dcdcdc' : '#f6e2b0';
      g.beginPath();
      for (const [dx, dy] of [[0, -11], [11, 0], [0, 11], [-11, 0]]) g.lineTo(x + dx, y + dy);
      g.fill();
    }
  });
  cell(TEX.art, () => { // surat: tog' va quyosh
    fill('#f0b98a');
    g.fillStyle = '#fff1c4';
    disc(88, 40, 15);
    for (const [color, pts] of [['#8a7fa8', [0, 84, 40, 34, 78, 86]], ['#5f6a96', [44, 92, 92, 48, 128, 90]]]) {
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.fill();
    }
    fill('#5d8059', 0, 84, CELL, 44);
    fill('#85a875', 0, 84, CELL, 6);
  });
  cell(TEX.art2, () => { // surat: poyga mashinasi
    fill('#33506e');
    fill('#e7c987', 0, 82, CELL, 46);
    g.fillStyle = '#c8493c';
    g.beginPath();
    g.roundRect(20, 62, 88, 24, 9);
    g.fill();
    g.beginPath();
    g.roundRect(42, 44, 42, 24, 9);
    g.fill();
    fill('#bfe3f2', 48, 50, 30, 12);
    g.fillStyle = '#1b1d24';
    disc(40, 88, 11);
    disc(88, 88, 11);
  });
  cell(TEX.watch, () => { // siferblat va toshli hoshiya. Rasm chetidan INSET qirqiladi
    fill('#c9d0da');
    g.fillStyle = '#9aa3b2';
    g.beginPath();
    g.roundRect(9, 9, 110, 110, 16);
    g.fill();
    const gem = (x, y) => {
      g.fillStyle = '#ffffff';
      disc(x, y, 3.3);
      g.fillStyle = '#b9cdf0';
      disc(x + 0.9, y + 0.9, 1.7);
      g.fillStyle = '#ffffff';
      disc(x - 0.8, y - 0.8, 0.9);
    };
    for (let i = 0; i < 13; i++) {
      const at = 21 + i * 7.17;
      for (const [x, y] of [[at, 15], [at, 113], [15, at], [113, at]]) gem(x, y);
    }
    g.fillStyle = '#f7f4ec';
    g.beginPath();
    g.roundRect(21, 21, 86, 86, 7);
    g.fill();
    g.strokeStyle = '#2a2d36';
    g.lineWidth = 0.7;
    g.strokeRect(44, 44, 40, 40);
    g.strokeRect(47, 47, 34, 34);
    g.setLineDash([1.2, 1.6]);
    g.lineWidth = 2.6;
    g.strokeRect(45.5, 45.5, 37, 37);
    g.setLineDash([]);
    g.fillStyle = '#15171d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
      const a = i * Math.PI / 6, sx = Math.sin(a), sy = -Math.cos(a), k = 32 / Math.max(Math.abs(sx), Math.abs(sy));
      g.save();
      g.translate(64 + sx * k, 64 + sy * k);
      g.rotate(i > 3 && i < 9 ? a + Math.PI : a);
      g.font = '700 14px Georgia, "Times New Roman", serif';
      g.fillText(n, 0, 0, 17);
      g.restore();
    });
    g.strokeStyle = '#1d2f8f';
    g.lineCap = 'round';
    for (const [a, len, width] of [[-0.95, 14, 3.4], [0.95, 23, 2.4]]) {
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(64, 64);
      g.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len);
      g.stroke();
    }
    g.fillStyle = '#1d2f8f';
    disc(64, 64, 3.4);
  });
  cell(TEX.link, () => { // jilolangan po'lat halqalar, g'isht terimi kabi
    fill('#4b5361');
    for (let col = 0; col < 5; col++) for (let row = -1; row < 3; row++) {
      const x = 8 + col * 22.4, y = row * 56 + (col % 2) * 28 + 8;
      const steel = g.createLinearGradient(x, y, x + 20, y + 52);
      for (const [at, c] of [[0, '#ffffff'], [0.35, '#c4ccd8'], [0.6, '#8f99aa'], [1, '#e9edf3']]) steel.addColorStop(at, c);
      g.fillStyle = steel;
      g.beginPath();
      g.roundRect(x + 0.8, y + 1.5, 20.6, 53, 4);
      g.fill();
    }
  });
  cell(TEX.bark, () => { fill('#f0e4d8'); for (let i = 0; i < 40; i++) fill(i % 2 ? '#c9b49f' : '#a48d78', (i * 41) % 128, (i * 67) % 90, 3, 40); });
  cell(TEX.shadow, () => {
    const soft = g.createRadialGradient(64, 64, 10, 64, 64, 54);
    soft.addColorStop(0, 'rgba(255,255,255,1)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    fill(soft);
  });
  return c;
}

const rgbs = new Map();
export function rgb(hex) {
  if (!rgbs.has(hex)) rgbs.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  return rgbs.get(hex);
}

/** Linza kuchi: balandlik bo'yicha. */
export const lensOf = (w, h) => Math.min(1.34 * w / h, 1.3);

class Scene3D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.fog = [0.13, 0.12, 0.2];
    this.data = new Float32Array(FLOATS * 6 * 2600);
    this.still = new Float32Array(0); // o'zgarmaydigan qismi: maydon va devorlar
    this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!this.gl) return;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ready = false;
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.#setup());
    this.#setup();
  }

  #setup() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    this.at = Object.fromEntries(['eye', 'turn', 'lens', 'fog'].map((n) => [n, gl.getUniformLocation(program, n)]));
    const mesh = () => {
      const m = { vao: gl.createVertexArray(), buffer: gl.createBuffer() };
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
      [[3, 0], [2, 3], [4, 5]].forEach(([size, from], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, from * 4);
      });
      return m;
    };
    this.stillMesh = mesh();
    gl.bufferData(gl.ARRAY_BUFFER, this.still, gl.STATIC_DRAW);
    this.liveMesh = mesh();
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4); // undan maydasida qo'shni rasmlar aralashadi
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.ready = true;
  }

  /** paint() chizgan hamma narsa bir marta videokartaga yuklanadi va har kadrda chiziladi. */
  bake(paint) {
    const live = this.data;
    this.data = new Float32Array(FLOATS * 6 * 16000);
    this.n = 0;
    paint();
    this.still = this.data.slice(0, this.n * FLOATS);
    this.data = live;
    this.n = 0;
    if (!this.ready) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.stillMesh.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.still, this.gl.STATIC_DRAW);
  }

  /** eye: { x, y, z }, yaw: 0 = tepaga (-y) qaraydi; horizon: ufq ekranning qayerida (0 tepa .. 1 past) */
  begin(w, h, dpr, eye, yaw, horizon, zoom = 1) {
    const k = Math.min(dpr, 2);
    const cw = Math.round(w * k), ch = Math.round(h * k);
    if (this.canvas.width !== cw || this.canvas.height !== ch) Object.assign(this.canvas, { width: cw, height: ch });
    const fy = lensOf(w, h) * zoom;
    Object.assign(this, { w, h, eye, cos: Math.cos(yaw), sin: Math.sin(yaw), fy, fx: fy * h / w, up: 1 - 2 * horizon, n: 0 });
  }

  /** Dunyo nuqtasi -> ekran { x, y, k: birlikka piksel } yoki null (orqada). */
  project(x, y, z) {
    const { eye, cos, sin, w, h } = this;
    const dx = x - eye.x, dy = y - eye.y;
    const depth = dx * sin - dy * cos;
    if (depth < NEAR) return null;
    return {
      x: (1 + (dx * cos + dy * sin) * this.fx / depth) * w / 2,
      y: (1 - (z - eye.z) * this.fy / depth - this.up) * h / 2, k: this.fx * w / 2 / depth, depth,
    };
  }

  /** 4 burchak: chap-past, o'ng-past, o'ng-tepa, chap-tepa. light: bitta son yoki har burchakka alohida [4] */
  quad(a, b, c, d, tex, [r, g, bl], light = 1, alpha = 1) {
    if ((this.n + 6) * FLOATS > this.data.length) return;
    const size = CELL * GRID;
    const u0 = ((tex % GRID) * CELL + INSET) / size, v0 = (Math.floor(tex / GRID) * CELL + INSET) / size;
    const s = (CELL - INSET * 2) / size;
    const uv = [[u0, v0 + s], [u0 + s, v0 + s], [u0 + s, v0], [u0, v0]];
    const pts = [a, b, c, d];
    let i = this.n * FLOATS;
    for (const j of [0, 1, 2, 0, 2, 3]) {
      const p = pts[j], l = light[j] ?? light;
      this.data[i++] = p[0];
      this.data[i++] = p[1];
      this.data[i++] = p[2];
      this.data[i++] = uv[j][0];
      this.data[i++] = uv[j][1];
      this.data[i++] = r * l;
      this.data[i++] = g * l;
      this.data[i++] = bl * l;
      this.data[i++] = alpha;
    }
    this.n += 6;
  }

  /** Quti: markazi (x, y), pasti z; yaw bo'yicha burilgan, (ox, oy, oz) o'z o'qlarida siljish. oy: oldinga. */
  box(at, [ox, oy, oz], [sx, sy, sz], color, tex = TEX.plain) {
    const { x, y, yaw = 0 } = at;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const p = (i, j, k) => {
      const px = ox + i * sx / 2, py = oy + j * sy / 2;
      return [x + px * cos + py * sin, y + px * sin - py * cos, oz + k * sz];
    };
    const face = (a, b, light) => this.quad(p(...a, 0), p(...b, 0), p(...b, 1), p(...a, 1), tex, color, light);
    face([-1, -1], [1, -1], 0.82);
    face([1, 1], [-1, 1], 0.92);
    face([-1, 1], [-1, -1], 0.72);
    face([1, -1], [1, 1], 0.72);
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), tex, color, 1.08);
  }

  /** Doim ko'zga qarab turadigan rasm. */
  sprite(x, y, z, r, tex, color, alpha = 1) {
    const cx = this.cos * r, cy = this.sin * r;
    this.quad([x - cx, y - cy, z - r], [x + cx, y + cy, z - r], [x + cx, y + cy, z + r], [x - cx, y - cy, z + r], tex, color, 1, alpha);
  }

  flat(x, y, z, r, tex, color, alpha = 1) {
    this.quad([x - r, y + r, z], [x + r, y + r, z], [x + r, y - r, z], [x - r, y - r, z], tex, color, 1, alpha);
  }

  end() {
    const { gl, at, eye } = this;
    if (!this.ready) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(at.eye, eye.x, eye.y, eye.z);
    gl.uniform3f(at.fog, ...this.fog);
    gl.uniform2f(at.turn, this.cos, this.sin);
    gl.uniform3f(at.lens, this.fx, this.fy, this.up);
    gl.bindVertexArray(this.stillMesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.still.length / FLOATS);
    gl.bindVertexArray(this.liveMesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.liveMesh.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * FLOATS));
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
  }
}

let scene = null;
/** Bitta umumiy sahna: brauzer WebGL kontekstlari sonini cheklaydi. */
export const scene3d = () => (scene ??= new Scene3D());
