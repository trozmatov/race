// Kichkina 3D chizgich (WebGL2): faqat to'rtburchaklar, bitta rasm-atlas, tuman. Kutubxonasiz.
const CELL = 128, INSET = 8, GRID = 4;
export const TEX = { plain: 0, floor: 1, wall: 2, crate: 3, cracked: 4, splat: 5, ball: 6, fence: 7, shadow: 8, container: 9, windows: 10, windows2: 11, snow: 12, ice: 13, log: 14 };
const NEAR = 0.8, FAR = 300;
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
  c.width = c.height = CELL * GRID;
  const g = c.getContext('2d');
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
  cell(TEX.plain, () => fill('#fff'));
  cell(TEX.floor, () => { fill('#3a3f4b'); frame('#525967', 10); });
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

class Scene3D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.fog = [0.13, 0.12, 0.2];
    this.data = new Float32Array(FLOATS * 6 * 900);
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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); // undan maydasida qo'shni rasmlar aralashadi
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.ready = true;
  }

  /** paint() chizgan hamma narsa bir marta videokartaga yuklanadi va har kadrda chiziladi. */
  bake(paint) {
    const live = this.data;
    this.data = new Float32Array(FLOATS * 6 * 4000);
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
  begin(w, h, dpr, eye, yaw, horizon) {
    const k = Math.min(dpr, 2);
    const cw = Math.round(w * k), ch = Math.round(h * k);
    if (this.canvas.width !== cw || this.canvas.height !== ch) Object.assign(this.canvas, { width: cw, height: ch });
    const fy = Math.min(1.5 * w / h, 1.3);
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

  /** 4 burchak: chap-past, o'ng-past, o'ng-tepa, chap-tepa */
  quad(a, b, c, d, tex, [r, g, bl], light = 1, alpha = 1) {
    if ((this.n + 6) * FLOATS > this.data.length) return;
    const size = CELL * GRID;
    const u0 = ((tex % GRID) * CELL + INSET) / size, v0 = (Math.floor(tex / GRID) * CELL + INSET) / size;
    const s = (CELL - INSET * 2) / size;
    const uv = [[u0, v0 + s], [u0 + s, v0 + s], [u0 + s, v0], [u0, v0]];
    const pts = [a, b, c, d];
    let i = this.n * FLOATS;
    for (const j of [0, 1, 2, 0, 2, 3]) {
      const p = pts[j];
      this.data[i++] = p[0];
      this.data[i++] = p[1];
      this.data[i++] = p[2];
      this.data[i++] = uv[j][0];
      this.data[i++] = uv[j][1];
      this.data[i++] = r * light;
      this.data[i++] = g * light;
      this.data[i++] = bl * light;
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
