// Small modelling kit: collects triangles for the finished picture and, alongside them, the edges for its wireframe and the few large
// faces that are enough as blank paper behind those edges.

export const MAT = { matte: 0, window: 1, paint: 2, leaf: 3, lamp: 4, signal: 5, front: 6, rear: 7, screen: 8, road: 9, mark: 10, glass: 11, sign: 12, skin: 13, water: 14, shop: 15 };
/** What a surface is made of: how it answers to light, which sample of brushwork covers it, how much it shines. */
export const STUFF = {
  plaster: [0, 0, 0], brick: [0, 1, 0], stone: [0, 2, 8], tiles: [0, 3, 14], slate: [0, 4, 30], wood: [0, 5, 14], paving: [0, 6, 10], setts: [0, 7, 14], road: [9, 8, 40], lawn: [0, 9, 0], gravel: [0, 10, 0], plain: [0, 11, 10], cloth: [0, 12, 0], concrete: [0, 13, 0], earth: [0, 14, 0], bark: [0, 15, 0],
  metal: [2, 11, 120], enamel: [2, 11, 70], brass: [2, 11, 170], mark: [10, 11, 20], window: [1, 11, 255], shop: [15, 11, 255], lamp: [4, 11, 0], signal: [5, 11, 0], glass: [11, 11, 255], sign: [12, 11, 30], water: [14, 11, 255], print: [3, 11, 0],
};
export const dice = seed => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
export const rgb = h => (typeof h === 'string' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h);
/** One colour on the way to another. */
export const tint = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (b[i] - v) * t)))); };
const grow = (a, n) => { if (n <= a.length) return a; const b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; }, TAU = Math.PI * 2, left = p => (p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? [...p].reverse() : p);      // corners in counter-clockwise order

export class Kit {
  constructor(room = 1) {
    this.most = 1e4 * room; this.pos = new Float32Array(3e4 * room); this.dir = new Int8Array(4e4 * room); this.col = new Uint8Array(4e4 * room); this.uv = new Int16Array(2e4 * room); this.look = new Uint8Array(4e4 * room); this.idx = new Uint32Array(6e4 * room); this.big = new Uint32Array(2e4); this.lin = new Float32Array(3e4); this.soft = new Float32Array(7e3); this.q = 0; this.apart = false; this.beam = null;
    this.n = 0; this.t = 0; this.b = 0; this.l = 0; this.m = [1, 0, 0, 0, 0, 1]; this.stack = []; this.c = [200, 200, 200]; this.mat = 0; this.seed = 0; this.sw = 11; this.shine = 0; this.shade = 255; this.warm = 0; this.pane = false; this.thin = new Uint32Array(6e3); this.p = 0; this.lay = 0; this.last = []; this.front = 0; this.grain = 2; this.wired = true; this.core = true; this.both = false; this.ghost = false; this.faint = 1; this.U = 0; this.V = 0;
  }
  /** Colour, material and a free byte (window number, signal number…) for whatever comes next. `warm`: how much light from inside a shop falls on it (0–255); on cars it says that the colour is the car's own. `pane`: glass one can see through, kept apart. */
  paint(hex, mat = 0, seed = 0) { this.c = rgb(hex); this.mat = mat; this.seed = seed; this.sw = 11; this.shine = mat === 2 ? 70 : 0; if (mat === 2) this.warm = 255; else if (this.warm === 255) this.warm = 0; return this; }
  /** The same with something from STUFF. `lay` 1 turns its grain by a quarter. */
  use(stuff, hex, seed = 0, lay = 0) { const s = STUFF[stuff]; this.c = rgb(hex); this.mat = s[0]; this.sw = s[1]; this.shine = s[2]; this.seed = seed; this.lay = lay; return this; }
  /** Small things: seen in the picture, but without edges in the wireframe and without a part in its paper. `w` keeps their edges, that much fainter. */
  fine(f, w = 0) { const k = [this.wired, this.core, this.faint]; this.wired = k[0] && w > 0; this.core = false; this.faint = k[2] * (w || 1); f(this); [this.wired, this.core, this.faint] = k; return this; }
  /** Run `f` in a frame moved to (x, y, z), turned by `yaw`, scaled by `s`. */
  at(x, y, z, yaw, f, s = 1) {
    const [c, n, X, Y, Z, S] = this.m, a = Math.cos(yaw), b = Math.sin(yaw); this.stack.push(this.m);
    this.m = [c * a - n * b, c * b + n * a, X + (x * c + z * n) * S, Y + y * S, Z + (-x * n + z * c) * S, S * s]; f(this); this.m = this.stack.pop(); return this;
  }
  /** Thin things that are looked at from both sides: cloth, shades, the walls of a hollow. All else is only there from its outside. */
  two(f) { const was = this.both; this.both = true; f(this); this.both = was; return this; }
  /** Only there once the model has become blank paper. */
  spare(f) { const was = this.ghost; this.ghost = true; f(this); this.ghost = was; return this; }
  /** Put off until everything else is there: what comes then can be left out when the model is drawn. */
  later(f) { this.last.push([this.m, f]); return this; }
  finish() { this.front = this.t; for (const [m, f] of this.last) { const was = this.m; this.m = m; f(this); this.m = was; } this.last = []; return this; }
  spot(x, y, z) { const [c, n, X, Y, Z, S] = this.m; return [X + (x * c + z * n) * S, Y + y * S, Z + (-x * n + z * c) * S]; }
  /** Which way (x, y, z) points in the end. */
  way(x, y, z) { const [c, n] = this.m; return [x * c + z * n, y, -x * n + z * c]; }
  /** A point. Without `u`, `w` (metres on the surface) its place on the surface follows from where it lies and which way it looks. */
  v(x, y, z, nx, ny, nz, u, w) {
    const i = this.n++, [c, n, X, Y, Z, S] = this.m; if (this.n > this.most) { const m = this.most * 2; this.pos = grow(this.pos, m * 3); this.dir = grow(this.dir, m * 4); this.col = grow(this.col, m * 4); this.uv = grow(this.uv, m * 2); this.look = grow(this.look, m * 4); this.most = m; }
    const px = X + (x * c + z * n) * S, py = Y + y * S, pz = Z + (-x * n + z * c) * S, Nx = nx * c + nz * n, Nz = -nx * n + nz * c; this.pos[i * 3] = px; this.pos[i * 3 + 1] = py; this.pos[i * 3 + 2] = pz;
    this.dir[i * 4] = Nx * 127; this.dir[i * 4 + 1] = ny * 127; this.dir[i * 4 + 2] = Nz * 127; this.dir[i * 4 + 3] = this.mat;
    this.col[i * 4] = this.c[0]; this.col[i * 4 + 1] = this.c[1]; this.col[i * 4 + 2] = this.c[2]; this.col[i * 4 + 3] = this.seed; this.look[i * 4] = this.sw; this.look[i * 4 + 1] = this.shine; this.look[i * 4 + 2] = this.shade; this.look[i * 4 + 3] = this.beam ? this.beam(px, py, pz) : this.warm;
    if (u === undefined) { const h = Math.hypot(Nx, Nz); if (h < 0.05) { u = px; w = -pz; } else { const a = Nz / h, b = -Nx / h; u = px * a + pz * b; w = py * h - (px * Nx + pz * Nz) / h * ny; } if (this.lay) { const q = u; u = w; w = q; } } else { u += this.U; w += this.V; }
    this.uv[i * 2] = Math.round(u * 200); this.uv[i * 2 + 1] = Math.round(w * 200); return i;
  }
  tri(a, b, c) { if (this.pane) { this.thin = grow(this.thin, this.p + 3); this.thin[this.p++] = a; this.thin[this.p++] = b; this.thin[this.p++] = c; return; } if (!this.ghost) { if (this.t + 6 > this.idx.length) this.idx = grow(this.idx, this.t + 6); this.idx[this.t++] = a; this.idx[this.t++] = b; this.idx[this.t++] = c; if (this.both) { this.idx[this.t++] = b; this.idx[this.t++] = a; this.idx[this.t++] = c; } } if (this.core || this.ghost) { if (this.b + 3 > this.big.length) this.big = grow(this.big, this.b + 3); this.big[this.b++] = a; this.big[this.b++] = b; this.big[this.b++] = c; } }
  edge(a, b, w = 1) { if (!this.wired || !w) return; const p = this.spot(...a), q = this.spot(...b); if (this.apart) { this.soft = grow(this.soft, this.q + 7); this.soft.set([...p, ...q, w * this.faint], this.q); this.q += 7; return; } this.lin = grow(this.lin, this.l + 7); this.lin.set([...p, ...q, w * this.faint], this.l); this.l += 7; }
  /** Edges that belong to the wireframe only, never to the finished picture. */
  aside(f) { const was = this.apart; this.apart = true; f(this); this.apart = was; return this; }
  loop(p, w = 1, closed = true) { for (let i = closed ? 0 : 1; i < p.length; i++) this.edge(p[(i + p.length - 1) % p.length], p[i], w); }
  /** A flat four-cornered patch a→b→c→d (counter-clockwise seen from outside), cut finely enough to carry baked light. `uv` [u0, v0, u1, v1] pins its own places on the surface. */
  face(a, b, c, d, grain = this.grain, uv = null) {
    const L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), S = this.m[5], nu = Math.min(200, Math.max(1, Math.ceil(Math.max(L(a, b), L(d, c)) * S / grain - 1e-6))), nv = Math.min(200, Math.max(1, Math.ceil(Math.max(L(a, d), L(b, c)) * S / grain - 1e-6)));
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1, base = this.n; nx /= l; ny /= l; nz /= l;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, e = (1 - s) * (1 - t), f = s * (1 - t), g = s * t, h = (1 - s) * t; this.v(a[0] * e + b[0] * f + c[0] * g + d[0] * h, a[1] * e + b[1] * f + c[1] * g + d[1] * h, a[2] * e + b[2] * f + c[2] * g + d[2] * h, nx, ny, nz, uv ? uv[0] + (uv[2] - uv[0]) * s : undefined, uv ? uv[1] + (uv[3] - uv[1]) * t : undefined); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i; this.tri(q, q + 1, q + nu + 2); this.tri(q, q + nu + 2, q + nu + 1); }
    return this;
  }
  /** A patch that is only there when the model has become blank paper: it stands for many small ones. */
  blank(a, b, c, d) { const u = [0, 1, 2].map(i => c[i] - a[i]), w = [0, 1, 2].map(i => d[i] - b[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, q = [a, b, c, d].map(p => this.v(...p, n[0] / l, n[1] / l, n[2] / l)); this.big = grow(this.big, this.b + 6); for (const i of [0, 1, 2, 0, 2, 3]) this.big[this.b++] = q[i]; return this; }
  /** Three corners. */
  corner(a, b, c) { const u = [0, 1, 2].map(i => b[i] - a[i]), w = [0, 1, 2].map(i => c[i] - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, q = [a, b, c].map(p => this.v(...p, n[0] / l, n[1] / l, n[2] / l)); this.tri(q[0], q[1], q[2]); return this; }
  /** Box standing on y, centred on x and z. `skip` leaves out faces: any of t b n s e w. */
  box(x, y, z, w, h, d, skip = 'b', edges = 1) {
    const X = x - w / 2, Q = x + w / 2, Y = y, T = y + h, Z = z - d / 2, R = z + d / 2, has = k => !skip.includes(k);
    if (has('t')) this.face([X, T, R], [Q, T, R], [Q, T, Z], [X, T, Z]); if (has('b')) this.face([X, Y, Z], [Q, Y, Z], [Q, Y, R], [X, Y, R]);
    if (has('s')) this.face([X, Y, R], [Q, Y, R], [Q, T, R], [X, T, R]); if (has('n')) this.face([Q, Y, Z], [X, Y, Z], [X, T, Z], [Q, T, Z]);
    if (has('e')) this.face([Q, Y, R], [Q, Y, Z], [Q, T, Z], [Q, T, R]); if (has('w')) this.face([X, Y, Z], [X, Y, R], [X, T, R], [X, T, Z]);
    if (edges && this.wired) { this.loop([[X, T, R], [Q, T, R], [Q, T, Z], [X, T, Z]], edges); this.loop([[X, Y, R], [Q, Y, R], [Q, Y, Z], [X, Y, Z]], edges); for (const p of [[X, R], [Q, R], [Q, Z], [X, Z]]) this.edge([p[0], Y, p[1]], [p[0], T, p[1]], edges); }
    return this;
  }
  /** The same with its upper and upright edges taken off by `r`: they catch the light. */
  slab(x, y, z, w, h, d, r = 0.03, skip = 'b', edges = 1) {
    r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); const X = x - w / 2, Q = x + w / 2, Y = y, T = y + h, Z = z - d / 2, R = z + d / 2, U = T - r, has = k => !skip.includes(k), f = (a, b, c, e) => this.face(a, b, c, e);
    if (has('t')) { f([X + r, T, R - r], [Q - r, T, R - r], [Q - r, T, Z + r], [X + r, T, Z + r]); if (has('s')) f([X + r, U, R], [Q - r, U, R], [Q - r, T, R - r], [X + r, T, R - r]); if (has('n')) f([Q - r, U, Z], [X + r, U, Z], [X + r, T, Z + r], [Q - r, T, Z + r]); if (has('e')) f([Q, U, R - r], [Q, U, Z + r], [Q - r, T, Z + r], [Q - r, T, R - r]); if (has('w')) f([X, U, Z + r], [X, U, R - r], [X + r, T, R - r], [X + r, T, Z + r]); }
    if (has('b')) this.face([X, Y, Z], [Q, Y, Z], [Q, Y, R], [X, Y, R]); const top = has('t') ? U : T;
    if (has('s')) f([X + r, Y, R], [Q - r, Y, R], [Q - r, top, R], [X + r, top, R]); if (has('n')) f([Q - r, Y, Z], [X + r, Y, Z], [X + r, top, Z], [Q - r, top, Z]); if (has('e')) f([Q, Y, R - r], [Q, Y, Z + r], [Q, top, Z + r], [Q, top, R - r]); if (has('w')) f([X, Y, Z + r], [X, Y, R - r], [X, top, R - r], [X, top, Z + r]);
    if (has('s') && has('w')) f([X, Y, R - r], [X + r, Y, R], [X + r, top, R], [X, top, R - r]); if (has('s') && has('e')) f([Q - r, Y, R], [Q, Y, R - r], [Q, top, R - r], [Q - r, top, R]); if (has('n') && has('e')) f([Q, Y, Z + r], [Q - r, Y, Z], [Q - r, top, Z], [Q, top, Z + r]); if (has('n') && has('w')) f([X + r, Y, Z], [X, Y, Z + r], [X, top, Z + r], [X + r, top, Z]);
    if (edges && this.wired) { this.loop([[X, T, R], [Q, T, R], [Q, T, Z], [X, T, Z]], edges); this.loop([[X, Y, R], [Q, Y, R], [Q, Y, Z], [X, Y, Z]], edges); for (const p of [[X, R], [Q, R], [Q, Z], [X, Z]]) this.edge([p[0], Y, p[1]], [p[0], T, p[1]], edges); }
    return this;
  }
  /** Stack of rings, each a closed list of [x, y, z], skinned with smooth normals. `skin(i, j)` may repaint a cell. */
  loft(rings, { skin, caps = '', lines, hard = false, hue } = {}) {
    const R = rings.length, S = rings[0].length, sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], at = (i, j) => rings[Math.min(R - 1, Math.max(0, i))][(j + S) % S], len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const normal = (i, j) => { const a = sub(at(i + 1, j), at(i - 1, j)), b = sub(at(i, j + 1), at(i, j - 1)), n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
    const N = hard ? null : rings.map((r, i) => r.map((_, j) => normal(i, j))), keep = [this.c, this.mat, this.seed, this.sw, this.shine, this.warm], m = Math.round(R / 2), round = [0]; for (let j = 0; j < S; j++) round.push(round[j] + len(at(m, j), at(m, j + 1))); const along = [0]; for (let i = 1; i < R; i++) along.push(along[i - 1] + len(at(i, 0), at(i - 1, 0)));
    const lay = (i, j) => (this.lay ? [along[i], round[j]] : [round[j], along[i]]), wide = rings.map(r => len(r[0], r[S >> 1])), tip = wide.map((d, i) => d < 0.01 * Math.max(wide[i - 1] ?? 0, wide[i + 1] ?? 0));
    if (!skin && !hard) { const base = this.n; for (let i = 0; i < R; i++) for (let j = 0; j <= S; j++) { if (hue) this.c = hue(i, j % S); this.v(...rings[i][j % S], ...N[i][j % S], ...lay(i, j)); } for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { const q = base + i * (S + 1) + j; if (!tip[i]) this.tri(q, q + 1, q + S + 2); if (!tip[i + 1]) this.tri(q, q + S + 2, q + S + 1); } }
    else for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { if (skin) { [this.c, this.mat, this.seed, this.sw, this.shine, this.warm] = keep; if (skin(i, j, this) === false) continue; } const k = (j + 1) % S; if (hard) { this.face(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]); continue; } const q = [[i, j, j], [i, k, j + 1], [i + 1, k, j + 1], [i + 1, j, j]].map(([a, b, e]) => this.v(...rings[a][b], ...N[a][b], ...lay(a, e))); this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); }
    [this.c, this.mat, this.seed, this.sw, this.shine, this.warm] = keep;
    for (const [flag, i, s] of [['a', 0, -1], ['z', R - 1, 1]]) if (caps.includes(flag)) { const r = rings[i], c = [0, 1, 2].map(k => r.reduce((v, p) => v + p[k], 0) / S), o = sub(c, rings[i - s] ? rings[i - s].reduce((v, p) => v.map((x, k) => x + p[k] / S), [0, 0, 0]) : c), l = Math.hypot(...o) || 1, n = o.map(v => v / l), m = this.v(...c, ...n), e = r.map(p => this.v(...p, ...n)); for (let j = 0; j < S; j++) s > 0 ? this.tri(m, e[j], e[(j + 1) % S]) : this.tri(m, e[(j + 1) % S], e[j]); }
    if (lines && this.wired) { const [ri, si, w = 0.8] = lines; for (let i = 0; i < R; i += ri) this.loop(rings[Math.min(i, R - 1)], w); if ((R - 1) % ri) this.loop(rings[R - 1], w); for (let j = 0; j < S; j += si) for (let i = 1; i < R; i++) this.edge(rings[i - 1][j], rings[i][j], w); }
    return this;
  }
  /** Upright cylinder or cone. */
  post(x, y, z, r0, r1, h, n = 10, caps = 'z', lines = [1, Math.ceil(n / 4), 0.8]) { const ring = (r, Y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [x + Math.cos(a) * r, Y, z - Math.sin(a) * r]; }); return this.loft([ring(r0, y), ring(r1, y + h)], { caps, lines }); }
  /** Something turned on a lathe: `p` is a list of [radius, height]. A radius given twice at one height, or a third entry 1, makes a sharp edge. */
  lathe(x, y, z, p, n = 12, { caps = '', lines = [2, Math.ceil(n / 4), 0.7], skin } = {}) {
    const ring = ([r, h]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r]; }); let run = [p[0]]; const runs = []; for (let i = 1; i < p.length; i++) { run.push(p[i]); if (p[i][2] && i < p.length - 1) { runs.push(run); run = [p[i]]; } } runs.push(run); const on = this.wired;
    runs.forEach((q, i) => this.loft(q.map(ring), { caps: (i === 0 && caps.includes('a') ? 'a' : '') + (i === runs.length - 1 && caps.includes('z') ? 'z' : ''), lines: on ? lines : null, skin })); return this;
  }
  /** Rod between two points. */
  rod(a, b, r, n = 6, w = 0.8, r1 = r) {
    const d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d) || 1, u = d.map(v => v / l), s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let p = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; const k = Math.hypot(...p); p = p.map(v => v / k); const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
    const ring = (c, r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [0, 1, 2].map(m => c[m] + (p[m] * Math.cos(t) + q[m] * Math.sin(t)) * r); }); this.loft([ring(a, r), ring(b, r1)], { caps: 'az' }); this.edge(a, b, w); return this;
  }
  /** A round bar bent along points. `r` may be a function of the way along it (0…1). */
  pipe(p, r, n = 6, { w = 0.8, caps = 'az', closed = false } = {}) {
    const m = p.length, thick = typeof r === 'function' ? r : () => r; let side = null; const rings = [];
    for (let i = 0; i < m; i++) { const a = p[closed ? (i + m - 1) % m : Math.max(0, i - 1)], b = p[closed ? (i + 1) % m : Math.min(m - 1, i + 1)], d = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...d) || 1, u = d.map(v => v / l); if (!side) { const s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; side = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; } const e = side[0] * u[0] + side[1] * u[1] + side[2] * u[2]; side = side.map((v, k) => v - u[k] * e); const L = Math.hypot(...side) || 1; side = side.map(v => v / L); const q = [u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]], R = thick(m > 1 ? i / (m - 1) : 0); rings.push(Array.from({ length: n }, (_, j) => { const t = (j / n) * TAU; return [0, 1, 2].map(k => p[i][k] + (side[k] * Math.cos(t) + q[k] * Math.sin(t)) * R); })); }
    if (closed) rings.push(rings[0]); this.loft(rings, { caps: closed ? '' : caps }); if (w) this.loop(p, w, closed); return this;
  }
  /** A profile [[out, up], …] drawn along a path [[x, z], …] on level ground: cornices, sills, kerbs. The outside lies to the right of the way. `closed` for a ring. */
  trim(path, profile, y = 0, { closed = false, w = 0.6, ends = false } = {}) {
    const m = path.length, mitre = path.map((p, i) => { const a = closed ? path[(i + m - 1) % m] : path[Math.max(0, i - 1)], b = closed ? path[(i + 1) % m] : path[Math.min(m - 1, i + 1)], n = (p, q) => { const d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; }, e = a === p ? n(p, b) : n(a, p), f = b === p ? e : n(p, b), s = [e[0] + f[0], e[1] + f[1]], l2 = s[0] * s[0] + s[1] * s[1] || 1; return [s[0] * 2 / l2, s[1] * 2 / l2]; });
    const at = (i, [o, u]) => [path[i][0] + mitre[i][0] * o, y + u, path[i][1] + mitre[i][1] * o]; for (let i = 0; i < (closed ? m : m - 1); i++) { const j = (i + 1) % m; for (let q = 1; q < profile.length; q++) this.face(at(i, profile[q - 1]), at(j, profile[q - 1]), at(j, profile[q]), at(i, profile[q])); if (w) for (const q of [0, profile.length - 1]) this.edge(at(i, profile[q]), at(j, profile[q]), w); }
    if (ends && !closed) for (const [i, s] of [[0, 1], [m - 1, -1]]) { const c = [path[i][0], y + profile.reduce((v, p) => v + p[1], 0) / profile.length, path[i][1]]; for (let q = 1; q < profile.length; q++) s > 0 ? this.corner(c, at(i, profile[q - 1]), at(i, profile[q])) : this.corner(c, at(i, profile[q]), at(i, profile[q - 1])); }
    return this;
  }
  ball(x, y, z, r, n = 8, m = 5, squash = 1, lines = [2, 2, 0.7], from = -Math.PI / 2) { const rings = []; for (let i = 0; i <= m; i++) { const a = from + (Math.PI / 2 - from) * i / m, c = Math.max(lines ? 0.02 : 0.002, Math.cos(a)) * r; rings.push(Array.from({ length: n }, (_, j) => { const t = (j / n) * TAU; return [x + Math.cos(t) * c, y + Math.sin(a) * r * squash, z - Math.sin(t) * c]; })); } return this.loft(rings, { caps: lines ? 'az' : '', lines }); }
  /** Flat polygon lying at height y, as a fan from its centre. */
  plate(p, y, up = 1) { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]), m = this.v(c[0], y, c[1], 0, up, 0), e = p.map(q => this.v(q[0], y, q[1], 0, up, 0)); let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; } for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; area * up < 0 ? this.tri(m, e[i], e[j]) : this.tri(m, e[j], e[i]); } return this; }
  /** Flat polygon standing in the plane z, given counter-clockwise as [x, y], as a fan from its centre. */
  shield(p, z = 0) { p = left(p); const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]), m = this.v(c[0], c[1], z, 0, 0, 1), e = p.map(q => this.v(q[0], q[1], z, 0, 0, 1)); for (let i = 0; i < p.length; i++) this.tri(m, e[i], e[(i + 1) % p.length]); return this; }
  /** The same with thickness: its front at z, its rim going back by `deep`. */
  board(p, z, deep, w = 0) { p = left(p); this.shield(p, z); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; this.face([a[0], a[1], z - deep], [b[0], b[1], z - deep], [b[0], b[1], z], [a[0], a[1], z]); } if (w) this.loop(p.map(q => [q[0], q[1], z]), w); return this; }
  disc(r, n = 12, x = 0, y = 0) { return Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]); }
  data() {
    const e = this.l / 7, by = Array.from({ length: e }, (_, i) => i).sort((a, b) => this.lin[b * 7 + 6] - this.lin[a * 7 + 6] || a - b), lin = new Float32Array(this.l + this.q); by.forEach((q, i) => lin.set(this.lin.subarray(q * 7, q * 7 + 7), i * 7)); lin.set(this.soft.subarray(0, this.q), this.l);      // the bold ones first, so that the faint ones can be left out from afar; those of the trees at the end
    return { pos: this.pos.slice(0, this.n * 3), dir: this.dir.slice(0, this.n * 4), col: this.col.slice(0, this.n * 4), uv: this.uv.slice(0, this.n * 2), look: this.look.slice(0, this.n * 4), idx: this.idx.slice(0, this.t), big: this.big.slice(0, this.b), thin: this.thin.slice(0, this.p), lin, n: this.n, t: this.t, front: this.front || this.t, b: this.b, p: this.p, edges: e + this.q / 7, inked: e };
  }
}

/* ---- matrices, column-major ---- */
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function look(eye, to, up = [0, 1, 0]) { const z = unit(eye.map((v, i) => v - to[i])), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]); }
export const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
/** Perspective with the picture's centre moved to (sx, sy) in clip units. */
export const lens = (fov, aspect, n, f, sx = 0, sy = 0) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, -sx, -sy, -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]); };
