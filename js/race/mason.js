// The city of the map as somebody sees it who drives through its streets. Every block of the map is there, with the same outline and the same
// heights, but now its lots are rows of houses with shops, roofs and dormers, and pavements with lamps and trees run along them.
// Pure numbers again: a worker does it cell by cell, a little ahead of the car.
import { buildCity, furnish, clip, inset, area, width, split, heart } from '../drive/city.js';
import { gaps } from './gaps.js';
import { dice, tint, rgb } from '../drive/kit.js';
import { CELL, KERB, FORMS, SHOPS, chance, opens } from './rules.js';
import { HALF, TAPER, FRONT, BEND, RAIL, side, coming, kerb } from './home.js';
import { THINGS, REACH } from './stock.js';
import { festive, HUMP } from './route.js';
import { walks } from './walks.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, WALL = 2.55;      // so far behind the edge of a block runs the wall that closes the gaps between its houses

/* ---- how houses look ---- */
const P = 'plaster', B = 'brick', S = 'stone', SAMPLE = { plaster: 0, brick: 1, stone: 2, tiles: 3, slate: 4, planks: 5, paving: 6, setts: 7, asphalt: 8, grass: 9, gravel: 10, smooth: 11, concrete: 13, earth: 14 };
/** wall, its colour, trim, shutters or doors, roof, its colour, window, kinds of roof it may have */
const OLD = [
  [P, '#f6e7d2', '#fdf4e6', '#7f9f8a', 'tiles', '#c8694c', 0, 'hg'], [P, '#f1c9bd', '#fff1e6', '#8a3f4a', 'tiles', '#b9584a', 3, 'gf'], [P, '#e9ddee', '#fff6ea', '#5b4a9c', 'slate', '#5d52a0', 1, 'mh'], [P, '#eec78f', '#fff3e0', '#2f7278', 'tiles', '#b9584a', 0, 'gf'],
  [B, '#b9684f', '#f0dfd0', '#3f4f7a', 'slate', '#5a5488', 1, 'mf'], [P, '#cfe0dc', '#fbf6ea', '#c4603f', 'tiles', '#c8694c', 0, 'hg'], [P, '#f4d9a6', '#fff4df', '#4f7f68', 'tiles', '#a9553f', 3, 'gf'], [P, '#c9cfee', '#fdf6ee', '#46539f', 'slate', '#4a4a86', 2, 'mh'],
  [B, '#a4574a', '#e9d8cc', '#2f4f4a', 'slate', '#54507e', 6, 'fm'], [P, '#e8b9a6', '#fff0e2', '#5f7f8a', 'tiles', '#a9553f', 1, 'gh'], [S, '#e6dccf', '#fbf2e4', '#6b4a7a', 'slate', '#565a92', 2, 'm'], [P, '#d8e3c4', '#fbf6e6', '#7a5046', 'tiles', '#c0634a', 3, 'gh'],
  [P, '#f0c4cf', '#fff3ee', '#7a3f62', 'slate', '#5d52a0', 4, 'fm'], [B, '#c08a62', '#f6e6d2', '#34458c', 'tiles', '#a9553f', 4, 'fh'],
], GRAND = [      // along avenues: tall, of stone, one like the other
  [S, '#efe4d4', '#fbf3e6', '#4a4458', 'slate', '#585c96', 2, 'm'], [S, '#e2d9e0', '#f8f0ea', '#3f4f7a', 'slate', '#4e4e8a', 2, 'm'], [S, '#ead2bf', '#fbf0e2', '#7a3f4a', 'slate', '#565a92', 2, 'm'], [B, '#b87a62', '#f3e4d4', '#3f5a56', 'slate', '#54507e', 6, 'm'], [S, '#d9dcec', '#f8f4ee', '#5b4a9c', 'slate', '#4a4a86', 1, 'm'], [P, '#f1d6c4', '#fff3e6', '#2f7278', 'slate', '#5d52a0', 4, 'm'],
], HIGH = [      // towers
  [S, '#cfc6d6', '#efe6e2', '#5a4a7a', 'slate', '#4a4a86', 5, 'p'], [S, '#e3d3c6', '#f8ecde', '#3f4f7a', 'slate', '#565a92', 5, 'p'], [B, '#a8665a', '#ecdccc', '#3a4a6a', 'slate', '#54507e', 5, 'p'], [S, '#b9c0dc', '#eceaf2', '#46539f', 'slate', '#4a4a86', 5, 'p'],
];
/* ---- a heap of masonry ---- */
export const STRIDE = 40;
/** Corners with everything the brush needs: place; normal and material; colour and a number; metres along and up; sample, shine, shade, how many bays; bay, window, ground floor, storeys; trim and height of the ground floor; shutters and a second number. */
class Mass {
  constructor(n = 6000) { this.n = this.t = 0; this.idx = new Uint32Array(n * 2); this.room(n); this.s = new Uint8Array(24); }
  room(n) { const b = new ArrayBuffer(n * STRIDE); if (this.buf) new Uint8Array(b).set(this.u); this.buf = b; this.f = new Float32Array(b); this.i = new Int8Array(b); this.u = new Uint8Array(b); this.w = new Int16Array(b); this.most = n; }
  /** What comes next is made of `stuff` in that colour. */
  use(stuff, colour, { mat = 0, shine = 0, shade = 255, seed = 0, more = 0 } = {}) { const c = rgb(colour), s = this.s; this.mat = mat; s[0] = c[0]; s[1] = c[1]; s[2] = c[2]; s[3] = seed; s[4] = SAMPLE[stuff]; s[5] = shine; s[6] = shade; s[7] = 0; s.fill(0, 8); s[19] = more; return this; }
  /** … and is the front of a house. */
  front(q, { bays, wide, ground = 0, floors = q.F, form = q.form, g = q.g, seed = q.seed, more = 0 }) { const s = this.s, c = rgb(q.trim), d = rgb(q.shut); this.mat = 16; s[3] = seed & 255; s[7] = bays; s[8] = Math.round(wide * 40); s[9] = form; s[10] = ground; s[11] = floors; s[12] = c[0]; s[13] = c[1]; s[14] = c[2]; s[15] = Math.round(g * 40); s[16] = d[0]; s[17] = d[1]; s[18] = d[2]; s[19] = seed >> 8 & 255; return this; }
  v(x, y, z, nx, ny, nz, a, b) {
    if (this.n >= this.most) this.room(this.most * 2); const o = this.n * STRIDE, f = o >> 2, u = this.u, s = this.s; this.f[f] = x; this.f[f + 1] = y; this.f[f + 2] = z; this.i[o + 12] = nx * 127; this.i[o + 13] = ny * 127; this.i[o + 14] = nz * 127; this.i[o + 15] = this.mat;
    u[o + 16] = s[0]; u[o + 17] = s[1]; u[o + 18] = s[2]; u[o + 19] = s[3]; this.w[o + 20 >> 1] = clamp(a * 100, -32767, 32767); this.w[o + 22 >> 1] = clamp(b * 100, -32767, 32767); for (let i = 0; i < 16; i++) u[o + 24 + i] = s[4 + i]; return this.n++;
  }
  tri(a, b, c) { if (this.t + 3 > this.idx.length) { const i = new Uint32Array(this.idx.length * 2); i.set(this.idx); this.idx = i; } this.idx[this.t++] = a; this.idx[this.t++] = b; this.idx[this.t++] = c; }
  /** A flat piece with these corners, counter-clockwise as seen from where `n` points; `uv` gives metres along and up. */
  poly(p, n, uv) { const at = p.map((q, i) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], ...uv(q, i))); for (let i = 2; i < at.length; i++) this.tri(at[0], at[i - 1], at[i]); }
  /** Upright, from a to b (seen from outside: left to right), y0 to y1. */
  wall(a, b, y0, y1, n, foot = 0, u0 = 0) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [this.v(a[0], y0, a[1], n[0], 0, n[1], u0, y0 - foot), this.v(b[0], y0, b[1], n[0], 0, n[1], u0 + l, y0 - foot), this.v(b[0], y1, b[1], n[0], 0, n[1], u0 + l, y1 - foot), this.v(a[0], y1, a[1], n[0], 0, n[1], u0, y1 - foot)]; this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); }
  /** Lying flat, seen from above (or from below). */
  flat(p, y, down = false) { if (p.length < 3) return; const at = p.map(q => this.v(q[0], y, q[1], 0, down ? -1 : 1, 0, q[0] % 300, q[1] % 300)); for (let i = 2; i < at.length; i++) down ? this.tri(at[0], at[i], at[i - 1]) : this.tri(at[0], at[i - 1], at[i]); }
  /** A strip between two lines of the same number of points, `n` its normal. */
  band(a, b, ya, yb, n) { const l = Math.hypot(b[0][0] - a[0][0], yb - ya, b[0][1] - a[0][1]), L = Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]), q = [this.v(a[0][0], ya, a[0][1], ...n, 0, 0), this.v(a[1][0], ya, a[1][1], ...n, L, 0), this.v(b[1][0], yb, b[1][1], ...n, L, l), this.v(b[0][0], yb, b[0][1], ...n, 0, l)]; this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); }
  /** A box, its long side along (ux, uz), standing on y. */
  box(x, y, z, w, h, d, ux, uz, faces = 'fblrt') { const W = w / 2, D = d / 2, c = (s, t) => [x + ux * W * s - uz * D * t, z + uz * W * s + ux * D * t], a = c(-1, 1), b = c(1, 1), e = c(1, -1), g = c(-1, -1); if (faces.includes('f')) this.wall(a, b, y, y + h, [-uz, ux], y); if (faces.includes('r')) this.wall(b, e, y, y + h, [ux, uz], y); if (faces.includes('b')) this.wall(e, g, y, y + h, [uz, -ux], y); if (faces.includes('l')) this.wall(g, a, y, y + h, [-ux, -uz], y); if (faces.includes('t')) this.flat([a, b, e, g], y + h); }
  get data() { return { buf: this.buf.slice(0, this.n * STRIDE), idx: this.n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.t)) : this.idx.slice(0, this.t), n: this.t }; }
}

/* ---- outlines: always so that from outside every side goes from left to right ---- */
export const turned = p => (area(p) > 0 ? [...p].reverse() : p), sides = p => p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; return { a, b, l, ux, uz, n: [-uz, ux] }; });
/** Move every side out by `by(i)`; corners go where the moved sides meet. */
function grow(p, by) { const s = sides(p), n = p.length; return p.map((q, i) => { const e = s[(i + n - 1) % n], f = s[i], a = by((i + n - 1) % n), b = by(i), d = e.n[0] * f.n[1] - e.n[1] * f.n[0]; if (Math.abs(d) < 0.12) return [q[0] + f.n[0] * (a + b) / 2, q[1] + f.n[1] * (a + b) / 2]; const x = (a * f.n[1] - b * e.n[1]) / d, z = (b * e.n[0] - a * f.n[0]) / d, l = Math.hypot(x, z), m = Math.max(Math.abs(a), Math.abs(b)) * 2.2, k = l > m ? m / l : 1; return [q[0] + x * k, q[1] + z * k]; }); }
/** Corners rounded off with `r`, except where a side is marked by a third number: there the ground goes on. */
export function rounded(p, r, n = 5) { const o = [], s = sides(p); p.forEach((q, i) => { const e = s[(i + p.length - 1) % p.length], f = s[i], c = clamp(e.ux * f.ux + e.uz * f.uz, -1, 1), half = Math.tan(Math.acos(c) / 2), t = Math.min(r * half, e.l * 0.42, f.l * 0.42); if (t < 0.3 || q[2] || p[(i + p.length - 1) % p.length][2]) { o.push([q[0], q[1], q[2]]); return; } const A = [q[0] - e.ux * t, q[1] - e.uz * t], C = [q[0] + f.ux * t, q[1] + f.uz * t]; for (let j = 0; j <= n; j++) { const k = j / n; o.push([lerp(lerp(A[0], q[0], k), lerp(q[0], C[0], k), k), lerp(lerp(A[1], q[1], k), lerp(q[1], C[1], k), k)]); } }); return o; }
const middle = p => { let x = 0, z = 0; for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; } return [x, z]; }, within = (p, x, z, by = 0) => sides(p).every(s => (x - s.a[0]) * s.n[0] + (z - s.a[1]) * s.n[1] < by), /* the same for any shape */ holds = (p, x, z) => { let k = false; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) k = !k; }); return k; };

/* ---- houses ---- */
/** A roof over a convex outline. The sides in `on` send slopes up, every place belongs to the lowest of them; `rise` says how high it is so far behind the edge: [[metres, height], …], flat behind the last. Gives back how high it is along every side without a slope. */
function roof(m, p, on, rise, y, flat) {
  const s = sides(p), c = s.map(q => q.a[0] * q.n[0] + q.a[1] * q.n[1]), ids = s.map((_, i) => i).filter(i => on(i)), last = rise.at(-1), tops = s.map(() => []), far = (i, q) => c[i] - q[0] * s[i].n[0] - q[1] * s[i].n[1];
  const note = q => s.forEach((e, i) => { if (!on(i) && Math.abs(far(i, q)) < 0.02) tops[i].push([(q[0] - e.a[0]) * e.ux + (q[1] - e.a[1]) * e.uz, q[2]]); });
  for (const i of ids) for (let k = 1; k < rise.length; k++) {
    const [d0, h0] = rise[k - 1], [d1, h1] = rise[k], n = s[i].n; let q = p.map(v => [v[0], v[1], 0]); for (const j of ids) if (j !== i && q.length > 2) q = clip(q, s[j].n[0] - n[0], s[j].n[1] - n[1], c[j] - c[i], 0); if (q.length > 2) q = clip(q, -n[0], -n[1], d1 - c[i], 0); if (q.length > 2 && d0 > 0) q = clip(q, n[0], n[1], c[i] - d0, 0); if (q.length < 3 || Math.abs(area(q)) < 0.02) continue;
    const t = (h1 - h0) / (d1 - d0), L = Math.hypot(1, t), up = q.map(v => [v[0], v[1], y + h0 + (far(i, v) - d0) * t]); up.forEach(note); m.poly(up.map(v => [v[0], v[2], v[1]]), [n[0] * t / L, 1 / L, n[1] * t / L], v => [(v[0] - s[i].a[0]) * s[i].ux + (v[2] - s[i].a[1]) * s[i].uz, (far(i, [v[0], v[2]]) - d0) * L]);
  }
  let q = p.map(v => [v[0], v[1], 0]); for (const i of ids) if (q.length > 2) q = clip(q, s[i].n[0], s[i].n[1], c[i] - last[0], 0); if (q.length > 2 && Math.abs(area(q)) > 0.05) { q.forEach(v => note([v[0], v[1], y + last[1]])); flat?.(q, y + last[1]); }
  return tops.map(t => { t.sort((a, b) => a[0] - b[0]); return t.filter((v, i) => !i || v[0] - t[i - 1][0] > 0.02); });
}

/** One house. q: outline p, height H of its eaves, storeys F, ground floor g, what its sides look at (`to`: 2 a street, 1 a gap, 0 the next house), looks; `s.items` collects what is hung on it. */
function house(m, q, out) {
  const { p, H, to, y0 } = q, s = sides(p), n = p.length, street = i => to[i] === 2, wall = () => m.use(q.wall, q.colour, { seed: q.seed & 255 }), trim = (shade = 255) => m.use('stone', q.trim, { shine: 8, shade }), top = y0 + H, form = FORMS[q.form];
  /* the roof first: it knows how high the gables are */
  const flat = q.roof === 'p', steep = q.roof === 'm', mains = i => (flat ? false : q.roof === 'f' ? !q.fronts[i] && to[i] !== 2 || q.fronts.every(v => v) : q.roof === 'g' ? q.fronts[i] || q.backs[i] : to[i] !== 0), over = flat ? 0 : steep ? 0.12 : 0.42, slopes = s.some((_, i) => mains(i)), on = slopes ? mains : () => true, pitch = steep ? 2.5 : q.pitch, lip = grow(p, i => (on(i) ? over : to[i] === 0 ? 0 : 0.24));
  let tops = null; if (!flat) { const rise = steep ? [[0, 0], [1.42, 1.42 * pitch], [1.42 + 3.4, 1.42 * pitch + 1.05]] : [[0, 0], [q.deep, q.deep * pitch]], y = top + (steep ? 0.06 : 0.10 - over * pitch); m.use(q.tiles, q.cover, { shine: q.tiles === 'slate' ? 30 : 14, seed: q.seed & 255 }); tops = roof(m, lip, on, rise, y, (f, h) => { m.use('concrete', '#6a6494', { seed: 3 }); m.flat(turned(f.map(v => [v[0], v[1]])), h); q.deck = { p: f.map(v => [v[0], v[1]]), y: h }; });
    q.ridge = y + rise.at(-1)[1]; const L = sides(lip); if (!steep) s.forEach((e, i) => { if (!on(i)) return; m.use('planks', q.trim, { shade: 170 }); m.band([[L[i].b[0], L[i].b[1]], [L[i].a[0], L[i].a[1]]], [[e.b[0], e.b[1]], [e.a[0], e.a[1]]], y - 0.02, y - 0.02, [0, -1, 0]); m.use('stone', q.trim, { shade: 225 }); m.wall(L[i].a, L[i].b, y - 0.02, y + 0.14, e.n); });
    if (q.roof === 'g' || q.roof === 'f') s.forEach((e, i) => { const t = tops[i]; if (on(i) || to[i] === 0 || t.length < 2) return; m.use('stone', q.trim, { shade: 235 }); for (let k = 1; k < t.length; k++) { const A = t[k - 1], C = t[k], at = v => [L[i].a[0] + e.ux * v[0], L[i].a[1] + e.uz * v[0]], [a, b] = [at(A), at(C)], v = [[a[0], A[1] - 0.17, a[1]], [b[0], C[1] - 0.17, b[1]], [b[0], C[1] + 0.05, b[1]], [a[0], A[1] + 0.05, a[1]]]; m.poly(v, [e.n[0], 0, e.n[1]], () => [0, 0]); const w = [[a[0] - e.n[0] * 0.24, A[1] - 0.10, a[1] - e.n[1] * 0.24], [b[0] - e.n[0] * 0.24, C[1] - 0.10, b[1] - e.n[1] * 0.24]]; m.s[6] = 150; m.poly([w[0], w[1], [b[0], C[1] - 0.10, b[1]], [a[0], A[1] - 0.10, a[1]]], [0, -1, 0], () => [0, 0]); m.s[6] = 235; } });
  } else { q.ridge = top; m.use('concrete', '#7a7298', { seed: 3 }); m.flat(p, top - 0.02); q.deck = { p, y: top }; }
  /* walls */
  s.forEach((e, i) => {
    if (e.l < 0.3) return; const gable = tops && !on(i) && tops[i].length > 1 ? tops[i] : null, up = flat ? 0.95 : 0;
    if (to[i] === 0 || e.l < 1.7) { wall(); m.s[6] = 235; m.wall(e.a, e.b, y0, top + up, e.n, y0); } else {
      const bays = Math.max(1, Math.round(e.l / form[9])), wide = e.l / bays, no = chance(q.seed, i + 1) & 65535, ground = to[i] === 2 ? q.ground : 0; wall(); m.front({ ...q, seed: no }, { bays, wide, ground }); m.wall(e.a, e.b, y0, top + up, e.n, y0); if (to[i] === 2) out?.front(q, e, { bays, wide, no, ground });
    }
    if (gable) { wall(); m.s[6] = 245; const at = u => [e.a[0] + e.ux * u, e.a[1] + e.uz * u], c = [[0, top], [e.l, top], ...gable.map(v => [clamp(v[0], 0, e.l), v[1] - 0.06]).filter(v => v[1] > top + 0.02).reverse()]; if (c.length > 2) { m.poly(c.map(v => { const w = at(v[0]); return [w[0], v[1], w[1]]; }), [e.n[0], 0, e.n[1]], v => [(v[0] - e.a[0]) * e.ux + (v[2] - e.a[1]) * e.uz, v[1] - y0]); const peak = Math.max(...gable.map(v => v[1])); if (peak - top > 2.5 && to[i] !== 0) { const w = 1.4, x = e.l / 2, a = at(x - w / 2), b = at(x + w / 2), d = [e.n[0] * 0.03, e.n[1] * 0.03]; wall(); m.front({ ...q, seed: chance(q.seed, i + 31) & 65535 }, { bays: 1, wide: w, floors: 1, form: 7, g: 0 }); m.wall([a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], top + 0.35, top + 0.35 + 1.55, e.n, top + 0.35); { const v = at(x); out?.attic(q, v[0] + d[0], top + 0.35 + FORMS[7][2], v[1] + d[1], e.n); } } } }
  });
  /* bands of stone: base, first floor, cornice; they run round the corners */
  const ring = o => grow(p, i => (street(i) ? o : 0)), course = (shape, y, shade = 255) => { trim(shade); const r = shape.map(v => sides(ring(v[0]))); s.forEach((e, i) => { if (!street(i)) return; for (let k = 1; k < shape.length; k++) { const a = r[k - 1][i], b = r[k][i], dy = shape[k][1] - shape[k - 1][1], d = shape[k][0] - shape[k - 1][0], l = Math.hypot(dy, d) || 1; m.band([a.a, a.b], [b.a, b.b], y + shape[k - 1][1], y + shape[k][1], [e.n[0] * dy / l, -d / l, e.n[1] * dy / l]); } }); };
  if (to.includes(2)) {
    if (q.ground !== 2) course([[0.07, 0], [0.07, 0.46], [0, 0.52]], y0, 235); course([[0, -0.10], [0.07, -0.08], [0.09, 0.07], [0, 0.11]], y0 + q.g - 0.02);
    if (flat || steep || q.roof === 'h') { const k = q.F > 5 ? 1.35 : 1; course([[0, -0.52 * k], [0.08, -0.46 * k], [0.10, -0.26 * k], [0.26 * k, -0.12 * k], [0.34 * k, 0.02], [0.34 * k, 0.09], [0.02, 0.16]], top - (flat ? -0.62 : 0.02)); }
    if (q.F > 5 && steep) course([[0, -0.06], [0.10, -0.03], [0.12, 0.06], [0, 0.10]], y0 + q.g + form[8] * (q.F - 1));
  }
  if (flat) { const inner = grow(p, () => -0.28), I = sides(inner); wall(); s.forEach((e, i) => m.wall(I[i].b, I[i].a, top - 0.02, top + 0.95, [-e.n[0], -e.n[1]], top)); trim(); s.forEach((e, i) => m.band([e.a, e.b], [I[i].a, I[i].b], top + 0.95, top + 0.95, [0, 1, 0])); }
  /* dormers in steep roofs */
  if (steep) s.forEach((e, i) => { if (to[i] !== 2) return; const bays = Math.max(1, Math.round(e.l / form[9])), wide = e.l / bays, step = wide < 2.3 ? 2 : 1; for (let b = 0; b < bays; b++) { if (step === 2 && b % 2 !== (bays > 2 ? 1 : 0) || (b + 0.5) * wide < 1 || e.l - (b + 0.5) * wide < 1) continue; dormer(m, q, e, (b + 0.5) * wide, top + 0.62, chance(q.seed, 200 + b + i * 40) & 65535, out); } });
  /* chimneys stand on the walls between two houses */
  if (!flat) s.forEach((e, i) => { if (to[i] !== 0 || e.l < 6) return; const n = e.l > 16 ? 2 : 1; for (let k = 0; k < n; k++) { const u = e.l * (n > 1 ? 0.28 + 0.44 * k : 0.36 + 0.28 * ((q.seed >> 3 & 15) / 15)), w = 1.1 + 0.5 * (q.seed >> 7 & 1), x = e.a[0] + e.ux * u - e.n[0] * 0.38, z = e.a[1] + e.uz * u - e.n[1] * 0.38, foot = top + 0.2, high = q.ridge + 1.15 - foot; m.use('brick', '#a4604f', { seed: 40 }); m.box(x, foot, z, w, high, 0.62, e.ux, e.uz); m.use('stone', '#d8c8c2', { shade: 235 }); m.box(x, foot + high, z, w + 0.18, 0.14, 0.80, e.ux, e.uz); m.use('smooth', '#b8624a', { seed: 9 }); const pots = Math.round(w / 0.46); for (let j = 0; j < pots; j++) { const o = (j - (pots - 1) / 2) * 0.44; m.box(x + e.ux * o, foot + high + 0.14, z + e.uz * o, 0.22, 0.42, 0.22, e.ux, e.uz); } } });
}
/** A window in a steep roof, `u` metres along the side e. */
function dormer(m, q, e, u, y, seed, hang) {
  const w = 1.34, h = 1.52, out = -0.34, back = -1.5, at = (a, d) => [e.a[0] + e.ux * (u + a) + e.n[0] * d, e.a[1] + e.uz * (u + a) + e.n[1] * d], [a, b, c, d] = [at(-w / 2, out), at(w / 2, out), at(w / 2, back), at(-w / 2, back)]; m.use('plaster', q.trim, { seed: seed & 255 }); m.front({ ...q, seed }, { bays: 1, wide: w, floors: 1, form: 7, g: 0 }); m.wall(a, b, y, y + h, e.n, y); { const v = at(0, out); hang?.attic(q, v[0], y + FORMS[7][2], v[1], e.n); }
  m.use(q.tiles, q.cover, { shine: 20, shade: 215 }); m.wall(b, c, y, y + h, [e.ux, e.uz], y); m.wall(d, a, y, y + h, [-e.ux, -e.uz], y); const P0 = at(0, out + 0.14), P1 = at(0, back - 0.5), r = 0.52, L = Math.hypot(w / 2 + 0.12, r), peak = y + h + r, eave = y + h - 0.06; for (const k of [-1, 1]) { const A = at(k * (w / 2 + 0.12), out + 0.14), C = at(k * (w / 2 + 0.12), back), v = [[A[0], eave, A[1]], [C[0], eave, C[1]], [P1[0], peak, P1[1]], [P0[0], peak, P0[1]]]; m.poly(k > 0 ? v : v.reverse(), [e.ux * k * r / L, (w / 2 + 0.12) / L, e.uz * k * r / L], t => [(t[0] - A[0]) * e.n[0] + (t[2] - A[1]) * e.n[1], (t[1] - eave) * 1.7]); }
  m.use('stone', q.trim, { shade: 245 }); const F = at(-w / 2 - 0.12, out + 0.13), G = at(w / 2 + 0.12, out + 0.13); m.poly([[F[0], eave, F[1]], [G[0], eave, G[1]], [P0[0], peak, P0[1]]], [e.n[0], 0, e.n[1]], () => [0, 0]);
}
/** A tower: it draws back twice on its way up, and wears a crown. */
function tower(m, q, out) {
  const all = q.H, cuts = [[0, 0.40], [2.6, 0.80], [5.0, 1]], form = FORMS[5]; let y = q.y0, p = q.p, first = true, last = null;
  for (const [by, up] of cuts) { const r = by ? turned(inset(q.p, by)) : p; if (r.length < 3 || Math.abs(area(r)) < 70) break; const F = Math.max(1, Math.round((q.y0 + all * up - y - (first ? q.g : 0)) / form[8])), H = (first ? q.g : 0) + F * form[8] + 0.4, to = first ? q.to : r.map(() => 2); house(m, { ...q, p: r, to, H, F, y0: y, g: first ? q.g : 0, ground: first ? q.ground : 0, roof: 'p', high: true }, first ? out : null); y += H; p = r; first = false; last = r; }
  const [cx, cz] = middle(last), e = sides(last)[0], w = Math.sqrt(Math.abs(area(last))) * 0.42; m.use('stone', q.trim, { shine: 8 }); m.box(cx, y, cz, w, 3.2, w, e.ux, e.uz); const base = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([s, t]) => [cx + (e.ux * s - e.uz * t) * w * 0.54, cz + (e.uz * s + e.ux * t) * w * 0.54]); m.use('slate', '#565a92', { shine: 30 }); roof(m, turned(base), () => true, [[0, 0], [w * 0.40, w * 1.5], [w * 0.539, w * 3.2]], y + 3.2); out?.crown(cx, y + 3.2 + w * 3.2, cz, w);
}

/* ---- blocks ---- */
/** Everything of the city that has a place: blocks, streets, gardens, parks, the river, sorted into cells of 256 m. */
export function survey(net = buildCity()) {
  const blocks = [], fields = []; let now = null; const plan = furnish(net, undefined, { block: (face, along, block, hub) => blocks.push(now = { face, along, block: turned(block), hub, lots: [], yards: [] }), park: () => { now.park = true; }, yard: p => now.yards.push(p), field: (face, along, s) => { if (s > 5e4 && face.length < 60) fields.push({ face, along }); }, lot: (p, h, tone, seed) => now.lots.push({ p: turned(p.map(q => [q[0], q[1]])), h, tone, seed }) });
  fill(net, blocks, fields); trim(net, blocks); for (const b of blocks) if (!b.lots.length && !b.hub && !b.bare && !b.open) b.park = true; const cells = new Map(), cell = (x, z) => { const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!cells.has(k)) cells.set(k, { blocks: [], streets: [], fields: [], banks: [] }); return cells.get(k); };
  blocks.forEach((b, i) => { b.no = i; const [x, z] = middle(b.block); cell(x, z).blocks.push(b); }); fields.forEach((f, i) => { f.no = i; const [x, z] = middle(f.face); cell(x, z).fields.push(f); });
  const { ends, kind, xy, m } = net; for (let e = 0; e < m; e++) { const a = ends[e * 2], b = ends[e * 2 + 1]; cell((xy[a * 2] + xy[b * 2]) / 2, (xy[a * 2 + 1] + xy[b * 2 + 1]) / 2).streets.push(e); }
  const { p, half } = net.river, bridges = net.bridges.map(([a, b]) => [[xy[a * 2], xy[a * 2 + 1]], [xy[b * 2], xy[b * 2 + 1]]]); for (let i = 1; i < p.length; i++) cell((p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2).banks.push(i);
  /* what has been put up for the first trip home: booths belong to the block they stand before, all else to the ground it stands on */
  const { list, bloom } = festive(net); for (const o of list) { const b = o.what === 'stall' ? blocks.find(b => holds(b.face, o.x, o.z)) : null, [x, z] = b ? middle(b.block) : [o.x, o.z]; (cell(x, z).feast ??= []).push(o); if (!o.what) for (const [k, c] of cells) { const [i, j] = k.split(',').map(Number), near = (v, i) => Math.abs(v / CELL - i - 0.5) < 1.5; if (near(x, i) && near(z, j) && c !== cell(x, z)) (c.feast ??= []).push({ ...o, lights: [], glows: [], posts: [] }); } /* trees may belong to the ground next door */ }
  return { net, blocks, fields, cells, plan, bridges, half, bloom };
}

/** The ground the map has left bare gets its houses too, by the same rules, and a street that has gone through a house gets its way. */
function fill(net, blocks, fields) {
  const { gone, faces } = gaps(net, blocks, fields), roll = dice(4711), wet = f => net.river.p.some(([x, z]) => { let k = false; f.forEach((a, i) => { const b = f[(i + 1) % f.length]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) k = !k; }); return k; }); for (let i = blocks.length; i--;) if (gone.has(blocks[i])) blocks.splice(i, 1); for (let i = fields.length; i--;) if (gone.has(fields[i])) fields.splice(i, 1);
  for (const { face, along } of faces) {
    if (area(face) > 5.2e4) { if (!wet(face)) fields.push({ face, along }); continue; } const by = more => { let o = face.map((p, i) => [p[0], p[1], i]); for (let i = 0; i < face.length && o.length > 2; i++) { const a = face[i], c = face[(i + 1) % face.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 1) continue; const nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; o = clip(o, nx, nz, a[0] * nx + a[1] * nz - (along[i] < 0 ? 0 : width(along[i]) + more), i); } const n = o.length; return o.map((_, j) => { const q = o[n - 1 - j]; return [q[0], q[1], along[o[(2 * n - 2 - j) % n][2]] < 0 ? 1 : 0]; }); }, curb = by(0); if (curb.length < 3 || Math.abs(area(curb)) < 14) continue; const block = by(2.5), b = { face, along, curb, block, lots: [], yards: [] }; blocks.push(b);
    if (along.includes(-1)) b.open = turned(inset(face, i => (along[i] < 0 ? -14 : width(along[i]) + 2.5))); if (block.length < 3 || Math.abs(area(block)) < 230) { b.bare = true; if (block.length < 3) b.block = curb; continue; } if (roll() < 0.045 && !b.open) { b.park = true; continue; }
    const lots = [], tone = Math.floor(roll() * 90), busy = heart(...middle(face)); split(block, 1150 + roll() * 1300, lots, roll); for (const l of lots) { if (roll() < 0.07) { b.yards.push(l); continue; } const p = inset(l, 1.3 + roll() * 1.2); if (p.length < 3 || Math.abs(area(p)) < 90) continue; b.lots.push({ p: turned(p.map(q => [q[0], q[1]])), h: Math.round(8 + roll() ** 1.6 * 16 + busy * roll() ** 2 * 44 + (roll() < busy * 0.05 ? 34 + roll() * 34 : 0)), tone: tone + Math.floor(roll() * 100), seed: Math.floor(roll() * 255) }); } }
}

/** Where a lane leaves an avenue at a sharp angle, or a strip of ground is thinner than the avenue beside it, the next block would reach out into the road. Whatever lies there is taken away: pavement, gardens, houses. */
function trim({ xy, ends, kind, m }, blocks) {
  const G = 96, grid = new Map(), cells = (x0, x1, z0, z1, f) => { for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) f(i * 4096 + j); };
  for (let e = 0; e < m; e++) { if (kind[e] < 2) continue; const a = ends[e * 2] * 2, b = ends[e * 2 + 1] * 2, w = width(kind[e]); cells(Math.min(xy[a], xy[b]) - w, Math.max(xy[a], xy[b]) + w, Math.min(xy[a + 1], xy[b + 1]) - w, Math.max(xy[a + 1], xy[b + 1]) + w, k => { const l = grid.get(k); if (l) l.push(e); else grid.set(k, [e]); }); }
  const wide = (x, z, near) => { for (const e of near) { const a = ends[e * 2] * 2, c = ends[e * 2 + 1] * 2, dx = xy[c] - xy[a], dz = xy[c + 1] - xy[a + 1], t = clamp(((x - xy[a]) * dx + (z - xy[a + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - xy[a] - dx * t, z - xy[a + 1] - dz * t) < width(kind[e]) + 0.05) return true; } return false; }, SAMPLES = [[1 / 3, 1 / 3], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8], [0.45, 0.45], [0.45, 0.1], [0.1, 0.45]];
  for (const b of blocks) {
    b.curb ??= turned(inset(b.face, j => width(b.along[j]))); if (b.hub || b.curb.length < 3) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of b.curb) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const near = new Set(); cells(x0, x1, z0, z1, k => { for (const e of grid.get(k) ?? []) near.add(e); }); const [mx, mz] = middle(b.curb);
    for (const e of near) {
      const a = ends[e * 2] * 2, c = ends[e * 2 + 1] * 2, X = xy[a], Z = xy[a + 1], l = Math.hypot(xy[c] - X, xy[c + 1] - Z) || 1, ux = (xy[c] - X) / l, uz = (xy[c + 1] - Z) / l, to = (mz - Z) * ux - (mx - X) * uz < 0 ? -1 : 1, nx = -uz * to, nz = ux * to, line = X * nx + Z * nz + width(kind[e]); if (!b.curb.some(q => q[0] * nx + q[1] * nz < line - 0.25)) continue;
      const over = clip(b.curb, nx, nz, line, 0); if (over.length < 3 || Math.abs(area(over)) < 1.5) continue; let all = 0, on = 0;      /* only what lies on the avenue, not what lies beyond its end */
      for (let i = 2; i < over.length; i++) { const [p, q, r] = [over[0], over[i - 1], over[i]], s = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); for (const [f, g] of SAMPLES) { all += s; if (wide(p[0] + (q[0] - p[0]) * f + (r[0] - p[0]) * g, p[1] + (q[1] - p[1]) * f + (r[1] - p[1]) * g, near)) on += s; } } if (on < all * 0.7) continue;
      const cut = (p, more) => clip(p, -nx, -nz, -line - more, 0), curb = cut(b.curb, 0); if (curb.length < 3 || Math.abs(area(curb)) < 14) continue; const same = b.block === b.curb; b.curb = curb; const block = same ? curb : cut(b.block, 2.5); if (block.length > 2) b.block = block; if (b.open) { const o = cut(b.open, 2.5); if (o.length > 2) b.open = o; }
      b.lots = b.lots.map(q => ({ ...q, p: cut(q.p, 3.8) })).filter(q => q.p.length > 2 && Math.abs(area(q.p)) > 90); b.yards = b.yards.map(p => cut(p, 2.5)).filter(p => p.length > 2);
    }
  }
}

/** How the houses of a lot are cut: rows of fronts along its longest street. */
function houses(b, lot, roll) {
  const { p, h, seed } = lot, s = sides(p), to = s.map(e => (within(b.open ?? b.block, (e.a[0] + e.b[0]) / 2 + e.n[0] * 3.1, (e.a[1] + e.b[1]) / 2 + e.n[1] * 3.1) ? 1 : 2)); let main = -1; to.forEach((t, i) => { if (t === 2 && (main < 0 || s[i].l > s[main].l)) main = i; }); if (main < 0) main = s.reduce((k, e, i) => (e.l > s[k].l ? i : k), 0);
  const e = s[main], broad = b.along.some(k => k > 1), tall = h > 40, n = tall ? 1 : clamp(Math.round(e.l / (h > 24 ? 15 : 10.5)), 1, 4), cuts = Array.from({ length: n - 1 }, (_, i) => e.l * ((i + 1) / n + (roll() - 0.5) * 0.22 / n)), all = p.map((q, i) => [q[0], q[1], i]), parts = [], base = e.a[0] * e.ux + e.a[1] * e.uz;
  for (let i = 0; i < n; i++) { let q = all; if (i > 0) q = clip(q, -e.ux, -e.uz, -(base + cuts[i - 1]), -1); if (q.length > 2 && i < n - 1) q = clip(q, e.ux, e.uz, base + cuts[i], -1); if (q.length > 2 && Math.abs(area(q)) > 24) parts.push(q); }
  const twins = GRAND[Math.floor(roll() * GRAND.length)], kind = tall ? HIGH : null; return parts.map((q, i) => {
    const o = kind ? kind[Math.floor(roll() * kind.length)] : h > 20 || broad && h > 15 ? (roll() < 0.62 ? twins : GRAND[Math.floor(roll() * GRAND.length)]) : OLD[Math.floor(roll() * OLD.length)], form = o[6], sees = q.map(v => (v[2] < 0 ? 0 : to[v[2]])), storey = FORMS[form][8], shops = sees.includes(2) && !b.park && roll() < (broad || b.along.some(k => k === 1) ? 0.80 : 0.46), g = tall ? 4.6 : shops ? 3.95 : 3.35, high = h * (tall ? 1 : 0.88 + 0.26 * roll()), F = Math.max(tall ? 6 : 1, Math.round((high - g - (tall ? 0 : 1.2)) / storey)), fronts = q.map(v => v[2] === main), S = sides(q);
    return { p: q.map(v => [v[0], v[1]]), to: sees, fronts, backs: S.map(d => d.n[0] * e.n[0] + d.n[1] * e.n[1] < -0.55), wall: o[0], colour: tint(o[1], ['#ffffff', '#b8a8c8', '#f0b890'][Math.floor(roll() * 3)], roll() * 0.18), trim: o[2], shut: o[3], tiles: o[4], cover: tint(o[5], '#3a2f5a', roll() * 0.22), form, roof: tall ? 'p' : F > 6 && o[7] !== 'p' ? 'm' : o[7][Math.floor(roll() * o[7].length)], pitch: 0.82 + roll() * 0.36, deep: 3.6 + roll() * 1.8, g, F, H: g + F * storey + 0.42, ground: shops ? 2 : 1, seed: chance(seed + 1, b.no * 8 + i) & 65535, y0: KERB, tall, broad };
  });
}

/** What stands in one cell, in three degrees: `far` only bodies; `near` houses, pavements, everything built; and lists of what is set up in front of them: `items`, lamps, lights. */
export function build(city, key, level) {
  const c = city.cells.get(key); if (!c) return null; const m = new Mass(level ? 20000 : 3000), items = [], lights = [], glows = [], solids = [], posts = [];
  if (!level) { for (const b of c.blocks) for (const l of b.lots) body(m, b, l); for (const i of c.banks) shore(m, city, i); return { ...m.data, solids: null }; }
  const roll = dice(1 + (chance(key.length, c.blocks[0]?.no ?? 7) % 2147480000)), add = (what, x, y, z, nx, nz, { s = 1, sx = 1, a = '#ffffff', b = '#ffffff', no = 0, sy = 1 } = {}) => { const A = rgb(a), C = rgb(b); items.push(NUMBER[what === 'tree' ? what + no : what], x, y, z, s, nz, nx, sx, sy, A[0] / 255, A[1] / 255, A[2] / 255, no, C[0] / 255, C[1] / 255, C[2] / 255, roll()); }, light = (x, z, r, c, k = 1, y = 4) => lights.push(x, z, r, c[0] * k, c[1] * k, c[2] * k, y), glow = (x, y, z, c, size, phase = roll()) => glows.push(x, y, z, c[0], c[1], c[2], size, phase), /* `low`: it is in the way, but one looks over it; 'hump': and whoever comes the right way drives up */ solid = (p, low = false) => { solids.push((low ? -1 : 1) * (p.length + (low === 'hump' ? 100 : 0))); for (const q of p) solids.push(q[0], q[1]); };
  const ctx = { m, roll, add, light, glow, solid, posts, city };
  for (const b of c.blocks) block(ctx, b); for (const f of c.fields) meadow(ctx, f.face, f.along, true); for (const e of c.streets) street(ctx, e); for (const i of c.banks) bank(ctx, i);
  if (c.feast) feast(ctx, c.feast, items);
  return { ...m.data, ...sorted(items), lights: new Float32Array(lights), glows: new Float32Array(glows), solids: new Float32Array(solids), posts: new Float32Array(posts), ...walks(city, c, items, posts, solids) };
}
const NUMBER = Object.fromEntries(THINGS.map((n, i) => [n, i])), BIN = 32, LONG = 17;
/** Things in bundles of 32 m, small ones and those that are seen from afar apart: `bins` [x, z, first, how many, afar]. */
function sorted(list) {
  const n = list.length / LONG, key = Array.from({ length: n }, (_, i) => { const o = i * LONG, far = REACH[list[o]] > 130 ? 1 : 0; return [far, Math.floor(list[o + 1] / BIN), Math.floor(list[o + 3] / BIN), list[o], i]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]), items = new Float32Array(n * LONG), bins = []; let last = null;
  key.forEach((k, j) => { const o = k[4] * LONG; for (let e = 0; e < LONG; e++) items[j * LONG + e] = list[o + e]; if (last && last[0] === k[0] && last[1] === k[1] && last[2] === k[2]) bins[bins.length - 2]++; else bins.push((k[1] + 0.5) * BIN, (k[2] + 0.5) * BIN, j, 1, k[0]); last = k; }); return { items, bins: new Float32Array(bins) };
}
/** What has been put up for one night, after everything else, so that nothing else changes. A booth gives way to a lamp, and trees and benches give way to a booth. */
function feast({ add, light, glow, solid, posts }, list, items) {
  const LAMP = NUMBER.lamp, near = (x, z, ux, uz, a, b, f) => { for (let i = 0; i < items.length; i += LONG) { if (!items[i + 4]) continue; const dx = items[i + 1] - x, dz = items[i + 3] - z; if (Math.abs(dx * ux + dz * uz) < a && Math.abs(dx * uz - dz * ux) < b) f(i); } };
  for (const o of list) {
    let { x, z } = o; const ux = o.nz, uz = -o.nx, base = items.length; if (o.what === 'stall') { const by = [0, 1.5, -1.5, 3, -3, 4.5, -4.5].find(d => { let free = true; near(x + ux * d, z + uz * d, ux, uz, 2.1, 1.7, i => { if (items[i] === LAMP || items[i] === NUMBER.stall) free = false; }); return free; }); if (by === undefined) continue; x += ux * by; z += uz * by; for (const l of [o.lights, o.glows]) for (const q of l) { q[0] += ux * by; q[l === o.lights ? 1 : 2] += uz * by; } }
    if (o.clear) near(x, z, ux, uz, ...o.clear, i => { if (GIVES.has(items[i])) { const X = items[i + 1], Z = items[i + 3]; items[i + 4] = 0; for (let j = 0; j < posts.length; j += 3) if (Math.hypot(posts[j] - X, posts[j + 1] - Z) < 0.05) { posts.splice(j, 3); break; } } });
    if (o.what) add(o.what, x, o.y, z, o.nx, o.nz, { s: o.big ?? 1, sx: o.sx, sy: o.sy ?? 1, a: o.a, b: o.b }); if (o.firm) { const [a, b] = o.firm; solid(turned([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => [x + ux * a * p + o.nx * b * q, z + uz * a * p + o.nz * b * q])), o.what === 'fence'); }
    if (o.what === 'hump') { const { long, top, wide } = HUMP; solid(turned([[wide, long * 0.42], [wide, -top], [-wide, -top], [-wide, long * 0.42]].map(([p, q]) => [x + ux * p + o.nx * q, z + uz * p + o.nz * q])), 'hump'); }
    for (const q of o.lights) light(...q); for (const q of o.glows) glow(...q); for (const q of o.posts) posts.push(...q);
  } }
const GIVES = new Set(['tree0', 'tree1', 'tree2', 'tree3', 'bench', 'tub', 'bin', 'cycle', 'post', 'column', 'bollard', 'crates', 'cafe', 'easel'].map(n => THINGS.indexOf(n)));
/** From far away a lot is one body with a roof. */
function body(m, b, { p, h, tone, seed }) {
  const o = h > 40 ? HIGH[seed % 4] : h > 20 ? GRAND[seed % 6] : OLD[(seed + tone) % 14], form = h > 40 ? 5 : o[6], storey = FORMS[form][8], F = Math.max(1, Math.round((h - 4.5) / storey)), H = 3.6 + F * storey + 0.3, q = { trim: o[2], shut: o[3], F, form, g: 3.6, seed: chance(seed + 1, b.no * 8) & 65535 };
  for (const e of sides(p)) { if (e.l < 1) continue; const bays = Math.max(1, Math.round(e.l / FORMS[form][9])); m.use(o[0], o[1], { seed }); m.front(q, { bays: Math.min(255, bays), wide: e.l / bays, ground: 2 }); m.wall(e.a, e.b, KERB, KERB + H, e.n, KERB); }
  m.use(o[4], o[5], { shine: 14 }); if (h > 40) { m.flat(p, KERB + H); return; } roof(m, p, () => true, o[4] === 'slate' ? [[0, 0], [1.42, 3.4], [4.6, 4.4]] : [[0, 0], [4.4, 3.8]], KERB + H, (f, y) => { m.use('concrete', '#6a6494'); m.flat(turned(f.map(v => [v[0], v[1]])), y); });
}
/** What is left of a block beside the junction she comes from, which stands there itself (home.js): two pieces, and between them nothing but a line. A side with a mark is no kerb, there the ground goes on. `by`: their gardens, so far behind the fronts of the houses. */
function halves(b, by = null) {
  const [cx, cz] = middle(b.face), sx = Math.sign(cx), sz = Math.sign(cz), X = Math.max(...b.curb.map(p => Math.abs(p[0]))), Z = Math.max(...b.curb.map(p => Math.abs(p[1]))), n = 8, on = (alongZ, i) => { const d = HALF + TAPER * i / n; return [side(d, coming(sx, sz, alongZ)), d]; }, row = Array.from({ length: n + 1 }, (_, i) => i), cut = Z - 14, wall = alongZ => Math.max(15, side(HALF, coming(sx, sz, alongZ)) + FRONT) + by, x1 = X - 2.5 - by, z1 = Z - 2.5 - by;
  const way = p => { const q = p.map(([x, z, open]) => [x * sx, z * sz, open ? 1 : 0]), k = q.length; return area(q) > 0 ? q.map((_, j) => { const v = q[k - 1 - j]; return [v[0], v[1], q[(2 * k - 2 - j) % k][2]]; }) : q; };
  if (by !== null) return [way([[HALF, HALF, 1], [wall(true), HALF], [wall(true), z1], [x1, z1], [x1, cut, 1]]), way([[HALF, HALF, 1], [x1, cut], [x1, wall(false)], [HALF, wall(false), 1]])];
  return [way([[HALF, HALF, 1], ...row.map(i => on(true, i)), [side(1e3, true), Z], [X, Z], [X, cut, 1]]), way([[HALF, HALF, 1], [X, cut], [X, side(1e3, true)], ...row.map(i => on(false, n - i)).map(([z, x]) => [x, z]).map((p, i) => (i === n ? [...p, 1] : p))])];
}
/** The houses beside it stand back as far as its own do, and the four where it stands itself are not there. */
function neighbours(b) {
  const [cx, cz] = middle(b.face), sx = Math.sign(cx), sz = Math.sign(cz), front = (l, e) => { const d = Math.min(...l.p.map(p => Math.abs(p[1 - e]))), f = side(d, coming(sx, sz, e === 0)) + FRONT; return d < HALF + TAPER ? Math.max(15, f) : 15; };
  return b.lots.filter(l => l.tone < 200).map(l => { const x = front(l, 0), z = front(l, 1); let p = l.p.map(q => [q[0], q[1], 0]); p = clip(p, -sx, 0, -x, 0); p = clip(p, 0, -sz, -z, 0); const far = 400, open = turned([[x - 1.5, z - 1.5], [far, z - 1.5], [far, far], [x - 1.5, far]].map(q => [q[0] * sx, q[1] * sz])); return { ...l, p: turned(p.map(q => [q[0], q[1]])), open }; });
}
/** Kerb and pavement. */
function pave(m, curb) {
  const edge = rounded(curb, 5.5), rim = grow(edge, i => (edge[i][2] ? 0 : -0.32)); m.use('stone', '#b9aec2', { shine: 10 }); const E = sides(edge), I = sides(rim); E.forEach((e, i) => { if (edge[i][2]) return; m.wall(e.a, e.b, -0.03, KERB, e.n, 0); m.band([e.a, e.b], [I[i].a, I[i].b], KERB, KERB, [0, 1, 0]); }); m.use('paving', '#a79db8', { mat: 17, shine: 14 }); m.flat(rim, KERB);
}
/** The gardens behind the houses, and the wall around them; `open(i)`: on that side there is none. */
function garden({ m, solid }, b, inner, lawn, open = () => false) {
  if (lawn.length > 2) { m.use('grass', '#6f8f62', { mat: 18 }); m.flat(lawn, KERB + 0.02); }
  const brick = b.no % 3 === 0, high = 2.5 + (b.no % 4) * 0.12; sides(inner).forEach((e, i) => { if (open(i)) return; m.use(brick ? 'brick' : 'plaster', brick ? '#a4604f' : '#d8c8c8', { seed: b.no & 63 }); m.wall(e.a, e.b, KERB, KERB + high, e.n, KERB); const o = [e.n[0] * 0.06, e.n[1] * 0.06], k = [-e.n[0] * 0.36, -e.n[1] * 0.36]; m.use('stone', '#d9cdd2'); const A = [e.a[0] + o[0], e.a[1] + o[1]], C = [e.b[0] + o[0], e.b[1] + o[1]]; m.wall(A, C, KERB + high, KERB + high + 0.13, e.n, 0); m.band([A, C], [[e.a[0] + k[0], e.a[1] + k[1]], [e.b[0] + k[0], e.b[1] + k[1]]], KERB + high + 0.13, KERB + high + 0.13, [0, 1, 0]); }); solid(inner);
}
/** A block with everything on it. */
function block(ctx, b) {
  const { m, roll, add, solid } = ctx; if (b.curb.length < 3) return; const built = (lots, own = b) => { const hang = facade(ctx, b); for (const l of lots) { solid(l.p); for (const q of houses(l.open ? { ...own, open: l.open } : own, l, roll)) (q.tall ? tower : house)(m, q, hang); } };
  if (b.hub) { const lawns = halves(b, WALL - 1.1), beds = halves(b, WALL - 0.7); halves(b).forEach((curb, i) => { pave(m, curb); garden(ctx, b, lawns[i], beds[i], k => lawns[i][k][2]); verge(ctx, { ...b, curb }); }); built(neighbours(b)); entrance(ctx, b); return; }
  pave(m, b.curb);
  if (b.park) meadow(ctx, b.curb, null, false); else if (b.bare) isle(ctx, b); else {
    const inner = turned(inset(b.block, WALL)); if (inner.length > 2) garden(ctx, b, inner, turned(inset(b.block, WALL + 0.4)));
    for (const y of b.yards) { const [x, z] = middle(y), n = 2 + Math.floor(roll() * 3); for (let i = 0; i < n; i++) { const a = roll() * TAU, r = 3 + roll() * 6, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (within(turned(y.map(q => [q[0], q[1]])), X, Z, -3.4)) add('tree', X, KERB, Z, 0, 1, { s: 0.9 + roll() * 0.5, no: Math.floor(roll() * 3) }); } }
    built(b.lots);
  }
  verge(ctx, b);
}
/** Lamps and trees where the avenue widens towards the junction, and what is in the way in its streets. */
function entrance(ctx, b) {
  const { add, solid } = ctx, [cx, cz] = middle(b.face), sx = Math.sign(cx), sz = Math.sign(cz); for (const alongZ of [true, false]) { const put = (d, by) => { const w = side(d, coming(sx, sz, alongZ)) + by; return alongZ ? [w * sx, d * sz] : [d * sx, w * sz]; }, n = alongZ ? [-sx, 0] : [0, -sz]; lampAt(ctx, ...put(53, 0.85), n); for (const d of [46, 59.5, 66]) { const [x, z] = put(d, 1.35); add('tree', x, KERB, z, ...n, { s: 1.04 + 0.03 * (d % 5), no: 0 }); ctx.posts.push(x, z, 0.24); } }
  fences(ctx, sx, sz); if (sx > 0 && sz > 0) for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const [a, c] = RAIL, w = 0.27, p = x ? [[a, -w], [c, -w], [c, w], [a, w]].map(([u, v]) => [u * x, v]) : [[-w, a], [w, a], [w, c], [-w, c]].map(([u, v]) => [u, v * z]); solid(turned(p)); }
}
/** Fences all round the pavements of the junction, for whoever watches the race; nobody gets behind them with a car. `CLOTHS`: what hangs on them, one after the other. */
const CLOTHS = ['#5b4a9c', '#e2a33a', '#c8506f', '#2f7f86'];
function fences({ add, solid }, sx, sz) {
  const end = HALF + 0.3, line = kerb(sx, sz, end, 0.6, 0.33), cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = cum.at(-1), at = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return [0, 1].map(e => line[i - 1][e] + (line[i][e] - line[i - 1][e]) * t); };
  const put = (what, a, b, i, long, by = 0) => { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]); let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (n[0] * (sx * end - x) + n[1] * (sz * end - z) > 0) n = [-n[0], -n[1]]; add(what, x - n[0] * by, KERB, z - n[1] * by, n[0], n[1], { sx: l / long, a: CLOTHS[i % 4], b: i % 4 === 1 ? '#5b4a9c' : '#ffe9c0' }); };
  const n = Math.round(L / 2); for (let i = 0; i < n; i++) put('fence', at(i * L / n), at((i + 1) * L / n), i, 2); for (const [p, e] of [[line[0], 0], [line.at(-1), 1]]) for (let i = 0; i < 2; i++) { const q = j => (e ? [p[0], p[1] + sz * 1.95 * j] : [p[0] + sx * 1.95 * j, p[1]]), a = q(i), b = q(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = e ? [sx, 0] : [0, sz]; add('fence', (a[0] + b[0]) / 2, KERB, (a[1] + b[1]) / 2, N[0], N[1], { sx: l / 2, a: CLOTHS[(i + 1) % 4], b: '#ffe9c0' }); }
  const f = side(0, coming(sx, sz, true)) + BEND, g = side(0, coming(sx, sz, false)) + BEND; for (const [from, alongZ] of [[g, true], [f, false]]) { const l = end - 0.6 - from, m = Math.floor(l / 6), w = side(0, coming(sx, sz, alongZ)) + 0.40; for (let i = 0; i < m; i++) { const p = d => (alongZ ? [w * sx, d * sz] : [d * sx, w * sz]); put('bunting', p(from + i * l / m), p(from + (i + 1) * l / m), i + 1, 6); } }
  solid(turned([...kerb(sx, sz, end, 1.2, 0.24), [end * sx, end * sz]]), true); solid(turned([...kerb(sx, sz, end, 1.2, 5.3), [end * sx, end * sz]])); }
/** A lamp with its light; `n` points to the street. */
function lampAt({ add, light, glow, posts }, x, z, n) { add('lamp', x, KERB, z, n[0], n[1]); posts.push(x, z, 0.2); const X = x + n[0] * 1.72, Z = z + n[1] * 1.72; glow(X, KERB + 6.86, Z, [1, 0.76, 0.42], 1); light(X, Z, 15, [1, 0.70, 0.36], 0.95, 6.8); }
/** Too small for a house: a tree with a bench under it, or a column, or only a lamp. */
function isle(ctx, b) {
  const { roll, add, light, glow, posts } = ctx, [x, z] = middle(b.curb), room = Math.min(...sides(b.curb).map(e => (e.a[0] - x) * e.n[0] + (e.a[1] - z) * e.n[1])), a = roll() * TAU, nx = Math.cos(a), nz = Math.sin(a); if (room < 1.1) return;
  if (room > 3.4) { add('tree', x, KERB, z, nx, nz, { s: 1.25 + roll() * 0.3, no: Math.floor(roll() * 3) }); posts.push(x, z, 0.3); for (const w of [1, -1]) add('bench', x + nx * 1.7 * w, KERB, z + nz * 1.7 * w, nx * w, nz * w); if (room > 6) for (const w of [1, -1]) add('tub', x - nz * 3.6 * w, KERB, z + nx * 3.6 * w, nx, nz); } else if (roll() < 0.5) { add('column', x, KERB, z, nx, nz, { no: Math.floor(roll() * 3) }); posts.push(x, z, 0.7); }
  else { add('lamp', x, KERB, z, nx, nz); posts.push(x, z, 0.2); const X = x + nx * 1.72, Z = z + nz * 1.72; glow(X, KERB + 6.86, Z, [1, 0.76, 0.42], 1); light(X, Z, 15, [1, 0.70, 0.36], 0.95, 6.8); }
}
/** What hangs on the fronts of the houses, bay by bay: the shader knows by the same rules what is behind. */
function facade(ctx, b) {
  const { roll, add, light, glow } = ctx, at = (e, u, d = 0) => [e.a[0] + e.ux * u + e.n[0] * d, e.a[1] + e.uz * u + e.n[1] * d]; return {
    front(q, e, { bays, wide, no, ground }) {
      const f = FORMS[q.form], y = q.y0, put = (what, u, v, o) => { const [x, z] = at(e, u); add(what, x, y + v, z, e.n[0], e.n[1], o); }, fit = Math.min(1.25, (wide - 0.16) / (f[0] + (f[7] ? f[0] * 1.06 : 0.42))), k = Math.min(1, fit), posh = q.F > 4 && !q.high && q.form !== 6;
      for (let j = 0; j < Math.min(q.F, 7); j++) for (let i = 0; i < bays; i++) { const c = chance(no * 64 + j, i), v = q.g + j * f[8], u = (i + 0.5) * wide, way = opens(no, i, j, q.F, q.form); if (q.form === 5) continue; put('trim' + q.form, u, v + (way ? 0.06 : f[2]), { sx: k, sy: way ? (f[1] + f[2] - 0.06) / f[1] : 1, a: q.trim, no: way ? 1 : 0 }); if (f[7]) put('shut' + q.form, u, v + (way ? 0.06 : f[2]), { sx: k, sy: way ? (f[1] + f[2] - 0.06) / f[1] : 1, b: q.shut }); if (way === 1) put('balcony', u, v, { sx: Math.min(1, (wide - 0.12) / 2.3), a: q.trim, no: c >> 9 & 3 }); else if (way === 2) { put('gallery', u, v, { sx: wide / 2.4, a: q.trim }); if (!i) put('cheek', 0.03, v); if (i === bays - 1) put('cheek', e.l - 0.03, v); } else if (!posh && (c >> 12 & 7) < (q.form === 3 ? 4 : 2)) put('flowers' + (c >> 16 & 3), u, v + f[2], { sx: k * f[0] / 1.1 }); }
      if (ground === 2) { const pairs = bays >> 1, odd = bays & 1, left = odd && !(no & 1) ? 1 : 0; for (let i = 0; i < pairs; i++) { const s = SHOPS[chance(no, 900 + i) % SHOPS.length], u = (left + i * 2 + 1) * wide, w = wide * 2, cloth = chance(no, 950 + i); put('shop', u, 0, { sx: w / 5, sy: q.g / 3.95, a: q.trim, b: s[1], no: s[0] }); if ((cloth & 7) < 5) put(cloth & 8 ? 'awning' : 'awningflat', u, q.g - 1.08, { sx: (w - 0.5) / 4.5, b: s[1] }); if (cloth & 48) put('sign-' + s[2], (left + i * 2 + (cloth & 64 ? 0.06 : 1.94)) * wide, q.g + 0.30, { b: s[1] }); const [x, z] = at(e, u, 1.6), warm = [1, 0.70, 0.36]; light(x, z, 6.2, warm, 0.62, 2.2); if (s[2] === 'cup' && (cloth & 256)) { const n = 1 + (cloth >> 10 & 1); for (let t = 0; t < n; t++) { const [X, Z] = at(e, u + (t - (n - 1) / 2) * 2.3, 1.9); add('cafe', X, KERB, Z, e.n[0], e.n[1], { b: s[1], no: t }); } } else if ((cloth >> 12 & 3) === 0) { const [X, Z] = at(e, u + wide * 0.8, 0.75); add(['tub', 'crates', 'easel'][cloth >> 14 & 1 ? 0 : s[2] === 'flower' ? 1 : 2], X, KERB, Z, e.n[0], e.n[1], { b: s[1] }); } }
        if (odd) entry(q, e, (left ? 0.5 : bays - 0.5) * wide, no); }
      else if (ground === 1) entry(q, e, (chance(no, 77) % bays + 0.5) * wide, no), ground === 1 && Array.from({ length: bays }, (_, i) => i).forEach(i => { if (i !== chance(no, 77) % bays) { put('trim' + (q.form === 5 ? 2 : q.form), (i + 0.5) * wide, f[2] + 0.1, { sx: k, a: q.trim }); if (f[7]) put('shut' + q.form, (i + 0.5) * wide, f[2] + 0.1, { sx: k, b: q.shut }); } });
    },
    attic(q, x, y, z, n) { add('trim7', x, y, z, n[0], n[1], { a: q.trim }); },
    crown(x, y, z, w) { glow(x, y + 0.4, z, [1, 0.42, 0.36], 1.6); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) glow(x + a * w * 0.6, y - w * 3.2 - 0.2, z + b * w * 0.6, [1, 0.74, 0.40], 1.5); },
  };
  function entry(q, e, u, no) { const [x, z] = at(e, u), [X, Z] = at(e, u, 1.1); add('door', x, q.y0, z, e.n[0], e.n[1], { a: q.trim, b: q.shut, no: no >> 3 & 1 }); const l = at(e, u + 1.02, 0.24); glow(l[0], q.y0 + 2.62, l[1], [1, 0.76, 0.44], 0.34); light(X, Z, 3.6, [1, 0.74, 0.42], 0.55, 2.6); }
}

/** Along the edge of the pavement: lamps, trees, and what else stands about in a street. */
function verge(ctx, b) {
  const { roll, add, light, glow, posts } = ctx, S = sides(b.curb); S.forEach((e, no) => {
    if (e.l < 14 || b.curb[no][2]) return; const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2]; let kind = 0, near = 1e9; b.face.forEach((p, i) => { const q = b.face[(i + 1) % b.face.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, t = clamp((mid[0] - p[0]) * ux + (mid[1] - p[1]) * uz, 0, l), d = Math.hypot(mid[0] - p[0] - ux * t, mid[1] - p[1] - uz * t); if (d < near) { near = d; kind = b.along[i]; } }); if (kind < 0) return;
    const L = e.l - 13, at = (u, d) => [e.a[0] + e.ux * u - e.n[0] * d, e.a[1] + e.uz * u - e.n[1] * d]; if (!kind) { lane(e, at, L); return; }
    const gap = kind > 1 ? 25 : 29, n = Math.max(1, Math.round(L / gap)), step = L / n; for (let i = 0; i <= n; i++) { const [x, z] = at(6.5 + i * step, 0.85); add('lamp', x, KERB, z, e.n[0], e.n[1]); posts.push(x, z, 0.2); const [X, Z] = [x + e.n[0] * 1.72, z + e.n[1] * 1.72]; glow(X, KERB + 6.86, Z, [1, 0.76, 0.42], 1); light(X, Z, 15, [1, 0.70, 0.36], 0.95, 6.8); }
    const green = kind > 1 || b.no % 3 === 0, sort = b.no % 5 === 0 ? 1 : b.no % 7 === 0 ? 2 : 0; for (let i = 0; i < n; i++) { const u0 = 6.5 + i * step, k = kind > 1 ? 2 : 1; if (green) for (let j = 0; j < k; j++) { const [x, z] = at(u0 + step * (j + 0.5) / k + (k > 1 ? (j ? 2.2 : -2.2) : 0), 1.35); add('tree', x, KERB, z, e.n[0], e.n[1], { s: 0.98 + roll() * 0.26, no: ctx.city.bloom?.(x, z) ? 3 : sort }); posts.push(x, z, 0.24); }
      const u = u0 + step * (green && k === 1 ? 0.2 : 0.5), r = roll(), [x, z] = at(u, 0.95); if (r < 0.20) add('bench', ...spot(x, z), -e.n[0], -e.n[1]); else if (r < 0.30) add('column', ...spot(...at(u, 1.3)), e.n[0], e.n[1], { no: Math.floor(roll() * 3) }), posts.push(...at(u, 1.3), 0.7); else if (r < 0.38) add('post', ...spot(x, z), -e.n[0], -e.n[1]); else if (r < 0.52) add('cycle', ...spot(x, z), e.n[0] * 0.3 + e.ux, e.n[1] * 0.3 + e.uz, { b: ['#b83f3a', '#34458c', '#4f7f68', '#d9993f'][Math.floor(roll() * 4)] }); else if (r < 0.70) add('tub', ...spot(x, z), e.n[0], e.n[1]); if (roll() < 0.3) add('bin', ...spot(...at(u0 + 1.4, 0.8)), e.n[0], e.n[1]); }
  }); function spot(x, z) { return [x, KERB, z]; }
  /** In the lanes nothing stands in the way but a few posts. */
  function lane(e, at, L) { const n = Math.floor(L / 9); for (let i = 0; i < n; i++) if (roll() < 0.5) { const [x, z] = at(7 + i * 9 + roll() * 3, 0.5); add('bollard', x, KERB, z, e.n[0], e.n[1]); } if (roll() < 0.4) { const [x, z] = at(8 + roll() * L, 0.9); add(roll() < 0.5 ? 'tub' : 'cycle', x, KERB, z, e.ux, e.uz, { b: '#4f7f68' }); } }
}
/** Lamps that hang over the lanes, and strings of small lights between the houses. */
/** And the banks are a wall with a bright edge, or there would be nothing at all between the water and the town behind it. */
function shore(m, { net, half }, i) {
  const { p } = net.river, at = (j, off) => { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[j][0] - (b[1] - a[1]) / l * off, p[j][1] + (b[0] - a[0]) / l * off]; };
  for (const w of [1, -1]) { const a = at(i - 1, w * half[i - 1]), b = at(i, w * half[i]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l * w, -(b[0] - a[0]) / l * w], [r, q] = w > 0 ? [b, a] : [a, b]; m.use('stone', '#8f86a8', { shine: 10 }); m.wall(r, q, -4.4, KERB, n, 0); m.use('stone', '#b9aec2', { shine: 10 }); m.wall(r, q, KERB, KERB + 0.95, n, 0); m.wall(q, r, KERB, KERB + 0.95, [-n[0], -n[1]], 0); }
}
function street(ctx, e) {
  const { net } = ctx.city, { ends, kind, xy } = net, { roll, add, light, glow } = ctx, a = ends[e * 2] * 2, b = ends[e * 2 + 1] * 2, A = [xy[a], xy[a + 1]], l = Math.hypot(xy[b] - A[0], xy[b + 1] - A[1]); if (kind[e] === 3) { bridge(ctx, A, [xy[b], xy[b + 1]], l); return; } if (kind[e] || l < 30) return; const ux = (xy[b] - A[0]) / l, uz = (xy[b + 1] - A[1]) / l, n = Math.max(1, Math.round((l - 24) / 24)), gay = chance(e, 5) % 3 === 0; for (let i = 0; i < n; i++) { const u = 12 + (l - 24) * (i + 0.5) / n, x = A[0] + ux * u, z = A[1] + uz * u; add('wire', x, 0, z, ux, uz); glow(x, 6.35, z, [1, 0.76, 0.42], 0.8); light(x, z, 13, [1, 0.70, 0.36], 0.9, 6.2); if (gay) for (const d of [-7.5, 7.5]) { const X = x + ux * d, Z = z + uz * d; add('garland', X, 0, Z, ux, uz, { no: i & 1 }); light(X, Z, 7, [1, 0.62, 0.40], 0.32, 6); } }
}
/** A bridge: footways, balustrades, lamps, and arches between piers. */
function bridge(ctx, A, B, l) {
  const { m, add, light, glow, solid, posts } = ctx, ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, from = 12, to = l - 12, at = (u, v) => [A[0] + ux * u - uz * v, A[1] + uz * u + ux * v], W = 13, n = Math.round((to - from) / 4), step = (to - from) / n, arches = 5, span = (to - from) / arches;
  for (const w of [1, -1]) {
    const N = [-uz * w, ux * w], line = v => (w > 0 ? [at(from, v), at(to, v)] : [at(to, -v), at(from, -v)]); m.use('stone', '#b9aec2', { shine: 10 }); const [p, q] = line(W - 3.2), [r, s] = line(W); m.wall(q, p, -0.03, KERB, [-N[0], -N[1]], 0); m.use('paving', '#a79db8', { mat: 17, shine: 14 }); m.flat(turned([p, q, s, r]), KERB);
    m.use('stone', '#cfc4d6', { shine: 10 }); for (let i = 0; i < arches; i++) { const u0 = from + i * span, k = 10, y = t => -4.2 + 3.1 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)); for (let j = 0; j < k; j++) { const t0 = 0.07 + 0.86 * j / k, t1 = 0.07 + 0.86 * (j + 1) / k, a = at(u0 + span * t0, W * w), b = at(u0 + span * t1, W * w), v = [[a[0], y((t0 - 0.07) / 0.86), a[1]], [b[0], y((t1 - 0.07) / 0.86), b[1]], [b[0], KERB, b[1]], [a[0], KERB, a[1]]]; m.poly(w > 0 ? v : [v[1], v[0], v[3], v[2]], [N[0], 0, N[1]], (e, g) => [(w > 0 ? g === 1 || g === 2 : g === 0 || g === 3) ? span * t1 : span * t0, e[1]]); } for (const t of [0, 0.93]) { const a = at(u0 + span * t, W * w), b = at(u0 + span * (t + 0.07), W * w); m.wall(...(w > 0 ? [a, b] : [b, a]), -4.4, KERB, N, 0); } }
    for (let i = 0; i < n; i++) { const c = at(from + (i + 0.5) * step, (W - 0.25) * w); add('rail', c[0], KERB, c[1], N[0], N[1], { sx: step / 4 }); } const rim = [at(from, (W - 0.7) * w), at(to, (W - 0.7) * w), at(to, (W + 0.5) * w), at(from, (W + 0.5) * w)]; solid(turned(rim));
    const k = Math.round((to - from) / 26); for (let i = 0; i <= k; i++) { const c = at(from + 2 + (to - from - 4) * i / k, (W - 0.95) * w); add('lamp', c[0], KERB, c[1], -N[0], -N[1]); posts.push(c[0], c[1], 0.2); const x = c[0] - N[0] * 1.72, z = c[1] - N[1] * 1.72; glow(x, KERB + 6.86, z, [1, 0.76, 0.42], 1); light(x, z, 15, [1, 0.70, 0.36], 0.95, 6.8); }
  }
}
/** A park: lawn, a path around it, many trees, benches under lamps. */
function meadow(ctx, face, along, large) {
  const { m, roll, add, light, glow, posts } = ctx, curb = along ? turned(inset(face, i => width(along[i]))) : turned(face); if (curb.length < 3) return; if (along) { const edge = rounded(curb, 6), rim = sides(grow(edge, () => -0.32)); m.use('stone', '#b9aec2', { shine: 10 }); sides(edge).forEach((e, i) => { m.wall(e.a, e.b, -0.03, KERB, e.n, 0); m.band([e.a, e.b], [rim[i].a, rim[i].b], KERB, KERB, [0, 1, 0]); }); m.use('paving', '#a79db8', { mat: 17, shine: 14 }); m.flat(rim.map(e => e.a), KERB); }
  const lawn = turned(inset(curb, 4.2)); if (lawn.length < 3) return; m.use('grass', '#6f8f62', { mat: 18 }); m.flat(rounded(lawn, 9), KERB + 0.05); m.use('stone', '#cfc4d0'); for (const e of sides(rounded(lawn, 9))) m.wall(e.a, e.b, KERB - 0.02, KERB + 0.22, e.n, 0); const way = turned(inset(curb, 13)); if (way.length > 2) { m.use('gravel', '#cdb9a8'); const o = rounded(way, 12), i = grow(o, () => -3), O = sides(o), J = sides(i); O.forEach((e, k) => m.band([e.a, e.b], [J[k].a, J[k].b], KERB + 0.08, KERB + 0.08, [0, 1, 0])); }
  const x = curb.map(p => p[0]), z = curb.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z), step = large ? 15 : 9; for (let X = x0; X < x1; X += step) for (let Z = z0; Z < z1; Z += step) { const px = X + roll() * step * 0.8, pz = Z + roll() * step * 0.8; if (roll() < 0.78 && within(lawn, px, pz, -1.6) && !(way.length > 2 && within(way, px, pz, 0.8) && !within(way, px, pz, -3.8))) { add('tree', px, KERB, pz, 0, 1, { s: 1.0 + roll() * 0.7, no: Math.floor(roll() * 3) }); posts.push(px, pz, 0.3); } }
  if (way.length > 2) for (const e of sides(way)) { const n = Math.floor(e.l / 24); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * e.l, X = e.a[0] + e.ux * u, Z = e.a[1] + e.uz * u; add('lamp', X + e.n[0] * 0.6, KERB, Z + e.n[1] * 0.6, -e.n[0], -e.n[1]); glow(X - e.n[0] * 1.1, KERB + 6.86, Z - e.n[1] * 1.1, [1, 0.76, 0.42], 1); light(X - e.n[0], Z - e.n[1], 14, [1, 0.70, 0.36], 0.85, 6.8); add('bench', X + e.ux * 4 + e.n[0], KERB + 0.05, Z + e.uz * 4 + e.n[1], -e.n[0], -e.n[1]); } }
}
/** A piece of the river's banks: promenade, balustrade, the wall down to the water. */
function bank(ctx, i) {
  const { m, roll, add, light, glow, solid, city } = ctx, { p } = city.net.river, { half, bridges } = city, at = (j, off) => { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[j][0] - (b[1] - a[1]) / l * off, p[j][1] + (b[0] - a[0]) / l * off]; };
  for (const w of [1, -1]) { const A = at(i - 1, w * half[i - 1]), C = at(i, w * half[i]), D = at(i, w * (half[i] + 9)), E = at(i - 1, w * (half[i - 1] + 9)), n = Math.max(1, Math.round(Math.hypot(C[0] - A[0], C[1] - A[1]) / 6)); for (let k = 0; k < n; k++) { const q = t => [[lerp(A[0], C[0], t), lerp(A[1], C[1], t)], [lerp(E[0], D[0], t), lerp(E[1], D[1], t)]], [a, e] = q(k / n), [b, d] = q((k + 1) / n), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const free = bridges.every(([r, s]) => { const L = Math.hypot(s[0] - r[0], s[1] - r[1]), ux = (s[0] - r[0]) / L, uz = (s[1] - r[1]) / L, u = (c[0] - r[0]) * ux + (c[1] - r[1]) * uz; return u < -12 || u > L + 12 || Math.abs((c[0] - r[0]) * uz - (c[1] - r[1]) * ux) > 16; });
      let nx = (a[0] - e[0]), nz = (a[1] - e[1]); const r = Math.hypot(nx, nz) || 1; nx /= r; nz /= r; m.use('stone', '#8f86a8', { shine: 10 }); const left = w > 0 ? a : b, right = w > 0 ? b : a; m.wall(right, left, -4.4, KERB, [nx, nz], 0); if (!free) continue;
      m.use('paving', '#a79db8', { mat: 17, shine: 14 }); m.flat(turned([a, b, d, e]), KERB); m.use('stone', '#b9aec2', { shine: 10 }); m.wall(...(w > 0 ? [e, d] : [d, e]).map(v => v), -0.03, KERB, [-nx, -nz], 0); add('rail', c[0] - nx * 0.3, KERB, c[1] - nz * 0.3, nx, nz, { sx: l / 4 }); solid(turned([a, b, [b[0] - nx * 0.7, b[1] - nz * 0.7], [a[0] - nx * 0.7, a[1] - nz * 0.7]]));
      if ((i * 4 + k) % 5 === 0) { const x = lerp(c[0], (d[0] + e[0]) / 2, 0.86), z = lerp(c[1], (d[1] + e[1]) / 2, 0.86); add('lamp', x, KERB, z, -nx, -nz); ctx.posts.push(x, z, 0.2); glow(x - nx * 1.72, KERB + 6.86, z - nz * 1.72, [1, 0.76, 0.42], 1); light(x - nx * 1.7, z - nz * 1.7, 15, [1, 0.70, 0.36], 0.95, 6.8); } else if ((i * 4 + k) % 5 === 2) { const x = lerp(c[0], (d[0] + e[0]) / 2, 0.62), z = lerp(c[1], (d[1] + e[1]) / 2, 0.62); add('tree', x, KERB, z, nx, nz, { s: 1.05 + roll() * 0.2, no: 0 }); ctx.posts.push(x, z, 0.24); } else if ((i * 4 + k) % 10 === 4) add('bench', c[0] - nx * 1.4, KERB, c[1] - nz * 1.4, nx, nz); } }
}
