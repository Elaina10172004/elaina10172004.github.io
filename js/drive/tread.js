// Where one can walk. The model is cut into thin columns; every place in them where somebody can stand is kept with its height, the room above it and the
// way to the next obstacle. That is all it takes to climb stairs, to go round a table and not to fall off the island. For somebody who jumps or flies there is a
// second list: all the air in every column, with what is under it and above it, be it a floor, a table, a roof or nothing at all.
const ROOM = 1.3, STEP = 0.29, NEAR = 0.05, LOW = 0.9, FINE = 200, SKY = 32767;      // LOW: less air than that is of no use to anybody; FINE: heights in the second list, parts of a metre

/** `area`: { x, z, w, d, c }: corner, size and cell in metres. `parts`: [{ pos, idx, runs: [[from, to, kind]…], wet }…], runs in indices; kind 2 is what one may stand on, 1 only things that stand about. `wet(point)`: water, not to be stood on. */
export function tread({ x, z, w, d, c }, parts, { tidy = 0 } = {}) {
  const nx = Math.ceil(w / c), nz = Math.ceil(d / c), head = new Int32Array(nx * nz).fill(-1); let most = 1 << 19, lo = new Float32Array(most), hi = new Float32Array(most), kind = new Uint8Array(most), next = new Int32Array(most), n = 0, spare = -1;
  const add = (i, a, b, k) => {
    let p = -1, q = head[i]; while (q >= 0 && hi[q] < a - NEAR) { p = q; q = next[q]; }
    while (q >= 0 && lo[q] <= b + NEAR) { if (Math.abs(hi[q] - b) <= 0.04) k = Math.max(k, kind[q]); else if (hi[q] > b) k = kind[q]; if (lo[q] < a) a = lo[q]; if (hi[q] > b) b = hi[q]; const r = next[q]; next[q] = spare; spare = q; q = r; }
    let e = spare; if (e >= 0) spare = next[e]; else { e = n++; if (n > most) { most *= 2; const g = (o, T) => { const v = new T(most); v.set(o); return v; }; lo = g(lo, Float32Array); hi = g(hi, Float32Array); kind = g(kind, Uint8Array); next = g(next, Int32Array); } }
    lo[e] = a; hi[e] = b; kind[e] = k; next[e] = q; if (p < 0) head[i] = e; else next[p] = e;
  };
  const A = new Float64Array(36), B = new Float64Array(36), D = new Float64Array(36), E = new Float64Array(36);
  /** What is left of a polygon on one side of a line across: axis 0 or 2. */
  const cut = (src, m, out, ax, v, s) => { let o = 0; for (let i = 0, j = m - 1; i < m; j = i++) { const p = s * (src[j * 3 + ax] - v), q = s * (src[i * 3 + ax] - v); if ((p >= 0) !== (q >= 0)) { const t = p / (p - q); for (let e = 0; e < 3; e++) out[o * 3 + e] = src[j * 3 + e] + (src[i * 3 + e] - src[j * 3 + e]) * t; o++; } if (q >= 0) { for (let e = 0; e < 3; e++) out[o * 3 + e] = src[i * 3 + e]; o++; } } return o; };
  for (const { pos, idx, runs, wet } of parts) for (const [from, to, sort] of runs) for (let t = from; t < to; t += 3) {
    const i = idx[t] * 3, j = idx[t + 1] * 3, k = idx[t + 2] * 3, ax = pos[i] - x, ay = pos[i + 1], az = pos[i + 2] - z, bx = pos[j] - x, by = pos[j + 1], bz = pos[j + 2] - z, cx = pos[k] - x, cy = pos[k + 1], cz = pos[k + 2] - z;
    const ix0 = Math.floor(Math.min(ax, bx, cx) / c), ix1 = Math.floor(Math.max(ax, bx, cx) / c), iz0 = Math.floor(Math.min(az, bz, cz) / c), iz1 = Math.floor(Math.max(az, bz, cz) / c); if (ix1 < 0 || iz1 < 0 || ix0 >= nx || iz0 >= nz) continue;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, l = Math.sqrt(X * X + Y * Y + Z * Z), flat = !(Y > 0.57 * l && l > 0) ? 0 : wet && wet(idx[t]) ? 1 : sort * 2;      /* 0 too steep, 1 water, 2 things, 4 floors */
    if (ix0 === ix1 && iz0 === iz1) { add(iz0 * nx + ix0, Math.min(ay, by, cy), Math.max(ay, by, cy), flat); continue; }
    A[0] = ax; A[1] = ay; A[2] = az; A[3] = bx; A[4] = by; A[5] = bz; A[6] = cx; A[7] = cy; A[8] = cz;
    for (let iz = Math.max(0, iz0); iz <= Math.min(nz - 1, iz1); iz++) {
      let m = 3, row = A; if (iz0 !== iz1) { m = cut(A, 3, B, 2, iz * c, 1); m = m && cut(B, m, D, 2, (iz + 1) * c, -1); row = D; if (!m) continue; }
      let r0 = 1e9, r1 = -1e9; for (let e = 0; e < m; e++) { const v = row[e * 3]; if (v < r0) r0 = v; if (v > r1) r1 = v; } const a = Math.max(0, Math.floor(r0 / c)), b = Math.min(nx - 1, Math.floor(r1 / c));
      for (let ix = a; ix <= b; ix++) { let q = m, cell = row; if (a !== b) { q = cut(row, m, B, 0, ix * c, 1); q = q && cut(B, q, E, 0, (ix + 1) * c, -1); cell = E; if (!q) continue; } let y0 = 1e9, y1 = -1e9; for (let e = 0; e < q; e++) { const v = cell[e * 3 + 1]; if (v < y0) y0 = v; if (v > y1) y1 = v; } add(iz * nx + ix, y0, y1, flat); }
    }
  }
  /* the places where one can stand */
  const start = new Uint32Array(nx * nz + 1); let many = 0; for (let i = 0; i < nx * nz; i++) { start[i] = many; for (let q = head[i]; q >= 0; q = next[q]) if (kind[q] === 4 && (next[q] < 0 || lo[next[q]] - hi[q] >= ROOM)) many++; } start[nx * nz] = many;
  const y = new Float32Array(many), up = new Uint8Array(many), con = new Int32Array(many * 4).fill(-1); for (let i = 0, e = 0; i < nx * nz; i++) for (let q = head[i]; q >= 0; q = next[q]) if (kind[q] === 4 && (next[q] < 0 || lo[next[q]] - hi[q] >= ROOM)) { y[e] = hi[q]; up[e++] = next[q] < 0 ? 255 : Math.min(255, Math.floor((lo[next[q]] - hi[q]) * 50)); }
  const link = gone => { con.fill(-1); for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) { const i = iz * nx + ix; for (let e = start[i]; e < start[i + 1]; e++) { if (gone && gone[e]) continue; for (const [o, n_] of [[0, ix + 1 < nx ? i + 1 : -1], [1, iz + 1 < nz ? i + nx : -1]]) { if (n_ < 0) continue; let best = -1, near = STEP; for (let f = start[n_]; f < start[n_ + 1]; f++) { if (gone && gone[f]) continue; const g = Math.abs(y[f] - y[e]); if (g <= near && Math.min(y[f] + up[f] / 50, y[e] + up[e] / 50) - Math.max(y[f], y[e]) >= ROOM - 0.03) { near = g; best = f; } } if (best >= 0) { con[e * 4 + o] = best; if (con[best * 4 + o + 2] < 0) con[best * 4 + o + 2] = e; } } } } };
  link(null);
  if (tidy) {      // small things on the ground are not steps: whatever has only lower ground around it and hardly any room on top
    const mark = new Int32Array(many).fill(-1), gone = new Uint8Array(many), stack = [], cells = Math.round(tidy / (c * c)); for (let s = 0; s < many; s++) { if (mark[s] >= 0) continue; const all = [s]; let higher = false, lower = false; mark[s] = s; stack.push(s); while (stack.length) { const e = stack.pop(); for (let o = 0; o < 4; o++) { const f = con[e * 4 + o]; if (f < 0) continue; const g = y[f] - y[e]; if (Math.abs(g) <= 0.045) { if (mark[f] < 0) { mark[f] = s; all.push(f); stack.push(f); } } else if (g > 0) higher = true; else lower = true; } } if (all.length <= cells && lower && !higher) for (const e of all) gone[e] = 1; }
    link(gone); for (let e = 0; e < many; e++) if (gone[e]) up[e] = 0;
  }
  /* how far it is from everything */
  const far = new Uint16Array(many), O = e => con[e * 4], S = e => con[e * 4 + 1], W = e => con[e * 4 + 2], N = e => con[e * 4 + 3]; for (let e = 0; e < many; e++) far[e] = up[e] && O(e) >= 0 && S(e) >= 0 && W(e) >= 0 && N(e) >= 0 ? 9999 : 0;
  for (let e = 0; e < many; e++) { if (!far[e]) continue; let v = far[e]; const a = W(e), b = N(e); if (a >= 0) { v = Math.min(v, far[a] + 3); const q = N(a); if (q >= 0) v = Math.min(v, far[q] + 4); } if (b >= 0) { v = Math.min(v, far[b] + 3); const q = O(b); if (q >= 0) v = Math.min(v, far[q] + 4); } far[e] = v; }
  for (let e = many - 1; e >= 0; e--) { if (!far[e]) continue; let v = far[e]; const a = O(e), b = S(e); if (a >= 0) { v = Math.min(v, far[a] + 3); const q = S(a); if (q >= 0) v = Math.min(v, far[q] + 4); } if (b >= 0) { v = Math.min(v, far[b] + 3); const q = W(b); if (q >= 0) v = Math.min(v, far[q] + 4); } far[e] = v; }
  const wide = new Uint8Array(many); for (let e = 0; e < many; e++) wide[e] = up[e] ? Math.min(255, Math.round((far[e] / 3 + 0.5) * c * 100)) : 0;      // centimetres
  /* and all the air: [from, to] each, from below upwards. The last bit of `from` tells water */
  const above = new Uint32Array(nx * nz + 1), high = v => Math.max(-SKY, Math.min(SKY, Math.round(v * FINE))); let airs = 0; for (let i = 0; i < nx * nz; i++) { above[i] = airs++; for (let q = head[i]; q >= 0; q = next[q]) if (next[q] < 0 || lo[next[q]] - hi[q] >= LOW) airs++; } above[nx * nz] = airs;
  const air = new Int16Array(airs * 2); for (let i = 0, e = 0; i < nx * nz; i++) { air[e++] = -SKY - 1; air[e++] = head[i] < 0 ? SKY : high(lo[head[i]]); for (let q = head[i]; q >= 0; q = next[q]) if (next[q] < 0 || lo[next[q]] - hi[q] >= LOW) { air[e++] = high(hi[q]) & ~1 | (kind[q] === 1 ? 1 : 0); air[e++] = next[q] < 0 ? SKY : high(lo[next[q]]); } }
  return { x, z, c, nx, nz, start, y, up, wide, above, air };
}

/** The same as something to ask. */
export class Ground {
  constructor(t) { Object.assign(this, t); }
  covers(x, z, edge = 0) { return x >= this.x + edge && z >= this.z + edge && x < this.x + this.nx * this.c - edge && z < this.z + this.nz * this.c - edge; }
  /** What is under and above a body `h` high and `r` wide with its feet at `y`, who gets over whatever is no higher than `lift`: { base, roof, wet }, or null where there is no room for it. Where there is nothing at all it is −Infinity and Infinity. */
  space(x, z, y, lift, h, r, out = {}) {
    const { c, nx, nz, above, air } = this, u = (x - this.x) / c, w = (z - this.z) / c, k = r / c, most = (y + lift) * FINE + 1, tall = h * FINE, foot = y * FINE; let base = -SKY - 1, roof = SKY, wet = 0;
    for (let iz = Math.floor(w - k), z1 = Math.floor(w + k); iz <= z1; iz++) { if (iz < 0 || iz >= nz) continue; const dz = Math.max(iz - w, 0, w - iz - 1); for (let ix = Math.floor(u - k), x1 = Math.floor(u + k); ix <= x1; ix++) {
      if (ix < 0 || ix >= nx) continue; const dx = Math.max(ix - u, 0, u - ix - 1); if (dx * dx + dz * dz > k * k) continue;
      const i = iz * nx + ix; let e = above[i + 1] - 1; const first = above[i]; while (e > first && air[e * 2] > most) e--; const b = air[e * 2], t = air[e * 2 + 1]; if (t - Math.max(b, foot) < tall) return null; if (b > base) { base = b; wet = b & 1; } if (t < roof) roof = t;
    } }
    out.base = base < -SKY ? -Infinity : base / FINE; out.roof = roof === SKY ? Infinity : roof / FINE; out.wet = base > -SKY && !!wet; return out;
  }
  /** The place in that column whose height is closest to `y`, −1 if there is none within `most`. */
  find(ix, iz, y, most = 0.5) { if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) return -1; const i = iz * this.nx + ix; let best = -1; for (let e = this.start[i]; e < this.start[i + 1]; e++) { const g = Math.abs(this.y[e] - y); if (g < most && this.up[e]) { most = g; best = e; } } return best; }
  /** What it is like there: { y, up, free, gx, gz }: height of the ground, room above it, way to the next obstacle and the direction away from it. Null where nobody can stand. */
  at(x, z, y, out = {}) {
    const c = this.c, u = (x - this.x) / c - 0.5, w = (z - this.z) / c - 0.5, ix = Math.floor(u), iz = Math.floor(w), a = u - ix, b = w - iz, e = this.find(Math.floor((x - this.x) / c), Math.floor((z - this.z) / c), y); if (e < 0) return null; const base = this.y[e]; let h = 0, s = 0, roof = 1e9; const d = [0, 0, 0, 0];
    for (let q = 0; q < 4; q++) { const f = this.find(ix + (q & 1), iz + (q >> 1), base, STEP + 0.01), k = (q & 1 ? a : 1 - a) * (q >> 1 ? b : 1 - b); if (f >= 0) { h += this.y[f] * k; s += k; d[q] = this.wide[f] / 100; roof = Math.min(roof, this.y[f] + this.up[f] / 50 + (this.up[f] === 255 ? 99 : 0)); } else d[q] = -c * 0.5; }
    out.y = s > 0 ? h / s : base; out.up = roof - out.y; out.free = (d[0] * (1 - a) + d[1] * a) * (1 - b) + (d[2] * (1 - a) + d[3] * a) * b; out.gx = ((d[1] - d[0]) * (1 - b) + (d[3] - d[2]) * b) / c; out.gz = ((d[2] - d[0]) * (1 - a) + (d[3] - d[1]) * a) / c; return out;
  }
}
