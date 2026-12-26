// Everything that grows. A leaf, a blossom, a blade of grass is one dab of the brush: a place, the way it looks, a colour and a size.
// Trunks, boughs and the dark inside of a crown are ordinary faces and go into the kit.
import { rgb, tint } from './kit.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** The shapes a dab can have; the first four are tufts of leaves. */
export const DAB = { tuft: 0, leaf: 4, grass: 5, blossom: 6, spot: 7 };
export const LEAVES = { gold: ['#f2b23a', '#f7c64f', '#e8992f', '#f0a93a', '#fbd76a', '#dd8a35'], green: ['#6b9558', '#7da85e', '#588556', '#93b364', '#6f9f6a', '#a5b95f'], deep: ['#4b7a55', '#5a8a58', '#3f6c54', '#6f9a5a'], rust: ['#d9713a', '#e58a3e', '#c95c38', '#efa04c'], lime: ['#9fbf62', '#b5cb6a', '#87ad5c', '#c6d277'], plum: ['#8a5a86', '#a06a92', '#744c7c', '#b98aa6'], rose: ['#f7a8c4', '#ffc4d8', '#ee8fb2', '#ffd9e4', '#f59cbd', '#ffe9ef'] };
export const PETALS = { rose: ['#f28aa0', '#ffb3bd', '#e8627f', '#ffd3d6'], sun: ['#ffd45c', '#ffb84a', '#ffe58c', '#ff9f52'], blue: ['#8f8ce6', '#b3a9f5', '#6f74d6', '#d3c9ff'], white: ['#fff6ec', '#ffe9e2', '#f6ecff', '#fff9d8'], red: ['#e8503f', '#ff7a5c', '#c93a43', '#ff9a78'], mixed: ['#f28aa0', '#ffd45c', '#b3a9f5', '#fff6ec', '#ff7a5c', '#ffb3bd'] };

/* How crowns are built: rings of cushions from below, [height, distance from the trunk, number, size]. */
export const HABIT = {
  plane: [[3.30, 1.22, 7, 0.60], [3.95, 1.52, 8, 0.68], [4.70, 1.30, 7, 0.70], [5.40, 0.92, 6, 0.66], [6.02, 0.46, 3, 0.62], [6.50, 0.05, 1, 0.52]],
  round: [[3.00, 0.95, 6, 0.62], [3.60, 1.30, 8, 0.66], [4.30, 1.15, 7, 0.68], [4.95, 0.65, 5, 0.62], [5.40, 0.1, 1, 0.60]],
  slim: [[2.20, 0.50, 5, 0.50], [3.00, 0.62, 6, 0.54], [3.90, 0.62, 6, 0.54], [4.80, 0.52, 5, 0.52], [5.70, 0.38, 4, 0.46], [6.60, 0.20, 3, 0.38], [7.30, 0.02, 1, 0.30]],
  broad: [[2.75, 1.45, 8, 0.58], [3.25, 1.95, 10, 0.64], [3.85, 1.55, 8, 0.68], [4.40, 0.90, 6, 0.66], [4.80, 0.1, 1, 0.70]],
};

export class Green {
  constructor(k, roll, room = 3e5) { this.k = k; this.roll = roll; this.buf = new ArrayBuffer(room * 28); this.f = new Float32Array(this.buf); this.i = new Int8Array(this.buf); this.u = new Uint8Array(this.buf); this.n = 0; this.tails = []; this.vines = []; }
  /** Leaves that turn with the door they hang on, at `at`, a door of house `no`: a small list of their own. */
  apart(no, at, f) { if (!no) { f(); return; } const { buf, f: a, i, u, n } = this, t = new Green(this.k, this.roll, 90); this.tails.push(t); t.of = no; t.at = this.k.spot(...at); Object.assign(this, { buf: t.buf, f: t.f, i: t.i, u: t.u, n: 0 }); f(); Object.assign(t, { buf: this.buf, f: this.f, i: this.i, u: this.u, n: this.n }); Object.assign(this, { buf, f: a, i, u, n }); }
  /** One dab, in the kit's present frame. `form`: size in metres (its half), width, openness, how loose it hangs; a fifth entry lays it flat on what it looks away from. */
  dab(x, y, z, nx, ny, nz, c, kind, size, wide = 1, open = 1, loose = 0, flat = false) {
    if (this.mute) return;                                                    // already drawn by somebody else
    if ((this.n + 1) * 28 > this.buf.byteLength) { const b = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(b).set(this.u); this.buf = b; this.f = new Float32Array(b); this.i = new Int8Array(b); this.u = new Uint8Array(b); }
    const p = this.k.spot(x, y, z), w = this.k.way(nx, ny, nz), l = Math.hypot(...w) || 1, o = this.n * 7, b = this.n * 28; this.n++; this.f[o] = p[0]; this.f[o + 1] = p[1]; this.f[o + 2] = p[2];
    this.i[b + 12] = w[0] / l * 127; this.i[b + 13] = w[1] / l * 127; this.i[b + 14] = w[2] / l * 127; this.i[b + 15] = this.roll() * 254 - 127; this.u[b + 16] = c[0]; this.u[b + 17] = c[1]; this.u[b + 18] = c[2]; this.u[b + 19] = kind + (flat ? 128 : 0); this.u[b + 20] = clamp(size * this.k.m[5]) * 255; this.u[b + 21] = clamp(wide) * 255; this.u[b + 22] = clamp(open) * 255; this.u[b + 23] = clamp(loose) * 255;
  }
  /** The dabs made since `from` go where f(x, y, z, size) says, in the kit's present frame; null leaves them where they are. */
  press(from, f) { const [, , X, Y, Z] = this.k.m; for (let i = from; i < this.n; i++) { const o = i * 7, q = f(this.f[o] - X, this.f[o + 1] - Y, this.f[o + 2] - Z, this.u[i * 28 + 20] / 255); if (q) { this.f[o] = q[0] + X; this.f[o + 1] = q[1] + Y; this.f[o + 2] = q[2] + Z; } } }
  pick(a) { return a[Math.floor(this.roll() * a.length)]; }
  hue(names, spread = 0.12) { const r = this.roll, c = rgb(this.pick(Array.isArray(names) ? names : LEAVES[names] ?? PETALS[names])), v = 1 + (r() - 0.5) * spread * 2, w = (r() - 0.5) * spread * 60; return [clamp(c[0] * v + w, 0, 255), clamp(c[1] * v, 0, 255), clamp(c[2] * v - w, 0, 255)]; }
  /** Leaves over a cloud of balls [[x, y, z, r], …]. `dense` dabs on a square metre, `size` their half length. */
  cloud(balls, kind, { dense = 60, size = 0.15, mid = null, loose = 0.3, wide = 0.9, bare = 0.8, low = 0, high = 1, squash = 1 } = {}) {
    const r = this.roll, c = mid ?? balls.reduce((s, b) => [s[0] + b[0] / balls.length, s[1] + b[1] / balls.length, s[2] + b[2] / balls.length], [0, 0, 0]);
    balls.forEach(([x, y, z, R], q) => {
      const shift = this.hue(kind, 0.05), n = Math.round(dense * 12.57 * R * R * 0.62);
      for (let i = 0; i < n; i++) {
        const u = r() * 2 - 1, a = r() * TAU, h = Math.sqrt(1 - u * u), d = [h * Math.cos(a), u, h * Math.sin(a)], e = R * (0.90 + 0.20 * r()), p = [x + d[0] * e, y + d[1] * e * squash, z + d[2] * e]; if (balls.some((b, j) => j !== q && Math.hypot(p[0] - b[0], (p[1] - b[1]) / squash, p[2] - b[2]) < b[3] * bare)) continue;
        const o = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], l = Math.hypot(...o) || 1, m = this.hue(kind, 0.09), t = clamp((p[1] - low) / (high - low || 1)); this.dab(...p, d[0] * 0.72 + o[0] / l * 0.45, d[1] * 0.72 + o[1] / l * 0.45 + 0.06, d[2] * 0.72 + o[2] / l * 0.45, tint(m, shift, 0.45), Math.floor(r() * 4), size * (0.72 + 0.56 * r()), wide, 0.30 + 0.34 * (d[1] * 0.5 + 0.5) + 0.36 * t, loose); } });
  }
  /** Foliage as a painter lays it on: flat cushions [[x, y, z, r], …], light on top and dark underneath, one over the other. */
  pads(list, kind, { dense = 60, size = 0.15, flat = 0.66, mid = [0, 0], low = 0, high = 1, loose = 0.3, wide = 0.95 } = {}) {
    const r = this.roll; list.forEach(([x, y, z, R], q) => {
      const shift = this.hue(kind, 0.07), out = [x - mid[0], z - mid[1]], far = Math.hypot(...out) || 1, n = Math.round(dense * 4.6 * R * R), t0 = clamp((y - low) / (high - low || 1));
      for (let i = 0; i < n; i++) {
        const u = r() * 1.45 - 0.45, a = r() * TAU, h = Math.sqrt(1 - u * u), d = [h * Math.cos(a), u, h * Math.sin(a)], e = R * (0.90 + 0.20 * r()), sag = 0.16 * R * h * h, p = [x + d[0] * e, y + d[1] * e * flat - sag, z + d[2] * e]; if (list.some((b, j) => j !== q && Math.hypot(p[0] - b[0], (p[1] - b[1]) / flat, p[2] - b[2]) < b[3] * 0.80)) continue;
        const away = (d[0] * out[0] + d[2] * out[1]) / far; this.dab(...p, d[0] * 0.75 + out[0] / far * 0.30, d[1] * 0.85 + 0.22, d[2] * 0.75 + out[1] / far * 0.30, tint(this.hue(kind, 0.09), shift, 0.55), Math.floor(r() * 4), size * (0.74 + 0.52 * r()), wide, clamp(0.34 + 0.36 * (d[1] * 0.5 + 0.5) + 0.18 * t0 + 0.14 * away), loose);
      } });
  }
  /** The cushions of a crown: rings of them, one above the other. `habit` [[height, how far out, how many, how large], …]. */
  crown(habit, tall, broad) { const r = this.roll, o = [], turn = r() * 6; habit.forEach(([h, out, n, R], j) => { for (let i = 0; i < n; i++) { const a = turn + j * 1.9 + (i + (r() - 0.5) * 0.5) / n * TAU, e = out * (0.86 + 0.30 * r()) * broad; o.push([Math.cos(a) * e, (h + (r() - 0.5) * 0.34) * tall, Math.sin(a) * e, R * (0.84 + 0.34 * r()) * Math.sqrt(broad), j]); } }); return o; }
  /** Leaves deep in a crown, dim, where one looks in between the cushions. */
  inside(habit, tall, broad, kind, dense, size) { const r = this.roll; for (const [h, out, , R] of habit) { const q = Math.max(out * 0.80, R * 0.5) * broad, n = Math.round(dense * 6.3 * q * R * 0.85); for (let i = 0; i < n; i++) { const a = r() * TAU, u = r() * 2 - 1, w = q * (0.82 + 0.30 * r()) * Math.sqrt(1 - u * u * 0.45), c = this.hue(kind, 0.08); this.dab(Math.cos(a) * w, h * tall + u * R * 0.72 * tall, Math.sin(a) * w, Math.cos(a), 0.25 + 0.5 * u, Math.sin(a), tint(c, '#5c4a78', 0.18), Math.floor(r() * 4), size * (0.8 + 0.5 * r()), 0.95, 0.24 + 0.16 * r(), 0.15); } } }
  /** A tree of the street: trunk, boughs, a crown of many cushions. `size` of its leaves decides how many there are. */
  tree(x, y, z, s, kind = 'green', { size = 0.19, dense = 46, tall = 1, broad = 1, bark = '#8a6152', faint = 0.5, habit = HABIT.plane } = {}) {
    const r = this.roll, k = this.k; k.at(x, y, z, r() * TAU, () => {
      const pads = this.crown(habit, tall, broad), low = habit[0][0] * tall, high = habit.at(-1)[0] * tall + 0.5, mid = (low + high) / 2, lean = [(r() - 0.5) * 0.35, (r() - 0.5) * 0.35], turn = r() * 6, top = low + 0.35; k.use('bark', bark); const trunk = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [lean[0] * t * t + 0.05 * Math.sin(t * 5 + turn), top * t, lean[1] * t * t + 0.05 * Math.cos(t * 4 + turn)]; });
      const near = size < 0.15, n = near ? 30 : 12, m = near ? 18 : 7, wide_ = t => 0.19 - 0.08 * t + 0.13 * Math.exp(-t * 11), at = t => { const q = Math.min(5.999, t * 6), i = Math.floor(q), f = q - i; return [0, 1, 2].map(e => trunk[i][e] + (trunk[i + 1][e] - trunk[i][e]) * f); }, furrow = (a, t) => 0.62 * Math.sin(a * 6 + turn + t * 2.4 + 0.5 * Math.sin(t * 9 + a)) + 0.38 * Math.sin(a * 11 - t * 5 + turn * 2);
      k.loft(Array.from({ length: m + 1 }, (_, i) => { const t = i / m, p = at(t), R = wide_(t); return Array.from({ length: n }, (_, j) => { const a = j / n * TAU, q = R * (1 + (near ? 0.085 : 0.05) * furrow(a, t) + 0.15 * Math.exp(-t * 14) * Math.sin(a * 5 + turn)); return [p[0] + Math.cos(a) * q, p[1], p[2] - Math.sin(a) * q]; }); }), { hue: (i, j) => { const f = furrow(j / n * TAU, i / m), e = Math.sin(i * 1.7 + j * 0.9 + turn) * 0.5 + 0.5; return f > 0 ? tint(bark, '#dba27c', 0.42 * f + 0.10 * e) : tint(bark, '#4a2f4c', -0.62 * f + 0.06 * e); } }); k.loop(trunk, 0.8, false); const knee = trunk[4], fork = trunk[6];
      if (near) k.fine(() => { k.use('bark', '#4b3042'); for (let l = 0; l < 13; l++) { const a0 = (l + 0.35 * Math.sin(l * 5.1)) / 13 * TAU, t0 = 0.03 + 0.42 * ((l * 0.37) % 1), t1 = Math.min(0.97, t0 + 0.22 + 0.34 * ((l * 0.61) % 1)); k.pipe(Array.from({ length: 8 }, (_, i) => { const t = t0 + (t1 - t0) * i / 7, a = a0 + 0.07 * Math.sin(t * 26 + l) + 0.05 * Math.sin(t * 60 + l * 3), p = at(t), q = wide_(t) * (1 + 0.085 * furrow(a, t) + 0.15 * Math.exp(-t * 14) * Math.sin(a * 5 + turn)) * 1.004; return [p[0] + Math.cos(a) * q, p[1], p[2] - Math.sin(a) * q]; }), u => 0.0025 + 0.0065 * Math.sin(u * Math.PI), 4, { w: 0 }); } });
      k.fine(() => { for (let i = 0; i < 5; i++) { const a = turn + i / 5 * TAU; k.pipe([[Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16], [Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32], [Math.cos(a + 0.2) * 0.52, -0.04, Math.sin(a + 0.2) * 0.52]], t => 0.085 - 0.06 * t, 5, { w: 0 }); }
        pads.filter(p => p[4] < 3).forEach(([bx, by, bz, R], i) => { const f = i % 3 ? fork : knee, e = [bx * 0.90, by - 0.12, bz * 0.90], m = [f[0] + (e[0] - f[0]) * 0.40, f[1] + (e[1] - f[1]) * 0.60 - 0.06, f[2] + (e[2] - f[2]) * 0.40]; k.pipe([f, m, e], t => 0.080 - 0.055 * t, 5, { w: 0, caps: '' }); const a = r() * TAU; k.pipe([m, [e[0] + Math.cos(a) * R * 0.6, e[1] + R * 0.2, e[2] + Math.sin(a) * R * 0.6]], t => 0.032 - 0.02 * t, 4, { w: 0, caps: '' }); });
        const c = LEAVES[kind], dark = tint(c[2], kind === 'gold' || kind === 'rust' ? '#8a5a48' : kind === 'rose' ? '#8a4a72' : '#3f6468', 0.45); k.use('plain', dark); k.shade = 190; k.warm = kind === 'gold' || kind === 'rust' ? 74 : 52; for (const [bx, by, bz, R] of pads) k.ball(bx, by - 0.12 * R, bz, R * 0.66, near ? 7 : 6, near ? 4 : 3, 0.55, null); for (const [h, out, , R] of habit) { const q = Math.max(out * 0.66, R * 0.42) * broad; k.ball(0, h * tall - 0.05, 0, q, near ? 9 : 7, near ? 4 : 3, Math.min(1, 0.40 * tall / q), null); } k.shade = 255; k.warm = 0; });
      this.inside(habit, tall, broad, kind, dense * s * s, size / s);
      const on = k.wired, few = pads.filter((_, i) => i % 2 === 0); k.wired = false; k.spare(() => { for (const [bx, by, bz, R] of few) k.ball(bx, by, bz, R * 0.60, 5, 3, 0.6, null); }); k.wired = on; if (on) k.aside(() => { for (const [bx, by, bz, R] of few) { k.loop(Array.from({ length: 8 }, (_, i) => [bx + Math.cos(i / 8 * TAU) * R, by, bz + Math.sin(i / 8 * TAU) * R]), faint); const a = R * 40; for (const q of [0, 1.57]) k.loop([-1, -0.6, 0, 0.6, 1].map(t => [bx + Math.cos(a + q) * t * R, by + Math.sqrt(1 - t * t) * R * 0.66, bz + Math.sin(a + q) * t * R]), faint, false); } });
      this.pads(pads, kind, { dense: dense * s * s, size: size / s, low, high });
    }, s); return this;
  }
  /** A weeping willow. */
  willow(x, y, z, s, { size = 0.15, kind = 'lime' } = {}) {
    const r = this.roll, k = this.k; k.at(x, y, z, r() * TAU, () => {
      k.use('bark', '#8f7260'); k.pipe([[0, 0, 0], [0.06, 0.9, 0.02], [0.20, 1.8, 0.05], [0.28, 2.7, 0.0], [0.26, 3.3, 0]], t => 0.24 - 0.10 * t + 0.14 * Math.exp(-t * 10), 10, { w: 0.8, caps: '' }); const top = [0.26, 3.2, 0], pads = this.crown([[4.0, 1.25, 7, 0.72], [4.6, 0.80, 5, 0.72], [5.1, 0.2, 2, 0.70]], 1, 1); k.fine(() => { for (const p of pads.slice(0, 9)) k.pipe([top, [(top[0] + p[0]) * 0.5, 4.0, p[2] * 0.5], [p[0], p[1], p[2]]], t => 0.10 - 0.07 * t, 5, { w: 0 }); k.use('plain', '#6f8a5c'); k.shade = 130; for (const p of pads) k.ball(p[0], p[1] - 0.05, p[2], p[3] * 0.7, 7, 4, 0.6, null); k.shade = 255; });
      const on = k.wired; k.wired = false; k.spare(() => { for (const p of pads) k.ball(p[0], p[1], p[2], p[3] * 0.6, 5, 3, 0.6, null); }); k.wired = on; this.pads(pads, kind, { dense: 52, size, low: 3.8, high: 5.6 });
      k.aside(() => { for (let i = 0; i < 132; i++) { const a = i / 132 * TAU * 3 + r() * 0.1, R = 1.30 + 0.85 * r(), y0 = 3.95 + 0.55 * r(), l = 1.4 + 1.9 * r(), n = Math.round(l / 0.115), c = this.hue(kind, 0.1), out = 0.25 + 0.3 * r(); if (i % 6 === 0) k.loop([0, 0.35, 0.7, 1].map(t => [Math.cos(a) * (R + out * Math.sin(t * 1.6)), y0 - l * t, Math.sin(a) * (R + out * Math.sin(t * 1.6))]), 0.45, false); for (let j = 0; j < n; j++) { const t = (j + r() * 0.6) / n, e = R + out * Math.sin(t * 1.6) + (r() - 0.5) * 0.07, w = (j % 2 ? 0.55 : -0.55); this.dab(Math.cos(a) * e, y0 - l * t, Math.sin(a) * e, Math.cos(a) * 0.35 - Math.sin(a) * w, -0.85, Math.sin(a) * 0.35 + Math.cos(a) * w, tint(c, this.hue(kind, 0.08), 0.4), DAB.leaf, (0.105 + 0.045 * r()) * (1 - 0.35 * t), 0.42, 0.62 + 0.3 * r(), 0.55 + 0.4 * t); } } });
    }, s); return this;
  }
  /** A fir. */
  fir(x, y, z, s, { size = 0.17 } = {}) {
    const r = this.roll, k = this.k; k.at(x, y, z, r() * TAU, () => { k.use('bark', '#7a5648'); k.post(0, 0, 0, 0.17, 0.05, 6.4, 8, '', [1, 4, 0.6]); const n = 9; for (let j = 0; j < n; j++) { const t = j / (n - 1), h = 1.1 + t * 5.2, R = 1.55 * (1 - t) ** 0.85 + 0.16, m = Math.max(5, Math.round(R * 8)), on = k.wired; k.fine(() => { k.use('plain', '#3f6457'); k.shade = 165; k.lathe(0, h - 0.34, 0, [[R * 0.66, 0], [R * 0.26, 0.42], [0.05, 0.72]], 9, { caps: 'a', lines: null }); k.shade = 255; }); if (j % 2 === 0) { k.wired = false; k.use('plain', '#35594f'); k.lathe(0, h - 0.30, 0, [[R * 0.7, 0], [0.05, 0.75]], 6, { lines: null }); k.wired = on; k.aside(() => { const p = Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * TAU) * R, h - 0.3, Math.sin(i / 10 * TAU) * R]); k.loop(p, 0.5); for (let i = 0; i < 10; i += 2) k.edge(p[i], [0, h + 0.5, 0], 0.4); }); }
        for (let i = 0; i < m; i++) { const a = (i + r() * 0.7) / m * TAU + j, e = 0.85 + 0.3 * r(); const M = Math.max(3, Math.round(R * 7)); for (let q = 0; q < M; q++) { const f = (q + 0.6) / M * R * e, spread = 0.10 + 0.15 * (1 - q / M); for (const w of [-1, 0, 1]) { const side = w * (0.55 + 0.35 * r()), dx = Math.cos(a) - Math.sin(a) * side, dz = Math.sin(a) + Math.cos(a) * side; this.dab(Math.cos(a) * f - Math.sin(a) * w * spread * (0.4 + f), h - 0.36 * f + 0.03 - Math.abs(w) * 0.04 + 0.05 * r(), Math.sin(a) * f + Math.cos(a) * w * spread * (0.4 + f), dx, w ? -0.10 : 0.30, dz, this.hue('deep', 0.10), DAB.grass, size * (0.62 + 0.35 * r()), 0.95, clamp(0.38 + 0.62 * f / R), 0.10); } } } } }, s); return this;
  }
  /** A low round bush. */
  bush(x, y, z, r, kind = 'deep', { petals = null, size = 0.10, dense = 130 } = {}) {
    const q = this.roll, balls = [[x, y + r * 0.55, z, r * 0.78]]; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + q() * 1.2; balls.push([x + Math.cos(a) * r * 0.5, y + r * (0.36 + 0.24 * q()), z + Math.sin(a) * r * 0.5, r * (0.44 + 0.14 * q())]); } const k = this.k; k.fine(() => { k.use('plain', tint(LEAVES[kind][2], '#2c4a4c', 0.45)); k.shade = 110; for (const b of balls) k.ball(b[0], b[1], b[2], b[3] * 0.74, 6, 3, 0.9, null); k.shade = 255; });
    this.cloud(balls, kind, { dense, size, low: y, high: y + r * 1.4, loose: 0.15 }); if (petals) for (let i = 0; i < 46 * r * r + 6; i++) { const a = q() * TAU, u = q() * 0.95, h = Math.sqrt(1 - u * u); this.dab(x + Math.cos(a) * h * r * 1.02, y + r * 0.5 + u * r * 0.86, z + Math.sin(a) * h * r * 1.02, Math.cos(a) * h, u, Math.sin(a) * h, this.hue(petals, 0.08), q() < 0.6 ? DAB.blossom : DAB.spot, 0.05 + 0.04 * q(), 1, 1, 0.1); } return this;
  }
  /** A clipped hedge along x, standing on y. */
  hedge(x, y, z, w, h, d, kind = 'deep', { size = 0.075, dense = 150 } = {}) {
    const q = this.roll, k = this.k; k.use('plain', tint(LEAVES[kind][2], '#2c4a4c', 0.35)); k.shade = 150; k.slab(x, y, z, w - 0.08, h - 0.05, d - 0.08, 0.06, 'b', 0.5); k.shade = 255;
    const area = [[w * d, 0], [w * h, 1], [w * h, 2], [d * h, 3], [d * h, 4]]; for (const [a, side] of area) for (let i = 0; i < a * dense; i++) { const u = q() - 0.5, v = q(), f = this.hue(kind, 0.1), s = size * (0.7 + 0.6 * q()), t = Math.floor(q() * 4); if (side === 0) this.dab(x + u * w, y + h, z + (v - 0.5) * d, u * 0.4, 1, (v - 0.5) * 0.5, f, t, s, 0.95, 0.95); else if (side < 3) this.dab(x + u * w, y + v * h, z + (side === 1 ? 0.5 : -0.5) * d, u * 0.3, 0.35, side === 1 ? 1 : -1, f, t, s, 0.95, 0.40 + 0.5 * v); else this.dab(x + (side === 3 ? 0.5 : -0.5) * w, y + v * h, z + u * d, side === 3 ? 1 : -1, 0.35, u * 0.3, f, t, s, 0.95, 0.40 + 0.5 * v); } return this;
  }
  /** Leaves and blossoms over a strip from (x0, z0) to (x1, z1), as wide as `wide`: flower beds, boxes and pots. */
  bed(x0, z0, x1, z1, y, wide, petals = 'mixed', { h = 0.25, leaves = 70, blooms = 46, size = 0.075, kind = 'green', hang = 0 } = {}) {
    const q = this.roll, l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / (l || 1), nz = (x1 - x0) / (l || 1), A = Math.max(l, wide) * wide; const place = () => { const t = q(), v = (q() - 0.5) * wide; return [x0 + (x1 - x0) * t + nx * v, z0 + (z1 - z0) * t + nz * v, v / wide * 2]; };
    for (let i = 0; i < A * leaves; i++) { const [x, z, v] = place(), t = q(); this.dab(x, y + h * t * 0.85, z, nx * v * 0.8 + (q() - 0.5) * 0.7, 0.8, nz * v * 0.8 + (q() - 0.5) * 0.7, this.hue(kind, 0.1), Math.floor(q() * 4), size * (0.8 + 0.5 * q()), 0.85, 0.45 + 0.5 * t, 0.25); }
    for (let i = 0; i < A * blooms; i++) { const [x, z, v] = place(); this.dab(x, y + h * (0.65 + 0.55 * q()), z, nx * v * 0.5 + (q() - 0.5) * 0.8, 0.9, nz * v * 0.5 + (q() - 0.5) * 0.8, this.hue(petals, 0.07), q() < 0.65 ? DAB.blossom : DAB.spot, size * (0.55 + 0.4 * q()), 1, 1, 0.25); }
    for (let i = 0; i < l * hang * 14; i++) { const t = q(), d = q() * hang; this.dab(x0 + (x1 - x0) * t - nx * wide * 0.52, y - d * 0.55 + 0.05, z0 + (z1 - z0) * t - nz * wide * 0.52, -nx, 0.2 - d, -nz, q() < 0.3 ? this.hue(petals, 0.07) : this.hue(kind, 0.1), q() < 0.3 ? DAB.spot : Math.floor(q() * 4), size * (0.7 + 0.4 * q()), 0.8, 0.9 - 0.3 * d, 0.4); } return this;
  }
  /** Creepers on a wall (x along it, y up, +z away from it): `way` a list of [x, y] where the stem runs, `wide` how far the leaves reach. `beside`: the x of every point where it runs instead, past a door, with as many leaves as before; `edge`: where the wall ends. */
  creeper(way, wide = 0.55, { kind = 'deep', dense = 60, size = 0.085, z = 0.05, petals = null, beside = null, edge = 99 } = {}) {
    const q = this.roll, k = this.k, from = this.n, X = i => beside?.[i] ?? way[i][0], on = x => (Math.abs(x) > edge ? Math.sign(x) * (edge - (Math.abs(x) - edge) * 0.6) : x); k.fine(() => { k.use('bark', '#6d5248'); k.pipe(way.map((p, i) => [X(i), p[1], z]), t => 0.035 - 0.02 * t, 4, { w: 0 }); });
    for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), W = wide * (0.6 + 0.8 * q()); for (let j = 0; j < l * W * 2 * dense; j++) { const t = q(), g = (q() + q() + q() - 1.5) / 1.5, x = on(X(i - 1) + (X(i) - X(i - 1)) * t + g * W * 1.1), y = a[1] + (b[1] - a[1]) * t + (q() - 0.5) * W; this.dab(x, y, z + 0.05 + 0.10 * q(), (q() - 0.5) * 0.9, 0.25 - 0.8 * q(), 0.8, petals && q() < 0.16 ? this.hue(petals, 0.07) : this.hue(kind, 0.12), petals && q() < 0.16 ? DAB.spot : Math.floor(q() * 4), size * (0.7 + 0.7 * q()), 0.95, 0.72 + 0.28 * q(), 0.12); } } this.vines.push([from, this.n]); return this;
  }
  /** They are cut back wherever somebody goes in and out: a leaf before a door would hang in the air as soon as it opens. `holes`: see note() in kit.js. */
  trim(holes) {
    const doors = holes.filter(h => h.kind === 'door' || h.way); for (const [from, to] of this.vines) for (let i = from; i < to; i++) for (const d of doors) {
      const [c, n, X, Y, Z] = d.m, dx = this.f[i * 7] - X, dz = this.f[i * 7 + 2] - Z, x = dx * c - dz * n - d.x, y = this.f[i * 7 + 1] - Y - d.s, z = dx * n + dz * c; if (z < -0.3 || z > 0.5 || Math.abs(x) > d.w / 2 || y > d.h + (d.rise ?? 0) * 0.7 || y < -0.1) continue; this.u[i * 28 + 20] = 0; break;
    } return this;
  }
  /** Tufts of grass on a lawn. */
  grass(n, place, y, { size = 0.10, kind = 'lime' } = {}) { const q = this.roll; for (let i = 0; i < n; i++) { const p = place(q); if (p) this.dab(p[0], y + size * 0.55, p[1], (q() - 0.5) * 0.4, 1, (q() - 0.5) * 0.4, this.hue(kind, 0.12), DAB.grass, size * (0.7 + 0.7 * q()), 1, 0.8, 0.4); } return this; }
  /** Fallen leaves lying about. */
  litter(n, place, y, { kind = 'gold', size = 0.06 } = {}) { const q = this.roll; for (let i = 0; i < n; i++) { const p = place(q); if (p) this.dab(p[0], y + 0.012 + 0.01 * q(), p[1], (q() - 0.5) * 0.25, 1, (q() - 0.5) * 0.25, this.hue(q() < 0.8 ? kind : 'rust', 0.12), DAB.leaf, size * (0.7 + 0.7 * q()), 0.9, 0.9, 0, true); } return this; }
  /** Mixed thoroughly, so that any first part of them is a thinner picture of the whole. */
  data() {
    const w = new Uint32Array(this.buf, 0, this.n * 7), t = new Uint32Array(7), r = this.roll; for (let i = this.n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); if (i === j) continue; for (let q = 0; q < 7; q++) { t[q] = w[i * 7 + q]; w[i * 7 + q] = w[j * 7 + q]; w[j * 7 + q] = t[q]; } }
    return { data: new Uint8Array(this.buf.slice(0, this.n * 28)), n: this.n, tails: this.tails.map(t => ({ data: new Uint8Array(t.buf.slice(0, t.n * 28)), n: t.n, of: t.of, at: t.at })) };
  }
}
