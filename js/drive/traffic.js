// Signals, cars that follow one another, people who wait for their light. Cars run along fixed curves; only our own car asks the model.
import { STEPS, STAND, WAVE, PASSERS } from './folk.js';
import { inLane, outLane, turn, bow, HUB, STOP, HALF, CURB } from './town.js';
import { dice } from './kit.js';

/** How far a body has its nose up and how far it leans to its right, in one number: the shaders take it apart again. */
export const packed = (nod, roll) => nod + 8 * Math.round(roll * 400);

const LOOK = [0.4, 0.9, 1.5, 2.2, 3, 4, 5.2, 6.6, 8.2, 10, 12.5], BOX = { sedan: [2.35, 0.92], mini: [2.0, 0.88], suv: [2.3, 0.98], van: [2.5, 1.02], truck: [3.1, 1.1], bus: [5.35, 1.28] };      // how far ahead of themselves the others look for her car; how long and wide they are, from the middle
const FAR = 64, WAIT = STOP + 2.6, KINDS = { sedan: 4.7, suv: 4.6, van: 4.95, bus: 10.6, ego: 3.9 };
const TAU = Math.PI * 2, near_ = d => ((d % TAU) + 3 * Math.PI) % TAU - Math.PI, paints = l => l.map(s => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2)), TINTS = paints(['#f4f2fb', '#c9cbe6', '#3b4486', '#e58a6f', '#8fb79f', '#d98aa0', '#fdf3e6', '#7f92ea', '#5c5f8f']), COATS = paints(['#f3e2cb', '#8fc4b0', '#7596de', '#e4785a', '#7fb08f', '#d97f98', '#b63e52', '#4a5fb8', '#bda8e2']);      // clothes; and what cars are painted with
const GOLD = [1, 0.58, 0.045], BLUE = [0.17, 0.25, 0.86];
/** Phases: 0 north–south turn left, 1 north–south ahead (people cross the east–west arms), 2 and 3 the same for east–west. */
const PLAN = [[8.4, 2.0], [7.6, 2.6], [5.8, 2.0], [7.6, 2.6]];

/** Measure a polyline and look up places on it. */
export function track(p) {
  const n = p.length, L = new Float32Array(n); for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const at = (s, k = 0) => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } const t = (s - L[lo]) / (L[hi] - L[lo] || 1); return [p[lo][0] + (p[hi][0] - p[lo][0]) * t, p[lo][1] + (p[hi][1] - p[lo][1]) * t]; };
  return { length: L[n - 1], at, points: p, pose(s, reach = 1.35) { const a = at(s - reach), b = at(s + reach), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / d, (a[1] - b[1]) / d]; }, bend(s) { const a = at(s - 2.5), b = at(s), c = at(s + 2.5), u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]); let d = Math.abs(v - u); if (d > Math.PI) d = 2 * Math.PI - d; return d / 2.5; } };
}
/** Where people can go without running into a lamp or a bench. WAITS: the lines over a crossing, and where one stands at either end of them. PATHS: on every arm along the road and round its corner: how far from the curb, from where, to where. */
const WAITS = [[17.0, -11.1, 15.0], [18.0, -11.2, 15.3], [19.2, -12.6, 14.4], [20.1, -11.3, 14.5]], PATHS = [
  [[4.0, 0.6, 24], [2.6, 1.6, 10.7], [5.2, -0.8, 7.7], [3.2, 17.9, 24]], [[2.4, 1.8, 19.3], [3.4, 9.7, 19.4], [4.1, 0.5, 7.2], [1.7, 8.6, 14.5]],
  [[2.6, 12.8, 24], [4.7, -0.8, 10.7], [3.5, 10.4, 17.6], [3.0, 1.3, 7.9]], [[2.3, 1.9, 24.2], [3.1, 5.6, 13.5], [3.4, 15.5, 23.1], [5.0, -0.8, 5.6]],
  [[3.5, 0.8, 24], [2.6, 1.7, 15.5], [4.2, 6.8, 24], [4.9, -0.8, 4.9]], [[3.4, 0.9, 19.5], [2.6, 1.5, 15.7], [4.2, 6.8, 19.5], [5.6, 8.2, 24.2]],
  [[2.6, 1.7, 24], [3.4, 0.8, 24], [4.6, 3.3, 24], [5.2, 3.4, 24]], [[3.2, 4.6, 24.2], [2.4, 13.8, 24.2], [4.2, 10.9, 24.2], [2.3, 1.9, 9.5]]];
const rotate = (k, [x, z]) => { const c = Math.cos(turn(k)), s = Math.sin(turn(k)); return [x * c + z * s, -x * s + z * c]; };
function curve(k, x0, z0, zs, x1, z1, end) { const p = [[x0, FAR], [x0, z0]]; if (zs < z0) p.push([x0, zs]); for (let i = 1; i <= 28; i++) { const t = i / 28, u = 1 - t, a = 0.62; p.push([u ** 3 * x0 + 3 * u * u * t * x0 + 3 * u * t * t * (x1 + a * (x0 - x1)) + t ** 3 * x1, u ** 3 * zs + 3 * u * u * t * (zs - a * (zs - z1)) + 3 * u * t * t * z1 + t ** 3 * z1]); } p.push([end, z1]); return track(p.map(q => rotate(k, q))); }
/** Left turn from lane i into exit lane j: the painted curve first, the change of lane only in its second half. */
function left(k, i, j) {
  const p = [[inLane(i), FAR], [inLane(i), WAIT]], D = Math.PI / 2; for (let n = 0; n <= 30; n++) p.push(bow(i - 0.5, (n / 30) * D)); for (let x = HUB[0] - 2; x > -FAR; x -= 2) p.push([x, -inLane(i)]);
  const run = track(p), a = WAIT, s0 = FAR - HUB[1], s1 = s0 + (run.length - s0 - (FAR + HUB[0])), from = s0 + 0.42 * (s1 - s0), to = s1 + 8.5, out = [], shift = inLane(i) + outLane(j);
  for (let s = 0; s <= run.length; s += s < FAR - a || s > to ? 6 : 1) { const [x, z, c, n] = run.pose(s, 0.4), u = Math.min(1, Math.max(0, (s - from) / (to - from))), d = shift * u * u * u * (u * (6 * u - 15) + 10); out.push([x - n * d, z - c * d]); }
  return track(out.map(q => rotate(k, q)));
}
const ahead = k => track([[inLane(3), FAR], [inLane(3), WAIT], [inLane(3), -FAR]].map(q => rotate(k, q)));
const right = k => curve(k, inLane(4), WAIT, 18.6, 19.4, -outLane(3), FAR);
/** The road our car takes: up to the line as usual, then exactly along the chosen sample. (`near`: a neighbour far away must not bend a short piece beyond its own end.) */
const near = (q, b, most) => { const k = Math.min(1, most / (Math.hypot(q[0] - b[0], q[1] - b[1]) || 1)); return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]; };
export const chosenRoad = points => { const p = [[inLane(2), FAR]]; for (let i = 0; i < points.length; i += 2) p.push([points[i], points[i + 1]]); p.push([-FAR, points[points.length - 1]]); const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const b = p[i], c = p[i + 1], most = 1.5 * Math.hypot(c[0] - b[0], c[1] - b[1]), a = near(p[Math.max(0, i - 1)], b, most), d = near(p[Math.min(p.length - 1, i + 2)], c, most), n = i === 0 || i === p.length - 2 ? 1 : 5; for (let k = 1; k <= n; k++) { const t = k / n; o.push(n === 1 ? c : [0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } return track(o); };

/** Starts empty: let some twenty seconds pass before anybody looks. */
/** `lifts`: how high the people carry their heads at every moment, see folk.js; `yard`: whatever else lives out here (yard.js). */
export function createTraffic(lifts, yard = null) {
  const roll = dice(4242), cars = [], people = [], stop = FAR - WAIT, made = { sedan: 0, van: 0 }, body = kind => (kind in made ? [['sedan', 'mini'], ['van', 'truck']][kind === 'van' ? 1 : 0][made[kind]++ % 2] : kind); let phase = 1, clock = 2.2, want = 1, gap = Array(16).fill(0), hold = false, hurry = false, cue = false, quiet = false, away = false, other = 1;
  const LATE = 1.5;                                              // the yellow: nobody enters any more
  const green = (k, move, soon = LATE) => { const [g] = PLAN[phase], on = clock < g - soon; return on && (move === 'left' ? phase === (k % 2 ? 2 : 0) : move === 'ahead' ? phase === (k % 2 ? 3 : 1) : phase === (k % 2 ? 0 : 2)); };
  const own = c => (c.move === 'left' ? (c.k % 2 ? 2 : 0) : c.move === 'ahead' ? (c.k % 2 ? 3 : 1) : c.k % 2 ? 0 : 2);     // the phase a car belongs to
  let busy = false;                                               // somebody from an earlier phase is still in the middle
  const state = (k, move) => { const [g] = PLAN[phase], mine = move === 'left' ? (k % 2 ? 2 : 0) : (k % 2 ? 3 : 1); return phase !== mine ? 0 : clock < g - LATE ? 2 : clock < g ? 1 : 0; };
  const signals = new Int32Array(12);

  function arrive(k, i) {
    const lane = cars.filter(c => c.k === k && c.i === i && c.s < stop + 4), last = Math.min(...lane.map(c => c.s), 1e9), room = k === 0 && i < 3 ? 2 : i === 4 ? 1 : i === 3 ? 2 : 2; if (last < 26 || lane.length >= room) return;
    if (k === 0 && i === 1 && !want) return;
    const lead = k === 0 && i < 3 && !lane.length && !(phase === 0) && !cars.some(c => c.tag === i % 2 + 1); const tag = lead ? (i === 2 ? 1 : 2) : 0; if ((k === 0 && i < 3 && ((!lane.length && !lead) || phase === 0)) || (away && tag === 1)) return;
    const r = roll(), kind = tag === 1 ? 'ego' : tag === 2 ? 'suv' : i === 3 && r < 0.16 && cars.filter(c => c.kind === 'bus').length < 2 ? 'bus' : r < 0.56 ? 'sedan' : r < 0.84 ? 'suv' : 'van', move = i < 3 ? 'left' : i === 3 ? 'ahead' : 'right', j = move !== 'left' ? 3 : k === 0 && i === 1 ? (tag ? want : 1) : i === 1 ? (roll() < 0.6 ? 1 : 2) : 3;
    cars.push({ k, i, j, move, kind, body: body(kind), tag, size: KINDS[kind], tint: tag === 1 ? GOLD : tag === 2 ? BLUE : kind === 'bus' ? COATS[1] : COATS[Math.floor(roll() * COATS.length)], path: move === 'left' ? left(k, i, j) : move === 'ahead' ? ahead(k) : right(k), exit: (k + (move === 'left' ? 1 : move === 'ahead' ? 2 : 3)) % 4, s: kind === 'bus' ? 8 : 14, v: 8.5, brake: 0 });
  }
  /** How deep a box lies in her car as it will stand in `t` seconds; below 0 they are apart. */
  const lap = (x, z, c, n, L, W, h, t) => { const dx = h.x + h.c * h.v * t - x, dz = h.z - h.n * h.v * t - z, cc = Math.abs(c * h.c + n * h.n), cn = Math.abs(c * h.n - n * h.c); return Math.min(L + h.L * cc + h.W * cn - Math.abs(dx * c - dz * n), W + h.L * cn + h.W * cc - Math.abs(dx * n + dz * c), h.L + L * cc + W * cn - Math.abs(dx * h.c - dz * h.n), h.W + L * cn + W * cc - Math.abs(dx * h.n + dz * h.c)); };
  /** Somebody who has run aside and is not back in their place yet. */
  const astray = p => p.X !== undefined && Math.abs(p.ox ?? 0) + Math.abs(p.oz ?? 0) > 0.15;
  /** How much room a car has in front of it, and how fast whatever is there goes. */
  function before(c, dt) {
    const here = c.path.length - c.s, reach = c.size / 2; let free = 1e3, vlead = 0;
    if (c.s < stop + 0.4 - (reach - 2.35) && !(green(c.k, c.move) && !busy && (c.tag !== 1 || c.go))) { free = stop - (reach - 2.35) - c.s + 0.9; if (free < 0.05) free = 0.05; }
    for (const o of cars) { if (o === c) continue; let d = 1e9; if (o.k === c.k && o.i === c.i && o.s > c.s && (c.s < stop + 6 || o.j === c.j)) d = o.s - c.s; else if (o.exit === c.exit && o.j === c.j && (c.s > stop || o.k === c.k)) { const m = here - (o.path.length - o.s); if (m > 0 && o.s > stop + 1.5) d = m; } d -= (o.size + c.size) / 2; if (d < free) { free = Math.max(0.05, d); vlead = o.v; } }
    if (c.x !== undefined) for (const p of people) { const fled = astray(p); if (!fled && !(c.s > stop - 6 && p.cross && p.going)) continue; const dx = (fled ? p.X : p.wx) - c.x, dz = (fled ? p.Z : p.wz) - c.z, u = dx * c.c - dz * c.n - reach - 0.9, v = Math.abs(dx * c.n + dz * c.c); if (u > -1 && u < 9 && v < 2.1 && u < free) { free = Math.max(0.05, u); vlead = 0; } }   // give way, and to whoever has run into the road from somebody else
    if (guest && !guest.car && c.x !== undefined) { const dx = guest.x - c.x, dz = guest.z - c.z, u = dx * c.c - dz * c.n - reach - 1.1, v = Math.abs(dx * c.n + dz * c.c); if (u > -1.5 && u < 13 && v < 1.55 && u < free) { free = Math.max(0.05, u); vlead = 0; } }
    /* As soon as somebody is about who keeps to no lane, two may meet in the middle who have different lanes in mind: whoever has less of the way before them goes first, and nobody drives into anybody who stands there. */
    if (odd.length && !c.b && c.s > stop + 1 && c.x !== undefined) {
      let held = null; const [L, W] = BOX[c.body] ?? BOX.sedan, rest = c.path.length - c.s; for (const o of cars) {
        if (o === c || o.b || o.x === undefined || o.s < stop || (hers && o.tag === 1) || (o.path === c.path) || Math.abs(o.x - c.x) + Math.abs(o.z - c.z) > 22 || (o.x - c.x) * c.c - (o.z - c.z) * c.n < -1) continue; const first = o.path.length - o.s < rest; if (!first && o.v > 0.3) continue;
        const [l, w] = BOX[o.body] ?? BOX.sedan, h = { x: o.x, z: o.z, c: o.c, n: o.n, v: 0, L: l, W: w }, at = s => { const [x, z, cs, sn] = c.path.pose(Math.min(s, c.path.length - 3), c.kind === 'bus' ? 3 : 1.35); return lap(x, z, cs, sn, L + 0.2, W + 0.2, h, 0); }, now = at(c.s);
        for (const d of LOOK) { if (d >= free) break; const deep = at(c.s + d); if (deep > 0 && deep > now + 0.03) { free = d; vlead = first ? Math.max(0, o.v * (o.c * c.c + o.n * c.n)) : 0; held = first ? null : o; break; } } }
      c.stand = held && c.v < 0.1 ? (c.stand ?? 0) + dt : 0; if (c.stand > 3 && wild) { c.stand = 0; wild.lose(held); } }      // each in the way of the other: one of them has to turn
    if (odd.length && c.x !== undefined) { let shut = false; for (const h of odd) { if (h === c.b || !(h.y > -1) || Math.abs(h.x - c.x) + Math.abs(h.z - c.z) > 30) continue; const [L, W] = BOX[c.body] ?? BOX.sedan, at = (s, t, more) => { const [x, z, cs, sn] = c.path.pose(Math.min(s, c.path.length - 3), c.kind === 'bus' ? 3 : 1.35); return lap(x, z, cs, sn, L + more, W + more, h, t); }, now = at(c.s, 0, 0.12); if (now > 0.14 && !c.b && (h.x - c.x) * c.c - (h.z - c.z) * c.n > 0) c.v = 0;
      for (const d of LOOK) { const deep = Math.max(at(c.s + d, 0, 0.24), at(c.s + d, Math.min(1.1, d / Math.max(3.5, c.v)), 0.24)); if (deep > 0 && deep > now + 0.03) { if (d < free) { free = d; vlead = Math.max(0, h.v * (h.c * c.c + h.n * c.n)); shut = h === hers && d < 4; } break; } } } c.wait = shut && c.v < 0.4 ? (c.wait ?? 0) + dt : Math.min(0, c.wait ?? 0); if (c.wait > 2.4) { c.wait = -4 - 5 * Math.abs(Math.sin(clock * 7 + c.s)); news.push({ what: 'honk', p: [c.x, 1, c.z] }); } }      // and for her car, wherever it stands, but not in silence; and for whoever has been struck
    return [free, vlead]; }
  function push(c, dt) {
    const [free, vlead] = before(c, dt);
    const bend = Math.max(c.path.bend(c.s + 1), c.path.bend(c.s + 5)), v0 = Math.min(11, Math.sqrt(3.6 / Math.max(bend, 0.012))), dv = c.v - vlead, wish = 1.5 + Math.max(0, c.v * 0.75 + (c.v * dv) / 5.2), a = Math.max(-7, 3.0 * (1 - (c.v / v0) ** 4 - (wish / free) ** 2));
    c.v = Math.max(0, c.v + a * dt); c.s += c.v * dt; c.brake += ((a < -0.8 || c.v < 0.25 ? 1 : 0) - c.brake) * Math.min(1, dt * 9);
  }

  /* ---- people: three per crossing, the rest stroll along the pavements ---- */
  for (let k = 0; k < 4; k++) for (let n = 0; n < 4; n++) people.push({ k, cross: true, side: n % 2, u: WAITS[n][0], ends: WAITS[n].slice(1), x: WAITS[n][1 + n % 2], rest: roll() * 2, speed: 2.6 + roll() * 0.5, tint: TINTS[Math.floor(roll() * TINTS.length)], step: roll() * 9 });
  const paths = PATHS.map(p => p.slice()); for (let n = 0; n < 14; n++) { const k = n % 4, b = roll() < 0.5, [off, from, to] = paths[k * 2 + (b ? 0 : 1)].shift(); people.push({ k, along: b, off, from, to, at: from + roll() * (to - from), way: roll() < 0.5 ? 1 : -1, speed: 1 + roll() * 0.5, tint: TINTS[Math.floor(roll() * TINTS.length)], step: roll() * 9 }); }
  /** Whoever meets the guest stops and turns to her; gives how far they have turned. */
  const greet = (p, x, z, a, dt) => { const far = guest?.car ? 3.3 : p.stay ? 2.7 : 1.35, met = guest && Math.abs(guest.x - x) < far && Math.abs(guest.z - z) < far && Math.hypot(guest.x - x, guest.z - z) < far && !(p.stay && p.busy); p.met = met; p.nod = Math.min(1, Math.max(0, (p.nod ?? 0) + (met ? dt * 4 : -dt * 3))); if (met) p.to = Math.atan2(z - guest.z, guest.x - x); if (!p.nod) return a; const d = ((p.to - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * p.nod * p.nod * (3 - 2 * p.nod); };
  /** They wave when they meet her, and whoever is close enough looks after her: how far the head turns. */
  const glance = (p, x, z, a, dt) => { p.hail = p.met ? (p.hail > 0 ? Math.max(1e-3, p.hail - dt) : p.greeted ? 0 : 2.3) : 0; if (p.met) p.greeted = true; else if (p.greeted && (!guest || Math.hypot(guest.x - x, guest.z - z) > 4)) p.greeted = false; const near = guest && Math.hypot(guest.x - x, guest.z - z) < 4.5, d = near ? near_(Math.atan2(z - guest.z, guest.x - x) - a) : 0, to = Math.abs(d) < 1.9 ? Math.max(-1.05, Math.min(1.05, d)) : 0; p.look += (to - p.look) * (1 - Math.exp(-dt * 5)); return p.look; };
  /** Who keeps a shop stands in it. One of them has a counter all round, and comes to the side where somebody stands. */
  function mind(p, dt) {
    const { at: [X, Y, Z], round, a } = p.stay; p.still = true; p.busy = false; if (!round) return [X, Y, Z, a];
    const near = guest && Math.hypot(guest.x - X, guest.z - Z) < 5.5; if (near) p.goal = Math.atan2(Z - guest.z, guest.x - X); else if ((p.rest -= dt) < 0) { p.rest = 4 + 5 * Math.abs(Math.sin(p.gait * 7 + p.angle)); p.goal = p.angle + 1.9 * Math.sin(p.gait * 3 + 1); }
    const d = near_(p.goal - p.angle), m = (near ? 1.5 : 0.7) / round * dt, x = X + Math.cos(p.angle) * round, z = Z - Math.sin(p.angle) * round; if (Math.abs(d) < 0.12 && !p.going) return [x, Y, z, p.face += near_(p.angle - p.face) * (1 - Math.exp(-dt * 7))];
    p.going = Math.abs(d) > 0.03; p.busy = p.going; p.still = !p.going; p.angle += Math.sign(d) * Math.min(Math.abs(d), m); p.gait += Math.min(Math.abs(d), m) * round * 5.2; p.face += near_(p.angle + Math.sign(d) * Math.PI / 2 - p.face) * (1 - Math.exp(-dt * 9)); return [x, Y, z, p.face];
  }
  function walk(p, dt) {
    if (p.stay) return mind(p, dt); if (p.met) dt = 0;
    if (p.cross) {
      const free = phase === (p.k % 2 ? 1 : 3) && clock > 0.7 && clock < 2.6 && !hurry && !busy && !cars.some(c => c.v > 1 && Math.hypot(c.x - p.wx, c.z - p.wz) < 11), goal = p.ends[1 - p.side], waiting = p.rest > 0 || (!p.going && !free);
      p.still = waiting; if (p.rest > 0) p.rest -= dt; else if (p.going || free) { p.going = true; const d = goal - p.x, m = p.speed * 1.25 * dt; p.gait += m * 2.9; if (Math.abs(d) <= m) { p.x = goal; p.side = 1 - p.side; p.going = false; p.rest = 1 + roll() * 5; } else p.x += Math.sign(d) * m; p.step += dt * 11; p.face = Math.sign(d) || p.face; }
      const [x, z] = rotate(p.k, [p.x, p.u]); p.wx = x; p.wz = z; const up = p.x > 14 || p.x < -10.7 ? CURB : 0; return [x, up, z, turn(p.k) + ((p.face ?? 1) > 0 ? 0 : Math.PI)];
    }
    p.at += p.way * p.speed * dt; p.gait += p.speed * dt * 4.8; if (p.at > p.to) p.way = -1; if (p.at < p.from) p.way = 1; p.step += dt * 7;
    const q = p.along ? [-10.7 - p.off, 14 + 1.5 + p.at] : [-10.7 - 1.5 - p.at, 14 + p.off], [x, z] = rotate(p.k, q); return [x, CURB, z, turn(p.k) + (p.along ? (p.way > 0 ? -Math.PI / 2 : Math.PI / 2) : (p.way > 0 ? Math.PI : 0))];
  }

  let guest = null, hers = null, news = [], wild = null; const odd = [];      // somebody who walks about here; our car, once she drives it herself; what becomes of those she runs into (strays.js), and every car that is not on its lane just now
  /** A car comes this way, or stands there: whoever is where it will be in a moment runs aside, to where there is room, and comes back when it has gone. */
  function dodge(p, x, z, dt) {
    p.ox ??= p.oz = p.flee = 0; let shy = false, w = null, least = 28; for (const h of odd) { if (Math.abs(h.y) > 9) continue; const X = x + p.ox - h.x, Z = z + p.oz - h.z, a = Math.abs(X * h.c - Z * h.n) - h.L, b = Math.abs(X * h.n + Z * h.c) - h.W, d = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)); if (d < least) { least = d; w = h; } } /* the one whose side is closest */ if (w && !p.stay) {
      const X = x + p.ox - w.x, Z = z + p.oz - w.z, u = X * w.c - Z * w.n, v = X * w.n + Z * w.c, fast = Math.abs(w.v), to = w.v < -0.3 ? -1 : 1, side = w.W + 0.62 + 0.4 * (w.slip ?? 0); if (Math.abs(v) < side && u * to > -w.L - 0.35 && u * to < w.L + 1.1 + fast * 0.95) {
        const end = w.L + 0.55, one = Math.abs(p.flee) === 1 ? p.flee : v < 0 ? -1 : 1, sides = [one, -one], spots = [...sides.map(s => [u, s * side, s]), ...(fast < 2.5 ? [[-to * end, v, 2], [-to * end, side, 2], [-to * end, -side, 2], [to * end, v, 2], [to * end, side, 2], [to * end, -side, 2]] : [])], put = ([m, n]) => [w.x + w.c * m + w.n * n, w.z - w.n * m + w.c * n], goal = spots.find(q => w.room(...put(q))); p.flee = goal ? goal[2] : 0;
        if (goal) { shy = true; const [a, b] = put(goal), dx = a - x - p.ox, dz = b - z - p.oz, d = Math.hypot(dx, dz), m = Math.min(d, dt * (fast > 2 ? 6.5 : 1.7)); if (d > 1e-4) { p.ox += dx / d * m; p.oz += dz / d * m; p.gait += m * 3.4; } }
      } else p.flee = 0; if (Math.hypot(X, Z) < 4) shy = true;
      /* never into a car, and never through one, however many there are */
      const all = astray(p) ? [...odd.filter(h => h !== hers), ...cars.filter(c => !c.b && c.x !== undefined && !(hers && c.tag === 1) && Math.abs(c.x - p.X) + Math.abs(c.z - p.Z) < 9).map(c => { const [L, W] = BOX[c.body] ?? BOX.sedan; return { x: c.x, z: c.z, y: 0, c: c.c, n: c.n, v: c.v, L, W }; }), ...(hers ? [hers] : [])] : odd;
      for (let t = 0; t < 2; t++) for (const h of all) { const X = x + p.ox - h.x, Z = z + p.oz - h.z, u = X * h.c - Z * h.n, v = X * h.n + Z * h.c, a = h.L + 0.14 - Math.abs(u), b = h.W + 0.16 - Math.abs(v); if (a <= 0 || b <= 0 || Math.abs(h.y) > 9) continue; shy = true; const fast = Math.abs(h.v); let du = 0, dv = 0; if (fast < 0.4 && a < b) du = (u < 0 ? -1 : 1) * a; else { const s = h === w && Math.abs(p.flee) === 1 && fast > 0.4 ? p.flee : v < 0 ? -1 : 1; dv = s * (h.W + 0.16) - v; } p.ox += h.c * du + h.n * dv; p.oz += h.c * dv - h.n * du; } }
    if (!shy && (p.ox || p.oz)) { const d = Math.hypot(p.ox, p.oz), m = Math.min(d, dt * 1.1); p.ox -= p.ox / d * m; p.oz -= p.oz / d * m; if (d < 0.01) p.ox = p.oz = 0; } }
  const out = { sedan: [], mini: [], suv: [], van: [], truck: [], bus: [], ego: [], man: [] }; people.forEach((p, i) => { p.who = (i * 5 + 3) % PASSERS; p.gait = i * 1.7; p.look = p.hail = 0; }); lifts.forEach((l, n) => { out['h' + n] = []; l.forEach((_, m) => { out[`f${n}${m}`] = []; }); }); if (yard) Object.assign(out, yard.out);
  /** `lives`: things the models know of, { what, at, a, … }. */
  const settle = (lives, home = 0) => { for (const l of lives) if (l.what === 'keeper') people.push({ stay: l, who: l.who, home, tint: TINTS[Math.floor(Math.abs(l.at[0] * 7 + l.at[2] * 3)) % TINTS.length], gait: 0, look: 0, hail: 0, angle: l.a, face: l.a, goal: l.a, rest: 3 }); if (!home) yard?.add(lives); };
  /** Who lives in house `no`; null: it is closed again. */
  const move = (no, lives) => { for (let i = people.length - 1; i >= 0; i--) if (people[i].home === no) people.splice(i, 1); if (lives) settle(lives, no); };
  const api = {
    cars, signals, out, yard, settle, move, /** Somebody on foot, { x, z } or null: cars stop for them. */ set walker(v) { guest = v; }, /** What becomes of cars that are struck: { step(c, dt) }. */ set wild(v) { wild = v; }, before, /** Something to be heard. */ tell(n) { news.push(n); }, /** Our car goes where she wants, { x, y, z, c, n, v, brake, L, W, room(x, z) }; null: it is at its line. */ set free(v) { hers = v; }, get free() { return hers; }, /** What has been heard since the last time somebody asked. */ get news() { const n = news; news = []; return n; },
    /** How far it is from the front of her car, or from its rear when it goes backwards, to somebody who has not got out of the way yet. */ ahead(w) { let least = 99; const to = w.v < 0 ? -1 : 1; for (const p of people) if (p.X !== undefined && !p.stay && !p.home) { const X = p.X - w.x, Z = p.Z - w.z, u = (X * w.c - Z * w.n) * to; if (u > 0 && Math.abs(X * w.n + Z * w.c) < w.W + 0.28) least = Math.min(least, u - w.L - 0.3); } return least; }, get people() { return people; }, get phase() { return phase; }, get clock() { return clock; }, get want() { return want; }, set hold(v) { hold = v; }, set hurry(v) { hurry = v; }, /** All lights stay red once the current turn is over. */ set quiet(v) { quiet = v; }, /** Our car is on its way and no other of its kind comes. */ set away(v) { away = v; }, /** Let the left turns go next. */ cue() { cue = true; },
    get ego() { return cars.find(c => c.tag === 1); }, get mate() { return cars.find(c => c.tag === 2); },
    /** Where the car beside us is heading: 0 there is none, 1 the first exit lane, 2 the middle one. */
    set want(w) { if (w === want) return; want = w; const m = cars.find(c => c.tag === 2); if (m && m.s < stop + 1) { if (!w) { cars.splice(cars.indexOf(m), 1); for (const c of cars.slice()) if (c.k === 0 && c.i === 1 && c.s < stop + 1) cars.splice(cars.indexOf(c), 1); } else { m.j = w; m.path = left(0, 1, w); } } },
    /** Our car stands at its line; with `alone` there is nobody else on the road. */
    seat(alone) {
      hers = null; if (alone) { cars.length = 0; phase = 1; clock = 2.2; gap.fill(0.6); quiet = hurry = cue = false; } else for (let n = cars.length - 1; n >= 0; n--) { const c = cars[n]; if (c.tag === 1 || c.tag === 3 || (c.k === 0 && c.i === 2 && c.s < stop + 6)) cars.splice(n, 1); }
      cars.push({ k: 0, i: 2, j: 3, move: 'left', kind: 'ego', body: 'ego', tag: 1, size: KINDS.ego, tint: GOLD, path: left(0, 2, 3), exit: 1, s: stop, v: 0, brake: 1 }); if (phase === 0) { phase = 1; clock = PLAN[1][0]; } this.step(1e-4);
    },
    /** Whether our car is standing at the line, waiting for its light. */
    get waiting() { const e = this.ego; return !!e && e.s > stop - 1.2 && e.s < stop + 0.6 && e.v < 0.3; },
    get open() { return green(0, 'left', 3.4); },
    /** Every light is red and there is nobody in the middle except our car. */
    get clear() { const [g, r] = PLAN[phase]; return clock >= g + r && !people.some(p => p.going) && !cars.some(c => !c.led && c.s > stop + 1.5 && c.path.length - c.s > FAR - 22); },
    /** Our car takes this road. With `s` and `v` the film says how far it has come and how fast it is, and the others go by that. */
    drive(road, j = 3, s, v) { const e = this.ego; if (!e) return; if (!e.go) { e.path = road; e.j = j; e.go = true; for (const c of cars) if (c.b) { const [x, z, cs, sn] = c.path.pose(c.s, 1.35); c.off = { x: c.b.x - x, z: c.b.z - z, a: near_(c.b.yaw - Math.atan2(sn, cs)), y: c.b.y, fast: 5 }; c.b = null; } } if (s !== undefined) { e.led = true; e.s = s; e.v = v; } },
    leave() { const n = cars.findIndex(c => c.led); if (n >= 0) cars.splice(n, 1); },
    step(dt) {
      clock += dt; const [g, r] = PLAN[phase]; if ((hurry || cue || quiet) && phase && clock > 3.6 && clock < g - LATE) clock = g - LATE; if (clock > g + r && quiet) clock = g + r; else if (clock > g + r) { clock = 0; if (phase) other = phase; phase = phase && !hold && (hurry || cue || phase === 3) ? 0 : (other % 3) + 1; cue = false; }
      for (let k = 0; k < 4; k++) { signals[k] = state(k, 'left'); signals[4 + k] = state(k, 'ahead'); signals[8 + k] = phase === (k % 2 ? 1 : 3) && clock < PLAN[phase][0] - 1.5 ? 2 : 0; }
      for (let n = 0; n < 16; n++) { gap[n] -= dt; if (gap[n] < 0) { gap[n] = 0.5 + roll() * 1.6; arrive(n >> 2, (n & 3) + 1); } }
      busy = cars.some(c => own(c) !== phase && c.s > stop + 1.5 && c.path.length - c.s > FAR - 22);
      odd.length = 0; for (const c of cars) if (c.b) odd.push(c.b); if (hers) odd.push(hers);      // hers last: whoever is caught between two of them gets out of her way in any case
      for (const c of cars) { if (hers && c.tag === 1) c.v = hers.v; else if (c.b) wild.step(c, dt); else if (!c.led) push(c, dt); if (c.tag === 1 && c.s > stop + 20 && !c.led) c.tag = 3; if (c.tag === 2 && c.s > stop + 20) c.tag = 0; } for (let n = cars.length - 1; n >= 0; n--) if (cars[n].s > cars[n].path.length - 6 || cars[n].fade === 0 || cars[n].b && Math.max(Math.abs(cars[n].b.x), Math.abs(cars[n].b.z)) > HALF - 0.05) cars.splice(n, 1);
      for (const k in out) out[k].length = 0;
      for (const c of cars) { const own = hers && c.tag === 1 ? hers : null, b = own ? null : c.b; let [x, z, cs, sn] = own ? [own.x, own.z, own.c, own.n] : b ? [b.x, b.z, b.c, b.n] : c.path.pose(c.s, c.kind === 'bus' ? 3 : 1.35), y = own?.y ?? b?.y ?? 0, tilt = own?.tilt ?? 0;
        if (b) { const a = Math.abs(b.tilt ?? 0), n = Math.abs(b.nod ?? 0); y += Math.max(0, a - 0.05) * b.W * 0.8 + Math.max(0, n - 0.04) * b.L * 0.5; tilt = packed(b.nod ?? 0, b.tilt ?? 0); } else if (c.off) { const o = c.off, k = Math.exp(-c.v * dt / 4.5 - dt * (o.fast ?? 0)), e = Math.cos(o.a *= k), f = Math.sin(o.a); x += o.x *= k; z += o.z *= k; y = o.y *= k; [cs, sn] = [cs * e - sn * f, sn * e + cs * f]; if (Math.abs(o.x) + Math.abs(o.z) + Math.abs(o.a) < 0.004) c.off = null; }      // it has found its lane, and little by little its middle
        c.x = x; c.z = z; c.c = cs; c.n = sn; const grown = own ? 1 : Math.min(1, (HALF - Math.max(Math.abs(x), Math.abs(z))) / (c.size / 2 + 0.1)) * (c.fade ?? 1); if (grown > 0.02) out[c.body].push(x, y, z, grown, cs, sn, own ? own.brake : c.brake, tilt, ...c.tint, c.tag); }
      for (const p of people) { let [x, y, z, b] = walk(p, dt); if (odd.length || p.ox || p.oz) { dodge(p, x, z, dt); x += p.ox; z += p.oz; } p.X = x; p.Z = z; const a = greet(p, x, z, b, dt); out.man.push(x, y, z, 1, Math.cos(a), Math.sin(a), 0, 0, ...p.tint, 0);
        const m = p.met ? (p.hail > 0.35 && p.hail < 2 ? WAVE + (Math.floor(p.hail * 3.4) % 2) : STAND) : p.still ? STAND : Math.floor((p.gait / TAU) * STEPS) % STEPS, c = p.who, b_ = a + glance(p, x, z, a, dt), in_ = p.home ? -1 : 0; out[`f${c}${m}`].push(x, y, z, 1, Math.cos(a), Math.sin(a), in_, 0, ...p.tint, 0); out['h' + c].push(x, y + lifts[c][m], z, 1, Math.cos(b_), Math.sin(b_), in_, 0, ...p.tint, 0); }      // -1: under a roof
      yard?.step(dt, guest, out.man);
    },
  };
  return api;
}
