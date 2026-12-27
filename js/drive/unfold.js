// The figure as it travels: homepage-tools/…/pack.mjs has gone from triangle to neighbouring triangle and written down, for every point, only how far it lies from
// where one would expect it: across the last edge, with the normal the shape itself gives it, the colour of the one beside it. What the server squeezes goes over the
// wire in a third of the time, and not a bit is lost: this puts the file together again exactly as dolls.js reads it, only that points and triangles stand in another order.

const MARK = 0x314e4c45, PLAIN = 13, TEXT = 4, POSE = 12;      // "ELN1"; streams that every part has, those with a place in the picture book, those with a second pose
/** How a number that may be below nothing was written: 0, -1, 1, -2, 2 … */
const back = v => v & 1 ? -(v + 1 >> 1) : v >> 1;

/** `raw`: the file. One that has not been packed comes back as it is. */
export function unfold(raw) {
  const v = new DataView(raw); if (v.getUint32(0, true) !== MARK) return raw; const size = v.getUint32(4, true), text = n => JSON.parse(new TextDecoder().decode(n)), { head, long, runs } = text(new Uint8Array(raw, 8, size)), all = new Uint8Array(raw), out = new ArrayBuffer(long), top = new TextEncoder().encode(head), info = JSON.parse(head), base = 4 + top.length; let o = 8 + size, r = 0;
  new DataView(out).setUint32(0, top.length, true); new Uint8Array(out, 4).set(top); const take = () => { const n = runs[r++], s = all.subarray(o, o + n); o += n; return s; }; for (const p of info.parts) part(p, out, base, take); return out;
}

function part(p, out, base, take) {
  const { n, t } = p, S = Array.from({ length: PLAIN + (p.uv != null ? TEXT : 0) + (p.target != null ? POSE : 0) }, take), [ops, far, kinds, lx, hx, ly, hy, lz, hz, dir, mat, col, clear] = S, [lu, hu, lv, hv] = S.slice(PLAIN), [ltx, htx, lty, hty, ltz, htz, bent, phase, grip, arm, held, palm] = S.slice(PLAIN + TEXT);
  const P = new Int16Array(out, base + p.p, n * 4), D = new Int8Array(out, base + p.d, n * 4), C = new Uint8Array(out, base + p.c, n * 4), I = new Uint16Array(out, base + p.i, t), word = (l, h, i) => back(h[i] << 8 | l[i]);
  /* where every point belongs in the end: those of the hand stand together */ const spot = new Uint16Array(n); { let k = 0, j = 0; for (let i = 0; i < n; i++) spot[i] = p.palm && held[i] ? p.palm.first + j++ : p.palm && k >= p.palm.first ? k++ + p.palm.count : k++; }
  /* the triangles, one beside the other. A place may hold several points: those that look alike lie in one spot */
  const m = lx.length, at = new Int32Array(n), X = new Int32Array(m * 3), last = new Int32Array(m).fill(-1), older = new Int32Array(n).fill(-1), from = new Int32Array(n * 5), T = new Int32Array(t), edges = [], near = []; let f = 0, w = 0, places = 0, points = 0, end = -1;
  const count = () => { let q = 0, s = 0, b; do { b = far[f++]; q |= (b & 127) << s; s += 7; } while (b & 128); return q; };
  const settle = (x, y, o, ref) => { const q = places * 3; for (let j = 0; j < 3; j++) X[q + j] = (x >= 0 ? X[at[x] * 3 + j] + X[at[y] * 3 + j] - X[at[o] * 3 + j] : ref >= 0 ? X[at[ref] * 3 + j] : 0) + word(j === 0 ? lx : j === 1 ? ly : lz, j === 0 ? hx : j === 1 ? hy : hz, places); for (let j = 0; j < 3; j++) X[q + j] = X[q + j] << 16 >> 16; return places++; };
  const corner = (place, like, x, y, o, ref) => { let k = kinds[w++]; if (!k) return like; if (k === 1) { const q = points++, i = q * 5; at[q] = place; from[i] = last[place]; from[i + 1] = x; from[i + 2] = y; from[i + 3] = o; from[i + 4] = ref; older[q] = last[place]; last[place] = q; return q; } let q = last[place]; for (; k > 2; k--) q = older[q]; return q; };
  for (let i = 0, c = 0; i < t; i += 3) {
    const op = ops[c++], e = op >> 4; if (e < 15) { const [x, y, o] = edges.splice(edges.length - 1 - e, 1)[0], k = op & 15, z = k === 0 ? settle(x, y, o, x) : k === 15 ? places - count() : near[near.length - k], a = corner(at[x], x, -1, -1, -1, x), b = corner(at[y], y, -1, -1, -1, y), g = a === x && b === y ? corner(z, last[z], a, b, o, a) : corner(z, last[z], -1, -1, -1, a); if (k === 0 || k === 15) near.push(z); edges.push([g, b, a], [a, g, b]); T[i] = a; T[i + 1] = b; T[i + 2] = g; end = g; }
    else { let ref = end; const q = [0, 0, 0]; for (let j = 0; j < 3; j++) { const z = op >> j & 1 ? settle(-1, -1, -1, ref) : places - count(); ref = q[j] = corner(z, last[z], -1, -1, -1, ref); near.push(z); } const [a, b, g] = q; edges.push([b, a, g], [g, b, a], [a, g, b]); T[i] = a; T[i + 1] = b; T[i + 2] = g; end = g; }
    if (near.length > 64) near.splice(0, 40); if (edges.length > 64) edges.splice(0, 40); }
  /* the normals that the shape itself has: whole numbers, so every browser gets the same ones */
  const G = new Float64Array(m * 3); for (let i = 0; i < t; i += 3) { const a = at[T[i]] * 3, b = at[T[i + 1]] * 3, c = at[T[i + 2]] * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { G[q] += x; G[q + 1] += y; G[q + 2] += z; } }
  for (let i = 0; i < m * 3; i += 3) { const l = Math.sqrt(G[i] * G[i] + G[i + 1] * G[i + 1] + G[i + 2] * G[i + 2]) || 1; for (let j = 0; j < 3; j++) G[i + j] = Math.round(G[i + j] / l * 127); }
  const U = p.uv != null && new Int16Array(out, base + p.uv, n * 2), A = p.target != null && new Int16Array(out, base + p.target, n * 3), N = A && new Int8Array(out, base + p.normal, n * 3), [ph, gr, ar] = A ? ['phase', 'grip', 'arm'].map(k => new Uint8Array(out, base + p[k], n)) : [];
  for (let i = 0; i < n; i++) {
    const [twin, x0, y0, o0, ref0] = from.subarray(i * 5, i * 5 + 5), q = spot[i], g = at[i] * 3, tw = twin < 0 ? -1 : spot[twin], ref = ref0 < 0 ? -1 : spot[ref0], x = x0 < 0 ? -1 : spot[x0], y = x0 < 0 ? -1 : spot[y0], o = x0 < 0 ? -1 : spot[o0], r = tw >= 0 ? tw : ref;
    for (let j = 0; j < 3; j++) { P[q * 4 + j] = X[g + j]; D[q * 4 + j] = (tw >= 0 ? D[tw * 4 + j] : G[g + j]) + back(dir[i + j * n]); } D[q * 4 + 3] = (r >= 0 ? D[r * 4 + 3] : 0) ^ mat[i];
    { const c = back(col[i]); C[q * 4] = (r >= 0 ? C[r * 4] : 0) + c; for (let j = 1; j < 3; j++) C[q * 4 + j] = (r >= 0 ? C[r * 4 + j] : 0) + c + back(col[i + j * n]); C[q * 4 + 3] = (r >= 0 ? C[r * 4 + 3] : 0) + back(clear[i]); }
    if (U) for (let j = 0; j < 2; j++) U[q * 2 + j] = (x >= 0 ? U[x * 2 + j] + U[y * 2 + j] - U[o * 2 + j] : ref >= 0 ? U[ref * 2 + j] : 0) + (j ? word(lv, hv, i) : word(lu, hu, i));
    if (!A) continue; const same = tw >= 0 && D[tw * 4] === D[q * 4] && D[tw * 4 + 1] === D[q * 4 + 1]; for (let j = 0; j < 3; j++) { A[q * 3 + j] = (tw >= 0 ? A[tw * 3 + j] : x >= 0 ? A[x * 3 + j] + A[y * 3 + j] - A[o * 3 + j] + P[q * 4 + j] - P[x * 4 + j] - P[y * 4 + j] + P[o * 4 + j] : ref >= 0 ? A[ref * 3 + j] + P[q * 4 + j] - P[ref * 4 + j] : 0) + (j === 0 ? word(ltx, htx, i) : j === 1 ? word(lty, hty, i) : word(ltz, htz, i)); N[q * 3 + j] = (same ? N[tw * 3 + j] : ref >= 0 ? D[q * 4 + j] + N[ref * 3 + j] - D[ref * 4 + j] : D[q * 4 + j]) + back(bent[i + j * n]); }
    ph[q] = (r >= 0 ? ph[r] : 0) + phase[i]; gr[q] = (r >= 0 ? gr[r] : 0) + grip[i]; ar[q] = (r >= 0 ? ar[r] : 0) + arm[i]; }
  for (let i = 0; i < t; i++) I[i] = spot[T[i]]; if (p.palm) { const d = new Int8Array(out, base + p.palm.at, p.palm.count * 3); for (let i = 0; i < p.palm.count; i++) for (let j = 0; j < 3; j++) d[i * 3 + j] = palm[i + j * p.palm.count]; }
  if (p.wire != null) { const s = take(), q = new Uint16Array(out, base + p.wire, p.e * 2); for (let i = 0; i < p.e * 2; i++) q[i] = spot[s[i] | s[i + p.e * 2] << 8]; } else new Uint8Array(out, base + p.l, p.e * 12).set(take());
}
