// The first trip: from the far end of the city, where the film leaves our car, home to the junction. Which way it goes, where its stars stand, and what has been put up
// along the streets for that night. Pure numbers, for the masons and the map as well as for her.
import { WIDE, KERB } from './rules.js';

/** The crossings it leads over: down an avenue, along the river and over the bridge, under blossoms, over the market, and then straight home. */
export const NODES = `13008 13007 13006 13005 13004 13003 13002 13001 13000 12999 12998 12997 12996 12995 12994 12993 12992 12991 12990 12989 12988 12987 13016 13015 13014 13330 13329 13328 13327 13326 13325 13324 13323 13322 13321 6225 6224 6223 6222 6221 14260 14259 14258 14257 14256 14255 14254 14469 14468 14467 14466 14465 14464 14463 14462 14461 14460 13388 13389 13390 13391 13392 13393 13394 13395 13396 13397 13398 13399 13400 13401 13402 13353 13436 13437 13438 13439 13440 13441 13403 13468 13469 13470 13471 13472 13473 13474 13475 12141 12156 12155 2 8 16 25 37 49 62 75 89 103 117 133 149 165 181 198`.split(' ').map(Number);
const no = id => NODES.indexOf(id);
/** Where a star waits: down the avenue, before the quay, behind the bridge, where the river is left, under the last blossoms, behind the market, half way down the last avenue; and at home. */
export const STARS = [12996, 13321, 14469, 14460, 13353, 12141, 75, 198].map(no);
/** Metres from the first crossing: where she touches down, and where the time begins; and how long before the middle of the junction it ends. */
export const LAND = 36, START = 186, GOAL = 44;
const VIOLET = '#5b4a9c', GOLD = '#e2a33a', ROSE = '#c8506f', TEAL = '#2f7f86', CREAM = '#ffe9c0', WARM = [1, 0.72, 0.38], PINK = [1, 0.52, 0.66], CLOTHS = [VIOLET, GOLD, ROSE, TEAL];

/** The line itself: `at(s, v)` is the place `s` metres on and `v` to the right of its middle, with the way it runs there, [x, z, ux, uz]. */
export function route(net) {
  const line = NODES.map(i => [net.xy[i * 2], net.xy[i * 2 + 1]]), cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const long = cum.at(-1), part = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; return i; }, at = (s, v = 0) => { const i = part(s), l = cum[i] - cum[i - 1], ux = (line[i][0] - line[i - 1][0]) / l, uz = (line[i][1] - line[i - 1][1]) / l, u = s - cum[i - 1]; return [line[i - 1][0] + ux * u - uz * v, line[i - 1][1] + uz * u + ux * v, ux, uz]; };
  return { line, cum, long, at, /** How far it is to the nearest crossing of the way. */ free: s => { const i = part(s); return Math.min(s - cum[i - 1], cum[i] - s); }, stars: STARS.map(i => ({ node: NODES[i], x: line[i][0], z: line[i][1], s: cum[i] })) };
}
const [CORNER, SECOND, STREET, QUAY, BRIDGE, ACROSS, BLOOM, MARKET, LATE, BEND, HOME] = [12987, 13014, 13321, 14260, 14254, 14469, 14460, 13353, 13403, 12141, 12155].map(no);
/** The humps of wood in the middle of the street, metres on the way: whoever comes fast enough flies. And how long one is, how far its top goes on, half its width, and how high it is. */
export const HUMPS = [311, 1316, 2430, 3412, 3750, 5441], HUMP = { long: 5.2, top: 0.8, wide: 2.0, high: 0.95 };
/** What turns and what floats, see tour.js: the wheel on the promenade across the river, the balloons over the avenues. */
export const WHEEL = { s: 2697, v: 15.6, r: 21, hub: 24.5, cabins: 16 };
export const BALLOONS = [[330, -46, 34, 0], [720, 44, 42, 2], [2215, -88, 34, 3], [2960, 78, 27, 0], [4890, -34, 34, 0], [5070, 38, 42, 1], [5345, -40, 46, 2], [5612, 36, 38, 3], [5842, -38, 44, 1]].map(([s, v, y, c]) => ({ s, v, y, a: CLOTHS[c], b: c === 1 ? VIOLET : CREAM }));

/** How much room there is to the road of any street that is none of hers: below 0 one stands on it. */
function aside(net) {
  const own = new Set(), cells = new Set(), id = (a, b) => Math.min(a, b) * 1e5 + Math.max(a, b), key = (x, z) => Math.floor(x / 128) * 8192 + Math.floor(z / 128), list = []; NODES.forEach((a, i) => { if (i) own.add(id(a, NODES[i - 1])); for (const u of [-128, 0, 128]) for (const v of [-128, 0, 128]) cells.add(key(net.xy[a * 2] + u, net.xy[a * 2 + 1] + v)); });
  for (let e = 0; e < net.m; e++) { const a = net.ends[e * 2], b = net.ends[e * 2 + 1], x = net.xy[a * 2], z = net.xy[a * 2 + 1], X = net.xy[b * 2], Z = net.xy[b * 2 + 1]; if (own.has(id(a, b)) || !cells.has(key(x, z)) && !cells.has(key(X, Z)) && !cells.has(key((x + X) / 2, (z + Z) / 2))) continue; const dx = X - x, dz = Z - z; list.push([x, z, dx, dz, dx * dx + dz * dz || 1, WIDE[net.kind[e]]]); }
  return (x, z) => { let least = 99; for (const [a, b, dx, dz, l, w] of list) { const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / l)); least = Math.min(least, Math.hypot(x - a - dx * t, z - b - dz * t) - w); } return least; };
}

/** Everything that stands still: { what, x, z, y, nx, nz, a, b, lights, glows, posts, clear, firm }. `nx`, `nz`: the side it turns to whoever comes. `clear` [along, across]: so far around it nothing else stands, `firm` the same for what one runs into. */
export function festive(net) {
  const R = route(net), room = aside(net), clear = (s, v, by) => { const [x, z] = R.at(s, v); return room(x, z) > by; } /* nothing stands in the mouth of a lane */, out = [], put = (what, s, v, { y = KERB, face = 0, ...more } = {}) => { const [x, z, ux, uz] = R.at(s, v), side = Math.sign(v) || 1, n = face ? [uz * side, -ux * side] /* to the street */ : [-ux, -uz] /* to her */, o = { what, x, z, y, nx: n[0], nz: n[1], sx: 1, a: VIOLET, b: CREAM, lights: [], glows: [], posts: [], ...more }; out.push(o); return o; }, W = WIDE[2];
  const lit = (o, s, v, r, c, k, y = 5) => { const [x, z] = R.at(s, v); o.lights.push([x, z, r, c, k, y]); }, halo = (o, s, v, y, c, size) => { const [x, z] = R.at(s, v); o.glows.push([x, y, z, c, size]); }, arcs = t => 6.55 + 1.75 * (1 - t * t) /* see `vault` in stock.js */;
  /* the two gates, and fences where people stand */
  for (const [s, what] of [[START, 'banner'], [R.long - GOAL, 'chequer']]) { const o = put('gate', s, 0, { a: what === 'banner' ? VIOLET : ROSE }); put(what, s, 0, { a: VIOLET }); for (const v of [-12.1, 12.1]) { const [x, z] = R.at(s, v); o.posts.push([x, z, 0.46]); halo(o, s, v, KERB + 7.16, WARM, 0.8); } for (let i = 0; i <= 12; i++) { const t = i / 6 - 1; halo(o, s, t * 12.1, KERB + arcs(t) + 0.78, i % 2 ? WARM : PINK, 0.62); } halo(o, s, 0, KERB + arcs(0) + 1.72, WARM, 2.4); lit(o, s, -5.5, 17, WARM, 0.85, 7); lit(o, s, 5.5, 17, WARM, 0.85, 7); }
  for (const w of [-1, 1]) for (const [from, to] of [[START - 18, START + 66], [R.long - 195, R.long - 70]]) for (let s = from, i = 0; s < to; s += 2, i++) { if (R.free(s + 1) < 13 || !clear(s + 1, w * (W + 0.33), 1.3)) continue; put('fence', s + 1, w * (W + 0.33), { face: 1, a: CLOTHS[i % 4], b: i % 4 === 1 ? VIOLET : CREAM, firm: [1.0, 0.09] }); if (i % 3 === 0 && R.free(s + 3) > 16 && s + 6 <= to && [0, 3, 6].every(d => clear(s + d, w * (W + 0.52), 0.6))) put('bunting', s + 3, w * (W + 0.52), { face: 1, a: CLOTHS[(i / 3 + 1) % 4] }); }
  const flags = (from, to, by) => { for (let s = from, i = 0; s < to; s += by, i++) if (R.free(s) > 8 && HUMPS.every(h => Math.abs(h - s) > 14)) put('pennants', s, 0, { y: 0, a: CLOTHS[i % 4], b: CLOTHS[(i + 1) % 4] }); };
  const HUES = [['#ff8f6a', '#ffd58a'], ['#ffd58a', '#ff9fb4'], ['#c9a2ff', '#ffd58a'], ['#ff9fb4', '#9fe0d0']], lamps = (s, i) => { const [a, b] = HUES[i % 4], o = put('lampions', s, 0, { y: 0, a, b }); for (let j = 0; j < 9; j++) { const t = (j + 0.5) / 9 * 2 - 1; halo(o, s, t * 11, 5.66 + 1.2 * t * t, j % 2 ? WARM : PINK, 0.85); } lit(o, s, -5.5, 14, WARM, 0.62, 6); lit(o, s, 5.5, 14, PINK, 0.5, 6); };
  flags(START + 40, R.cum[CORNER] - 14, 31); for (let s = R.cum[SECOND] + 16, i = 0; s < R.cum[STREET] - 12; s += 22, i++) if (R.free(s) > 6) lamps(s, i);
  for (let s = R.cum[STREET] + 18, i = 0; s < R.cum[QUAY] - 14; s += 13, i++) if (R.free(s) > 9) { const o = put('garland', s, 0, { y: 0 }); lit(o, s, -3, 9, WARM, 0.42, 6); lit(o, s, 3, 9, PINK, 0.42, 6); for (const v of [-7, -2.5, 2.5, 7]) halo(o, s, v, 5.65 + 1.15 * (v / 9.6) ** 2, v % 2 ? WARM : PINK, 0.5); }
  /* the bridge: arches of light */
  for (let i = 0; i < 6; i++) { const s = R.cum[BRIDGE] + 22 + i * 30.2, o = put('arch', s, 0, { a: i % 2 ? '#ff9fb4' : '#ffd58a', b: i % 2 ? '#ffd58a' : '#ffb0c4' }); for (let j = 0; j <= 17; j++) { const a = Math.PI * j / 17; halo(o, s, Math.cos(a) * 12.36, KERB + 0.3 + Math.sin(a) * 9.46, j % 2 ? WARM : PINK, 0.62); } halo(o, s, 0, KERB + 8.36, WARM, 1.7); for (const v of [-4.6, 4.6]) halo(o, s, v, KERB + 7.99, WARM, 1.1); lit(o, s, -5, 16, i % 2 ? PINK : WARM, 0.8, 8); lit(o, s, 5, 16, i % 2 ? PINK : WARM, 0.8, 8); }
  /* paper lanterns on the river */
  let r = 5; const roll = () => ((r = (r * 48271) % 2147483647) / 2147483647); for (const [from, to, w] of [[R.cum[QUAY] + 20, R.cum[BRIDGE] - 8, -1], [R.cum[ACROSS] + 14, R.cum[BLOOM] - 20, 1]]) for (let s = from; s < to; s += 3.6) { const v = w * (25 + 74 * roll() ** 1.6), u = s + (roll() - 0.5) * 8, [x, z] = R.at(u, v), pink = roll() < 0.35, a = roll() * 6.28; out.push({ what: 'boat', x, z, y: -3.08, nx: Math.cos(a), nz: Math.sin(a), sx: 1.35, sy: 1.35, big: 1.35, a: pink ? '#ff9fb4' : '#ffd08a', b: '#8a5a40', lights: [], glows: [[x, -2.62, z, pink ? PINK : WARM, 0.85 + 0.5 * roll()]], posts: [] }); }
  /* humps, and lanterns over them */
  for (const s of HUMPS) { put('hump', s, 0, { y: 0, a: GOLD, b: VIOLET }); if (s > R.cum[BRIDGE] && s < R.cum[ACROSS]) continue; const i = HUMPS.indexOf(s); if (s < R.cum[SECOND] || s > R.cum[ACROSS]) { lamps(s - 9, i); lamps(s + 9, i + 1); } }
  /* the market: lanterns over the whole street, booths on both sides */
  for (let s = R.cum[MARKET] + 20, i = 0; s < R.cum[BEND] - 14; s += 17, i++) { if (R.free(s) > 7) lamps(s, i); if (s > R.cum[LATE] - 8) continue; for (const w of [-1, 1]) { const u = s + 8.5 + w * 1.2; if (R.free(u) < 15 || !clear(u, w * (W + 1.72), 2.6)) continue; const o = put('stall', u, w * (W + 1.72), { face: 1, a: CLOTHS[(i + (w > 0 ? 2 : 0)) % 4], b: CREAM, clear: [2.6, 1.5], firm: [1.62, 0.82] }); halo(o, u, w * (W + 0.86), KERB + 1.88, WARM, 0.8); lit(o, u, w * (W - 0.6), 9, WARM, 0.8, 3); } }
  /* pennants all the way home */
  flags(R.cum[HOME] + 34, R.long - 60, 31);
  /* the legs of the wheel stand among the lamps of the promenade */
  { const { s, v } = WHEEL, o = put('', s, v, { clear: [25, 4.6] }); for (const x of [-9.5, 9.5]) for (const z of [-3.3, 3.3]) { const [X, Z] = R.at(s + x, v + z); o.posts.push([X, Z, 0.8]); } for (const d of [-7, 0, 7]) lit(o, s + d, v - 4, 15, d ? PINK : WARM, 0.9, 9); }
  /* `bloom(x, z)`: whether a tree there is in blossom that night */
  const row = []; for (let i = BLOOM; i < MARKET; i++) row.push([R.line[i], R.line[i + 1]]); const bloom = (x, z) => row.some(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), u = ((x - a[0]) * dx + (z - a[1]) * dz) / l; return u > -9 && u < l + 9 && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / l < W + 3; });
  return { list: out, bloom, route: R, blooms: [R.cum[BLOOM], R.cum[MARKET]] };
}
