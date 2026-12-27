// The same people as at the junction, as one sees them from across the street: whatever lies closer together than two thumbs are wide has become one point. Some hundreds
// of triangles are left of thousands, and nobody can tell from there. Done once, by the masons' worker.
import { buildFolk } from '../drive/folk.js';

/** `s`: a figure; `cell`: how close points may lie, in metres. Every colour is taken by itself, so that a tie stays in front of the shirt and the shirt under the coat; points of one colour that look different ways meet in one place, and nothing gapes. */
export function lighten(s, cell) {
  const heaps = new Map(), where = new Uint32Array(s.n), spot = [], count = []; const hue = i => (((s.col[i * 4] >> 5) * 8 + (s.col[i * 4 + 1] >> 5)) * 8 + (s.col[i * 4 + 2] >> 5)) * 2 + (s.look[i * 4 + 3] >> 7); for (let i = 0; i < s.n; i++) { const k = `${Math.round(s.pos[i * 3] / cell)},${Math.round(s.pos[i * 3 + 1] / cell)},${Math.round(s.pos[i * 3 + 2] / cell)},${hue(i)}`; let j = heaps.get(k); if (j === undefined) { heaps.set(k, j = count.length); count.push(0); spot.push(0, 0, 0); } where[i] = j; count[j]++; for (let e = 0; e < 3; e++) spot[j * 3 + e] += s.pos[i * 3 + e]; } count.forEach((m, j) => { for (let e = 0; e < 3; e++) spot[j * 3 + e] /= m; });
  const side = (x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); return b > a && b > c ? (y > 0 ? 4 : 5) : (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0); }, kinds = new Map(), to = new Uint32Array(s.n), at = [], D = [], C = [], U = [], L = [], many = [];
  for (let i = 0; i < s.n; i++) {
    const a = i * 4, k = `${where[i]}|${side(s.dir[a], s.dir[a + 1], s.dir[a + 2])}|${s.dir[a + 3]}|${s.look[a]}`; let j = kinds.get(k); if (j === undefined) { kinds.set(k, j = many.length); many.push(0); at.push(where[i]); D.push(0, 0, 0, s.dir[a + 3]); C.push(0, 0, 0, 0); U.push(s.uv[i * 2], s.uv[i * 2 + 1]); L.push(s.look[a], s.look[a + 1], s.look[a + 2], s.look[a + 3]); }
    to[i] = j; many[j]++; for (let e = 0; e < 3; e++) D[j * 4 + e] += s.dir[a + e]; for (let e = 0; e < 4; e++) C[j * 4 + e] += s.col[a + e]; }
  many.forEach((m, j) => { const l = Math.hypot(D[j * 4], D[j * 4 + 1], D[j * 4 + 2]) || 1; for (let e = 0; e < 3; e++) D[j * 4 + e] = Math.round(D[j * 4 + e] / l * 127); for (let e = 0; e < 4; e++) C[j * 4 + e] = Math.round(C[j * 4 + e] / m); });
  const idx = [], seen = new Map(); for (let i = 0; i < s.t; i += 3) { const p = [s.idx[i], s.idx[i + 1], s.idx[i + 2]], [a, b, c] = p.map(j => where[j]); if (a === b || b === c || a === c) continue; const least = Math.min(a, b, c), k = a === least ? `${a},${b},${c}` : b === least ? `${b},${c},${a}` : `${c},${a},${b}`; if (seen.has(k)) continue; seen.set(k, 1); idx.push(...p.map(j => to[j])); }
  /* only the points that are still needed */
  const used = new Map(), index = new Uint16Array(idx.length); idx.forEach((j, i) => { let k = used.get(j); if (k === undefined) used.set(j, k = used.size); index[i] = k; }); const n = used.size, pos = new Float32Array(n * 3), dir = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = new Int16Array(n * 2), look = new Uint8Array(n * 4);
  for (const [j, k] of used) { for (let e = 0; e < 3; e++) pos[k * 3 + e] = spot[at[j] * 3 + e]; for (let e = 0; e < 4; e++) { dir[k * 4 + e] = D[j * 4 + e]; col[k * 4 + e] = C[j * 4 + e]; look[k * 4 + e] = L[j * 4 + e]; } uv[k * 2] = U[j * 2]; uv[k * 2 + 1] = U[j * 2 + 1]; }
  return { pos, dir, col, uv, look, idx: index, n, t: index.length };
}

/** All of them, one after the other: { name, … } as streets.js wants its pieces. */
export function* afar(body = 0.062, head = 0.042) { for (const [k, s] of Object.entries(buildFolk().shapes)) yield { name: k + '-', ...lighten(s, k[0] === 'h' ? head : body) }; }
