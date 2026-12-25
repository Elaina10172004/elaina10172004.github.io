// The avatar, drawn again by hand: blue pencil, then ink, then paint. `shown` runs from 0 to 1.
// The ink strokes were traced from the picture ahead of time; the pencil under-drawing is made up here.
import { tone } from './palette.js';
import { programs, numbers, feed, rehearsal, frame as breath, SHEET } from './gl.js';

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

/* Marks: tapered capsules into a coverage map. Ink goes to red, gold trim to green, pencil adds up in alpha. */
const MARK_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 seg;     // x0, y0, x1, y1 in picture units
layout(location = 1) in vec4 pen;     // radius at both ends, place on the timeline at both ends
layout(location = 2) in float kind;   // 0 pencil, 1 ink, 2 gold trim
uniform float uAt, uSize, uAa, uBoil;
out vec2 vP; flat out vec4 vS; flat out vec2 vR; flat out float vKind;
${NOISE}
vec2 boil(vec2 p){ return (vec2(noise(p * .031 + uBoil * 7.3), noise(p * .031 + 60. - uBoil * 5.1)) - .5) * (kind < .5 ? 3. : 1.5); }
void main(){
  if (pen.z >= uAt) { gl_Position = vec4(2, 2, 2, 1); return; }
  float k = clamp((uAt - pen.z) / max(pen.w - pen.z, 1e-6), 0., 1.);
  vec2 a = seg.xy + boil(seg.xy), b = seg.zw + boil(seg.zw); b = mix(a, b, k);
  vec2 r = vec2(pen.x, mix(pen.x, pen.y, k)), d = b - a; float l = length(d); vec2 u = l > 1e-3 ? d / l : vec2(1, 0), n = vec2(-u.y, u.x);
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float R = max(r.x, r.y) + uAa * 1.5;
  vP = (q.x < 0. ? a : b) + u * q.x * R + n * q.y * R; vS = vec4(a, b); vR = r; vKind = kind;
  gl_Position = vec4(vP / uSize * 2. - 1., 0, 1);
}`;
const MARK_FRAG = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vS; flat in vec2 vR; flat in float vKind; uniform float uAa; out vec4 color;
void main(){
  vec2 d = vS.zw - vS.xy, p = vP - vS.xy; float raw = dot(p, d) / max(dot(d, d), 1e-6), t = clamp(raw, 0., 1.), r = mix(vR.x, vR.y, t), l = length(p - d * t);
  float c = smoothstep(r + uAa, r - uAa, l);
  if (vKind < .5) { if (raw < 0. || raw > 1.) discard; color = vec4(0, 0, 0, c * .62); }
  else color = vKind < 1.5 ? vec4(c, 0, 0, 0) : vec4(0, c, 0, 0);
}`;

/* Everything meets here: pencil, brush strokes that uncover the picture area by area, and ink on top. */
const PAGE_VERT = `#version 300 es
out vec2 vP; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vP = vec2(q.x, 1. - q.y); gl_Position = vec4(q * 2. - 1., 0, 1); }`;
const WIPED = 36, PAGE_FRAG = `#version 300 es
precision highp float;
uniform highp usampler2D uCells; uniform highp sampler2D uTable; uniform sampler2D uArt, uMarks;
uniform float uSize, uGrid, uPaint, uPencil; uniform vec3 uInk, uBlue, uGold; uniform vec4 uWiped[${WIPED}], uBox; uniform int uCount;
in vec2 vP; out vec4 color;
${NOISE}
vec4 row(int i){ return texelFetch(uTable, ivec2(i & 63, i >> 6), 0); }
/* Lines of a pencil across the direction n, the thicker the darker it is meant to be. */
float hatch(vec2 P, vec2 n, float gap, float dark){ float w = abs(fract(dot(P, n) / gap + (noise(P * .012 + n * 9.) - .5) * 1.7) - .5) * 2., t = 1. - .60 * dark; return smoothstep(t - .16, t + .16, w) * smoothstep(0., .12, dark) * smoothstep(.12, .5, noise(vec2(dot(P, n) * .35, dot(P, vec2(-n.y, n.x)) * .02)) + dark * .3); }
void main(){
  vec2 P = vP * uSize, uv = vP; float grain = noise(gl_FragCoord.xy * .62) * .5 + noise(gl_FragCoord.xy * .21 + 9.) * .5;
  uint id = texelFetch(uCells, clamp(ivec2(uv * uGrid), ivec2(0), ivec2(int(uGrid) - 1)), 0).r;
  float cover = 0., wet = 0., layers = 0.;
  if (id > 0u && uPaint > 0.) {
    vec4 a = row(int(id) * 2), b = row(int(id) * 2 + 1); float u = dot(P, a.xy), v = dot(P, vec2(-a.y, a.x)), at = (v - a.z) / a.w, k = floor(at);
    for (float i = -1.; i < 2.; i++) { float j = k + i; if (j < 0. || j >= b.y) continue; vec4 t = row(int(b.x + j)); if (uPaint <= t.x) continue;
      float run = t.w - t.z, front = (uPaint - t.x) / (t.y - t.x), seed = b.z + j * 7.31;
      float off = abs(at - j - .5 + (noise(vec2(u * .013, seed)) - .5) * .3), hair = noise(vec2(v * .55, u * .012 + seed)), hair2 = noise(vec2(v * 1.7, u * .02 - seed));
      float past = front * (abs(run) + a.w * 1.4) - (u - t.z) * sign(run) - a.w * .5 + (.3 - off * off) * a.w * .9 - (hair * .75 + hair2 * .5) * a.w * .9;
      float c = smoothstep(0., 3.5, past) * smoothstep(.7, .6, off + hair2 * .16);
      cover = max(cover, c); layers += c; wet = max(wet, c * exp(-max(past, 0.) / 260.)); }
    float end = row(int(b.x + b.y - 1.)).y; cover = uPaint >= 1. ? 1. : max(cover, smoothstep(end, end + .05, uPaint + (noise(P * .06) - .5) * .02));   // a last wash closes the gaps
  }
  // the paint stops short of the picture's own frame, unevenly
  vec2 q = min(P, uSize - P), hairs = vec2(noise(P * vec2(.010, .075)) * 40. + noise(P * vec2(.03, .33)) * 16., noise(P * vec2(.075, .010)) * 40. + noise(P * vec2(.33, .03)) * 16.);
  float frame = smoothstep(0., 5., q.x - hairs.x + 6.) * smoothstep(0., 5., q.y - hairs.y + 6.);
  // whatever passes over the finished picture wipes the paint aside: the drawing lies open there until the paint has flowed together again
  float lens = 0.;
  if (uCount > 0 && P.x > uBox.x && P.y > uBox.y && P.x < uBox.z && P.y < uBox.w) { float d = 1e4;
    for (int i = 0; i < uCount; i++) { vec4 a = uWiped[i], b = a.w > .5 ? uWiped[i + 1] : a; vec2 ab = b.xy - a.xy; float k = clamp(dot(P - a.xy, ab) / max(dot(ab, ab), 1e-3), 0., 1.); d = min(d, length(P - a.xy - ab * k) - mix(a.z, b.z, k)); }
    lens = 1. - smoothstep(-24., 0., d + (noise(P * .05) - .5) * 34. + (noise(P * .21 + 7.) - .5) * 13.); }
  cover *= 1. - lens;
  vec4 art = texture(uArt, uv), m = texture(uMarks, uv);
  float a = art.a * cover * frame, ring = cover * (1. - cover) * 4.;
  vec3 paint = art.rgb / max(art.a, .001); paint *= 1. - .10 * wet - .16 * ring - .05 * clamp(layers - 1., 0., 1.) * wet; paint *= 1. + (noise(P * .02) - .5) * .035;
  float pencil = min(m.a, 1.) * smoothstep(.30, .62, grain + m.a * .22) * mix(uPencil, .95, lens) * frame;
  if (lens > 0.) { float dark = art.a * (1. - dot(art.rgb / max(art.a, .001), vec3(.30, .59, .11))); pencil = max(pencil, lens * frame * smoothstep(.22, .56, grain + .12) * max(.86 * max(hatch(P, vec2(.62, .785), 9.5, smoothstep(.09, .62, dark)), hatch(P, vec2(.17, .985), 11., smoothstep(.42, .95, dark))), .50 * smoothstep(.40, .92, dark))); }      // the shadows were hatched before they were painted
  vec3 c = uBlue * pencil; float al = pencil;
  c = c * (1. - a) + paint * a; al = al * (1. - a) + a;
  float ink = m.r * smoothstep(.02, .22, m.r * 1.2 - grain * .24) * frame, gold = m.g * frame * (1. - a);
  c = c * (1. - gold) + uGold * gold; al = al * (1. - gold) + gold;
  c = c * (1. - ink) + mix(uInk, vec3(.035, .028, .05), cover) * ink; al = al * (1. - ink) + ink;
  color = vec4(min(c, al), al);
}`;

const mix = (a, b, t) => a + (b - a) * t, clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));
const dice = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };

/** A smooth curve through `p`, drawn loosely: it overshoots its ends and wanders off by a few units. */
function loose(p, roll, wander, over) {
  const at = i => p[clamp(i, 0, p.length - 1)], o = [], n = p.length - 1, a = roll() * 9, b = roll() * 9, dx = (roll() - 0.5) * wander, dy = (roll() - 0.5) * wander, steps = Math.max(8, Math.round(span(p) / 11));
  for (let s = 0; s <= steps; s++) {
    const t = mix(-over, 1 + over, s / steps) * n, i = clamp(Math.floor(t), 0, n - 1), f = t - i, q = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const xy = [0, 1].map(c => { const [w, x, y, z] = q.map(v => v[c]); return f < 0 ? x + (y - x) * f : f > 1 ? y + (y - x) * (f - 1) : 0.5 * (2 * x + (y - w) * f + (2 * w - 5 * x + 4 * y - z) * f * f + (3 * x - w - 3 * y + z) * f ** 3); });
    const e = s / steps; o.push([xy[0] + dx + Math.sin(e * 5 + a) * wander * 0.5, xy[1] + dy + Math.cos(e * 4 + b) * wander * 0.5, 0.5 + 0.75 * Math.sin(Math.PI * clamp(e, 0.02, 0.98)) ** 0.6]);
  }
  return o;
}
const ring = (x, y, rx, ry, tilt, turns, from = 0) => { const p = [], n = Math.round(turns * 14); for (let i = 0; i <= n; i++) { const a = from + (i / 14) * Math.PI * 2, c = Math.cos(a) * rx * (1 + 0.03 * Math.sin(i * 0.7)), s = Math.sin(a) * ry; p.push([x + c * Math.cos(tilt) - s * Math.sin(tilt), y + c * Math.sin(tilt) + s * Math.cos(tilt)]); } return p; };
/** Construction lines: head, axes, eye line, ears, bow, shoulders, fists. */
const BONES = [
  ring(462, 338, 292, 300, 0.05, 2.15, -1.2), [[505, 20], [528, 240], [540, 470], [536, 740]], [[168, 452], [330, 486], [520, 492], [700, 452], [800, 410]], [[205, 340], [380, 372], [560, 372], [752, 318]], [[330, 585], [470, 618], [600, 612], [716, 560]],
  [[262, 470], [352, 640], [470, 702], [566, 704], [676, 628], [718, 470]], [[262, 470], [352, 640], [470, 702], [566, 704], [676, 628], [718, 470]],
  ring(401, 485, 54, 68, 0.06, 1.6), ring(619, 468, 36, 66, 0.06, 1.6), [[96, 262], [129, 44], [262, 128]], [[682, 100], [796, 20], [764, 246]],
  ring(56, 348, 74, 116, 0.12, 1.3, 2), [[128, 440], [6, 632], [196, 812], [198, 500]], [[470, 700], [452, 780]], [[548, 700], [562, 790]], [[204, 937], [262, 790], [350, 744], [560, 742]], [[540, 736], [700, 764], [790, 850], [826, 937]],
  ring(622, 886, 92, 60, 0.12, 1.4), ring(882, 594, 80, 70, 0, 1.4), [[790, 640], [880, 760], [937, 800]], [[220, 20], [460, -16], [700, 40]], [[196, 250], [300, 90], [470, 30], [640, 84], [770, 262]],
  [[460, 40], [250, 190], [190, 420], [300, 700], [520, 937]], [[480, 36], [690, 180], [770, 480], [830, 937]],
];

export async function createPortrait(canvas, urls) {
  const gl = canvas.getContext('webgl2', SHEET);
  if (!gl) return null;
  const [buffer, art, [marks, page]] = await Promise.all([fetch(urls.strokes).then(r => r.arrayBuffer()), numbers([urls.picture])[0], programs(gl, [[MARK_VERT, MARK_FRAG], [PAGE_VERT, PAGE_FRAG]])]);

  /* ---- read the strokes, the colour areas and their brushes ---- */
  const view = new DataView(buffer); let o = 0; const u8 = () => view.getUint8(o++), u16 = () => { o += 2; return view.getUint16(o - 2, true); }, i16 = () => { o += 2; return view.getInt16(o - 2, true); };
  const S = u16(), P = u16(), C = u16(), H = u16(), R = u16(), SIZE = u16(), heads = Array.from({ length: S }, u16);
  const xy = new Float32Array(P * 2).map(() => i16() / 16), rad = new Float32Array(P).map(() => u8() / 16), brushes = Array.from({ length: C }, () => ({ id: u8(), angle: u8() * Math.PI / 180, wide: u8(), turn: u8() }));
  const cells = new Uint8Array(H * H); for (let i = 0, at = 0; i < R; i++) { const v = u8(), n = u16(); if (v) cells.fill(v, at, at + n); at += n; }
  const ink = []; { let at = 0; for (const h of heads) { const n = h & 0x7fff, p = []; for (let i = 0; i < n; i++, at++) p.push([xy[at * 2], xy[at * 2 + 1], rad[at]]); ink.push({ p, kind: h >> 15 ? 2 : 1 }); } }

  /* ---- the pencil: construction first, then a loose pass over the longer lines ---- */
  await breath();
  const roll = dice(20261), pencil = [];
  for (const b of BONES) for (let k = 0; k < 2; k++) pencil.push(loose(b, roll, 7, b.length > 9 ? 0 : 0.05));
  for (const { p, kind } of ink) { const l = span(p); if (l < 70 || kind === 2) continue; const n = Math.max(2, Math.round(l / 46)), thin = []; for (let i = 0; i <= n; i++) thin.push(p[Math.round((i / n) * (p.length - 1))]); for (let k = 0; k < (l > 150 ? 2 : 1); k++) pencil.push(loose(thin, roll, 9, 0.07)); }

  /* ---- one timeline for all of it ---- */
  await breath();
  const seg = [], path = [];
  const lay = (strokes, from, to, lift, widen, note) => {
    const total = strokes.reduce((s, q) => s + span(q.p) + lift, 0); let at = 0;
    for (const { p, kind } of strokes) { for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), a = mix(from, to, at / total); at += l; const b = mix(from, to, at / total); seg.push(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], p[i - 1][2] * widen, p[i][2] * widen, a, b, kind); if (note(b)) path.push([b, p[i][0], p[i][1]]); } at += lift; }
  };
  lay(pencil.map(p => ({ p, kind: 0 })), 0, 0.26, 20, 1.35, t => t < 0.18);
  lay(ink, 0.17, 0.61, 26, 1, t => t < 0.56);
  await breath(); const PAINT = [0.55, 0.985], bands = [], table = new Float32Array(64 * 16 * 4), order = brushes.slice().sort((a, b) => a.turn - b.turn); let row = 128, length = 0;
  for (const b of order) { b.c = Math.cos(b.angle); b.s = Math.sin(b.angle); b.lo = Infinity; b.hi = -Infinity; }
  const by = []; for (const b of order) by[b.id] = b; const K = SIZE / H, each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const b = by[cells[y * H + x]]; if (b) f(b, (x + 0.5) * K * b.c + (y + 0.5) * K * b.s, -(x + 0.5) * K * b.s + (y + 0.5) * K * b.c); } };
  each((b, u, v) => { if (v < b.lo) b.lo = v; if (v > b.hi) b.hi = v; });
  for (const b of order) { b.n = Math.max(1, Math.ceil((b.hi - b.lo) / b.wide)); b.lo -= (b.n * b.wide - (b.hi - b.lo)) / 2; b.ext = Array.from({ length: b.n }, () => [Infinity, -Infinity]); }
  each((b, u, v) => { const e = b.ext[Math.min(b.n - 1, Math.max(0, Math.floor((v - b.lo) / b.wide)))]; if (u < e[0]) e[0] = u; if (u > e[1]) e[1] = u; });
  for (const b of order) { b.first = row; b.ext.forEach((e, j) => { if (e[0] > e[1]) e[0] = e[1] = 0; const flip = j % 2; bands.push({ row: row++, b, j, from: flip ? e[1] : e[0], to: flip ? e[0] : e[1], at: length, l: (e[1] - e[0]) ** 0.8 + b.wide * 0.6 + 14 }); length += bands[bands.length - 1].l; });
    table.set([b.c, b.s, b.lo, b.wide], b.id * 8); table.set([b.first, b.n, (b.id * 3.7) % 11, b.turn], b.id * 8 + 4); }
  for (const { row: r, b, j, from, to, at, l } of bands) { const t0 = at / length, t1 = (at + l) / length; table.set([t0, t1, from, to === from ? from + 1 : to], r * 4); const v = b.lo + (j + 0.5) * b.wide; for (let k = 0; k <= 4; k++) { const u = mix(from, to, k / 4); path.push([mix(...PAINT, mix(t0, t1, k / 4)), u * b.c - v * b.s, u * b.s + v * b.c]); } }
  path.sort((a, b) => a[0] - b[0]);

  /* ---- GL ---- */
  await breath(); const lines = seg.length / 9;
  const vao = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seg), gl.STATIC_DRAW);
  [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, at); gl.vertexAttribDivisor(i, 1); });
  const texture = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter === gl.LINEAR_MIPMAP_LINEAR ? gl.LINEAR : filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  texture(0, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, H, H, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, cells);
  texture(1, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 64, 16, 0, gl.RGBA, gl.FLOAT, table);
  await feed(gl, 2, art);
  const sheet = texture(3, gl.LINEAR), frame = gl.createFramebuffer();

  let size = 0, pixels = 0, shown = 0, clock = 0, last = '', beat = -1, drawn = '', turn = 0;
  /* What wipes the paint aside: the broom, a hand, and a breath of wind now and then. Each has a head, and behind it the places it has just been to, which close again. */
  const LIFE = 0.95, STEP = 0.06, wipers = {}, wiped = new Float32Array(WIPED * 4), box = [0, 0, 0, 0]; let count = 0, trails = 0;
  function gather(dt) {
    count = trails = 0; box[0] = box[1] = 1e4; box[2] = box[3] = -1e4; const put = (x, y, r, on) => { if (count >= WIPED) return; wiped.set([x, y, r, on ? 1 : 0], count++ * 4); const m = Math.max(r, 0) + 26; box[0] = Math.min(box[0], x - m); box[1] = Math.min(box[1], y - m); box[2] = Math.max(box[2], x + m); box[3] = Math.max(box[3], y + m); };
    for (const w of Object.values(wipers)) {
      w.r += (w.want - w.r) * (1 - Math.exp(-dt * 9)); if (!w.want && w.r < 1) w.r = 0; w.trail = w.trail.filter(p => (p.age += dt) < LIFE); const p0 = w.trail[0]; w.next -= dt;
      if (w.want && w.r > 12 && w.next <= 0 && (!p0 || Math.hypot(p0.x - w.x, p0.y - w.y) > 5)) { w.trail.unshift({ x: w.x, y: w.y, r: w.r, age: 0 }); w.next = STEP; }
      const n = w.trail.length; trails += n; if (w.r) put(w.x, w.y, w.r, n > 0 && !!w.want); w.trail.forEach((p, i) => put(p.x, p.y, p.r * (1 - (p.age / LIFE) ** 1.8), i < n - 1));
    }
    if (count) wiped[(count - 1) * 4 + 3] = 0;
  }
  function draw() {
    const boil = shown > 0.004 && shown < 1 || count ? beat % 3 : 0, aa = (0.6 * SIZE) / pixels, same = [shown, boil, pixels].join();
    gl.viewport(0, 0, pixels, pixels);
    if (same !== drawn) { drawn = same; gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(marks.p); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendEquationSeparate(gl.MAX, gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(marks.u.uAt, shown); gl.uniform1f(marks.u.uSize, SIZE); gl.uniform1f(marks.u.uAa, aa); gl.uniform1f(marks.u.uBoil, boil);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(page.p); gl.bindVertexArray(none);
    gl.uniform1i(page.u.uCells, 0); gl.uniform1i(page.u.uTable, 1); gl.uniform1i(page.u.uArt, 2); gl.uniform1i(page.u.uMarks, 3);
    const paint = shown >= 1 ? 1 : clamp((shown - PAINT[0]) / (PAINT[1] - PAINT[0]), 0, 0.9999), rough = clamp((shown - 0.3) / 0.5);
    gl.uniform1f(page.u.uSize, SIZE); gl.uniform1f(page.u.uGrid, H); gl.uniform1f(page.u.uPaint, paint); gl.uniform1f(page.u.uPencil, 0.95 * (1 - rough * rough * (3 - 2 * rough) * 0.9));
    gl.uniform3fv(page.u.uInk, tone.ink); gl.uniform3f(page.u.uBlue, ...[[0.36, 0.44, 0.93], [0.52, 0.60, 1.0]].reduce((a, b) => a.map((v, i) => mix(v, b[i], tone.dark)))); gl.uniform3fv(page.u.uGold, tone.gold); gl.uniform1i(page.u.uCount, count); if (count) { gl.uniform4fv(page.u.uWiped, wiped); gl.uniform4fv(page.u.uBox, box); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return {
    get shown() { return shown; }, /** The paint is still flowing together somewhere. */ get stirs() { return trails > 0; }, /** Size of the picture in its own units, and how far the widest wipe opens, 0 to 1. */ get open() { return Math.max(0, ...Object.values(wipers).map(w => w.r)) / 146; },
    resize() {
      size = canvas.clientWidth; pixels = Math.max(2, Math.round(size * Math.min(devicePixelRatio || 1, 2))); canvas.width = canvas.height = pixels; last = drawn = '';
      gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, pixels, pixels, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    rehearse: go => rehearsal(gl).walk([() => { const was = shown; shown = 0.9; draw(); shown = was; last = drawn = ''; }], go),
    /** `who` wipes at (x, y), in pixels from the corner of the picture, as wide as `r`, in units of the picture; with r = 0 it has gone. */
    wipe(who, x, y, r) { const w = wipers[who] ??= { x: 0, y: 0, r: 0, want: 0, next: 0, trail: [] }; if (r) { const X = (x / size) * SIZE, Y = (y / size) * SIZE; if (w.want && w.r > 12 && w.next > 0 && Math.hypot(X - w.x, Y - w.y) > w.r * 1.6) w.next = 0; w.x = X; w.y = Y; } w.want = r; },
    /** Where the pen is, averaged over a moment: dozens of strokes a second would only make it tremble. */
    tip() {
      let x = 0, y = 0, s = 0, lo = 0, hi = path.length; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m][0] < shown) lo = m + 1; else hi = m; }
      for (let k = -44; k <= 44; k += 4) { const w = Math.exp(-(k * k) / 620), q = path[clamp(lo + k, 0, path.length - 1)]; x += q[1] * w; y += q[2] * w; s += w; }
      return { x: (x / s / SIZE) * size, y: (y / s / SIZE) * size };
    },
    update(target, dt, instant, calm) {
      if (!calm) clock += dt; shown = instant ? target : shown + (target - shown) * (1 - Math.exp(-dt * 7)); if (Math.abs(target - shown) < 0.0004) shown = target;
      gather(dt); beat = Math.floor(clock * 6); if (trails && dt > 0) turn++;
      const key = [shown.toFixed(5), turn, count ? [...wiped.subarray(0, 3)].map(v => v.toFixed(1)).join() : '', (shown > 0 && shown < 1) || count ? beat : 0, tone.ink.map(v => Math.round(v * 64)).join()].join('|');
      if (key !== last) { last = key; draw(); }
    },
  };
}
