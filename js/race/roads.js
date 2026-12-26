// Where the streets run: for the car, which wants to know what is under its wheels, and for the way to the next star.
import { WIDE, KERB } from './rules.js';
import { HALF, TAPER, behind } from './home.js';

const BIN = 96, key = (X, Z) => (X + 4096) * 8192 + Z + 4096;
export function createRoads(net) {
  const { xy, ends, kind, m, first, to, by } = net, bins = new Map(), P = u => [xy[u * 2], xy[u * 2 + 1]];
  for (let e = 0; e < m; e++) { const a = ends[e * 2] * 2, b = ends[e * 2 + 1] * 2, w = WIDE[kind[e]], X0 = Math.floor((Math.min(xy[a], xy[b]) - w) / BIN), X1 = Math.floor((Math.max(xy[a], xy[b]) + w) / BIN), Z0 = Math.floor((Math.min(xy[a + 1], xy[b + 1]) - w) / BIN), Z1 = Math.floor((Math.max(xy[a + 1], xy[b + 1]) + w) / BIN); for (let X = X0; X <= X1; X++) for (let Z = Z0; Z <= Z1; Z++) { const k = key(X, Z), l = bins.get(k); if (l) l.push(e); else bins.set(k, [e]); } }
  const on = (e, x, z) => { const a = ends[e * 2] * 2, b = ends[e * 2 + 1] * 2, dx = xy[b] - xy[a], dz = xy[b + 1] - xy[a + 1], l = Math.hypot(dx, dz) || 1, t = Math.min(1, Math.max(0, ((x - xy[a]) * dx + (z - xy[a + 1]) * dz) / l / l)), ex = x - xy[a] - dx * t, ez = z - xy[a + 1] - dz * t; return { e, t, l, d: Math.hypot(ex, ez), x: xy[a] + dx * t, z: xy[a + 1] + dz * t, ux: dx / l, uz: dz / l }; };
  return {
    /** The street nearest to a place; `ok(e)` may leave some out. */
    nearest(x, z, ok = null) { let best = null; const X = Math.floor(x / BIN), Z = Math.floor(z / BIN); for (let r = 0; r < 14; r++) { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const e of bins.get(key(X + i, Z + j)) ?? []) { if (ok && !ok(e)) continue; const q = on(e, x, z); if (!best || q.d < best.d) best = q; } } if (best && best.d < r * BIN) break; } return best; },
    /** How high the ground is: the pavement a kerb above the street. */
    floor(x, z) { if (Math.max(Math.abs(x), Math.abs(z)) < HALF + TAPER) return behind(x, z) > 0 ? KERB : 0; for (const e of bins.get(key(Math.floor(x / BIN), Math.floor(z / BIN))) ?? []) if (on(e, x, z).d < WIDE[kind[e]] - (kind[e] === 3 ? 3.2 : 0)) return 0; return KERB; },
    /** The crossing towards which somebody at x, z drives, heading in the direction of c, s (x and z). */
    ahead(x, z, c, s) { const q = this.nearest(x, z); if (!q) return -1; const with_ = q.ux * c + q.uz * s >= 0; return ends[q.e * 2 + (with_ ? 1 : 0)]; },
    place: P, wide: e => WIDE[kind[e]],
  };
}
