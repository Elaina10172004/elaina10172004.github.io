// The first trip while it lasts: how far she is on its way, the stars one after the other, the clock, and the humps of wood under her wheels. And what turns and floats
// beside the way, whether somebody races there or not: a wheel by the river, balloons over the avenues.
import { route, LAND, START, GOAL, HUMPS, HUMP, WHEEL, BALLOONS, NODES, festive } from './route.js';
import { KERB, SWING } from './rules.js';
import { rgb } from '../drive/kit.js';
import { BEAT } from './score.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LIGHTS = [[1, 0.78, 0.36], [1, 0.50, 0.66], [1, 0.88, 0.70], [0.60, 0.66, 1]], BESIDE = 26;      // the colours of the bulbs on the wheel; so many metres beside the way she is still on it
/** How long before the line each of the three stars over the gate begins to shine, in metres. */
const WAKE = [74, 49, 24];
/** Whoever has got round the gate, pushed aside or by another street, and comes back to the way behind it, is timed as if she had gone through it at this pace, in metres a second. */
const PACE = 40;

/** `thing(name)`: a piece from stock.js, once they are there. */
export function createTour(net, thing) {
  const R = route(net), { long } = R, end = long - GOAL, { blooms } = festive(net), last = R.stars.length - 1, first = R.stars[0].s - 30;
  let on = false, live = false, gone = false, clock = 0, no = -1, s = 0, off = 0, sure = 0, splits = [], path = [], spot = null, done = null, news = [];

  /* ---- humps ---- */
  const humps = HUMPS.map(m => { const [x, z, ux, uz] = R.at(m), { long: L, top, wide, high } = HUMP, steep = [ux * high / L, uz * high / L], flat = [0, 0], on = (X, Z) => { const a = (X - x) * ux + (Z - z) * uz, b = (Z - z) * ux - (X - x) * uz; return Math.abs(b) > wide || a < -L || a > top ? null : a; }; return { x, z, at(X, Z) { const a = on(X, Z); return a === null ? 0 : a > 0 ? high : high * (1 + a / L); }, steep(X, Z) { const a = on(X, Z); return a === null || a > 0 ? flat : steep; } }; });
  const rise = (x, z) => { for (const h of humps) if (Math.abs(h.x - x) < 10 && Math.abs(h.z - z) < 10) return h; return null; };

  /* ---- the wheel and the balloons ---- */
  const whole = () => new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), make = (name, x, y, z, nx, nz, a = '#ffffff', b = '#ffffff') => { const t = thing(name), A = rgb(a), B = rgb(b); return t && { thing: t, fixed: true, body: whole(), at: new Float32Array([x, y, z, 1, nz, nx, 1, 1, A[0] / 255, A[1] / 255, A[2] / 255, 0, B[0] / 255, B[1] / 255, B[2] / 255, 0.5]) }; };
  const mill = (() => { const [x, z, ux, uz] = R.at(WHEEL.s, WHEEL.v); return { x, z, nx: uz, nz: -ux, y: KERB + WHEEL.hub }; })(), over = (mx, mz) => [mill.x + mx * mill.nz + mz * mill.nx, mill.z - mx * mill.nx + mz * mill.nz], CLOTH = ['#5b4a9c', '#e2a33a', '#c8506f', '#2f7f86'];
  let parts = null, turn = 0; const build = () => { if (parts || !thing('rim')) return; parts = { stand: make('stand', mill.x, KERB, mill.z, mill.nx, mill.nz), rim: make('rim', mill.x, mill.y, mill.z, mill.nx, mill.nz), cabins: Array.from({ length: WHEEL.cabins }, (_, i) => make('cabin', 0, 0, 0, mill.nx, mill.nz, CLOTH[i % 4])), balloons: BALLOONS.map((q, i) => { const [x, z, ux, uz] = R.at(q.s, q.v), c = Math.cos(i * 1.9), n = Math.sin(i * 1.9); return { x, z, y: q.y, i, it: make('balloon', x, q.y, z, ux * c - uz * n, uz * c + ux * n, q.a, q.b) }; }) }; };
  const lean = (m, a) => { const c = Math.cos(a), n = Math.sin(a); m[0] = c; m[1] = n; m[3] = -n; m[4] = c; };
  /** All that can be seen from `eye`, looking along `f`; its bulbs go to `sparks`. */
  function floats(eye, f, time, sparks) {
    build(); const out = []; if (!parts) return out; const sees = (x, y, z, r, far) => { const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2]; return dx * dx + dz * dz < far * far && dx * f[0] + dy * f[1] + dz * f[2] > -r; };
    if (sees(mill.x, mill.y, mill.z, 26, 1700)) {
      turn = time * 0.11; lean(parts.rim.body, turn); out.push(parts.stand, parts.rim); for (let i = 0; i < WHEEL.cabins; i++) { const a = turn + i / WHEEL.cabins * TAU, q = parts.cabins[i], [x, z] = over(Math.cos(a) * WHEEL.r, 0); q.at[0] = x; q.at[1] = mill.y + Math.sin(a) * WHEEL.r; q.at[2] = z; lean(q.body, 0.05 * Math.sin(time * 1.1 + i * 2)); out.push(q); }
      for (let i = 0; i < 64; i++) { const a = turn + (i + 0.5) / 64 * TAU, r = WHEEL.r + 0.16, [x, z] = over(Math.cos(a) * r, 0), c = LIGHTS[i % 4], k = 0.75 + 0.25 * Math.sin(time * 3 - i * TAU / 16); sparks.add(x, mill.y + Math.sin(a) * r, z, c[0] * k, c[1] * k, c[2] * k, 1.5, 0); } sparks.add(mill.x, mill.y, mill.z, 1, 0.76, 0.36, 4.2, 0); }
    for (const b of parts.balloons) { const y = b.y + 1.3 * Math.sin(time * 0.33 + b.i * 2.1), x = b.x + 2.2 * Math.sin(time * 0.11 + b.i), z = b.z + 2.2 * Math.cos(time * 0.13 + b.i * 1.7); if (!sees(x, y + 8, z, 12, 2300)) continue; const q = b.it; q.at[0] = x; q.at[1] = y; q.at[2] = z; lean(q.body, 0.035 * Math.sin(time * 0.5 + b.i * 3)); out.push(q); const k = 0.5 + 0.5 * Math.max(0, Math.sin(time * 0.8 + b.i * 2.4)); sparks.add(x, y + 2.35, z, 1 * k, 0.62 * k, 0.26 * k, 2.6, 0); }
    return out; }

  /* ---- where she is on the way ---- */
  /** Along the way and beside it; near to where she was a moment ago, or, when that is no longer true, wherever it is closest. */
  function locate(x, z, all = false) { let best = 1e9, at = s, side = 0; const { line, cum } = R; for (let i = 1; i < line.length; i++) { if (!all && (cum[i] < s - 70 || cum[i - 1] > s + 170)) continue; const [ax, az] = line[i - 1], l = cum[i] - cum[i - 1], ux = (line[i][0] - ax) / l, uz = (line[i][1] - az) / l, t = clamp((x - ax) * ux + (z - az) * uz, 0, l), dx = x - ax - ux * t, dz = z - az - uz * t, d = Math.hypot(dx, dz); if (d < best) { best = d; at = cum[i - 1] + t; side = dz * ux - dx * uz; } } return [at, best, side]; }
  const gate = { node: NODES[R.cum.findIndex(c => c > START)], ...(([x, z]) => ({ x, z }))(R.at(START)), s: START, gate: true };      /* the way leads to the crossing behind it */

  const mine = new Set(NODES.slice(1).map((b, i) => { for (let k = net.first[NODES[i]]; k < net.first[NODES[i] + 1]; k++) if (net.to[k] === b) return net.by[k]; return -1; }));

  return {
    /** Whether a street belongs to the way. */ mine: e => mine.has(e), route: R, rise, floats, blooms, wake: WAKE, gate: START, start: R.at(LAND), lead: LAND, splitsOf: R.stars.map(q => q.s),
    get on() { return on; }, /** The clock runs. */ get live() { return live; }, get clock() { return clock; }, /** What the clock said at each star. */ get splits() { return splits; }, /** Her time, once she has arrived. */ get done() { return done; }, get s() { return s; }, get off() { return off; }, get no() { return no; }, get last() { return last; }, get news() { return news; },
    begin() { on = true; live = gone = false; clock = 0; no = -1; s = LAND; off = 0; sure = 0; splits = []; path = []; spot = null; done = null; news = []; }, stop() { on = live = false; news = []; },
    /** What she is on her way to: the gate, then the stars, the last one at home. */
    get star() { return no < 0 ? gate : R.stars[no] ?? null; },
    /** She has got the star: whether there is another one. */
    passed() { splits.push(clock); news.push({ what: 'split', no, at: clock }); no++; if (no > last) { if (done === null) arrive(clock, spot ?? path.at(-1)); on = false; } return on; },
    /** The way from where she is, over the crossings that lie ahead: { p: crossings, line, start }, or null while she is somewhere else in the city. `start`: from under her bonnet over to the middle of the street; null where the way is almost at its end. */
    ahead(x, z) { if (!on || off > BESIDE || s > (no < 0 ? first : R.stars[no].s + 8)) return null; const [at, , side] = locate(x, z), room = at + SWING < long - 70, start = room ? Array.from({ length: 9 }, (_, k) => { const u = k / 8; return R.at(at + 4 + (SWING - 4) * u, side * (1 - u * u * (3 - 2 * u))).slice(0, 2); }) : null; let i = 1; while (i < R.cum.length - 1 && R.cum[i] < (room ? at + SWING + 4 : s + 9)) i++; return { p: NODES.slice(i), line: R.line.slice(i), start }; },
    step(dt, car) {
      news = []; if (!on) return; const from = s, was = off, then = clock, [px, pz] = spot ?? [car.x, car.z], at = t => { const k = dt > 0 ? clamp((t - then) / dt, 0, 1) : 1; return [px + (car.x - px) * k, pz + (car.z - pz) * k]; }; spot = [car.x, car.z]; if (live) clock += dt; sure -= dt; [s, off] = locate(car.x, car.z); if (off > BESIDE && sure < 0) { sure = 0.4; [s, off] = locate(car.x, car.z, true); }
      const passes = m => from < m && s >= m && s - from < 40 && off < 14 && was < 20, over_ = m => clamp((s - m) / Math.max(4, Math.abs(car.speed)), 0, dt); if (no < 0 && off < 14 && s >= START && s < first) { const under = passes(START); live = gone = true; clock = under ? over_(START) : (s - START) / PACE; path = under ? [at(dt - clock)] : Array.from({ length: Math.floor(clock / BEAT) + 1 }, (_, k) => R.at(START + k * BEAT * PACE).slice(0, 2)); no = 0; news.push({ what: 'go' }); } else if (live) { const home = no === last && passes(end) ? clock - over_(end) : 1e9; for (let k = path.length; k * BEAT <= Math.min(clock, home - 1e-6); k++) path.push(at(k * BEAT)); if (home < 1e9) arrive(home, at(home)); } },
  };
  /** `p`: the place on the line where she came in. */
  function arrive(t, p) { done = t; live = false; news.push({ what: 'goal', time: t, splits: [...splits, t].slice(0, last + 1), path: [...path, p] }); }
}
