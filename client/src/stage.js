// Uchala o'yinning 3D chizuvchisi (WebGL2, kutubxonasiz): quyosh va osmon yorug'ligi, soya xaritalari, tuman, tone mapping, zarralar.
// Yorug'lik va osmon ranglari "kayfiyat" (mood) bilan beriladi: grafika.js dagi MOODS.
// Shakllar bir marta quriladi (Geo -> Mesh), har kadrda faqat matritsalari o'zgaradi.
import { CUT, LAYERS, MAT, noiseMap, paintLayer, SIZE } from './textures.js';

/** Linza kuchi: balandlik bo'yicha. */
export const lensOf = (w, h) => Math.min(1.34 * w / h, 1.3);

const NEAR = 0.5, FAR = 900;
const FLOATS = 14; // p3 n3 uv2 rang3 bo'yalishi1 material1 tebranish1 (manfiy: o'zi yonadi)
const FX_FLOATS = 14; // a3 b3 o'lcham burilish shakl nur rang4
export const FX_MAX = 420;

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Osmon nuri rangni oqartiradi: o'yinchi ranglari biroz to'yinganroq olinadi, shunda adashmaydi */
export const vivid = (c, dim = 1) => { const m = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.max(0, m + (v - m) * 1.45) * dim); };

// Ufq tumani: quyosh tomonda iliq, qolganida sovuq. Osmon ham, narsalar ham shu rangga singadi
const TONES = ['haze', 'peach', 'gold', 'cream', 'night'];
const HAZE = `
uniform vec3 tone[5];
#define HAZE_C tone[0]
#define PEACH tone[1]
#define GOLD tone[2]
#define CREAM tone[3]
#define NIGHT tone[4]
vec3 haze(vec2 d, vec2 sun) {
  float k = dot(normalize(d), normalize(sun)) * .5 + .5;
  return mix(mix(HAZE_C, PEACH, .55), mix(PEACH, GOLD, .6), k * k);
}`;

const CUT_FN = `
#define CUT(m) ((m) > ${CUT - 0.5} && (m) < ${MAT.water - 0.5} || (m) > ${MAT.splat - 0.5})`;

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in vec4 c; layout(location=4) in vec2 m;
uniform mat4 view, model; uniform vec2 breeze; uniform float time;
out vec3 vP, vN; out vec2 vUv; out vec4 vC; out vec2 vM;
void main() {
  vec4 w = model * vec4(p, 1.);
  if (m.y > 0.) {
    float f = w.x * .31 + w.y * .23;
    w.x += m.y * (breeze.x + breeze.y * (sin(time * 1.6 + f) * .55 + sin(time * 4.3 + f * 2.7) * .22));
    w.y += m.y * breeze.y * sin(time * 1.9 + f * 1.4) * .3;
  }
  vP = w.xyz; vN = mat3(model) * n; vUv = uv; vC = c; vM = m;
  gl_Position = view * w;
}`;

const FRAG = (q) => `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vP, vN; in vec2 vUv; in vec4 vC; in vec2 vM;
uniform sampler2DArray tex, bumps; uniform sampler2D noise;
uniform vec3 eye, sun, tint, sunC, skyC, groundC; uniform vec4 air; uniform float time, rim, gloss, lit, lamp;
uniform vec4 beam[2]; uniform vec4 beamC;
${q.shadow ? 'uniform sampler2DShadow far, near; uniform mat4 farAt, nearAt;' : ''}
out vec4 o;
${HAZE}
${CUT_FN}
${q.shadow ? `
float sample1(sampler2DShadow map, mat4 at, vec3 p, float bias) {
  vec4 s = at * vec4(p, 1.);
  vec3 c = s.xyz * .5 + .5;
  if (any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.)))) return 1.;
  float d = 1.3 / float(textureSize(map, 0).x), sum = 0.;
  c.z -= bias;
  ${q.taps > 4
    ? 'for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) sum += texture(map, vec3(c.xy + vec2(i, j) * d, c.z)); return sum / 9.;'
    : 'for (int i = 0; i < 4; i++) sum += texture(map, vec3(c.xy + (vec2(i & 1, i >> 1) - .5) * d, c.z)); return sum / 4.;'}
}` : ''}
void main() {
  float mat = floor(vM.x + .5);
  vec4 t = texture(tex, vec3(vUv, mat));
  bool cut = CUT(mat);
  if (cut && t.a < .42) discard;
  vec3 V = eye - vP, G = cross(dFdx(vP), dFdy(vP)), N0 = normalize(vN);
  if (!cut && dot(N0, G) * dot(G, V) < 0.) N0 = -N0; // orqasidan ko'rinayotgan yupqa yuza
  vec3 N = N0;
  float dist = length(V);
  V /= dist;
  ${q.relief ? `
  if (!cut && mat != ${MAT.water}. && mat > 0. && dist < 130.) {
    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
    vec3 q1 = cross(dp2, N), q2 = cross(N, dp1);
    vec3 T = q1 * du1.x + q2 * du2.x, B = q1 * du1.y + q2 * du2.y;
    float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    vec2 b = texture(bumps, vec3(vUv, mat)).xy * 2. - 1.;
    N = normalize(N + (T * b.x + B * b.y) * s * (1. - dist / 150.));
  }` : ''}
  vec3 base = mix(vC.rgb, vC.rgb * tint, vC.a);
  base = base * base * t.rgb * t.rgb * 1.35;
  if (dist < 16. && lit < .5 && air.w > .5) { // yaqindan qaralganda rasm xira bo'lmasin: mayda donadorlik
    float grain = texture(noise, vUv * 5.3).y * .6 + texture(noise, vUv * 13.7).y * .4;
    base *= mix(1., .45 + grain * 1.1, 1. - smoothstep(6., 16., dist));
  }
  float ndl = dot(N, sun), shade = 1.;
  ${q.shadow ? `
  if (lit < .5 && ndl > -.1) {
    vec3 at = vP + N0 * .22;
    shade = min(sample1(far, farAt, at, .0006), sample1(near, nearAt, at, .0012));
  }` : ''}
  float soft = cut || mat == ${MAT.water}. ? .45 : .08; // barg orqali nur o'tadi
  vec3 light = sunC * max((ndl + soft) / (1. + soft), 0.) * shade
    + mix(groundC, skyC, N.z * .5 + .5);
  for (int i = 0; i < 2; i++) if (beam[i].w > 0.) { // mashina chiroqlari: konus
    vec2 to = vP.xy - beam[i].xy; float far = to.x * beam[i].z - to.y * sqrt(1. - beam[i].z * beam[i].z), off = abs(to.x * sqrt(1. - beam[i].z * beam[i].z) + to.y * beam[i].z);
    light += beamC.rgb * beam[i].w * smoothstep(-1., 5., far) * exp(-max(far, 0.) * .021) * smoothstep(1., .25, off / (2.6 + max(far, 0.) * .3)) * (.35 + .65 * max(N.z, 0.)) * exp(-max(vP.z - 3., 0.) * .25);
  }
  vec3 col = base * light;
  float edge = pow(1. - max(dot(N, V), 0.), 3.);
  col += edge * rim * mix(skyC, sunC * .5, clamp(ndl * .5 + .6, 0., 1.)) * (.2 + base);
  if (gloss > 0.) { // lak: quyosh dog'i va osmon aksi
    vec3 R = reflect(-V, N);
    col += pow(max(dot(N, normalize(sun + V)), 0.), 36.) * gloss * shade * sunC * .4;
    col += gloss * .4 * mix(groundC, skyC * 1.2, smoothstep(-.15, .55, R.z)) * (.05 + .95 * edge);
  }
  if (mat == ${MAT.water}.) {
    vec2 w = texture(noise, vP.xy * .021 + vec2(time * .012, 0.)).xy + texture(noise, vP.yx * .034 - vec2(time * .017, 0.)).yx - 1.;
    col = mix(col, skyC * .9 + sunC * pow(max(w.x + w.y * .6, 0.), 2.) * .5, .7);
  }
  col += base * (max(-vM.y, 0.) + lamp);
  if (!cut) col += base * (1. - t.a) * beamC.a; // yonib turgan derazalar
  col = clamp(col * (2.51 * col + .03) / (col * (2.43 * col + .59) + .14), 0., 1.);
  col = pow(col, vec3(1. / 2.2));
  float f = min(air.z, 1. - exp(-max(dist - air.y, 0.) * air.x));
  f *= mix(1., .75, clamp(vP.z / 40., 0., 1.));
  o = vec4(mix(col, haze(-V.xy, sun.xy), f * (1. - lit)), 1.);
}`;

const DEPTH_FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 vUv; in vec2 vM; uniform sampler2DArray tex;
${CUT_FN}
void main() { if (CUT(vM.x) && texture(tex, vec3(vUv, floor(vM.x + .5))).a < .42) discard; }`;

const SKY_VERT = `#version 300 es
out vec2 at;
void main() { at = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(at, .99999, 1.); }`;
const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 at; out vec4 o; uniform sampler2D noise; uniform vec3 lens, sun; uniform vec4 turn, heaven; uniform float time;
${HAZE}
float ridge(float a, float k, float row) {
  return texture(noise, vec2(a * k, row)).x * .7 + texture(noise, vec2(a * k * 4., row + .37)).x * .22 + texture(noise, vec2(a * k * 13., row + .71)).x * .08;
}
void main() {
  float s = at.x / lens.x, u = (at.y - lens.z) / lens.y;
  vec3 d = normalize(vec3(turn.x * s + turn.y * (turn.z + u * turn.w), turn.y * s - turn.x * (turn.z + u * turn.w), u * turn.z - turn.w));
  float e = d.z, px = fwidth(e) * 1.2;
  vec3 low = haze(d.xy, sun.xy);
  vec3 col = mix(mix(low, mix(GOLD, CREAM, .5), .62), PEACH, smoothstep(.02, .2, e));
  col = mix(col, HAZE_C, smoothstep(.16, .46, e));
  col = mix(col, NIGHT * 1.3, smoothstep(.38, .95, e));
  // bulutlar: ikki qatlam, quyosh tomoni oltin
  if (e > .03 && heaven.x > 0.) {
    vec2 q = d.xy / (e + .16) * .11 + vec2(time * .0011, time * .0004);
    vec2 off = sun.xy * .012;
    float n = texture(noise, q).x * .62 + texture(noise, q * 2.7 + .3).x * .38, m = texture(noise, q + off).x * .62 + texture(noise, (q + off) * 2.7 + .3).x * .38;
    float body = smoothstep(.5, .74, n) * smoothstep(.03, .16, e) * heaven.x;
    vec3 cloud = mix(mix(HAZE_C, NIGHT, .22), mix(CREAM, GOLD, .35), clamp((n - m) * 3.2 + .55, 0., 1.));
    col = mix(col, cloud, body);
  }
  if (heaven.z > 0. && e > 0.) { // yulduzlar
    vec2 g = vec2(atan(d.y, d.x) * 60., e * 70.), c = floor(g); float r = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.55);
    vec2 at2 = fract(g) - .3 - .4 * vec2(fract(r * 91.7), fract(r * 37.3));
    col += step(.86, r) * smoothstep(.13, .02, length(at2)) * (.35 + .65 * fract(r * 57.1)) * heaven.z * smoothstep(.04, .3, e);
  }
  if (heaven.w > 0.) { // quyosh yoki oy
    float near = dot(d, sun);
    col += GOLD * (pow(max(near, 0.), 260.) * .55 + pow(max(near, 0.), 24.) * .16) * heaven.w;
    col = mix(col, CREAM * 1.1, smoothstep(.9986, .999, near) * heaven.w);
  }
  // tog'lar: uchta tizma, uzoqdagisi xira va sovuq
  float a = atan(d.y, d.x) / 6.28318;
  if (heaven.y > 0.) for (int i = 0; i < 3; i++) {
    float fi = float(i), k = 2. + fi * 2., row = .11 + fi * .27;
    float h = (.035 + (.2 - fi * .05) * ridge(a, k, row) - fi * .012) * heaven.y;
    float down = h - e, b = a + down * (texture(noise, vec2(a * 9., row + .5)).x - .5) * .5; // qirralar pastga qiya tushadi
    float slope = (ridge(b + .0035, k, row) - ridge(b - .0035, k, row)) * sign(d.x * sun.y - d.y * sun.x);
    float rough = texture(noise, vec2(a * 40., e * 6.4 + row)).y - .5;
    vec3 rock = mix(HAZE_C * vec3(.62, .64, .86), mix(PEACH, GOLD, .35) * .95, smoothstep(-.1, .13, slope * 1.1 + rough * .07));
    if (i == 0) rock = mix(rock, CREAM, smoothstep(.0, .035, e - h + .045 + rough * .03) * .55);
    rock = mix(rock, low, .5 - fi * .14 + .4 * (1. - smoothstep(0., h, e)));
    col = mix(col, rock, smoothstep(-px, px, h - e));
  }
  o = vec4(col, 1.);
}`;

const FX_VERT = `#version 300 es
layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 s; layout(location=3) in vec4 c;
uniform mat4 view; uniform vec3 eye; uniform vec2 turn;
out vec2 at; out vec4 vC; flat out vec2 kind;
void main() {
  vec2 q = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2. - 1.;
  vec3 d = b - a, p;
  if (dot(d, d) < 1e-6) {
    vec2 r = vec2(q.x * cos(s.y) - q.y * sin(s.y), q.x * sin(s.y) + q.y * cos(s.y));
    if (s.z == 2.) r.x *= .45 + .55 * abs(sin(s.y * 1.7));
    p = a + (vec3(turn, 0.) * r.x + vec3(0., 0., r.y)) * s.x;
  } else {
    vec3 side = normalize(cross(d, eye - a) + 1e-5);
    p = mix(a, b, q.y * .5 + .5) + side * q.x * s.x;
  }
  at = q; vC = c; kind = s.zw;
  gl_Position = view * vec4(p, 1.);
}`;
/** Zarra shakllari */
export const SHAPE = { soft: 0, chip: 1, leaf: 2, star: 3, streak: 4, ring: 5 };
const FX_FRAG = `#version 300 es
precision mediump float;
in vec2 at; in vec4 vC; flat in vec2 kind; out vec4 o;
void main() {
  float r = length(at), a = 1.;
  if (kind.x == 0.) a = smoothstep(1., .1, r);
  else if (kind.x == 1.) a = step(max(abs(at.x), abs(at.y) * 1.7), .9);
  else if (kind.x == 2.) a = step(abs(at.x), .62 * (1. - at.y * at.y));
  else if (kind.x == 3.) { vec2 q = abs(at); a = clamp(.09 / (q.x * q.y * 14. + .06) - .35, 0., 1.) * smoothstep(1., .5, r); }
  else if (kind.x == 4.) a = (1. - abs(at.x)) * (at.y * .5 + .5);
  else a = smoothstep(.16, .0, abs(r - .8));
  a *= vC.a;
  if (a < .01) discard;
  o = vec4(vC.rgb * a, a * (1. - kind.y));
}`;

// --- Matritsalar (ustunlar bo'yicha). Hammasi berilgan massivga yozadi ---
export const mat4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const IDENTITY = mat4();
export function mul(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
  }
  return out;
}
/** Tik turgan narsa: mahalliy (yon, oldinga, tepa) -> dunyo; yaw 0 da -y ga qaraydi, lean: orqaga engashish */
export function stand(out, x, y, z, yaw, lean = 0, scale = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cl = Math.cos(lean) * scale, sl = Math.sin(lean) * scale;
  out[0] = c * scale; out[1] = s * scale; out[2] = 0; out[3] = 0;
  out[4] = s * cl; out[5] = -c * cl; out[6] = sl; out[7] = 0;
  out[8] = -s * sl; out[9] = c * sl; out[10] = cl; out[11] = 0;
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
  return out;
}
/** z o'qi a dan b ga cho'zilgan matritsa. length berilsa, cho'zmasdan shu tomonga buradi. */
export function along(out, ax, ay, az, bx, by, bz, wide = 1, length = 0) {
  let dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 1e-4;
  dx /= len; dy /= len; dz /= len;
  let ux = -dy, uy = dx, uz = 0, ul = Math.hypot(ux, uy);
  if (ul < 0.02) { ux = 1; uy = 0; ul = 1; }
  ux /= ul; uy /= ul;
  const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, k = length || len;
  out[0] = ux * wide; out[1] = uy * wide; out[2] = uz * wide; out[3] = 0;
  out[4] = vx * wide; out[5] = vy * wide; out[6] = vz * wide; out[7] = 0;
  out[8] = dx * k; out[9] = dy * k; out[10] = dz * k; out[11] = 0;
  out[12] = ax; out[13] = ay; out[14] = az; out[15] = 1;
  return out;
}

/** Shakl quruvchi. Holati: paint(rang, material), tint (0..1: o'yinchi rangida), sway, ao(x, y, z) */
export class Geo {
  constructor(vertices = 3000) {
    this.data = new Float32Array(vertices * FLOATS);
    this.n = 0;
    this.paint([1, 1, 1]);
    this.ao = null;
  }

  paint(c, layer = MAT.plain, { tint = 0, sway = 0, glow = 0 } = {}) {
    [this.r, this.g, this.b] = c;
    Object.assign(this, { layer, tint, sway: glow ? -glow : sway });
    return this;
  }

  v(x, y, z, nx, ny, nz, u, w, sway = this.sway) {
    let i = this.n * FLOATS;
    if (i + FLOATS > this.data.length) {
      const old = this.data;
      this.data = new Float32Array(old.length * 2);
      this.data.set(old);
    }
    const { data } = this, k = this.ao ? this.ao(x, y, z) : 1;
    data[i++] = x; data[i++] = y; data[i++] = z; data[i++] = nx; data[i++] = ny; data[i++] = nz; data[i++] = u; data[i++] = w;
    data[i++] = this.r * k; data[i++] = this.g * k; data[i++] = this.b * k; data[i++] = this.tint; data[i++] = this.layer; data[i] = sway;
    this.n++;
  }

  /** Yassi to'rtburchak: a, b, c, d nuqtalar aylana bo'ylab; uv: burchaklar yoki dunyo o'lchamida (scale) */
  quad(a, b, c, d, normal, scale = 14) {
    const [nx, ny, nz] = normal, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (const p of [a, b, c, a, c, d]) {
      const [x, y, z] = p;
      const u = (ax > ay && ax > az ? y : x) / scale, v = (az >= ax && az >= ay ? y : z) / scale;
      this.v(x, y, z, nx, ny, nz, u, -v);
    }
  }

  /** Teshikli rasmli varaq: past cheti a-b, tepa cheti d-c. Normali tepaga: o't va barg yumshoq yoritiladi */
  card(a, b, c, d, sway, n = [0, 0, 1]) {
    const pts = [a, b, c, d], us = [0, 1, 1, 0], vs = [1, 1, 0, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(...pts[i], ...n, us[i], vs[i], i > 1 ? sway : 0);
  }

  /** Qirralari yo'nilgan quti */
  block(x0, x1, y0, y1, z0, z1, bevel = 0.18, scale = 14) {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), z0], hi = [Math.max(x0, x1), Math.max(y0, y1), z1];
    const p = (s, axis) => [0, 1, 2].map((i) => (s[i] > 0 ? hi[i] : lo[i]) - (i === axis ? 0 : s[i] * bevel));
    for (let axis = 0; axis < 3; axis++) {
      const i = (axis + 1) % 3, j = (axis + 2) % 3;
      for (const s of [-1, 1]) {
        const at = (u, v) => { const k = []; k[axis] = s; k[i] = u; k[j] = v; return k; };
        const n = [0, 0, 0];
        n[axis] = s;
        this.quad(p(at(-1, -1), axis), p(at(1, -1), axis), p(at(1, 1), axis), p(at(-1, 1), axis), n, scale);
        for (const t of [-1, 1]) { // axis va i o'rtasidagi qirra
          const m = [0, 0, 0];
          m[axis] = s * 0.707;
          m[i] = t * 0.707;
          this.quad(p(at(t, -1), axis), p(at(t, 1), axis), p(at(t, 1), i), p(at(t, -1), i), m, scale);
        }
      }
    }
    for (let k = 0; k < 8; k++) {
      const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1], c = p(s, 2);
      this.quad(p(s, 0), p(s, 1), c, c, s.map((v) => v * 0.577), scale);
    }
  }

  /** Yotiq ellips halqalardan silliq shakl: [yon, oldinga, balandlik, rYon, rOldinga]; reps: rasm necha marta o'raladi */
  loft(rings, n, reps = 2, tall = 14) {
    const ring = (k, i, first) => {
      const [ox, oy, z, rx, ry] = rings[k], a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // burchakli joyda (ikki halqa orasi keskin o'zgarsa) normal faqat shu bo'lakdan olinadi
      const [, , z0, r0, q0] = rings[first], [, , z1, r1, q1] = rings[first + 1];
      const p = rings[Math.max(0, k - 1)], q = rings[Math.min(rings.length - 1, k + 1)];
      let up = -((r1 + q1) - (r0 + q0)) / 2, h = z1 - z0;
      const up2 = -((q[3] + q[4]) - (p[3] + p[4])) / 2, h2 = q[2] - p[2];
      const l1 = Math.hypot(up, h) || 1, l2 = Math.hypot(up2, h2) || 1;
      if ((up * up2 + h * h2) / (l1 * l2) > 0.55) { up = up2 / l2; h = h2 / l2; } else { up /= l1; h /= l1; }
      const nx = c * h, ny = s * h, len = Math.hypot(nx, ny, up) || 1;
      this.v(ox + c * rx, oy + s * ry, z, nx / len, ny / len, up / len, i / n * reps, -z / tall);
    };
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
      ring(k, i, k); ring(k, i + 1, k); ring(k + 1, i + 1, k);
      ring(k, i, k); ring(k + 1, i + 1, k); ring(k + 1, i, k);
    }
  }

  lathe(x, y, rings, n, reps = 2, tall = 14) {
    this.loft(rings.map(([z, r]) => [x, y, z, r, r]), n, reps, tall);
  }

  /** Halqalar ustiga teri tortadi. rings: har biri bir xil sondagi [x, y, z] nuqtalar; o'tkir burchaklar o'tkir qoladi. caps: uchlari yopiladi */
  skin(rings, { reps = 2, tall = 14, caps = true, sharp = 0.72 } = {}) {
    const K = rings.length, n = rings[0].length, mid = rings.map((r) => [0, 1, 2].map((j) => r.reduce((a, p) => a + p[j], 0) / n));
    const at = (k, i) => rings[k][((i % n) + n) % n];
    const face = (k, i) => { // to'rtburchak normali, tashqariga
      if (k < 0 || k > K - 2) return null;
      const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i + 1), d = at(k + 1, i), u = [0, 1, 2].map((j) => c[j] - a[j]), v = [0, 1, 2].map((j) => d[j] - b[j]);
      let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...m) || 1, o = [0, 1, 2].map((j) => (a[j] + c[j] - mid[k][j] - mid[k + 1][j]));
      const way = m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0 ? -1 : 1;
      return m.map((q) => q / l * way);
    };
    const faces = Array.from({ length: K + 1 }, (_, k) => Array.from({ length: n }, (__, i) => face(k - 1, i)));
    const get = (k, i) => faces[k + 1][((i % n) + n) % n];
    const corner = (k, i, own) => {
      const s = [0, 0, 0];
      for (const f of [get(k - 1, i - 1), get(k - 1, i), get(k, i - 1), get(k, i)]) if (f && f[0] * own[0] + f[1] * own[1] + f[2] * own[2] > sharp) for (let j = 0; j < 3; j++) s[j] += f[j];
      const l = Math.hypot(...s) || 1, p = at(k, i);
      this.v(...p, s[0] / l, s[1] / l, s[2] / l, i / n * reps, (mid[k][1] + mid[k][2]) / tall);
    };
    for (let k = 0; k + 1 < K; k++) for (let i = 0; i < n; i++) {
      const own = get(k, i);
      corner(k, i, own); corner(k, i + 1, own); corner(k + 1, i + 1, own);
      corner(k, i, own); corner(k + 1, i + 1, own); corner(k + 1, i, own);
    }
    if (!caps) return;
    for (const [k, o] of [[0, 1], [K - 1, K - 2]]) {
      const d = [0, 1, 2].map((j) => mid[k][j] - mid[o][j]), l = Math.hypot(...d) || 1, m = d.map((v) => v / l);
      for (let i = 0; i < n; i++) for (const p of [mid[k], at(k, i), at(k, i + 1)]) this.v(...p, ...m, p[0] / tall, p[2] / tall);
    }
  }

  /** Egri chiziq bo'ylab quvur. pts: [x, y, z, r] ketma-ket yozilgan tekis massiv; flat: ko'ndalang kesimi yassilanishi */
  tube(pts, count, sides, tall = 6, flat = 1) {
    for (let k = 0; k + 1 < count; k++) for (let i = 0; i < sides; i++) {
      this.#tubePoint(pts, count, k, i, sides, tall, flat); this.#tubePoint(pts, count, k, i + 1, sides, tall, flat); this.#tubePoint(pts, count, k + 1, i + 1, sides, tall, flat);
      this.#tubePoint(pts, count, k, i, sides, tall, flat); this.#tubePoint(pts, count, k + 1, i + 1, sides, tall, flat); this.#tubePoint(pts, count, k + 1, i, sides, tall, flat);
    }
  }

  #tubePoint(pts, count, k, i, sides, tall, flat) {
    const a = Math.max(0, k - 1) * 4, b = Math.min(count - 1, k + 1) * 4, o = k * 4;
    let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2];
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    // u: x o'qiga eng yaqin ko'ndalang, v = d x u
    let ux = 1 - dx * dx, uy = -dx * dy, uz = -dx * dz;
    if (Math.abs(dx) > 0.95) { ux = -dy * dx; uy = 1 - dy * dy; uz = -dy * dz; }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const t = i / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = pts[o + 3];
    const nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s;
    this.v(pts[o] + (ux * c + vx * s * flat) * r, pts[o + 1] + (uy * c + vy * s * flat) * r, pts[o + 2] + (uz * c + vz * s * flat) * r, nx, ny, nz, i / sides * 2, k * len / tall);
  }
}

class Stage {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.meshes = new Set();
    this.view = mat4();
    this.hand = mat4(); // qo'ldagi kamon uchun alohida: ufq va zoom unga ta'sir qilmaydi
    this.farAt = mat4();
    this.nearAt = mat4();
    this.point = { x: 0, y: 0, k: 0 };
    this.sparks = new Float32Array(FX_MAX * FX_FLOATS);
    this.fxCount = 0;
    this.beam = new Float32Array(8);
    this.painted = new Set();
    this.queue = Array.from({ length: 420 }, () => ({ mesh: null, model: mat4(), tint: [1, 1, 1], rim: 0, gloss: 0, shadow: 0, lamp: 0 }));
    this.queued = 0;
    this.draws = 0;
    if (!this.gl) return;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ready = false;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.level = null;
      const had = [...this.painted];
      this.#textures();
      this.need(had);
      this.#fxBuffer();
      for (const m of this.meshes) this.#upload(m);
      this.setQuality(this.q);
    });
    this.#textures();
    this.#fxBuffer();
  }

  #textures() {
    const { gl } = this;
    this.painted.clear();
    this.maps = [0, 1].map((unit) => {
      const tex = this.#texture(unit, gl.TEXTURE_2D_ARRAY);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, SIZE, SIZE, LAYERS);
      return tex;
    });
    this.#texture(2, gl.TEXTURE_2D);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseMap());
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  #texture(unit, target) {
    const { gl } = this, tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, tex);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameteri(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return tex;
  }

  /** Kerakli teksturalarni (MAT) bir marta chizib yuklaydi */
  need(ids) {
    const { gl } = this, fresh = ids.filter((id) => !this.painted.has(id));
    if (!gl || !fresh.length) return;
    for (const id of fresh) {
      paintLayer(id).forEach((data, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.maps[unit]);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, id, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
      });
      this.painted.add(id);
    }
    for (const unit of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
  }

  #program(vert, frag) {
    const { gl } = this, id = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(id, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(id);
    const at = { id };
    for (let i = 0; i < (gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) || 0); i++) {
      const { name } = gl.getActiveUniform(id, i);
      at[name] = gl.getUniformLocation(id, name);
    }
    gl.useProgram(id);
    [['tex', 0], ['bumps', 1], ['noise', 2], ['far', 3], ['near', 4]].forEach(([n, unit]) => { if (at[n]) gl.uniform1i(at[n], unit); });
    return at;
  }

  /** q: QUALITY dagi yozuv. O'zgarganda shaderlar va soya xaritalari qayta quriladi */
  setQuality(q) {
    const { gl } = this;
    if (!gl || this.level === q) return;
    this.level = this.q = q;
    for (const p of [this.main, this.depth, this.sky, this.spark]) if (p) gl.deleteProgram(p.id);
    this.main = this.#program(VERT, FRAG(q));
    this.depth = this.#program(VERT, DEPTH_FRAG);
    this.sky = this.#program(SKY_VERT, SKY_FRAG);
    this.spark = this.#program(FX_VERT, FX_FRAG);
    for (const m of [this.farMap, this.nearMap]) if (m) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.frame); }
    this.farMap = q.shadow ? this.#shadowMap(3, q.shadow) : null;
    this.nearMap = q.shadow ? this.#shadowMap(4, q.shadow / 2) : null;
    this.stale = true;
    this.ready = !gl.isContextLost() && gl.getProgramParameter(this.main.id, gl.LINK_STATUS);
  }

  #shadowMap(unit, size) {
    const { gl } = this, tex = gl.createTexture(), frame = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, frame, size };
  }

  #fxBuffer() {
    const { gl } = this;
    this.fxVao = gl.createVertexArray();
    this.fxData = gl.createBuffer();
    gl.bindVertexArray(this.fxVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxData);
    gl.bufferData(gl.ARRAY_BUFFER, this.sparks.byteLength, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 3], [4, 6], [4, 10]].forEach(([size, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FX_FLOATS * 4, from * 4);
      gl.vertexAttribDivisor(i, 1);
    });
  }

  /** live: har kadrda qayta yoziladigan shakl (kamon, bayroq) */
  mesh(geo, live = false) {
    let size = 0;
    if (!live) for (let i = 0; i < geo.n * FLOATS; i++) if (i % FLOATS < 3) size = Math.max(size, Math.abs(geo.data[i]));
    const m = { geo: live ? geo : null, size, live, n: geo.n, data: live ? geo.data : geo.data.slice(0, geo.n * FLOATS) };
    this.meshes.add(m);
    if (this.gl) this.#upload(m);
    return m;
  }

  #upload(m) {
    const { gl } = this;
    m.vao = gl.createVertexArray();
    m.buffer = gl.createBuffer();
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, m.data, m.live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [[3, 0], [3, 3], [2, 6], [4, 8], [2, 12]].forEach(([size, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, from * 4);
    });
  }

  free(m) {
    if (!m || !this.meshes.delete(m) || !this.gl) return;
    this.gl.deleteBuffer(m.buffer);
    this.gl.deleteVertexArray(m.vao);
  }

  /** live shaklning yangi nuqtalarini yuklaydi */
  refresh(m) {
    const { gl } = this;
    m.n = m.geo.n;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.geo.data, 0, m.n * FLOATS);
  }

  /** Yorug'lik: mood MOODS dan; far va near: soya tushadigan joylar [x, y, z, eni, bo'yi, chuqurligi] */
  light(mood, far, near, side = 0) {
    const [x, y, z] = mood.dir, l = Math.hypot(x, y, z);
    this.mood = mood;
    this.sun = [x / l, (side ? -y : y) / l, z / l];
    this.tones ??= new Float32Array(15);
    TONES.forEach((n, i) => this.tones.set(rgb(mood[n]), i * 3));
    this.shadeFar(...far);
    this.shadeNear(...near);
  }

  shadeFar(...box) {
    this.#sunView(this.farAt, ...box);
    this.stale = true;
  }

  shadeNear(...box) {
    this.#sunView(this.nearAt, ...box);
  }

  /** i: 0..1; chiroq konusi (x, y) dan yaw tomonga; force: 0 o'chiq */
  headlight(i, x, y, yaw, force) {
    this.beam.set([x, y, Math.sin(yaw), force], i * 4);
  }

  #mood(at) {
    const { gl, mood: m } = this;
    gl.uniform3fv(at['tone[0]'], this.tones);
    if (at.heaven) gl.uniform4f(at.heaven, m.clouds, m.hills, m.stars ?? 0, m.disc ?? 0);
    if (!at.sunC) return;
    gl.uniform3fv(at.sunC, m.sun);
    gl.uniform3fv(at.skyC, m.sky);
    gl.uniform3fv(at.groundC, m.ground);
    gl.uniform4f(at.air, m.fog, m.fogFrom, m.fogMax, m.grain ? 1 : 0);
    if (at.beamC) gl.uniform4f(at.beamC, 1.5, 1.3, 0.95, m.windows ?? 0);
  }

  #sunView(out, cx, cy, cz, wide, tall, deep) {
    const [x, y, z] = this.sun, l = Math.hypot(x, y), ux = -y / l, uy = x / l;
    const vx = -z * uy, vy = z * ux, vz = x * uy - y * ux; // V = sun x U
    const rows = [[ux / wide, uy / wide, 0], [vx / tall, vy / tall, vz / tall], [-x / deep, -y / deep, -z / deep]];
    rows.forEach((r, i) => {
      for (let c = 0; c < 3; c++) out[c * 4 + i] = r[c];
      out[12 + i] = -(r[0] * cx + r[1] * cy + r[2] * cz);
      out[i * 4 + 3] = 0;
    });
    out[15] = 1;
  }

  /** pitch: ko'z pastga shuncha qaraydi (radian) */
  begin(w, h, dpr, eye, yaw, horizon, zoom, time, breeze, pitch = 0) {
    const k = Math.min(dpr, this.q.dpr), cw = Math.round(w * k), ch = Math.round(h * k);
    if (this.canvas.width !== cw || this.canvas.height !== ch) Object.assign(this.canvas, { width: cw, height: ch });
    const fy = lensOf(w, h) * zoom;
    Object.assign(this, { w, h, eye, time, breeze, cos: Math.cos(yaw), sin: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), fy, fx: fy * h / w, up: 1 - 2 * horizon, queued: 0, handFrom: 0 });
    this.beam.fill(0);
    this.#look(this.view, this.fx, fy, this.up);
  }

  #look(m, fx, fy, up, cp = this.cp, sp = this.sp) {
    const { cos, sin, eye } = this, A = (FAR + NEAR) / (FAR - NEAR), B = 2 * FAR * NEAR / (FAR - NEAR);
    // oldinga (f) va tepaga (t) yo'nalishlar
    const f0 = sin * cp, f1 = -cos * cp, f2 = -sp, t0 = sin * sp, t1 = -cos * sp, t2 = cp;
    const far = -(eye.x * f0 + eye.y * f1 + eye.z * f2), top = -(eye.x * t0 + eye.y * t1 + eye.z * t2);
    m[0] = fx * cos; m[4] = fx * sin; m[8] = 0; m[12] = -fx * (eye.x * cos + eye.y * sin);
    m[1] = fy * t0 + up * f0; m[5] = fy * t1 + up * f1; m[9] = fy * t2 + up * f2; m[13] = fy * top + up * far;
    m[2] = A * f0; m[6] = A * f1; m[10] = A * f2; m[14] = A * far - B;
    m[3] = f0; m[7] = f1; m[11] = f2; m[15] = far;
  }

  /** Dunyo nuqtasi -> ekran. Natija umumiy obyekt: darhol o'qib olinsin */
  project(x, y, z) {
    const { eye, cos, sin, cp, sp, w, h, point } = this, dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, flat = dx * sin - dy * cos, depth = flat * cp - dz * sp;
    if (depth < NEAR) return null;
    point.x = (1 + (dx * cos + dy * sin) * this.fx / depth) * w / 2;
    point.y = (1 - (dz * cp + flat * sp) * this.fy / depth - this.up) * h / 2;
    point.k = this.fx * w / 2 / depth;
    point.depth = depth;
    return point;
  }

  /** Navbatga qo'yadi (shadow: 1 har kadrda soya soladi, 2 qimirlamaydigan narsa: faqat stale bo'lganda, lamp: xona chirog'i) va matritsasini qaytaradi: chaqiruvchi uni to'ldiradi */
  put(mesh, tint = null, rim = 0, gloss = 0, shadow = 0, lamp = 0) {
    const q = this.queue[Math.min(this.queued++, this.queue.length - 1)];
    q.mesh = mesh;
    q.tint = tint ?? WHITE;
    q.rim = rim;
    q.gloss = gloss;
    q.shadow = shadow;
    q.lamp = lamp;
    return q.model;
  }

  /** Bundan keyin qo'yilganlari qo'ldagi narsalar */
  hands() {
    this.handFrom = this.queued;
  }

  /** a dan b ga (yoki a = b da nuqta) zarra */
  particle(ax, ay, az, bx, by, bz, size, spin, shape, add, r, g, b, alpha) {
    if (this.fxCount >= FX_MAX) return;
    const f = this.sparks;
    let i = this.fxCount++ * FX_FLOATS;
    f[i++] = ax; f[i++] = ay; f[i++] = az; f[i++] = bx; f[i++] = by; f[i++] = bz; f[i++] = size; f[i++] = spin; f[i++] = shape; f[i++] = add;
    f[i++] = r; f[i++] = g; f[i++] = b; f[i] = alpha;
  }

  #run(at, item) {
    const { gl } = this;
    gl.uniformMatrix4fv(at.model, false, item.model);
    if (at.tint) {
      gl.uniform3fv(at.tint, item.tint);
      gl.uniform1f(at.rim, item.rim);
      gl.uniform1f(at.gloss, item.gloss);
      gl.uniform1f(at.lamp, item.lamp);
    }
    gl.bindVertexArray(item.mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, item.mesh.n);
    this.draws++;
  }

  #shadows(world) {
    const { gl, depth } = this;
    gl.useProgram(depth.id);
    gl.uniform2f(depth.breeze, 0, 0);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2, 4);
    const pass = (map, at) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.frame);
      gl.viewport(0, 0, map.size, map.size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(depth.view, false, at);
    };
    // chizilayotgan xarita bir vaqtda o'qilmasin
    if (this.stale) {
      pass(this.farMap, this.farAt);
      gl.uniformMatrix4fv(depth.model, false, IDENTITY);
      for (const m of world) {
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      }
      for (let i = 0; i < this.handFrom; i++) if (this.queue[i].shadow === 2) this.#run(depth, this.queue[i]);
      this.stale = false;
    }
    pass(this.nearMap, this.nearAt);
    for (let i = 0; i < this.handFrom; i++) if (this.queue[i].shadow && this.queue[i].shadow !== 2) this.#run(depth, this.queue[i]);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** world: o'zgarmas shakllar; tint: ulardagi bo'yaladigan joylar rangi */
  end(world, tint) {
    const { gl, main, sky, spark, eye, sun } = this;
    this.draws = 0;
    if (!this.ready) return;
    this.queued = Math.min(this.queued, this.queue.length);
    if (!this.handFrom) this.handFrom = this.queued;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    if (this.farMap) this.#shadows(world);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(main.id);
    gl.uniformMatrix4fv(main.view, false, this.view);
    gl.uniform3f(main.eye, eye.x, eye.y, eye.z);
    gl.uniform3fv(main.sun, sun);
    gl.uniform1f(main.time, this.time);
    gl.uniform2fv(main.breeze, this.breeze);
    gl.uniform1f(main.lit, 0);
    gl.uniform1f(main.lamp, 0);
    this.#mood(main);
    if (main['beam[0]']) gl.uniform4fv(main['beam[0]'], this.beam);
    if (this.farMap) {
      gl.uniformMatrix4fv(main.farAt, false, this.farAt);
      gl.uniformMatrix4fv(main.nearAt, false, this.nearAt);
    }
    gl.uniformMatrix4fv(main.model, false, IDENTITY);
    gl.uniform3fv(main.tint, tint);
    gl.uniform1f(main.rim, 0);
    gl.uniform1f(main.gloss, 0);
    for (const m of world) {
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
      this.draws++;
    }
    for (let i = 0; i < this.handFrom; i++) this.#run(main, this.queue[i]);

    gl.useProgram(sky.id);
    gl.uniform3f(sky.lens, this.fx, this.fy, this.up);
    this.#mood(sky);
    gl.uniform4f(sky.turn, this.cos, this.sin, this.cp, this.sp);
    gl.uniform3fv(sky.sun, sun);
    gl.uniform1f(sky.time, this.time);
    gl.bindVertexArray(this.fxVao); // nuqtalari ishlatilmaydi
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this.fxCount) {
      gl.useProgram(spark.id);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniformMatrix4fv(spark.view, false, this.view);
      gl.uniform3f(spark.eye, eye.x, eye.y, eye.z);
      gl.uniform2f(spark.turn, this.cos, this.sin);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fxData);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sparks, 0, this.fxCount * FX_FLOATS);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.fxCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      this.draws++;
      this.fxCount = 0;
    }

    if (this.queued > this.handFrom) { // qo'l va kamon hamma narsaning ustida
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const fy = Math.min(lensOf(this.w, this.h) * 1.5, HAND_ZOOM); // keng ekranda kattalashib ketmasin
      this.#look(this.hand, fy * this.h / this.w, fy, HAND_UP, 1, 0);
      gl.useProgram(main.id);
      gl.uniformMatrix4fv(main.view, false, this.hand);
      gl.uniform1f(main.lit, 1);
      for (let i = this.handFrom; i < this.queued; i++) this.#run(main, this.queue[i]);
    }
  }
}
const WHITE = [1, 1, 1];
const HAND_ZOOM = 0.95, HAND_UP = 0.14; // HAND_UP = 1 - 2 * nishonning ekrandagi balandligi

let stage = null;
export const theStage = () => (stage ??= new Stage());
