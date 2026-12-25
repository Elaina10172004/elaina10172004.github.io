// A whole city around the junction, made up from a few rules: districts with streets of their own direction, avenues between them,
// a river with few bridges, some parks. Pure numbers, nothing is drawn here, so that a worker can do it while the page goes on.
import { dice } from './kit.js';

const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The city is laid out as it will be seen: R to the right, F away from the camera, which looks this way. */
export const VIEW = (50 * Math.PI) / 180;
const S = Math.sin(VIEW), C = Math.cos(VIEW);
export const toRF = (x, z) => [x * S + z * C, x * C - z * S], fromRF = (r, f) => [r * S + f * C, r * C - f * S];
const AREA = { r0: -6900, r1: 2000, f0: -7900, f1: 1800 };      // the junction lies in its upper right corner
/** Nobody ever sees the lower left of it: a wide picture shows the upper part, an upright one the right. */
const unseen = (r, f) => r < -4100 && f < -5300;
/** Metres per second on a lane, a street and an avenue, compared with a lane. */
export const PACE = [1, 1.3, 1.75];
export const RIVER = { half: 84, bank: 20, line: [[-90, -8900], [-420, -7600], [-250, -6300], [-620, -5200], [-560, -4300], [-1130, -3650], [-1010, -2950], [-1480, -2330], [-2250, -2420], [-2960, -2060], [-3170, -1420], [-2700, -890], [-1960, -760], [-1640, -240], [-2060, 420], [-2830, 700], [-3180, 1400], [-3050, 2600]], bridges: [0.17, 0.361, 0.499, 0.782, 0.889] };
const PARKS = [[-640, -1560, 250, 170, 0.3], [-4300, -900, 330, 210, -0.4], [-3560, -3650, 300, 230, 0.7], [900, -2600, 300, 260, 0.2], [-5400, -2300, 260, 300, 0.1], [-700, 900, 240, 200, 0.5], [-2350, -1560, 170, 120, 0.2], [-2150, -4300, 330, 200, -0.2], [-4600, 900, 320, 240, 0.3], [-1850, -6250, 330, 230, 0.3], [420, -6900, 280, 330, -0.2]];

/** Streets bend a little, but not near the junction. */
const warp = (x, z) => { const s = smooth(320, 1100, Math.hypot(x, z)); return [x + s * (52 * Math.sin(z / 430 + 0.8) + 24 * Math.sin(z / 210 + x / 390)), z + s * (48 * Math.sin(x / 470 - 0.5) + 22 * Math.sin(x / 190 + z / 350))]; };

/** A smooth line through points, one point every `step` metres. */
export function spline(p, step) {
  const o = [], at = i => p[Math.min(p.length - 1, Math.max(0, i))]; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step); for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } o.push(p.at(-1)); return o;
}
/** Looks up how far a place is from the river, on which side, and how far down. */
function riverbed() {
  const p = spline(RIVER.line.map(([r, f]) => fromRF(r, f)), 24), n = p.length, L = new Float64Array(n); for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const wide = s => RIVER.half * (1 + 0.16 * Math.sin(s / 610) + 0.10 * Math.sin(s / 270 + 1));
  const near = (x, z) => {
    let best = 1e18, at = 0; for (let i = 0; i < n; i += 6) { const d = (p[i][0] - x) ** 2 + (p[i][1] - z) ** 2; if (d < best) { best = d; at = i; } } let out = null, least = 1e18;
    for (let i = Math.max(1, at - 7); i <= Math.min(n - 1, at + 7); i++) { const a = p[i - 1], b = p[i], ux = b[0] - a[0], uz = b[1] - a[1], l = ux * ux + uz * uz, t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / l)), dx = x - a[0] - ux * t, dz = z - a[1] - uz * t, d = dx * dx + dz * dz; if (d < least) { least = d; out = { d: Math.sqrt(d), s: mix(L[i - 1], L[i], t), side: ux * dz - uz * dx > 0 ? 1 : 0 }; } }
    return out; };
  /** The place `off` metres beside the middle of the river, `s` metres down. */
  const beside = (s, off) => { let i = 1; while (i < n - 1 && L[i] < s) i++; const a = p[i - 1], b = p[i], t = (s - L[i - 1]) / (L[i] - L[i - 1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [mix(a[0], b[0], t) - ((b[1] - a[1]) / l) * off, mix(a[1], b[1], t) + ((b[0] - a[0]) / l) * off]; };
  return { p, length: L[n - 1], wide, near, beside };
}
const inPark = (x, z, more = 0) => { const [r, f] = toRF(x, z); return PARKS.findIndex(([a, b, w, h, q]) => { const u = (r - a) * Math.cos(q) + (f - b) * Math.sin(q), v = -(r - a) * Math.sin(q) + (f - b) * Math.cos(q); return Math.hypot(u / (w + more), v / (h + more)) < 1 + 0.07 * Math.sin(3 * Math.atan2(v, u) + a); }); };

/** Keep the part of a polygon on the near side of a line. Every corner remembers which neighbour lies behind the edge that begins at it. */
export function clip(poly, nx, nz, c, tag) {
  const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], p = a[0] * nx + a[1] * nz - c, q = b[0] * nx + b[1] * nz - c, at = p / (p - q), cut = [a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at]; if (p <= 0) { o.push(a); if (q > 0) o.push([...cut, tag]); } else if (q <= 0) o.push([...cut, a[2]]); } return o;
}

export function buildCity(seed = 50) {      // of 360 cities the one where the fastest way goes on where the car was heading, in every window
  const roll = dice(seed), ALONG = 1250, X = [], Z = [], links = [], node = (x, z) => { X.push(x); Z.push(z); return X.length - 1; };

  /* ---- districts: every place belongs to the nearest of a few dozen middles; none of them so close to the road our car leaves on that it would end early ---- */
  const seeds = [[0, 0]], cols = 7, rows = 8; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const r = mix(AREA.r0, AREA.r1, (i + 0.5 + (roll() - 0.5) * 0.72) / cols), f = mix(AREA.f0, AREA.f1, (j + 0.5 + (roll() - 0.5) * 0.72) / rows); const [x, z] = fromRF(r, f); if (Math.hypot(r, f) > 980 && Math.hypot(x + ALONG, z) > ALONG) seeds.push([x, z]); }
  const edges = new Map(), corners = new Map(), outer = [[AREA.r0, AREA.f0], [AREA.r1, AREA.f0], [AREA.r1, AREA.f1], [AREA.r0, AREA.f1]].map(([r, f]) => [...fromRF(r, f), -1]);
  const corner = p => { const k = `${Math.round(p[0])},${Math.round(p[1])}`; if (!corners.has(k)) corners.set(k, node(p[0], p[1])); return corners.get(k); };
  seeds.forEach(([sx, sz], d) => {
    if (unseen(...toRF(sx, sz))) return;
    let poly = outer; seeds.forEach(([tx, tz], e) => { if (e === d || poly.length < 3) return; const nx = tx - sx, nz = tz - sz; if (Math.hypot(nx, nz) < 5200) poly = clip(poly, nx, nz, (tx * tx + tz * tz - sx * sx - sz * sz) / 2, e); }); if (poly.length < 3) return;
    const turn = d ? (Math.floor(roll() * 5) * 0.31 + roll() * 0.16) : 0, c = Math.cos(turn), s = Math.sin(turn), local = poly.map(([x, z]) => [(x - sx) * c + (z - sz) * s, -(x - sx) * s + (z - sz) * c]), size = d ? 60 + roll() * 26 : 0;
    /** Lines across the district: [place, class]. The first district has the junction's own two roads. */
    const lines = k => { const lo = Math.min(...local.map(p => p[k])), hi = Math.max(...local.map(p => p[k])), o = [], gap = () => (d ? size * (0.8 + roll() * 0.44) * (k ? 1.12 : 1) : 62 + roll() * 26); if (!d) { o.push([0, 2]); for (const w of [-1, 1]) { let at = k || w > 0 ? 96 : 119; for (let n = 1; at < 1400; n++) { o.push([w * at, n % 4 === 0 ? 1 : 0]); at += n === 1 && !k && w < 0 ? 119 : gap(); } } return o.filter(([q]) => q > lo && q < hi).sort((a, b) => a[0] - b[0]); } let n = Math.floor(roll() * 5); for (let at = lo + gap() * 0.7; at < hi; at += gap()) o.push([at, ++n % 5 === 0 ? 1 : 0]); return o; };
    const U = lines(0), V = lines(1), world = (u, v) => [sx + u * c - v * s, sz + u * s + v * c], inside = new Map();
    /** Where a line enters and leaves the district, and through which side. */
    const span = (k, at) => { const h = []; for (let i = 0; i < local.length; i++) { const a = local[i], b = local[(i + 1) % local.length]; if (a[k] > at !== b[k] > at) { const t = (at - a[k]) / (b[k] - a[k]); h.push([a[1 - k] + (b[1 - k] - a[1 - k]) * t, i]); } } return h.length === 2 ? h.sort((a, b) => a[0] - b[0]) : null; };
    const spansU = U.map(([u]) => span(0, u)), spansV = V.map(([v]) => span(1, v)); U.forEach(([u], i) => V.forEach(([v], j) => { const a = spansU[i], b = spansV[j]; if (a && b && v > a[0][0] + 20 && v < a[1][0] - 20 && u > b[0][0] + 20 && u < b[1][0] - 20) inside.set(i * 1000 + j, node(...world(u, v))); }));
    const run = (list, key, spans, other, k) => list.forEach(([at, big], i) => { if (!spans[i]) return; const row = other.map((_, j) => inside.get(key(i, j))).filter(q => q !== undefined); if (row.length < 1) return; for (let j = 1; j < row.length; j++) if (big || !d || roll() > 0.09) links.push([row[j - 1], row[j], big]);
      for (const [end, q] of [[spans[i][0], row[0]], [spans[i][1], row.at(-1)]]) { const side = end[1], a = poly[side], b = poly[(side + 1) % poly.length], e = a[2], id = `${Math.min(d, e)}:${Math.max(d, e)}`; if (e < 0) continue; if (!edges.has(id)) edges.set(id, { a: a.slice(0, 2), b: b.slice(0, 2), hits: [] }); edges.get(id).hits.push([...(k ? world(end[0], at) : world(at, end[0])), q, big]); } });
    run(U, (i, j) => i * 1000 + j, spansU, V, 0); run(V, (i, j) => j * 1000 + i, spansV, U, 1);
  });
  // the avenues between the districts, with everything that opens into them
  for (const { a, b, hits } of edges.values()) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (const h of hits) h.t = (h[0] - a[0]) * ux + (h[1] - a[1]) * uz; hits.sort((p, q) => p.t - q.t); let last = corner(a); const end = corner(b);
    for (let i = 0; i < hits.length;) { let j = i, sum = 0; while (j < hits.length && hits[j].t - hits[i].t < 26) sum += hits[j++].t; const t = sum / (j - i), n = t < 24 ? corner(a) : l - t < 24 ? end : node(a[0] + ux * t, a[1] + uz * t); for (; i < j; i++) links.push([hits[i][2], n, hits[i][3]]); if (n !== last) { links.push([last, n, 2]); last = n; } } if (last !== end) links.push([last, end, 2]);
  }
  for (let i = 0; i < X.length; i++) [X[i], Z[i]] = warp(X[i], Z[i]);

  /* ---- the river takes what it touches; along both banks runs a road ---- */
  const bed = riverbed(), edge = s => bed.wide(s) + RIVER.bank, zone = (x, z) => { const q = bed.near(x, z); return q.d - edge(q.s); }, dry = X.map((x, i) => zone(x, Z[i]) > 6), banks = [[], []], out = [];
  for (const [a, b, k] of links) { if (dry[a] && dry[b]) { out.push([a, b, k]); continue; } if (!dry[a] && !dry[b]) continue; const p = dry[a] ? a : b, q = dry[a] ? b : a; let lo = 0, hi = 1; for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (zone(mix(X[p], X[q], m), mix(Z[p], Z[q], m)) > 0) lo = m; else hi = m; } const x = mix(X[p], X[q], lo), z = mix(Z[p], Z[q], lo), w = bed.near(x, z); banks[w.side].push({ s: w.s, x, z, from: p, k }); }
  const quay = banks.map((l, side) => { l.sort((a, b) => a.s - b.s); const o = []; let last = -1, at = 0; for (const h of l) { let n; if (last >= 0 && Math.hypot(h.x - X[last], h.z - Z[last]) < 26) n = last; else { if (last >= 0) { const gap = h.s - at, m = Math.floor(gap / 90); for (let i = 1; i <= m; i++) { const q = mix(at, h.s, i / (m + 1)), v = node(...bed.beside(q, edge(q) * (side ? 1 : -1))); out.push([last, v, 2]); o.push([q, v]); last = v; } } n = node(h.x, h.z); if (last >= 0) out.push([last, n, 2]); o.push([h.s, n]); last = n; at = h.s; } if (h.from !== n) out.push([h.from, n, h.k]); } return o; });
  const bridges = RIVER.bridges.map(q => { const s = q * bed.length, [a, b] = quay.map(l => l.reduce((m, v) => (Math.abs(v[0] - s) < Math.abs(m[0] - s) ? v : m))[1]); out.push([a, b, 3]); return [a, b]; });

  /* ---- parks: nothing goes through them ---- */
  let kept = out.filter(([a, b]) => a !== b && inPark((X[a] + X[b]) / 2, (Z[a] + Z[b]) / 2) < 0 && inPark(X[a], Z[a]) < 0 && inPark(X[b], Z[b]) < 0);
  { const seen = new Set(); kept = kept.filter(([a, b]) => { const k = Math.min(a, b) * 65536 + Math.max(a, b); if (seen.has(k)) return false; seen.add(k); return true; }); }
  for (let turn = 0; turn < 3; turn++) { const deg = new Uint8Array(X.length); for (const [a, b] of kept) { deg[a]++; deg[b]++; } kept = kept.filter(([a, b]) => deg[a] > 1 && deg[b] > 1); }     // no dead ends
  // what hangs together with the junction stays
  const next = Array.from({ length: X.length }, () => []); kept.forEach(([a, b], i) => { next[a].push([b, i]); next[b].push([a, i]); }); const nearest = (x, z, list = null) => { let m = -1, d = 1e18; for (let i = 0; i < X.length; i++) { if (list ? !list[i] : !next[i].length) continue; const q = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (q < d) { d = q; m = i; } } return m; };
  const hub = nearest(0, 0), on = new Uint8Array(X.length), todo = [hub]; on[hub] = 1; while (todo.length) for (const [v] of next[todo.pop()]) if (!on[v]) { on[v] = 1; todo.push(v); }

  const id = new Int32Array(X.length).fill(-1), xy = []; let n = 0; for (let i = 0; i < X.length; i++) if (on[i]) { id[i] = n++; xy.push(X[i], Z[i]); } const list = kept.filter(([a]) => on[a]), m = list.length, ends = new Int32Array(m * 2), kind = new Uint8Array(m), first = new Int32Array(n + 1); list.forEach(([a, b, k], i) => { ends[i * 2] = id[a]; ends[i * 2 + 1] = id[b]; kind[i] = k; first[id[a] + 1]++; first[id[b] + 1]++; }); for (let i = 0; i < n; i++) first[i + 1] += first[i];
  const fill = first.slice(), to = new Int32Array(m * 2), by = new Int32Array(m * 2); for (let i = 0; i < m; i++) { const a = ends[i * 2], b = ends[i * 2 + 1]; to[fill[a]] = b; by[fill[a]++] = i; to[fill[b]] = a; by[fill[b]++] = i; }
  // the road our car leaves on, crossing by crossing: always straight on, westwards
  const west = [hub]; for (let u = hub, dx = -1, dz = 0; ;) { let best = -1, most = 0.9, x = 0, z = 0; for (const [v, i] of next[u]) { const a = X[v] - X[u], b = Z[v] - Z[u], l = Math.hypot(a, b), c = (a * dx + b * dz) / l; if (c > most && kept[i][2] > 1) { most = c; best = v; x = a / l; z = b / l; } } if (best < 0 || west.length > 40) break; west.push(best); u = best; dx = x; dz = z; }
  return { n, xy: new Float32Array(xy), m, ends, kind, first, to, by, hub: id[hub], west: west.map(i => id[i]), bridges: bridges.map(([a, b]) => [id[a], id[b]]), river: { p: bed.p, half: bed.p.map((_, i) => bed.wide((i / (bed.p.length - 1)) * bed.length)) }, parks: PARKS };
}

/* ---- what stands between the streets ---- */
const WIDE = [5, 7, 11, 13];                               // half the width of a lane, a street, an avenue, a bridge
export const width = k => WIDE[k];
export const area = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
/** Move every side of a block inwards. What bends inwards is cut off; a yard is left there. */
export const inset = (poly, by) => { let o = poly; const sign = area(poly) > 0 ? 1 : -1; for (let i = 0; i < poly.length && o.length > 2; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue; const nx = ((b[1] - a[1]) / l) * sign, nz = (-(b[0] - a[0]) / l) * sign; o = clip(o, nx, nz, a[0] * nx + a[1] * nz - (typeof by === 'number' ? by : by(i)), 0); } return o; };

/** Cuts a block into lots, across its longest side again and again, until they are smaller than `least`. */
export const split = (poly, least, out, roll, deep = 0) => { const s = Math.abs(area(poly)); if (s < least || deep > 5) { out.push(poly); return; } let ax = 1, az = 0, long = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > long) { long = l; ax = (b[0] - a[0]) / l; az = (b[1] - a[1]) / l; } }
  const reach = (x, z) => { const v = poly.map(p => p[0] * x + p[1] * z); return [Math.min(...v), Math.max(...v)]; }; let [lo, hi] = reach(ax, az); const [l2, h2] = reach(-az, ax); if (h2 - l2 > hi - lo) { [ax, az] = [-az, ax]; lo = l2; hi = h2; } const c = mix(lo, hi, 0.38 + roll() * 0.24); for (const w of [1, -1]) { const p = clip(poly, ax * w, az * w, c * w, 0); if (p.length > 2) split(p, least * (0.8 + roll() * 0.5), out, roll, deep + 1); } };
/** How much of a centre there is around a place, 0 to 1: that is where the towers stand. */
export const heart = (x, z) => { const [r, f] = toRF(x, z), g = (a, b, w) => Math.exp(-((r - a) ** 2 + (f - b) ** 2) / (w * w)); return Math.min(1, g(-4150, -2350, 620) + 0.8 * g(-1750, -1650, 520) + 0.6 * g(-500, -700, 430)); };
class Heap { constructor(T, n) { this.a = new T(n); this.n = 0; } push(...v) { if (this.n + v.length > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } for (const x of v) this.a[this.n++] = x; } get data() { return this.a.slice(0, this.n); } }

/**
 * Houses, lamps and traffic for the part of the city inside `rects`, each [r0, r1, f0, f1] as seen by the camera.
 * `tell`, for whoever comes down into the streets: every block when it is begun, `block`(its streets, their classes, its outline, whether the junction's model stands there), `park`() if nothing is built there, `yard`(outline) for a garden between the houses, `field`(its streets, their classes) for what is too large to be a block, and `lot`(outline, height, tone, a number of its own) for each of its houses.
 * `house`: x and z in half metres, height, tone (200 and more: stands where the junction's model is), which way the wall looks (0 a roof), a random byte and above it the distance from the junction in 6 m; `wire`: edges of what stands near the junction, and that distance in metres (-1: lies flat), behind the point how early its lights come on; `glow`: x, y, z, colour, size, phase; `cars`: from, to, phase, seconds for the way, colour.
 */
export function furnish(net, rects = [[-6200, 1500, -4700, 1300], [-3700, 1300, -7700, -4700]], tell = null) {
  const { n, xy, first, to, by, kind, ends } = net, roll = dice(77), slots = new Int32Array(to.length), rank = new Int32Array(to.length), twin = new Int32Array(to.length), seen = (x, z) => { const [r, f] = toRF(x, z); return rects.some(([r0, r1, f0, f1]) => r > r0 && r < r1 && f > f0 && f < f1); };
  for (let u = 0; u < n; u++) { const l = []; for (let q = first[u]; q < first[u + 1]; q++) l.push([Math.atan2(xy[to[q] * 2 + 1] - xy[u * 2 + 1], xy[to[q] * 2] - xy[u * 2]), q]); l.sort((a, b) => a[0] - b[0]); l.forEach(([, q], i) => { slots[first[u] + i] = q; rank[q] = i; }); for (let q = first[u]; q < first[u + 1]; q++) for (let p = first[to[q]]; p < first[to[q] + 1]; p++) if (by[p] === by[q]) twin[q] = p; }
  const house = new Heap(Int16Array, 6e5), idx = new Heap(Uint32Array, 4e5), glow = new Heap(Float32Array, 9e4), cars = new Heap(Float32Array, 4e4), wire = new Heap(Float32Array, 6e4), green = [], done = new Uint8Array(to.length); let count = 0;
  const corner = (x, z, h, tone, look, seed) => { house.push(Math.round(x * 2), Math.round(z * 2), h, tone, look, seed); return count++; }, toCam = [-C, S];                          // the camera stands on this side
  const outline = (poly, y, h = 0, far = -1) => poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; wire.push(a[0], y, a[1], b[0], y, b[1], far); if (h) { wire.push(a[0], h, a[1], b[0], h, b[1], far); wire.push(a[0], y, a[1], a[0], h, a[1], far); } });
  const build = (poly, h, tone) => {
    const m = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]), far = Math.round(Math.hypot(...m) / 6), ring = Math.min(127, far), low = Math.floor(roll() * 255), seed = low + 256 * ring; tell?.lot(poly, h, tone, low); if (tone < 200 && far < 160) outline(poly, 0, h, far * 6 + 0.98 * ((low * 0.618) % 1));      // the paper town rises house by house, by how far away each is
    const sign = area(poly) > 0 ? 1 : -1, base = poly.map(p => corner(p[0], p[1], h, tone, 0, seed)); for (let i = 2; i < base.length; i++) idx.push(base[0], base[i - 1], base[i]);
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5) continue; const nx = ((b[1] - a[1]) / l) * sign, nz = (-(b[0] - a[0]) / l) * sign; if (nx * toCam[0] + nz * toCam[1] < -0.2) continue; const look = 1 + Math.round(((Math.atan2(nz, nx) + Math.PI) / (2 * Math.PI)) * 250), q = [[a, 0], [b, 0], [b, h], [a, h]].map(([p, y]) => corner(p[0], p[1], y, tone, look, seed)); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      if (roll() < 0.42 && nx * toCam[0] + nz * toCam[1] > 0.3) { const t = 0.15 + roll() * 0.7; glow.push(mix(a[0], b[0], t) + nx, h * (0.35 + roll() * 0.6), mix(a[1], b[1], t) + nz, roll() < 0.82 ? 0 : 1, 0.7 + roll() * 0.7, roll()); } }
    if (h > 62) glow.push(poly[0][0], h + 2, poly[0][1], 2, 1.3, roll());
  };

  for (let h0 = 0; h0 < to.length; h0++) {
    if (done[h0]) continue; const face = [], along = []; let q = h0, u = to[twin[h0]]; while (!done[q] && face.length < 60) { done[q] = 1; face.push([xy[u * 2], xy[u * 2 + 1]]); along.push(kind[by[q]]); const v = to[q], deg = first[v + 1] - first[v]; u = v; q = slots[first[v] + ((rank[twin[q]] + deg - 1) % deg)]; }
    const s = area(face); if (face.length < 3 || face.length > 40 || Math.abs(s) > 5.2e4 || Math.abs(s) < 500) { tell?.field(face, along, s); continue; } let cx = 0, cz = 0; for (const p of face) { cx += p[0] / face.length; cz += p[1] / face.length; } if (!seen(cx, cz)) continue;
    const block = inset(face, i => WIDE[along[i]] + 2.5); if (block.length < 3 || Math.abs(area(block)) < 260) continue; const busy = heart(cx, cz), lots = [], away = Math.hypot(cx, cz), hub = Math.max(Math.abs(cx), Math.abs(cz)) < 72, low = away < 190 && cx * toCam[0] + cz * toCam[1] > 0 ? 0.42 : 1;      // low: between the camera and the junction
    tell?.block(face, along, block, hub); if (away < 960) outline(block, 0.15); if (!hub && roll() < 0.045) { tell?.park(); green.push(block.flatMap(p => [p[0], p[1]])); continue; }
    if (hub) {                                                 // around the junction's model: what lies under it only stands there at night
      const u = Math.sign(cx), w = Math.sign(cz), out = clip(block, -u, 0, -41.5, 0), rest = clip(block, u, 0, 41.5, 0), side = clip(rest, 0, -w, -41.5, 0), under = clip(rest, 0, w, 41.5, 0); for (const [p, t] of [[out, 0], [side, 0], [under, 200]]) { const l = []; if (p.length > 2) split(p, 700, l, roll); for (const q of l) { const o = inset(q, 1.5); if (o.length > 2 && Math.abs(area(o)) > 60) build(o, Math.round((9 + roll() * 13) * low), t + Math.floor(roll() * 40)); } } continue; }
    split(block, 1150 + roll() * 1300, lots, roll); const tone = Math.floor(roll() * 90); for (const l of lots) { if (roll() < 0.09) { tell?.yard(l); continue; } const p = inset(l, 1.3 + roll() * 1.2); if (p.length < 3 || Math.abs(area(p)) < 90) continue; const h = 8 + roll() ** 1.6 * 16 + busy * roll() ** 2 * 44 + (roll() < 0.012 + busy * 0.05 ? 34 + roll() * 34 : 0); build(p, Math.round(h * low), tone + Math.floor(roll() * 100)); }
  }
  // cars: on avenues and wider streets, on the right of the road
  for (let e = 0; e < net.m; e++) { const k = kind[e]; if (!k) continue; const a = ends[e * 2], b = ends[e * 2 + 1], ax = xy[a * 2], az = xy[a * 2 + 1], bx = xy[b * 2], bz = xy[b * 2 + 1]; if (!seen((ax + bx) / 2, (az + bz) / 2)) continue; const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, off = WIDE[k] * 0.45;
    for (const w of [1, -1]) { const [px, pz, qx, qz] = w > 0 ? [ax, az, bx, bz] : [bx, bz, ax, az], away = (qx - px) * C - (qz - pz) * S > 0; let m = (l / (k > 1 ? 62 : 150)) * (0.7 + roll() * 0.6); for (; m > 0; m--) if (m >= 1 || roll() < m) cars.push(px + nx * off * w, pz + nz * off * w, qx + nx * off * w, qz + nz * off * w, roll(), l / (k > 1 ? 26 + roll() * 10 : 17), away ? 1 : 0, roll()); } }
  return { house: house.data, idx: idx.data, count, glow: glow.data, cars: cars.data, wire: wire.data, green: green.map(p => Float32Array.from(p)) };
}
