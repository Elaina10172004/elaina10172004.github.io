// Four scenes on one line of time: a painting of Elaina on her car, the same car standing in a real street, the junction as a planner
// sees it, and the city around it, seen from higher and higher until night has come and a search finds the way through it. `t` is always the place on this film in seconds; it can be moved both ways.
import { createRenderer, mood, between } from './render.js';
import { HALF, outLane } from './town.js';
import { order } from './maker.js';
import { look as aim, lens, mul, ortho } from './kit.js';
import { loadFlow } from './flow.js';
import { createYard } from './yard.js';
import { createTraffic, chosenRoad, track } from './traffic.js';
import { VIEW } from './city.js';
import { search, nearest } from './search.js';
import { NODES, STARS } from '../race/route.js';
import { strike, buried } from './relief.js';
import { createNight, looked } from './night.js';
import { createHomes } from './homes.js';
import { createWalker } from './walker.js';
import { createSpells } from './spells.js';
import { createBlaze } from './blaze.js';
import { createDriver, forward, leap, MOVE, WHEEL } from './driver.js';
import { createMist } from './mist.js';
import { createFires } from './fires.js';
import { CUES } from '../cues.js';
import { tone, light } from '../palette.js';
import { picture, numbers, rehearsal, frame as breath } from '../gl.js';

const { painted: PAINTED, wipe: WIPE, walk: WALK, lift: LIFT, aside: ASIDE, plane: PLANE, think: THINK, go: GO, climb: CLIMB, again: AGAIN, lights: LIGHTS, melt: MELT, swap: SWAP, seek: SEEK, leave: LEAVE, end: END } = CUES;
const HASTE = 2.9, LONG = SEEK[1] - SEEK[0], TRACE = [0.05, 0.65], AFTER = LEAVE - SEEK[1], POP = 1.15, SHORT = 8, WITS = 2.2, TOWN = 900, RAINY = [0.86, 0.50], LAMPS = [0.72, 0.52, 0.34], AMBER = new Int32Array(12).fill(1), DARK = new Int32Array(12).fill(3);      // how much faster our car leaves than it would; seconds a search takes, then the way back along the trail, then our car sets off; how long before a search its star comes out; how many metres before the crossing where the search begins our car stands; how fast it thinks; from how far away whoever drives through the city sees the junction as it is; how much darker its pavements and its streets are when they are wet; what its lamps give to the leaves

const ART = { wide: 'assets/street.webp', tall: 'assets/street-tall.webp' }, STROKES = 6, PACE = 0.42;                        // the broad strokes that lay the painting down, one after the other
const unit = t => Math.min(1, Math.max(0, t)), soft = t => { t = unit(t); return t * t * t * (t * (6 * t - 15) + 10); }, span = (a, b, t) => soft((t - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t, part = ([a, b], t) => unit((t - a) / (b - a));
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** Slow at both ends, steady in between. */
const steady = (t, a = 0.3, b = 0.42) => { t = unit(t); const v = 1 / (1 - (a + b) / 2); return t < a ? (v * t * t) / (2 * a) : t > 1 - b ? 1 - (v * (1 - t) ** 2) / (2 * b) : v * (t - a / 2); };
const LAMPLIT = { dir: [-0.42, 0.72, 0.55], sun: [1.75, 1.55, 1.32], s0: [0.40, 0.42, 0.74], s1: [0, 0.03, 0.12], s2: [0.10, 0.08, 0.10], side: [-1, 0, 0], bounce: [0.22, 0.17, 0.16], lamp: [0, 0, 0], night: 0.35, lit: 0, expose: 1.5 };
const shades = q => q.split(' ').flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)), DUSK = shades('#7466b6 #9a80c6 #c79bcb #efb4bd #ffd3b0 #fff3da'), MOONSHINE = shades('#1c2058 #2c3278 #4a51a4 #777ecf #aeb4f1 #eceeff');
const BY_DAY = ['#4a5bd0', '#13907c', '#cf4a77'].map(rgb), BY_NIGHT = ['#a3b2ff', '#7fe3ca', '#ff9dbd'].map(rgb);
const TOUCH = matchMedia('(pointer: coarse)').matches, LARGE = navigator.deviceMemory ?? 6 /* not every browser tells */, MOST = TOUCH ? 2 : LARGE >= 8 ? 6 : 3, HANDS = MOST > 3 && navigator.hardwareConcurrency >= 6 ? 2 : 1, EARLY = !TOUCH && LARGE > 4;      // how many houses can be open at a time, how many are furnished at once, and whether that is done before anybody comes near
const N = 44, STEPS = 24, RAD = Math.PI / 180, TAU = Math.PI * 2, SLANT = 158 * RAD, OFF = 56, DONE = [1, 0, 0, -999], BARE = [1, 0, 0, 999], BAND = 0.27, MOONLIT = mood(21.6);
/* The painting's camera and the place where the walk around her ends, on wide and on tall screens; `art` is the shape of the painting. */
const SHOTS = {
  wide: { art: 1.5, pic: { az: -57, el: -3.4, dist: 8.8, at: [5.72, 1.36, 24.35], fov: 28 }, near: { az: -14, el: 8, dist: 7.4, at: [5.4, 1.25, 24.5] } },
  tall: { art: 2 / 3, pic: { az: -57, el: -3.4, dist: 13.2, at: [5.45, 2.5, 24.3], fov: 34 }, near: { az: -24, el: 11, dist: 15, at: [5.4, 1.9, 24.4] } },
};
const EYE = [-0.17, 0.43, -0.30];                                              // the seat behind the wheel; her eyes are 0.70 above it, just under the frame of the windscreen
const KINDS = ['sedan', 'mini', 'ego', 'suv', 'van', 'truck', 'bus'], person = kind => /^[fh]\d/.test(kind);
const stroked = (t, i) => { const u = unit((t - i * PACE) / PACE); return mix(u, u * u * (3 - 2 * u), 0.7); };

export async function createDrive(canvas, { still = false } = {}) {
  let hung = innerWidth < innerHeight && innerWidth <= 900 ? 'tall' : 'wide'; const url = f => new URL(f, document.baseURI).href, large = numbers(['assets/sky.webp', 'assets/signs.webp', ART[hung]]), wait = [order(url('assets/elaina.bin'), HANDS), loadFlow('assets/turn.bin'), picture('assets/elaina-face.webp').catch(() => null), large.pop().catch(() => null)], [sky, signs] = await Promise.all(large);
  const R = await createRenderer(canvas, { sky, signs, early: EARLY && !still }); if (!R) return null; const { gl } = R, [{ town, dolls, cars: shapes, folk, yard: small, net, city, backs, rooms, tread }, flow, face, painting] = await Promise.all(wait), SEAT = dolls.seat, driver = createDriver(dolls.body);
  const FACE = [0, dolls.face[1] * dolls.size + dolls.seat[1], -dolls.face[0] * dolls.size * 1.28, dolls.seat[0] + 0.02]; if (face) R.setFace(face, FACE); await breath(); if (painting) await R.setArt(painting); await breath(); const tails = l => l.map(q => Object.assign(R.painter.greens(q), { of: q.of, at: q.at })), wreaths = tails(town.greens.tails), greens = [R.painter.greens(town.greens), ...wreaths]; await breath();
  const later = [], ground = R.mesh(town.mesh, false, later); await breath(); for (const _ of R.pour(later)) await breath();
  const open = Object.create(ground, { count: { value: town.mesh.front } });       // the same without the plain walls at the back
  const cars = {}; for (const k of KINDS) { cars[k] = R.mesh(k === 'ego' ? dolls.car : shapes[k], true); await breath(); } { let n = 0; const all = { ...folk.shapes, ...small }; for (const k in all) { cars[k] = R.mesh(all[k], true); if (/^i\d/.test(k)) cars[k].quiet = true; if (/^(broom|rocket|cat\d)$/.test(k)) cars[k].free = true /* may leave the island */; if (++n % 10 === 0) await breath(); } } const girl = [R.mesh({ ...dolls.body, pos: driver.pos, dir: driver.dir, lin: driver.lin }, true), R.mesh(dolls.head, true)], own_ = driver.sleeves(), sleeves = R.mesh(own_.mesh, true) /* all she sees of herself while she drives */; for (const m of [cars.ego, ...girl, sleeves]) m.doll = true; const pane = R.mesh(dolls.glass, true); pane.glass = pane.clear = true; await breath();
  const T = createTraffic(folk.lifts, createYard()); T.settle(town.lives); for (let i = 0; i < 900; i++) { T.step(1 / 40); if (i % 45 === 44) await breath(); } const bakeSome = R.bake(ground, town.mesh, [ground], greens), lamps = new Float32Array(48); town.lamps.forEach((p, i) => lamps.set(p, i * 3)); await breath();
  const dark = await createNight(gl, { net, town: city }), mist = await createMist(gl), blaze = still ? null : createBlaze(gl, TOUCH);

  let W = 0, H = 0, room = { share: 1, right: 0.34, reach: 0.3, words: [0.3, 0.5], floor: 0.045, foot: 0.1 }, sharp = 1, baked = false, clock = 0, mind = null, view = null, right = [1, 0, 0], up = [0, 1, 0], last = 0, level = [right, up], pace = 0.0167, frames = 0, M = null, moodAt = -1, posed = false, patience = 0, gust = 0, empty = false, ride = null, start = 0, seenAt = 0, extra = 0, job = null, spare = null, home = null, hazeAt = -1, hazy = false, alone = 0, gate = 1, zoom = 3.4, seen = null, nearer = 1.25, reach = () => 1.25, lean = 34, rear = null, fit = null, run = null, hired = null, toyAt = null;      // gate: the crossing on the road out of the junction where our car stops; zoom: how much smaller everything becomes on the way up, as a logarithm; seen: the camera of the last picture; nearer: how much larger things are for a visitor who has clicked on them, as a logarithm; reach: the same for somebody who wants to see so many metres; lean: how steeply one looks down on the island, in degrees; rear: the other sides of the houses, for visitors who turn the island, fit: what makes them ready; run: the race through the city, see race/run.js, once somebody has asked for it; toyAt: where our car is on the map
  let lookedAt = 0, dry = null /* what the rehearsal shows in place of the houses */; const homes = still ? null : createHomes({ R, ask: rooms, hands: HANDS, live: (no, lives) => T.move(no, lives) }); homes?.shell(open, town.mesh.front, town.mesh.shuts, wreaths); const bronze = town.spots.filter(g => g.kind === 'gong').flatMap(g => [...g.at, 1, 0, 1, 0, 0, 1, 1, 1, 0]) /* the bell in the tower, when nothing moves */, magic = homes && blaze && createSpells(blaze), walker = homes && createWalker({ homes, traffic: T, tread, seat: EYE, magic }); walker?.yard(town.spots); magic?.step(0, walker); const fires = magic ? createFires(blaze) : null;      // who walks about in all this
  const P = { data: new Float32Array(240000), low: 0, end: 0 }, S = { data: new Float32Array(11 * 4600), n: 0 };

  /* ---- what the model does ---- */
  const D = flow.waypoints * 2, roll = Math.random, lane = z => [1, 2, 3].reduce((b, j) => (Math.abs(z - outLane(j)) < Math.abs(z - outLane(b)) ? j : b), 1);
  function think(all) {
    const run = flow.start(N, T.want, roll), tape = [run.points.slice()]; mind = { run, tape, age: 0, ready: false, gone: 0, lanes: null, want: T.want };
    if (all) while (!learn());
  }
  /** One more step of the flow; true when every sample has arrived and one is chosen. */
  function learn() {
    const m = mind, k = m.tape.length; if (m.lanes) return true;
    m.run.flow(k / STEPS); m.tape.push(m.run.points.slice()); if (k < STEPS) return false;
    const end = m.run.points, z = i => end[i * D + D - 5]; m.lanes = Array.from({ length: N }, (_, i) => lane(z(i)));
    const good = m.lanes.map((_, i) => i).filter(i => Math.abs(z(i) - outLane(m.lanes[i])) < 0.4 && !(m.want && m.lanes[i] < 2)), pick = good.length ? good[Math.floor(roll() * good.length)] : 0;
    m.pick = pick; m.road = chosenRoad(end.subarray(pick * D, pick * D + D)); return true;
  }

  /* ---- the back of the island: nobody needs it before somebody turns the island by hand ---- */
  backs?.then(b => { if (b) { town.relief = b.relief; T.settle(b.lives); walker?.yard(b.spots); } if (b && !still) fit = (function* () { const list = [], m = R.mesh(b.mesh, false, list); yield; for (const _ of R.pour(list)) yield; const leaves = R.painter.greens(b.greens); yield; const step = R.bake(m, b.mesh, [open, m], [...greens, leaves], { N: 72, first: false }); while (!step(1)) yield; const more = tails(b.greens.tails); rear = { built: [open, m], greens: [...greens, leaves, ...more], shine: b.shine }; homes?.shell(m, b.mesh.t, b.mesh.shuts, more); if (homes) homes.around = () => ({ list: rear.built, greens: rear.greens, base: `2:${rear.greens.length}` }); })(); });
  /** One more piece of it; true once there is nothing left to do. */
  const equip = () => { if (!fit) return !!rear; if (fit.next().done) fit = null; return !fit; };

  /* ---- drawing helpers ---- */
  function corner(x, y, z, u, v, c, a, kind) { const d = P.data, o = P.end; if (o + 10 > d.length) return; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = u; d[o + 4] = v; d[o + 5] = c[0]; d[o + 6] = c[1]; d[o + 7] = c[2]; d[o + 8] = a; d[o + 9] = kind; P.end = o + 10; }
  /** A rectangle on the road, turned by (cos, sin); u runs along it. */
  function flat(kind, x, y, z, hx, hz, c, s, col, a, u0 = -1) { for (const [u, v] of [[u0, -1], [1, -1], [1, 1], [u0, -1], [1, 1], [u0, 1]]) corner(x + u * hx * c + v * hz * s, y, z - u * hx * s + v * hz * c, u, v, col, a, kind); }
  function facing(kind, p, r, col, a) { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corner(p[0] + (right[0] * u + up[0] * v) * r, p[1] + (right[1] * u + up[1] * v) * r, p[2] + (right[2] * u + up[2] * v) * r, u, v, col, a, kind); }
  /* There may be thousands of these, so they only take numbers: a patch that looks at the camera, and a trail of light, brightest at its second end. */
  const QUAD = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
  function dot(kind, x, y, z, r, R, G, B, a) { const d = P.data; let o = P.end; if (o + 60 > d.length) return; const ax = right[0] * r, ay = right[1] * r, az = right[2] * r, bx = up[0] * r, by = up[1] * r, bz = up[2] * r; for (let i = 0; i < 12; i += 2) { const u = QUAD[i], v = QUAD[i + 1]; d[o] = x + ax * u + bx * v; d[o + 1] = y + ay * u + by * v; d[o + 2] = z + az * u + bz * v; d[o + 3] = u; d[o + 4] = v; d[o + 5] = R; d[o + 6] = G; d[o + 7] = B; d[o + 8] = a; d[o + 9] = kind; o += 10; } P.end = o; }
  function comet(px, py, pz, x, y, z, w, R, G, B, a) {
    const d = P.data, dx = x - px, dy = y - py, dz = z - pz, k = Math.sqrt(dx * dx + dy * dy + dz * dz); let o = P.end; if (o + 60 > d.length || k < 1e-5) return; const [ex, ey, ez] = seen.eye, fx = ex - x, fy = ey - y, fz = ez - z; let nx = dy * fz - dz * fy, ny = dz * fx - dx * fz, nz = dx * fy - dy * fx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-6) return; nx *= w / l; ny *= w / l; nz *= w / l; const h = (w * 0.8) / k, X = x + dx * h, Y = y + dy * h, Z = z + dz * h;
    for (let i = 0; i < 12; i += 2) { const front = QUAD[i] > 0, v = QUAD[i + 1]; d[o] = (front ? X : px) + nx * v; d[o + 1] = (front ? Y : py) + ny * v; d[o + 2] = (front ? Z : pz) + nz * v; d[o + 3] = front ? 1 : 0; d[o + 4] = v; d[o + 5] = R; d[o + 6] = G; d[o + 7] = B; d[o + 8] = a; d[o + 9] = 11; o += 10; } P.end = o;
  }
  /** The wing of a butterfly at p: `out` is the way to its tip, `head` half of its depth. */
  function wing(p, out, head, c, a) { for (let i = 0; i < 12; i += 2) { const u = (QUAD[i] + 1) / 2, v = QUAD[i + 1]; corner(p[0] + out[0] * u + head[0] * v, p[1] + out[1] * u + head[1] * v, p[2] + out[2] * u + head[2] * v, u, v, c, a, 9.25); } }
  /** A cloud of that size in the sky; `s`, from 0 to 1, tells which one. It stays level, however the eye is held. */
  function cloud(p, r, s, col, a) { const [x, y] = level; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corner(...p.map((q, i) => q + (x[i] * u + y[i] * v * 0.72) * r), u, v, col, a, 12 + s); }
  function ribbon(kind, road, from, to, half, col, a, y) {
    let p = null; for (let s = from; ; s += 1.1) { const e = Math.min(s, to), [x, z, c, n] = road.pose(e, 0.8), q = [x - n * half, z - c * half, x + n * half, z + c * half, e]; if (p) { const f = Math.min(1, (e - from) / 2), g = Math.min(1, (p[4] - from) / 2); corner(p[0], y, p[1], p[4], -1, col, a * g, kind); corner(p[2], y, p[3], p[4], 1, col, a * g, kind); corner(q[2], y, q[3], e, 1, col, a * f, kind); corner(p[0], y, p[1], p[4], -1, col, a * g, kind); corner(q[2], y, q[3], e, 1, col, a * f, kind); corner(q[0], y, q[1], e, -1, col, a * f, kind); } p = q; if (s >= to) break; }
  }
  function stroke(ax, ay, az, bx, by, bz, w, c, a) { const d = S.data, o = S.n * 11; if (o + 11 > d.length) return; d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = bx; d[o + 4] = by; d[o + 5] = bz; d[o + 6] = w; d[o + 7] = c[0]; d[o + 8] = c[1]; d[o + 9] = c[2]; d[o + 10] = a; S.n++; }
  const project = (x, y, z, v = view) => { const w = v[3] * x + v[7] * y + v[11] * z + v[15]; return { x: ((v[0] * x + v[4] * y + v[8] * z + v[12]) / w * 0.5 + 0.5) * W, y: (0.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * 0.5) * H }; };

  /** The samples on their way from noise to paths; when one has been chosen, the others go. */
  function paintMind(cols, gold, ink, fade) {
    const m = mind, t = soft((m.age - 0.55) / 2.9), at = t * STEPS, k = Math.min(m.tape.length - 1, Math.floor(at)), k1 = Math.min(m.tape.length - 1, k + 1), f = Math.min(1, at - k), A = m.tape[k], B = m.tape[k1];
    const chosen = span(3.9, 4.6, m.age), leave = 1 - unit((m.gone - 0.2) / 1.4), born = unit(m.age / 0.45) * fade * leave, line = span(0.42, 0.97, t) * 0.62 * (1 - chosen) * born, spots = mix(0.95, 0.34, span(0.55, 1, t)) * (1 - chosen) * born;
    if (born <= 0 || chosen >= 1) return; const x = i => mix(A[i], B[i], f), broad = mix(1, 1.35, unit(W / 1600));
    for (let i = 0; i < N; i++) {
      const col = m.lanes ? cols[m.lanes[i] - 1] : ink, o = i * D, a = spots * (0.75 + 0.25 * Math.sin(i * 7)); for (let q = 0; q < D; q += 2) { const px = x(o + q), pz = x(o + q + 1); if (Math.abs(px) < HALF && Math.abs(pz) < HALF) flat(5, px, 0.07, pz, 0.54, 0.54, 1, 0, col, a); }
      if (line > 0.01) for (let q = 0; q < D - 2; q += 2) { const g = d => x(o + Math.max(d & 1, Math.min(D - 2 + (d & 1), d))); let ax = g(q), az = g(q + 1); for (let n = 1; n <= 3; n++) { const u = n / 3, spline = e => 0.5 * (2 * g(q + e) + (g(q + 2 + e) - g(q - 2 + e)) * u + (2 * g(q - 2 + e) - 5 * g(q + e) + 4 * g(q + 2 + e) - g(q + 4 + e)) * u * u + (3 * g(q + e) - g(q - 2 + e) - 3 * g(q + 2 + e) + g(q + 4 + e)) * u * u * u), bx = spline(0), bz = spline(1); if (Math.abs(ax) < HALF && Math.abs(bx) < HALF && Math.abs(az) < HALF) stroke(ax, 0.08, az, bx, 0.08, bz, 1.25 * broad, col, line); ax = bx; az = bz; } }
    }
  }

  /** Leaves from the yellow trees: they hang still while time does. */
  function leaves(t) {
    const show = span(WIPE[0], WIPE[0] + 0.3, t) * (1 - span(LIFT[0] + 1.2, LIFT[0] + 3, t)); if (show <= 0) return; const gold = [0.97, 0.76, 0.30], rust = [0.93, 0.58, 0.27];
    for (let i = 0; i < 70; i++) {
      const q = k => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, fall = 0.35 + 0.25 * q(1), y = 4.6 - ((q(2) * 4.6 + clock * fall) % 4.6), sway = clock * (0.8 + q(3)) + i, x = 7.6 + q(4) * 9.5 + Math.sin(sway) * 0.35, z = 24.4 + (q(5) - 0.5) * 19 + Math.cos(sway * 0.8) * 0.3, r = 0.034 + 0.028 * q(6), a = sway * 1.1 + q(7) * 6, b = sway * 0.7 + q(8) * 6, A = [Math.cos(a), Math.sin(b) * 0.6, Math.sin(a)], B = [-Math.sin(a) * Math.cos(b), 0.8 * Math.sin(b + 1), Math.cos(a) * Math.cos(b)], c = blend(gold, rust, q(9));
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corner(x + (A[0] * u + B[0] * v) * r, Math.max(0.02, y + (A[1] * u + B[1] * v) * r), z + (A[2] * u + B[2] * v) * r, u, v, c, show, 10); }
  }

  /* ---- cameras: the painting's, the bird's, the one high above the city, and the ways between them ---- */
  const high = () => { const tall = room.share < 1; return { tall, big: tall ? Math.min(1.7, Math.max(1, W / 390)) : Math.min(1.8, Math.max(0.82, Math.min(W / 1728, H / 1000))), grain: Math.max(tall ? 0.128 : H < 500 ? 0.14 : 0.18, Math.sqrt((W * H * room.share) / 1.947e7)), hub: tall ? [0.85, 0.12 * room.share] : [0.90, 0.12], out: (tall ? 0.235 : 0.165) * W, to: tall ? [[0.16, 0.82], [0.16, 0.75], [0.16, 0.67]] : [[0.145, 0.80], [0.145, 0.74], [0.145, 0.68], [0.30, 0.80], [0.145, 0.60]] }; };      // how large car and star are; pixels a metre above the city; where on the picture the junction ends up, how many pixels from it our car stops, and where its star may come out, the best place first
  /** How far the island reaches to the left, the right, down and up from its middle, in metres, seen from the direction (A, E) and D metres away. */
  const TIPS = [[-40, 0, -40], [40, 0, -40], [-40, 0, 40], [40, 0, 40], [20.5, 34, -23], [-36, 19, -24], [-31, 18, -37], [37, 17, -28], [30, 17, 22], [29, 15, 37], [38, 9, -39], [-38, -12, 28], [12, -13, 38], [36, -11, 34], [-37, -10, -37], [36, -12.4, -36], [-3, -35.6, 2], [-26.5, 3, -43.8], [42.8, -3, -2]], outline = (A, E, D) => { const c = Math.cos(A), s = Math.sin(A), C = Math.cos(E), S = Math.sin(E), o = [0, 0, 0, 0]; for (const [x, y, z] of TIPS) { const m = D / (D - y * S + (x * c - z * s) * C), u = (x * s + z * c) * m, v = ((x * c - z * s) * S + y * C) * m; o[0] = Math.min(o[0], u); o[1] = Math.max(o[1], u); o[2] = Math.min(o[2], v); o[3] = Math.max(o[3], v); } return o; };
  /** `guest`: a visitor's own hands, see visit.js. */
  function shoot(t, look, drop = 0, guest = null) {
    const a = W / H, tall = room.share < 1, lie = tall ? 1 - room.share : 0, { art, pic, near } = tall ? SHOTS.tall : SHOTS.wide, crop = Math.min(1, a / art), open = Math.tan((pic.fov * RAD) / 2) * Math.min(1, art / a);
    const u = part(LIFT, t), round = soft(part(WALK, t)), base = { az: mix(pic.az, near.az, round), el: mix(pic.el, near.el, round), dist: mix(pic.dist, near.dist, round), at: pic.at.map((q, i) => mix(q, near.at[i], round)) }, k = steady(part(CLIMB, t)), plan = span(12.6, 15.6, t), idle = span(9.5, 12, t) * (1 - span(0, 0.5, k));
    const alone = 1 - soft(part(ASIDE, t)), beside = tall ? Math.max(118, 108 * a / room.share) : Math.max(165, 104 * a, 120.2 / (0.962 - room.reach)), slim = tall ? unit((0.75 - a) / 0.25) : 0, solo = tall ? Math.max(mix(115, 111, slim), 87 * a / (0.95 - room.floor)) : Math.max(124, 87 * a / (0.974 - room.floor)), breadth = mix(beside, solo, alone), across = breadth * mix(1, tall ? 1 : 0.94, plan), half = Math.tan(8.5 * RAD), far = across / 2 / a / half, e = soft(u), swing = soft(tall ? (u - 0.22) * 1.35 : u * 1.6), rise = soft(u * (tall ? 2.6 : 1.3)), centre = soft((u - 0.34) * 1.52);      // round to the open corner first: the signals' arms are in the way. The camera of a tall picture stands farther off, among the trees: it goes back over the crossing and up before it turns
    const hands = guest ? span(LIFT[1] - 1, LIFT[1], t) * (1 - span(13.2, 14.8, t)) : 0, turned = [(guest?.az ?? 0) * hands, (guest?.el ?? 0) * hands], bird = { az: 43 + 5 * plan + (Math.sin(clock * 0.21) * 0.8 - look.x * 7) * idle + turned[0], el: 34 + 9 * Math.max(plan, slim) + (Math.sin(clock * 0.17) * 0.5 - look.y * 4) * idle + turned[1] }; lean = 34 + 9 * slim;
    let az = mix(base.az, bird.az, swing) * RAD, el = mix(base.el, bird.el, rise) * RAD, dist = Math.exp(mix(Math.log(base.dist), Math.log(far), e)), wide = Math.exp(mix(Math.log(open), Math.log(half), e));
    const nest = tall ? [0, 3, 0] : [-6 * plan, 0.4, 4 * plan]; let at = base.at.map((q, i) => mix(q, nest[i], centre)), sx = mix(mix(0, tall ? 0 : 0.22, round), tall ? 0 : (1 - alone) * Math.max(mix(0.225 + 2 * (room.right - 0.322), room.right, span(1.65, 2, a)), 2 * (room.reach + 0.02 + 60.1 / beside) - 1), e), sy = mix(0, mix(tall ? lie - 0.02 : -0.07, room.floor + (tall ? 0.03 : -0.026) - mix(1.7, -4, slim) * a / solo, alone), e); if (!tall) sx -= 2 * plan * Math.max(0, (sx + 1) / 2 + 58.3 / across - 0.972);      // its corner on the right stays inside the picture
    if (hands) {                                             // turned and tilted by hand it takes up more room, or less: all of it stays in the picture as long as nobody wants to see it from near
      const whole = hands * (1 - unit(guest.k)), first = outline(43 * RAD, lean * RAD, dist), need = ([u0, u1, v0, v1]) => { const w = (u1 - u0) / 0.93, h = ((v1 - v0) * a) / 0.865; return w + h + Math.hypot(w - h, 9); }; let now = first, r = 1; for (let i = 0; i < 2; i++) { now = outline(az, el, dist * r); r = need(now) / need(first); }
      const open = (magic?.wide ?? 0) * (1 - unit(guest.k)), away = (1 + guest.far) * (1 + (tall ? 0.04 : a > 1.9 ? 0.46 : 0.38) * open) - 1; dist *= mix(1, r, whole) * (1 + away * hands); r *= 1 + away; sy -= (tall ? 0.10 : 0.24) * open * hands; sx -= (whole * ((now[0] + now[1]) / r - first[0] - first[1])) / across; sy -= (whole * ((now[2] + now[3]) / r - first[2] - first[3]) * a) / across;
    }
    const entire = hands ? { at: at.slice(), dist, wide, a, az, el, sx, sy } : null;      // the island as a whole, however close somebody looks
    const back = () => [-Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], turn = () => { right = [Math.sin(az), 0, Math.cos(az)]; up = [Math.cos(az) * Math.sin(el), Math.cos(el), -Math.sin(az) * Math.sin(el)]; }, frame = () => { const b = back(), f = b.map(v => -v), x = right.map(q => q * wide * a), y = up.map(q => q * wide); return [x, y, f.map((q, i) => q - x[i] * sx - y[i] * sy)]; };
    reach = (w, h = w) => Math.log(across / Math.max(w, h * Math.min(2.4, a))); nearer = reach(27);
    if (hands && guest.p && guest.k > 0) {                       // closer to one spot: at first it stays where it is on the picture, then it comes to the place it is meant to have
      turn(); const b = back(), [X, Y, Z] = frame(), v = guest.p.map((q, i) => q - at[i] - b[i] * dist), dot = q => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], d = -dot(b), w = smooth((guest.k * hands - 0.06) / 0.94), nx = mix(dot(right) / (d * wide * a) + sx, guest.q[0], w), ny = mix(dot(up) / (d * wide) + sy, guest.q[1], w), less = Math.exp(-guest.k * hands * nearer);
      dist *= less; at = guest.p.map((q, i) => q - (Z[i] + X[i] * nx + Y[i] * ny) * d * less - b[i] * dist);
    }
    if (k > 0) {                                             // up and up: the view widens evenly, and the junction, which always stays in it, becomes small and goes into the upper right corner: the land our car drives into opens before it
      const c = high(), w0 = 2 * dist * wide * a, w1 = W / c.grain, spot = (() => { turn(); const v = mul(lens(2 * Math.atan(wide), a, 1, 2 * dist, sx, sy), aim(back().map((q, i) => at[i] + q * Math.exp(mix(Math.log(dist), Math.log(dist * w1 / w0), k))), at)); return project(0, 0, 0, v); })(); zoom = Math.log(w1 / w0);
      az = mix(az, VIEW, k); el = mix(el, 57 * RAD, soft(k)); wide = mix(wide, Math.tan(12 * RAD), k); sx *= 1 - k; sy = mix(sy, tall ? lie : 0, k); dist = Math.exp(mix(Math.log(w0), Math.log(w1), k)) / 2 / a / wide; turn();
      const m = soft((t - CLIMB[0]) / 2.7), px = [mix(spot.x, c.hub[0] * W, m), mix(spot.y, c.hub[1] * H, m)], [X, Y, Z] = frame(), n = [(px[0] / W) * 2 - 1, 1 - (px[1] / H) * 2], ray = Z.map((q, i) => q + X[i] * n[0] + Y[i] * n[1]), b = back(), y0 = mix(at[1], 0, k), r = (-y0 - b[1] * dist) / ray[1]; at = [-ray[0] * r - b[0] * dist, y0, -ray[2] * r - b[2] * dist];
    }
    const feet = guest?.foot?.k > 0 ? guest.foot : null; let cut = Math.max(0.3, dist - 130, guest ? dist * 0.46 * span(0.55, 1.15, guest.k * hands) : 0);
    if (feet) {                                              // down into the street: the lens opens, and the eye comes to where she sits
      const w = feet.k, f = [Math.cos(feet.yaw) * Math.cos(feet.pitch), Math.sin(feet.pitch), -Math.sin(feet.yaw) * Math.cos(feet.pitch)], near = 1 - (1 - w) ** 2.4; at = at.map((q, i) => mix(q, feet.eye[i] + f[i], near)); dist = Math.exp(mix(Math.log(dist), 0, w)); wide = Math.exp(mix(Math.log(wide), Math.log(Math.tan(feet.fov / 2)), w)); az += (((feet.yaw - az) % TAU + 3 * Math.PI) % TAU - Math.PI) * w; el = mix(el, -feet.pitch, w); sx *= 1 - w; sy *= 1 - w; cut = Math.max(0.05 * Math.max(0.2, feet.size ?? 1), Math.min(cut, dist * 0.35 * (1 - w)));
    }
    sy -= 2 * drop; turn(); level = [right, up]; if (feet?.roll) { const c = Math.cos(feet.roll * feet.k), s = Math.sin(feet.roll * feet.k), [r, u] = level; right = r.map((v, i) => v * c - u[i] * s); up = u.map((v, i) => v * c + r[i] * s); }
    const eye = back().map((q, i) => at[i] + q * dist), fov = 2 * Math.atan(wide), [, Y, Z] = frame(), foot = k > 0 ? 0.8 * eye[1] / (Y[1] - Z[1]) : 1e9;
    if (feet?.under) { const past = back().reduce((q, e, i) => q + (eye[i] - feet.eye[i]) * e, 0), down = Y[1] - Z[1], low = down > 0.02 ? (eye[1] - (feet.eye[1] < 2.8 ? feet.eye[1] - 1.42 : 0.2)) / down : 1e9; cut = Math.max(cut, (Math.min(past, low) - 0.1) * (1 - span(6, 15, dist))); }      // out of a room: what was behind her stays out of the picture until the house is seen from outside, only pavement and lowest floor are never cut open
    view = mul(lens(fov, a, Math.min(foot, mix(cut, dist * 0.5, k)), mix(dist + (u <= 0 ? 390 : 170), dist * 2.2, k), sx, sy), aim(eye, at, feet?.roll ? up : undefined));      // foot: the houses at the lower edge of a tall picture are nearer than its middle. From near, whatever stands between a visitor and the thing looked at is left out
    // the sky shader looks the same way
    const focal = 0.5 / wide, yaw = az - pic.az * RAD, pitch = -el, glide = (x, y, seen) => (yaw > 0.9 ? { seen: 0 } : { x: 0.5 + sx / 2 + (focal * Math.tan(x + yaw)) / a, y: focal * Math.tan(y - pitch), seen }), q = tone.key, c = Math.cos(yaw), s = Math.sin(yaw);
    return { eye, dist, az, el, sx, sy, k, cut, wide, entire, close: Math.max(unit((guest?.k ?? 0) * hands), feet?.k ?? 0), foot: feet?.k ?? 0, round: !!feet || Math.abs(turned[0]) > 10 || Math.abs(turned[1]) > 4, drift: [-turned[0] / 90, turned[1] * -0.007], behind: frame(), metre: (H / 2 / wide) / dist,
      sky: { cam: { focal, pitch, yaw, height: 13 * soft(u * 1.1), offset: sx / 2 }, shift: sy / 2, light: [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c], disc: glide(tall ? 0.13 : 0.27, 0.19, tone.sun.seen), orb: glide(tall ? 0.09 : 0.2, 0.24, tone.moon.seen) }, fit: a >= art ? [1, art / a, 0, 0.5 - art / a / 2] : [crop, 1, 0.5 - crop / 2, 0] };
  }

  /** Where the sun stands in the painting, and how the painted sky changes with the hour. */
  const sunAt = tall => { const A = SHOTS.wide.pic.az * RAD - (tall ? 0.13 : 0.27); return [Math.cos(A), Math.tan(0.19), -Math.sin(A)]; }, skyHour = h => [span(7.4, 9.6, h) * (1 - span(15.4, 17.1, h)), Math.max(span(18.7, 20.4, h), 1 - span(4.4, 5.6, h))], skyTint = (hour, night) => { const off = unit(Math.abs(hour - CUES.hour) / 2.5), m = Math.max(...M.sun), s = Math.max(...M.s0); return M.sun.map((q, i) => mix(1, mix(M.s0[i] / s, q / m, 0.5), 0.75 * off) * mix(1, 0.30, night * unit(Math.abs(hour - CUES.hour) / 1.6))); };

  /* ---- the search: in the film once, and then again and again, from one end of the picture to the other ---- */
  /** The spot on the ground under a place on the picture, once the camera is up there. */
  const under = ([x, y]) => { const [X, Y, Z] = home.behind, n = [x * 2 - 1, 1 - y * 2], ray = Z.map((q, i) => q + X[i] * n[0] + Y[i] * n[1]), r = -home.eye[1] / ray[1]; return [home.eye[0] + ray[0] * r, home.eye[2] + ray[2] * r]; };
  /** `lead`: places our car has just come through, so that it goes on from there and does not turn on the spot. */
  function errand(from, to, lead = []) {
    const goal = nearest(net, ...to, i => i !== from && net.first[i + 1] - net.first[i] > 2), q = search(net, from, goal); const line = [...lead, ...q.path.map(crossing)]; q.lead = 0; for (let i = 0; i < lead.length; i++) q.lead += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); if (lead.length) q.lead -= SHORT; q.way = track(line); q.from = from; q.end = goal; q.ride = Math.min(8.5, Math.max(3.6, q.way.length / (0.28 * W / high().grain / 1.4))); return q;
  }
  const crossing = i => [net.xy[i * 2], net.xy[i * 2 + 1]];
  /** The first of these places on the picture to which the way does not run underneath the words or the bar and, after `lead`, does not begin with a sharp turn; otherwise the one where that is least. */
  function clear(from, places, lead = []) {
    let best = null, least = 1e9; for (const [x, y] of places) {
      const q = errand(from, under([x, y * room.share]), lead), line = q.path.map(crossing), p = line[0], way = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
      const low = Math.max(...line.map(([a, b]) => project(a, 0, b, home.view).y)) / H - (room.share < 1 ? room.share : 1 - room.foot), bend = lead.length ? Math.acos(Math.cos(way(p, line.find(l => Math.hypot(l[0] - p[0], l[1] - p[1]) > 450) ?? line.at(-1)) - way(lead[0], p))) : 0;
      const bad = Math.max(0, low) + Math.max(0, bend - 0.95); if (bad < least) { least = bad; best = q; } if (bad <= 0) break;
    }
    return best;
  }
  function plan() {
    const cam = view; home = shoot(END, { x: 0, y: 0 }); home.view = view; view = cam; const c = high(), road = net.west.map(crossing), out = project(0, 0, 0, home.view); gate = 1; for (let i = 2, best = 1e9; i < road.length - 1; i++) { const p = project(road[i][0], 0, road[i][1], home.view), d = Math.abs(Math.hypot(p.x - out.x, p.y - out.y) - c.out); if (d < best) { best = d; gate = i; } }
    const [sx, sz] = crossing(NODES[0]), at = project(sx, 0, sz, home.view), seen_ = room.share === 1 && H > 560 && at.x > W * 0.08 && at.x < W * 0.42 && at.y > H * 0.5 && at.y < H * 0.92, first = seen_ ? errand(net.west[gate], [sx, sz], [road[gate - 1]]) : clear(net.west[gate], c.to, [road[gate - 1]]); job = { q: first, first, no: 0, zero: 0, part: 1 }; dark.load(first); dark.road(road.slice(0, gate + 1)); dark.forget(); hazeAt = -1; spare = null;
  }
  /** Home again: nothing has to be searched for, the way is known and the town lies at its end. Our car stands and waits until somebody takes the wheel. */
  function homeward(from) {
    const path = [...(from === NODES[0] ? [] : search(net, from, NODES[0]).path.slice(0, -1)), ...NODES], q = { from, end: NODES.at(-1), path, order: [], at: new Int32Array(net.n).fill(-1), way: track(path.map(crossing)), lead: 0, ride: 1e9, stays: true, course: path.length - NODES.length }; q.metres = q.way.length; let s = 0; const cum = path.map((n, i) => (s += i ? Math.hypot(...crossing(n).map((v, e) => v - crossing(path[i - 1])[e])) : 0)); q.stops = STARS.slice(0, -1).map(i => ({ at: crossing(NODES[i]), s: cum[i + q.course] })); return q; }
  /** Everything about the search `sec` seconds after it began. */
  function hunt(sec) {
    const { q, part: shown } = job, long = q.stays ? 0.01 : LONG, after = sec - long, go = q.stays ? Math.min(-1e-3, after - 2.2) : after - AFTER, u = unit(go / q.ride), s = q.lead + (q.way.length - q.lead) * steady(u, 0.12, 0.16), there = go - q.ride, away = 1 - span(0.1, 0.9, there);
    const traced = unit((after - TRACE[0]) / (q.stays ? 1.5 : TRACE[1] - TRACE[0])) * (after > TRACE[0] ? 1 : 0); return { q, sec, long, part: shown * away, cool: span(0.1, 1.3, after), traced, /* small stars on the way home: each comes as the line passes it */ stops: q.stops?.map((o, i) => ({ at: o.at, k: shown * soft(unit((after - TRACE[0] - 1.5 * (1 - o.s / q.way.length)) / 0.35)) })), /* and a light that runs ahead, again and again */ glint: q.stays && traced >= 1 ? (u => (u < 1 ? { at: q.way.pose(q.way.length * steady(u, 0.1, 0.12), 0).slice(0, 2), k: shown * smooth(u * 9) * smooth((1 - u) * 9) } : null))(((after - 1.9) % 4.2) / 2.8) : null, gold: shown * away, car: go > 0 ? s - q.lead - (q.lead ? SHORT : q.gap ?? 0) : -99, s, go, there, goal: q.goal, star: shown * (sec < -POP ? 0 : soft(unit((sec + POP) / 0.6))) * (1 - span(0, 0.25, there)), burst: there > 0 ? unit(there / 0.9) : sec > -POP && sec < -POP + 0.9 ? unit((sec + POP) / 0.9) : after > 0 && after < 0.7 ? unit(after / 0.7) : 0, tip: sec > 0 && after < 0.2 && !q.stays ? dark.tip(q, sec, LONG) : null, seen: shown * span(0, 0.35, sec) * (1 - span(0, 0.2, after)) };
  }
  /** Seconds since the search on show began. */
  const since = t => t - SEEK[0] + extra - job.zero;
  function errands(dt, t) {
    extra = t >= END - 1e-3 ? extra + dt : job.no ? extra : extra > 0.02 ? extra * Math.exp(-dt * 14) : 0;      // when the film runs back the ride does too, only faster
    if (t < END - 1e-3 && job.no) { job.part -= dt / 0.18; if (job.part <= 0) { job = { ...job, q: job.first, no: 0, zero: 0, part: 0 }; extra = 0; spare = null; dark.load(job.q); } } else job.part = Math.min(1, job.part + dt / 0.25);
    if (t < END - 1e-3) { if (!job.no) job.zero = 0; return; }
    const { q } = job; if (q.stays) { if (run) alone = 0; else if ((alone += dt) < 30) return; else { job = { ...job, no: 1, was: q.way.pose(0, 26) }; spare = clear(q.from, [[0.60, 0.74]]); job = { ...job, q: spare, no: 2, zero: t - SEEK[0] + extra + POP + 0.35 }; dark.load(spare); spare = null; return; } return; }      // nobody can race here: on it goes
    const there = since(t) - LONG - AFTER - q.ride; if (!job.no) { if (there > (run || !hired ? 1.7 : 4.5) && !still) { /* as soon as she could set off, too */ job = { ...job, q: homeward(q.end), was: q.way.pose(q.way.length, 26), no: 1, zero: t - SEEK[0] + extra + POP + 0.25 }; dark.load(job.q); spare = null; alone = 0; return; } if (!still) return; } if (!spare && there > -2) { const swing = Math.sin((job.no + 1) * 2.4), [x, y] = (room.share < 1 ? [[0.80, 0.78], [0.78, 0.27], [0.17, 0.80]] : [[0.60, 0.74], [0.80, 0.27], [0.15, 0.78]])[job.no % 3]; spare = clear(q.end, [0, 0.1, 0.2].map(d => [x + 0.03 * swing, y - 0.03 * swing - (y > 0.5 ? d : 0)])); }      // always round, never straight back
    if (there > 1.05) { job = { ...job, q: spare, was: q.way.pose(q.way.length, 26), no: job.no + 1, zero: t - SEEK[0] + extra + POP + 0.35 }; dark.load(spare); spare = null; }
  }

  /* ---- one picture ---- */
  /** Where our car is on the film from the green light on: x, z, which way it looks, and how far along its road. It leaves the junction as cars do. From then on it stays ahead of it on the picture, a little more with every moment, however small everything becomes, until it stands before the crossing where the search begins. */
  function own(t) {
    const { edge, out } = ride, stop = ride.reach[gate] - SHORT; let s = ride.at(t);
    if (t > out) { const far = HALF + stop - edge, wide = u => Math.exp((steady(part(CLIMB, u)) - 1) * zoom); s = edge - HALF + far * wide(t) * mix(HALF / far / wide(out), 1, smooth((t - out) / (CLIMB[1] - out))); }
    const [x, z, c, n] = ride.way.pose(s, mix(1.35, 26, unit((s - edge) / 90))); return { x, z, c, n, s, stop };
  }
  /** Where our car is on the way that was found: at first it looks back only as far as it has come. */
  const riding = ({ q, s }) => q.way.pose(s, q.lead ? Math.min(26, 1.35 + 0.9 * Math.max(0, s - q.lead)) : 26);
  /** Between two trips it stands where the last one ended, and turns to where the next one begins. */
  function waiting(q) { const [x, z, c, n] = q.q.way.pose(0, 26), a = Math.atan2(job.was[3], job.was[2]), by = ((Math.atan2(n, c) - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, r = a + by * soft(unit(1 + q.go / 0.7)); return [x, z, Math.cos(r), Math.sin(r)]; }
  /* ---- the race: our car leaves the map, and comes back to it ---- */
  /** Where our car is on the map, how fast, and the crossings before it. */
  function trip(t) {
    const q = hunt(since(t)), way = q.q.way, late = q.go > 0 && way.length - q.s < 520; let at, nodes, speed = 0; if (q.go <= 0) { const me = own(t); at = job.no ? waiting(q) : [me.x, me.z, me.c, me.n]; nodes = q.q.path; } else {
      at = riding(q); const skip = way.points.length - q.q.path.length; let s = 0; nodes = q.q.path.filter((_, i) => { const a = way.points[i + skip], b = way.points[i + skip - 1]; if (i === 0) { s = 0; for (let j = 1; j <= skip; j++) s += Math.hypot(way.points[j][0] - way.points[j - 1][0], way.points[j][1] - way.points[j - 1][1]); } else s += Math.hypot(a[0] - b[0], a[1] - b[1]); return s > q.s + 6; }); if (q.there < 0) speed = (hunt(since(t) + 0.02).s - hunt(since(t) - 0.02).s) / 0.04; if (late) { const more = spare ?? clear(q.q.end, [[0.6, 0.6]]); nodes = nodes.length ? [...nodes, ...more.path.slice(1)] : more.path; } }
    return { x: at[0], z: at[1], yaw: Math.atan2(at[3], at[2]), speed, nodes, line: [[at[0], at[1]], ...nodes.map(crossing)], /* the first trip: where on this line its own way begins */ ...(q.q.stays ? { course: q.q.course + 1 } : {}) };
  }
  /** The race is over: the next search begins where she stands. */
  function resume(c) {
    const v = [Math.cos(c.yaw), Math.sin(c.yaw)], from = run.roads.ahead(c.x, c.z, v[0], -v[1]), p = project(c.x, 0, c.z, home.view), left = p.x < W * 0.5, low = p.y > H * room.share * 0.5, tall = room.share < 1, q = clear(from, (tall ? [[left ? 0.80 : 0.17, low ? 0.27 : 0.78], [0.78, 0.5], [0.2, 0.7]] : [[left ? 0.80 : 0.42, low ? 0.27 : 0.74], [0.80, 0.5], [0.5, 0.74]])), line = [[c.x, c.z], ...q.path.map(crossing)];
    q.way = track(line); q.lead = 0; q.gap = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]); job = { ...job, q, was: [c.x, c.z, ...v], no: job.no + 1, zero: END - SEEK[0] + extra + POP + 0.35, part: 1 }; dark.load(q); spare = null;
  }
  /** Whoever watches the race from the pavements of the junction; from afar nobody can be made out. */
  function watchers(r, here) { if (here > 180) return []; const list = []; for (const k in r.crowd) { const l = r.crowd[k], m = cars[k]; if (!l.length) { m.n = 0; continue; } m.fill(new Float32Array(l)); list.push(m); } return list; }
  /** Whether anything of a ball around that place may be on the picture of a camera { eye, f, r, u, wide, a }. */
  const inView = (c, x, y, z, R_) => { const d = [x - c.eye[0], y - c.eye[1], z - c.eye[2]], to = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], deep = to(c.f); if (deep < -R_) return false; const t = c.wide * c.a; return (Math.abs(to(c.r)) - deep * t) / Math.hypot(1, t) < R_; };
  /** What is lit over the city, on top of what is on the sheet already; `deep`: behind the houses. */
  function flames(view, wide, axis, deep = false, dry = false) { if (!fires || !(fires.on || dry)) return; const { gl } = R, { ratio } = R.size; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); if (deep) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST); fires.draw({ view, size: [W * ratio, H * ratio], wide, axis, least: ratio, dry }); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
  /** The feast that began on the roof of the junction goes on over the whole city: over the map, and over the streets while somebody races through them. */
  const HEARD = { boom: 'burst', swell: 'swell', cry: 'cry', shimmer: 'shimmer' };
  function feast(dt, t) {
    if (!fires) return; const r = run?.on && run.shot ? run : null; magic.away = magic.lit && t >= SWAP; if (!magic.away) { fires.stop(); return; }
    if (r) { const { car } = r, c = r.shot; fires.step(dt, { eye: c.eye, f: c.f, front: r.front, route: s => r.tour.route.at(s), s: r.tour.s, on: r.tour.on, v: Math.hypot(car.vx, car.vz), news: r.news }); for (const h of fires.heard) { const what = HEARD[h.what], dx = h.p[0] - car.x, dz = h.p[2] - car.z, d = Math.hypot(dx, dz); if (what) r.news.push({ what, big: h.big ?? 1, far: h.near ? 0 : unit(d / 1600), side: h.near ? 0 : (dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / (d || 1) }); } return; }
    if (!seen?.eye) return; const { az, el, wide } = seen, f = [Math.cos(az) * Math.cos(el), -Math.sin(el), -Math.sin(az) * Math.cos(el)];
    fires.step(dt, { eye: seen.eye, f, fine: (room.share < 1 ? 0.8 : 1) * Math.min(1.25, Math.max(0.7, H / 900)), spot() { for (let i = 0; i < 14; i++) { const [x, z] = crossing(Math.floor(Math.random() * net.n)), p = project(x, 0, z), deep = view[3] * x + view[11] * z + view[15]; if (p.x > W * 0.02 && p.x < W * 0.98 && p.y > H * 0.05 && p.y < H * 0.92) return { x, z, metre: H / 2 / wide / deep }; } return null; } }); fires.heard; }
  /** The map from wherever our car has left it, and the streets, which come through it stroke by stroke. */
  function raced(t, r = run) {
    const { ratio } = R.size, c = r.look(home, W, H, (room.share < 1 ? 14 : 20) * high().big), map = c.show < 1, px = [W * ratio, H * ratio], off = smooth(c.e / 0.13), dim = 1 - smooth(c.e / 0.34); view = c.view; right = c.r; up = c.u; const s = r.scene(px, ratio), dry = r !== run, glare = fires?.flash(r.car.x, r.car.z) ?? null, here = Math.hypot(c.eye[0], c.eye[2]), town_ = !map && rear && here < TOWN ? { mood: glare ? flashed(MOONLIT, { c: glare.c.map(v => v * 0.6), p: glare.p }, c.eye) : MOONLIT, built: rear.built, greens: rear.greens, moving: watchers(r, here), view, eye: c.eye, right, up, gold: tone.gold, paper: tone.ground, ink: tone.ink, signals: clock % 1.1 < 0.62 ? AMBER : DARK, lamps, time: clock, wind: gust, hour: 21.6, sketch: here > 260, contour: here < 170 ? 0.30 : 0, nib: 1, pen: [0.20, 0.13, 0.30], dense: 0.42 * Math.max(0.22, Math.min(1, (70 / here) ** 0.8)), away: -2, low: -0.05, gone: 0, deep: 0, far: here > 170, heaven: [0, 1], tint: [1, 1, 1], fog: [...r.haze, s.air], kindle: LAMPS } : null, seen = town_ && inView(c, 0, 12, 0, 64), { car: me, streets: S_ } = r, C = Math.cos(me.yaw), N_ = Math.sin(me.yaw), f = [right[0] * C - right[2] * N_, up[0] * C - up[2] * N_]; toyAt = null; r.fine = unit((sharp - 0.45) / 0.45); s.flare = glare && { c: glare.c.map(v => v * 1.1), p: glare.p }; s.fires = fires && (fires.on || dry) ? (v, w, h) => fires.draw({ view: v, size: [w, h], wide: c.wide, axis: c.f, least: Math.max(0.6, ratio * h / px[1]), dry }) : null;
    const q = map ? hunt(since(t)) : null, scene = map ? { view, W: px[0], H: px[1], dpr: ratio, pxm: c.metre * ratio, drop: 0, time: clock, words: room.share < 1 ? [0, 0, 0, 0] : [0, 1, ...room.words], big: high().big, hunt: { ...q, part: q.part * dim, star: q.star * dim, burst: 0 }, lead: null, car: { x: c.x * ratio, y: c.y * ratio, turn: Math.atan2(f[1], f[0]), glow: dim }, place: (a, b, z) => { const v = project(a, b, z); return { x: v.x * ratio, y: v.y * ratio }; }, hush: 1 - off, air: 1 } : null;
    let toy = null; if (c.toy && c.real < 1) { for (const m of [cars.ego, pane]) m.fill(new Float32Array([me.x, 0, me.z, 1, C, N_, 0, 0, 1, 1, 1, 1])); for (const m of girl) m.fill(new Float32Array([me.x + MOVE[0] * C + MOVE[2] * N_, MOVE[1], me.z - MOVE[0] * N_ + MOVE[2] * C, 1, C, N_, 0, 0, 1, 1, 1, 0])); toy = { view: c.toy.view, eye: c.toy.eye, list: [cars.ego, ...girl, pane], mood: LAMPLIT, scan: DONE, hot: 0, wires: 0, outline: 1.1 }; }
    R.draw({ mood: M, fixed: [], moving: [], wind: gust, time: clock, signals: T.signals, lamps, frame: [0, 0, 1, 1], gold: tone.gold, paper: tone.ground, ink: tone.ink, inks: [...tone.pair[0], ...tone.pair[1]], turned: 1, line: [0.03, 0.03, 0.13], eye: c.eye, toy, cell: 3, edge: null, much: smooth((c.show - 0.2) / 0.8),
      ahead: () => { if (map) dark.ahead(scene); R.painter.dye([0, 1]); if (town_ && R.town.settle(town_)) { s.town = { mirror: q => { if (seen) R.town.mirror({ ...town_, view: q.view, eye: q.eye, up: q.up }); }, paint: q => { if (seen) R.town.draw({ ...town_, rain: { unit: S_.water, lamps: S_.light, map: S_.map, px, wet: q.wet, beam: q.beam, beamTo: q.beamTo, dark: RAINY } }); } }; } S_.ahead(s); },
      night: onto => { if (map) dark.draw({ ...scene, onto, rest: false }); if (c.show <= 0) { flames(c.view, c.wide, c.f); return; } gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); S_.draw(s); if (!map) R.painter.dome({ ratio, behind: [right.map(v => v * c.wide * c.a), up.map(v => v * c.wide), c.f], disc: MOONLIT.dir, stage: [1, 1, 0, 0], heaven: [0, 1], drift: [0, 0], afoot: [1, Math.atan2(MOONLIT.dir[2], MOONLIT.dir[0])], tint: glare ? glare.c.map(v => 1 + v * 0.45) : [1, 1, 1] }); flames(c.view, c.wide, c.f, true, dry); S_.shine(s); },
      over: () => S_.over(s), mist: () => { if (hazy && c.e < 0.13) mist.lay(1 - off); } });
    return { full: true, sky: home.sky };
  }
  /** The race is fetched, built and tried out on the side; true once it can begin. `go()`: whether there is time for it; `lull` { rest } of the page that is being looked at. The last step, for which the card stands still for a moment again and again, is left for the map: there { stand } tells when our car has stopped and hardly anything moves. */
  async function hire(go = () => true, lull = null) {
    if (!hired) { await lull?.rest?.(); if (!go()) return false; }      /* while a film runs its own programs must not stand in line behind those of the race */
    hired ??= import('../race/run.js').then(m => m.createRun({ gl, painter: R.painter, net, mood: MOONLIT, cars: { ego: dolls.car, body: driver.seated(), head: forward(dolls.head), pane: dolls.glass, ...Object.fromEntries(['sedan', 'mini', 'suv', 'van', 'truck', 'bus'].map(k => [k, shapes[k]])) }, face: [FACE[0] + MOVE[2], FACE[1] + MOVE[1], FACE[2], FACE[3] + MOVE[0]], glow: city.glow, lifts: folk.lifts, touch: TOUCH, inside: (x, z) => { const p = project(x, 0, z, home.view); return p.x > W * 0.05 && p.x < W * 0.95 && p.y > H * 0.07 && p.y < H * room.share * 0.84; } })).then(async r => { r.done = resume; await r.sample(-700, -300); return r; });
    const r = await hired; if (run) return true; await backs; while (fit) { if (!go()) return false; await lull?.rest?.(); equip(); await breath(); } if (!go() || lull && !lull.stand) return false; r.settle({ lamps: town.lamps, glints: [...town.shine, ...(rear?.shine ?? [])] }); R.painter.prime(); primed = true; if (!await tries.walk([() => { if (run) return; r.pose(); try { raced(END, r); } finally { r.unpose(); } }], go, lull?.stand, false, undefined, 4)) return false; R.painter.undye(); run = r; return true;
  }
  /* ---- how the sky is seen by whoever watches the fireworks, see show.js: from afar as a picture of the whole island, or from the street, before one's eyes and over the roofs ---- */
  const audience = { eye: [0, 60, 90], fat: 1.25, right: [1, 0, 0], ahead: [0, 0, -1], big: 1, foot: false, yaw: 0, low: 0.3, high: 1, due: 0, lift: 1,
    place(u, v, d = 0) {
      if (this.foot) { const e = mix(this.low, this.high, v), y = this.yaw - u * 0.60, D = 45 + d * 0.8; return [this.eye[0] + Math.cos(e) * Math.cos(y) * D, this.eye[1] + Math.sin(e) * D, this.eye[2] - Math.cos(e) * Math.sin(y) * D]; }
      const { at, dist, wide, a, az, el, sx, sy } = this.whole, x = dist * wide * a * (0.90 * u - sx), y = dist * wide * (mix(-0.04, 0.93, v) - sy), c = Math.cos(az), s = Math.sin(az), S = Math.sin(el); const p = [at[0] + s * x + c * S * y, at[1] + Math.cos(el) * y, at[2] + c * x - s * S * y], e = this.eye, l = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) || 1; return p.map((q, i) => q + (q - e[i]) / l * d);
    },
    /** The way of the bird of fire: out of the square, round the tower or round whoever stands there, and up to `end`. */
    round(end) {
      const r = this.right, f = this.ahead, E = this.foot ? this.eye : [0, 0, 0], k = this.foot ? 1 : Math.min(1, this.half / 62), on = (x, y, z) => [E[0] + (r[0] * x + f[0] * z) * k, E[1] + y, E[2] + (r[2] * x + f[2] * z) * k];
      return this.foot ? [[0, 1.5, 0], [0, 8, 0], on(-17, 15 * this.lift, 25), on(12, 20 * this.lift, 34), on(31, 23 * this.lift, 12), on(5, 17 * this.lift, -7), on(-25, 21 * this.lift, 5), on(-13, 28 * this.lift, 31), end] : [[0, 1.5, 0], [0, 9, 0], on(-20, 17, -10), on(-33, 23, 8), on(-12, 31, 33), on(24, 34, 30), on(38, 30, 2), on(16, 27, -26), on(-16, 33, -20), on(-24, 42, 2), end];
    } };
  /* The steering wheel is a part of the car's model: its corners, found by where they are, are turned about the column. */
  const HELM = { ...WHEEL, far: 0.205, full: 1.9 }; let helm = null, held_ = 0;
  /** She herself, somewhere between the back of the car and the wheel (driver.js), and her hands on it. */
  function sit(u, a) {
    const { gl } = R, send = (b, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }; if (driver.pose(u, a * HELM.full)) { const [p, d] = girl[0].buffers; send(p, driver.pos); send(d, driver.dir); send(girl[0].buffers.at(-1), driver.lin); }
    if (own_.reach(a * HELM.full)) { send(sleeves.buffers[0], own_.mesh.pos); send(sleeves.buffers[1], own_.mesh.dir); } }
  function steer(a) {
    const d = dolls.car, { at, axis: [ax, ay, az] } = HELM; if (!helm) { const list = []; for (let i = 0; i < d.n; i++) { const x = d.pos[i * 3] - at[0], y = d.pos[i * 3 + 1] - at[1], z = d.pos[i * 3 + 2] - at[2], l = Math.hypot(x, y, z); if (l < HELM.far && l > 0.03 && Math.abs(x * ax + y * ay + z * az) < 0.026 && d.col[i * 4 + 2] === 218) list.push([i, x, y, z, d.dir[i * 4], d.dir[i * 4 + 1], d.dir[i * 4 + 2]]); } const from = list[0]?.[0] ?? 0, to = (list.at(-1)?.[0] ?? -1) + 1; helm = { list, from, pos: d.pos.slice(from * 3, to * 3), dir: d.dir.slice(from * 4, to * 4) }; }
    if (Math.abs(a - held_) < 0.002 || !helm.list.length) return; held_ = a; const c = Math.cos(a * HELM.full), s = Math.sin(a * HELM.full), turn = (x, y, z) => { const k = (ax * x + ay * y + az * z) * (1 - c); return [x * c + (ay * z - az * y) * s + ax * k, y * c + (az * x - ax * z) * s + ay * k, z * c + (ax * y - ay * x) * s + az * k]; };
    for (const [i, x, y, z, u, v, w] of helm.list) { const p = turn(x, y, z), n = turn(u, v, w), j = i - helm.from; for (let k = 0; k < 3; k++) { helm.pos[j * 3 + k] = at[k] + p[k]; helm.dir[j * 4 + k] = Math.round(n[k]); } }
    const { gl } = R; gl.bindBuffer(gl.ARRAY_BUFFER, cars.ego.buffers[0]); gl.bufferSubData(gl.ARRAY_BUFFER, helm.from * 12, helm.pos); gl.bindBuffer(gl.ARRAY_BUFFER, cars.ego.buffers[1]); gl.bufferSubData(gl.ARRAY_BUFFER, helm.from * 4, helm.dir); }
  function attend(dt) {
    const w = walker, on = !!(w?.on && w.foot.k > 0.5), c = seen?.entire; audience.foot = on;
    if (on) {
      const { eye, yaw } = w.foot; audience.eye = eye; if ((audience.due -= dt) < 0) {      // where the roofs are lowest, not far from where she looks
        audience.due = 0.4; let best = null; for (const o of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) { let top = -0.3; for (let l = 2.5; l < 46; l *= 1.28) { const q = w.land?.space(eye[0] + Math.cos(yaw + o) * l, eye[2] - Math.sin(yaw + o) * l, 60, 0, 1, 0.7); if (q && q.base > -50) top = Math.max(top, Math.atan2(q.base - eye[1], l)); } const cost = top + 0.55 * Math.abs(o); if (!best || cost < best.cost) best = { o, top, cost }; }
        audience.to = yaw + best.o; audience.sky = w.flying ? Math.max(0.10, best.top + 0.14) : Math.min(0.95, Math.max(0.30, best.top + 0.17)); }
      const k = 1 - Math.exp(-dt * 1.8), near = v => ((v % TAU) + 3 * Math.PI) % TAU - Math.PI; if (audience.to === undefined) audience.to = yaw; audience.yaw = audience.been ? audience.yaw + near(audience.to - audience.yaw) * k : audience.to; audience.low = mix(audience.low, audience.sky ?? 0.35, audience.been ? k : 1); audience.high = Math.min(1.25, audience.low + 0.62); audience.been = true; audience.lift = w.flying ? 0.5 : 1; audience.big = 0.92; audience.fat = 1.25; audience.right = [Math.sin(audience.yaw), 0, Math.cos(audience.yaw)]; audience.ahead = [Math.cos(audience.yaw), 0, -Math.sin(audience.yaw)];
    } else if (c) { audience.been = false; audience.whole = c; audience.eye = [c.at[0] - Math.cos(c.az) * Math.cos(c.el) * c.dist, c.at[1] + Math.sin(c.el) * c.dist, c.at[2] + Math.sin(c.az) * Math.cos(c.el) * c.dist]; audience.right = [Math.sin(c.az), 0, Math.cos(c.az)]; audience.ahead = [Math.cos(c.az), 0, -Math.sin(c.az)]; audience.half = c.dist * c.wide * c.a; audience.big = Math.min(audience.half / (c.a < 1 ? 47 : 60), c.dist * c.wide / 40); audience.fat = 1.9 * audience.big; }
    return on || c ? audience : null;
  }
  /** The same light with a burst of fireworks in it, seen from `eye`. */
  const flashed = (m, { c, p }, eye) => { const d = [p[0] - eye[0], 0, p[2] - eye[2]], l = Math.hypot(d[0], d[2]) || 1, own = Math.max(...m.s2), k = Math.max(...c), side = [m.side[0] * own + (d[0] / l) * k, 0, m.side[2] * own + (d[2] / l) * k], q = Math.hypot(side[0], side[2]) || 1, on = (a, n) => a.map((v, i) => v + c[i] * n); return { ...m, s0: on(m.s0, 0.26), s1: on(m.s1, 0.18), s2: on(m.s2, 0.60), side: side.map(v => v / q), bounce: on(m.bounce, 0.10), soft: { ...m.soft, s0: on(m.soft.s0, 0.22), bounce: on(m.soft.bounce, 0.08) } }; };
  /** `day`: the hour it would be without the rockets. While they bring the night, sun and shadows stay where they are; the sun just turns into the moon. */
  function paint(t, look, hour, dusk, guest, day = hour) {
    if (moodAt !== hour) { M = mood(hour); if (day !== hour) { const { dir, side } = mood(day); M.dir = dir; M.side = side; } moodAt = hour; } const tall = room.share < 1, me = ride ? own(t) : null, drop = dusk > 0 ? smooth((dusk - 0.2) / 2.4) : 0, city = t >= SWAP, cam = seen = shoot(t, look, drop, guest), night = tone.dark, { ratio } = R.size, dim = span(LIGHTS[0], LIGHTS[1], t), q = t > LIGHTS[0] ? hunt(since(t)) : null;
    const k = part(PLANE, t), back = part(AGAIN, t), way = back > 0 ? -1 : 1, by = back > 0 ? back : k, n = [way * Math.cos(SLANT), 0, -way * Math.sin(SLANT)], d = way * mix(-OFF, OFF, by), hot = unit(by * 14) * unit((1 - by) * 14), scan = k <= 0 || back >= 1 ? DONE : k >= 1 && !back ? BARE : [...n, d], glare = k < 1 ? magic?.flash : null, shine = k < 1 ? (glare ? flashed(M, glare, cam.eye) : M) : { ...(back > 0 ? MOONLIT : M), dir: MOONLIT.dir }, afar = back > 0 ? span(AGAIN[1] - 0.15, AGAIN[1] + 0.8, t) : 0, deep = 0.46 * afar + 0.54 * span(MELT[0] - 0.2, MELT[1], t), drawn = (x, z) => x * scan[0] + z * scan[2] - scan[3] < 0;      // is this spot wireframe?
    const x = ((t - WIPE[0]) / (WIPE[1] - WIPE[0])) * (1.03 + BAND), drawing = !!painting && !still && x < 1 + BAND, hers = [cars.ego, ...girl, pane]; let toy = null, car = null;
    if (ride) {                                              // from the green light on our car is drawn by itself: lines at first, then in colour, and high above the city as a toy on a map
      const grown = span(17.3, 19.7, t), on = q && q.go > 0 ? riding(q) : q && job.no ? waiting(q) : [me.x, me.z, me.c, me.n], [X, Z, c, w] = on, p = project(X, 0, Z), deep = view[3] * X + view[11] * Z + view[15], per = Math.exp(mix(Math.log((cam.metre * cam.dist) / deep), Math.log((tall ? 14 : 20) * high().big), grown)), el = mix(cam.el, 44 * RAD, grown), eye = [-Math.cos(cam.az) * Math.cos(el) * 40, 0.7 + Math.sin(el) * 40, Math.sin(cam.az) * Math.cos(el) * 40];
      const u = part([GO + 0.05, GO + 0.9], t), big = mix(1.8, 1, grown), runs = t < CLIMB[1] - 0.15 ? t > GO + 0.1 : q.go > 0 && q.there < 0, hop = runs ? Math.abs(Math.sin(clock * 7)) * 0.05 * grown : 0, seat = SEAT.map((a, i) => a * (1 - big) + MOVE[i]), place = [0, hop, 0, 1, c, w, runs ? 0 : 1, 0, 1, 1, 1, 1], sit = p.y - (0.7 * Math.cos(el) * per), move = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (p.x / W) * 2 - 1, 1 - (sit / H) * 2, 0, 1]);
      for (const m of [cars.ego, pane]) m.fill(new Float32Array(place)); for (const m of girl) m.fill(new Float32Array([seat[0] * c + seat[2] * w, hop + seat[1], seat[2] * c - seat[0] * w, big, c, w, 0, 0, 1, 1, 1, 0]));
      const f = [right[0] * c - right[2] * w, up[0] * c - up[2] * w]; car = { x: p.x, y: p.y, turn: Math.atan2(f[1], f[0]), glow: dim }; toyAt = t >= END - 1e-3 && !drop && (still || job.no && (!job.q.stays || (q.traced ?? 1) >= 1)) ? { x: p.x, y: p.y, top: sit - per * 1.25, wide: per * 1.9 } : null; toy = { view: mul(move, mul(ortho(W / 2 / per, H / 2 / per, 1, 90), aim(eye, [0, 0.7, 0]))), eye, list: hers, mood: between(M, LAMPLIT, dim), scan: u >= 1 ? DONE : [c, 0, -w, mix(3.4, -3.4, u)], hot: Math.sin(Math.PI * u), wires: u >= 1 ? 0 : tall ? 0.72 : 0.85, outline: mix(0.55, 1.1, grown) };
    }
    const clouds = t > CLIMB[0] + 0.6 && !still || city, words = part(ASIDE, t) * (1 - span(16.7, 18.4, t)), wire = tall ? 0.72 : 0.85, thin = (tall ? 0.8 : 1) * mix(1, 0.72, span(17, 19, t));
    // the city around the junction: on paper as far as night has not come yet, and then, once the model has made way, the whole picture
    const scene = t > CLIMB[0] - 0.3 ? { view, W: W * ratio, H: H * ratio, dpr: ratio, pxm: cam.metre * ratio, drop, time: clock, words: tall ? [0, 0, 0, 0] : [0, 1, ...room.words], big: high().big, hunt: q, lead: me && q && { car: me.s - me.stop + dark.lead, gold: dim * (job.no ? 0 : 1 - span(0, 0.6, q.there)) }, car: car && { x: car.x * ratio, y: car.y * ratio, turn: car.turn, glow: car.glow }, place: (a, b, c) => { const v = project(a, b, c); return { x: v.x * ratio, y: v.y * ratio }; }, hush: span(20.6, 21.8, t), air: dim } : null;

    if (city) {
      if (run?.on) return raced(t);
      R.draw({ mood: M, fixed: [], moving: [], wind: gust, time: clock, signals: T.signals, lamps, frame: [0, 0, 1, 1], gold: tone.gold, paper: tone.ground, ink: tone.ink, inks: [...tone.pair[0], ...tone.pair[1]], turned: 1, line: [0.03, 0.03, 0.13], eye: cam.eye, toy, cell: 3, edge: drop > 0 ? [0, -1, -(1.32 - drop), 0.22] : null,
        ahead: () => { dark.ahead(scene); haze(t, cam, drop); }, night: onto => { dark.draw({ ...scene, onto, rest: cam.k >= 1 && !drop }); flames(view, cam.wide, [Math.cos(cam.az) * Math.cos(cam.el), -Math.sin(cam.el), -Math.sin(cam.az) * Math.cos(cam.el)], false, busy); }, mist: () => { if (hazy) mist.lay(); } });
      return { full: !drop, sky: { ...cam.sky, edge: [-9, 0.1, 9, 0.1], side: [-9, 0.1, 1] } };
    }

    P.end = 0; S.n = 0; const sig = T.signals, cols = BY_DAY.map((c, i) => blend(c, BY_NIGHT[i], night)), gold = blend(tone.gold, [1, 0.8, 0.28], 0.35), ink = tone.ink, inks = [...tone.pair[0], ...tone.pair[1]], turned = unit((0.32 - light(tone.ground)) / 0.19), fade = span(THINK - 0.2, THINK + 0.2, t) * (1 - span(GO + 0.1, GO + 1.3, t)), gone = span(MELT[0], MELT[1], t), out = kind => (ride && kind === 'ego' ? [] : aside(kind, T.out[kind]));
    const ahead_ = [Math.cos(cam.az) * Math.cos(cam.el), -Math.sin(cam.el), -Math.sin(cam.az) * Math.cos(cam.el)], ahead = ahead_, aside = (kind, l) => (cam.close > 0.5 && !cam.foot ? l.map((v, i) => (i % 12 === 3 ? v * unit(((l[i - 3] - cam.eye[0]) * ahead[0] + (1 - cam.eye[1]) * ahead[1] + (l[i - 1] - cam.eye[2]) * ahead[2] - cam.cut - ({ bus: 6, truck: 3.6, van: 2.8, swing: 0.5 }[kind] ?? (person(kind) ? 0.5 : /^b\d/.test(kind) ? 0.2 : 2.5))) / 0.8) : v)) : l);      // aside: whoever comes too near to a visitor's eye steps out of the picture, instead of being cut open
    for (const kind of KINDS) { const l = out(kind), big = kind === 'bus'; for (let i = 0; i < l.length; i += 12) flat(0, l[i], 0.03, l[i + 2], (big ? 6.2 : kind === 'ego' ? 2.5 : kind === 'mini' ? 2.3 : 2.95) * l[i + 3], (big ? 1.75 : 1.4) * l[i + 3], l[i + 4], l[i + 5], [0.06, 0.06, 0.16], (drawn(l[i], l[i + 2]) ? 0.22 * (1 - night) + 0.1 : 0.55) * (1 - gone)); }
    if (me) { const at = me.s, to = me.stop; flat(0, me.x, 0.03, me.z, 2.5, 1.4, me.c, me.n, [0.06, 0.06, 0.16], (0.22 * (1 - night) + 0.1) * (1 - gone)); if (at < to - 4) ribbon(2, ride.way, Math.max(42.2, at + 2.4), mix(ride.edge, to, span(GO + 0.3, CLIMB[0] + 1.1, t)), Math.max(0.92, 1.5 / cam.metre), gold, 0.92 * (1 - dim), 0.05); }      // its way: out of the junction and on to the crossing where the search will begin; by night it is one of the city's lights
    if (mind) { const grow = span(3.8, 5.0, mind.age); if (mind.road && grow > 0 && !mind.gone) ribbon(2, mind.road, 42.2, mix(43, mind.road.length - 24, grow), 0.92, gold, 0.92 * fade, 0.05); }
    P.low = P.end; if (mind && fade > 0) paintMind(cols, gold, ink, fade);
    { const c = T.mate; if (c && mind && fade > 0 && T.want) { let q = null; for (let s = c.s + 2.6; s < c.path.length - 24; s += 1.5) { const v = c.path.at(s); if (q && Math.abs(v[0]) < HALF) stroke(q[0], 0.09, q[1], v[0], 0.09, v[1], 2.1, cols[0], 0.7 * fade * (1 - unit((mind.gone - 0.2) / 1.4))); q = v; } } }
    if (shine.night > 0.01) for (const kind of KINDS) { const l = out(kind), o = kind === 'bus' ? 5.3 : 2.3; for (let i = 0; i < l.length; i += 12) if (!drawn(l[i], l[i + 2])) flat(1, l[i] + l[i + 4] * o, 0.05, l[i + 2] - l[i + 5] * o, 11, 5, l[i + 4], l[i + 5], [1, 0.9, 0.7], (back > 0 ? 0.30 - 0.14 * afar : 0.42) * shine.night * (1 - gone), 0); }
    if (!drawing) for (const g of town.glows) { const bare = drawn(g.p[0], g.p[2]), lamp = g.signal === undefined, on = lamp || sig[g.signal >> 2] === (g.signal & 3), a = (!on ? 0 : lamp ? (bare ? 0 : shine.night * 0.8) : bare ? 0.5 * (1 - span(17.4, 18.6, t)) : 0.3 + 0.5 * shine.night) * (1 - gone); if (a > 0.01) facing(6, g.p, g.r * (lamp ? 1 + 1.3 * afar : 1), g.c, a); }
    if (back > 0) for (const [x, z, r] of [[17, 17.5, 15], [31, 17, 12], [16.5, 32, 12], [17.5, -18, 15], [32, -17, 11], [17, -32, 11], [-17.5, -17.5, 15], [-31, -17, 12], [-17, -32, 11], [-24, 27, 13]]) if (!drawn(x, z)) facing(6, [x, 2.6, z], r, [1, 0.62, 0.26], (0.16 + 0.42 * afar) * (1 - gone));      // the shops at the corners, a glow from afar
    if (hot > 0) {                                                                              // the plane itself
      const q = [-n[2], 0, n[0]], hits = []; for (const [i, j] of [[0, 2], [2, 0]]) for (const e of [-HALF, HALF]) { if (Math.abs(n[j]) < 1e-3) continue; const v = (d - n[i] * e) / n[j]; if (Math.abs(v) <= HALF) { const p = []; p[i] = e; p[j] = v; hits.push(p); } }
      if (hits.length > 1) { hits.sort((p, r) => (p[0] * q[0] + p[2] * q[2]) - (r[0] * q[0] + r[2] * q[2])); const A = hits[0], B = hits.at(-1), h = 34; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(mix(A[0], B[0], u), v * h, mix(A[2], B[2], u), u, v, tone.gold, hot * 0.9, 7); }
    }
    leaves(t); { const list = walker?.hub?.trees.leaves; if (list?.length && k < 1) for (const l of list) { const a = l.a + l.t * l.w * (l.lies ? 0 : 1), b = l.b + l.t * l.w * 0.7 * (l.lies ? 0 : 1), f = l.size * (l.lies ? unit((7 - l.lies) / 1.5) : 1), A = l.lies ? [Math.cos(l.a), 0, Math.sin(l.a)] : [Math.cos(a), Math.sin(b) * 0.6, Math.sin(a)], B = l.lies ? [-Math.sin(l.a), 0, Math.cos(l.a)] : [-Math.sin(a) * Math.cos(b), 0.8 * Math.sin(b + 1), Math.cos(a) * Math.cos(b)], c = l.hue.map((v, i) => v * mix(1, [0.34, 0.36, 0.56][i], night)); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corner(l.x + (A[0] * u + B[0] * v) * f, l.y + (A[1] * u + B[1] * v) * f, l.z + (A[2] * u + B[2] * v) * f, u, v, c, 1, 10); } }
    if (k <= 0) for (const { b } of T.cars) if (b?.calm > 0.25 && clock % 0.84 < 0.46) for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = b.x + b.c * u * (b.L - 0.08) + b.n * v * (b.W - 0.10), z = b.z - b.n * u * (b.L - 0.08) + b.c * v * (b.W - 0.10); facing(6, [x, b.y + 0.68, z], 0.46, [1, 0.56, 0.10], 0.95); }      // somebody has got a fright and put the hazard lights on
    if (cam.foot > 0.5 && M.night > 0.02) for (const list of [town.shine, rear?.shine]) if (list) for (let i = 0; i < list.length; i += 4) { const x = list[i], y = list[i + 1], z = list[i + 2], X = x - cam.eye[0], Y = y - cam.eye[1], Z = z - cam.eye[2], d = X * X + Y * Y + Z * Z; if (d > 3600 || X * ahead[0] + Y * ahead[1] + Z * ahead[2] < 0) continue; const s = list[i + 3], a = M.night * unit((60 - Math.sqrt(d)) / 25); dot(6, x, y, z, 0.20 + 2.3 * Math.min(s, 0.4), 1, 0.66, 0.30, 0.62 * a); }      // by night there is a halo round every lamp
    if (magic && k < 1) { const late = skyHour(hour)[1], hue = [1, 0.80, 0.74].map((v, i) => mix(v, [0.40, 0.43, 0.72][i], late) + (glare ? glare.c[i] * 0.16 : 0)); magic.draw({ dot, comet, wing, cloud: (p, r, s, a) => cloud(p, r, s, hue, a), eye: cam.eye, night: late, foot: cam.foot > 0.5 ? guest?.foot : null }); }
    // the street is empty in the painting; everybody else turns up once the camera is high enough
    const crowd = t < LIFT[0] ? 0 : span(LIFT[0] + 1.6, LIFT[0] + 2.5, t);
    const spell = !magic ? { gong: bronze } : { gong: magic.out.gong, rocket: magic.out.rocket, ...(rear && (cam.round || cam.close > 0) ? { broom: magic.out.broom, cat0: magic.out.cat0, cat1: magic.out.cat1 } : {}) }; if (magic) cars.broom.quiet = cars.cat1.quiet = !!walker.flying;
    const held = cam.foot > 0.97 && walker?.cone && !walker.flying ? T.yard.hand(walker.cone, { eye: cam.eye, yaw: cam.az, pitch: -cam.el }, walker.stride) : null;
    for (const kind in cars) { if (ride && kind === 'ego') continue; const l = aside(kind, T.out[kind] ?? spell?.[kind] ?? (held?.kind === kind ? held.at : [])); if (person(kind)) { if (crowd < 1) l.forEach((_, i) => { if (i % 12 === 3) l[i] = crowd; }); } cars[kind].fill(new Float32Array(l)); }
    const hop = part(CUES.hop, t), off = leap(hop), helm_ = walker?.helm ?? 0; if (walker) steer(helm_); sit(hop, helm_);
    if (!ride) { // she sits in our car, wherever it is, and is drawn a little larger from far away; while the reader looks through her eyes there are only her hands
      const l = aside('ego', T.out.ego), s = mix(1, 1.8, span(LIFT[0], LIFT[1], t) * (1 - 0.9 * smooth(cam.close * 1.3))), o = []; for (let i = 0; i < l.length && !(cam.foot > 0.94); i += 12) { const c = l[i + 4], z = l[i + 5], k = l[i + 3], q = SEAT.map((p, j) => (p * (1 - s) + off[j]) * k); o.push(l[i] + q[0] * c + q[2] * z, l[i + 1] + q[1], l[i + 2] - q[0] * z + q[2] * c, s * k, c, z, 0, 0, 1, 1, 1, 0); } for (const m of girl) m.fill(new Float32Array(o)); pane.fill(new Float32Array(l)); const e = l.slice(0, 12); e[6] = e[11] = 0; e[8] = e[9] = e[10] = 1; sleeves.fill(new Float32Array(walker?.seated && cam.foot > 0.94 && l.length ? e : [])); }
    cars.ego.tones = { 1: [...tone.gold, 1], 3: [...tone.gold, 1] }; cars.suv.tones = { 2: [...cols[0], 1] };

    /* ---- the painting ---- */
    const s0 = M.s0, m1 = Math.max(...M.sun), art = drawing ? { swipe: Array.from({ length: STROKES }, (_, i) => stroked(t, i)), all: t >= CUES.painted, fit: cam.fit, warm: blend([1, 1, 1], M.sun.map((q, i) => mix(s0[i] / Math.max(...s0), q / m1, 0.5)), 0.75 * unit(Math.abs(hour - CUES.hour) / 2.5)), light: mix(1, 0.46, night * unit(Math.abs(hour - CUES.hour) / 1.6)) } : null;
    const veil = words <= 0 ? null : tall ? [0, 1, mix(-0.09, 1 - room.share - 0.02, soft(words)), 0.07] : [1, 0, mix(-0.36, room.right - 0.075, soft(words)), 0.21], list = [...Object.values(cars), ...girl, sleeves, pane].filter(m => m.n && !(ride && (hers.includes(m) || m === sleeves))), lit = t <= LIGHTS[0] ? 0 : 24 * (5600 / 24) ** part(LIGHTS, t), all = scene && { ...scene, lit, hub: gone, reach: 46 * (900 / 46) ** steady(part([CLIMB[0] - 0.3, 19.4], t)), alpha: wire * 0.9, thin, paper: tone.ground, ink, inks, turned };
    const heaven = skyHour(hour), close = homes && rear && k <= 0 && t > LIFT[1] - 0.5 && (cam.close > 0 || cam.near), whole = !!rear && (cam.round || close), near = dry ?? homes?.look(close ? { eye: cam.eye, ahead: ahead_, view, fine: 2 * cam.wide / H, foot: cam.foot > 0.5, to: cam.foot > 0.5 ? (magic?.star && !magic.found ? 6 : null) : guest?.k > 0 ? guest.p : null } : null, shine, hour, Math.min(0.1, Math.max(0, clock - lookedAt)), MOST, !EARLY || !rear && HANDS < 2 || t < 0 || t > LIFT[1] + 0.6 ? 0 : rear && (guest?.free || close) ? 2 : 1) ?? { list: [], within: null }; lookedAt = clock; R.draw({ shook: walker?.hub?.trees.swing, homes: near.list, within: near.within, contour: back > 0 ? 0.30 * (1 - span(AGAIN[1], AGAIN[1] + 0.9, t)) : 0.42, nib: 1, pen: [0.20, 0.13, 0.30], painted: k < 1 || back > 0, amid: back > 0, deep, low: back > 0 ? -0.05 : -99, soon: k >= 1, cut: k > 0, greens: whole ? rear.greens : greens, built: whole ? rear.built : null, right, up, hour, disc: cam.foot > 0 ? shine.dir : sunAt(tall), afoot: cam.foot > 0 ? [1, Math.atan2(shine.dir[2], shine.dir[0])] : null, stage: [1, 1, tall ? 0 : soft(words), span(8.6, 9.2, t) * (1 - span(0.35, 0.75, cam.foot))], drift: cam.drift, pale: [...blend(tone.ground, [0.055, 0.050, 0.165], day !== hour ? smooth(magic.dusk) : 0), 1], tint: skyTint(hour, night).map((v, i) => mix(v, 1, Math.min(1, heaven[0] + heaven[1])) + (glare ? glare.c[i] * 0.22 : 0)), heaven, view, eye: cam.eye, mood: shine, scan, hot, time: clock, signals: sig, lamps, frame: [0, 0, 1, 1], fixed: [ground], moving: list, strokes: S, wind: gust, outline: Math.min(2.1, Math.max(0.55, cam.metre * 0.014)), line: blend([0.09, 0.075, 0.25], [0.03, 0.03, 0.13], night), toy, patches: P, gold: tone.gold, paper: tone.ground, ink, inks, turned, wires: k <= 0 || back >= 1 ? 0 : wire * (1 - gone) * mix(1, 0.5, span(19.1, 19.9, t)), thin, gone,
      under: lit ? () => dark.ground(all) : null, around: all ? () => dark.town(all) : null, above: lit ? () => dark.glow(all) : null, light: magic && k < 1 && (busy || magic.show.on || magic.show.busy) ? (w, h, q) => blaze.draw({ view, size: [w, h], lens: h / 2 / cam.wide * audience.fat, axis: ahead_, now: magic.show.now, least: 1.0 * q, gain: magic.show.gain, circles: magic.show.circles, dry: busy }) : null, ahead: lit || clouds ? () => { if (lit) dark.ahead(all); if (clouds) haze(t, cam, drop); } : null, mist: clouds ? () => { if (hazy) mist.lay(); } : null, dense: back > 0 ? 0.42 : mix(1, 0.62, span(LIFT[0] + 0.6, LIFT[1] - 0.2, t) * (1 - cam.close)), away: mix(-1.1, -0.35, span(LIFT[0] + 0.6, LIFT[1] - 1.2, t) * (1 - cam.close)), far: t > LIFT[0] + 1.6 && cam.close < 0.4, rough: 1 - 0.15 * span(LIFT[0] + 1.5, LIFT[0] + 2.5, t) * (1 - span(LIFT[1] - 0.8, LIFT[1] + 0.1, t)), art, wipe: drawing && x > 0 ? { x, band: BAND } : null, behind: cam.behind, cell: 2, veil });
    // what the sky behind all this has to do
    const lead = tall ? [mix(-0.12, 1 - room.share - 0.015, soft(words)), 0.075, 9, 0.1] : [-9, 0.1, 9, 0.1]; return { full: t >= CUES.painted && k < 1, sky: { ...cam.sky, edge: lead, side: [tall ? -9 : mix(-0.3, room.right + 0.01, soft(words)), 0.17, k >= 1 ? 0 : 1] } };
  }
  const smooth = t => { t = unit(t); return t * t * (3 - 2 * t); };

  /* ---- the layer of clouds on the way up ----
     It has a space of its own in which it reaches from -1 to 1; its camera looks down steeply through a wide lens, and always along the line on which the junction lies. */
  const DEEP = 3.4, TILT = 62 * RAD, AHEAD = [0, -Math.sin(TILT), Math.cos(TILT)], ABOVE = [0, Math.cos(TILT), Math.sin(TILT)];      // how far below the middle of the layer the junction lies
  function haze(t, cam, drop) {
    const { ratio } = R.size, a = W / H, tall = room.share < 1, LENS = tall ? 0.95 : 0.60, slide = 2 * drop, calm = t >= END - 1e-3 && !drop, slow = calm && clock - hazeAt < 0.03 && clock >= hazeAt; if (!slow) hazeAt = clock;
    const p = project(0, 0, 0), hub = [((p.x / W) * 2 - 1) * a, 1 - (p.y / H) * 2 + slide], ray = [hub[0] * LENS, AHEAD[1] + ABOVE[1] * hub[1] * LENS, AHEAD[2] + ABOVE[2] * hub[1] * LENS], l = Math.hypot(...ray), h = ray.map(q => q / l);
    const g = Math.exp(3.4 * cam.k), rise = (g - 3.08) / 1.3 * (g < 4.4 ? 1 : 1 / (1 + 0.055 * (g - 4.4))), far = (rise + DEEP) / -h[1], eye = [-h[0] * far, -DEEP - h[1] * far, -h[2] * far], out = span(0.8, 2.6, rise), end = span(19.7, 21.6, t);
    const much = mix(-1.9, -0.10, span(17.2, 18.1, t)) - 0.55 * span(19.2, 19.9, t) - 1.8 * span(19.9, 21.4, t), veils = 1.7 * span(17.1, 17.9, t) * (1 - span(19.1, 20.0, t)), wide = (tall ? 0.30 : 0.40) + (tall ? 0.16 : 0.30) * span(18.7, 19.3, t) + 4.6 * span(19.3, 21.0, t);
    hazy = t > CLIMB[0] + 0.1; if (hazy) mist.paint({ W: W * ratio, H: H * ratio, cell: Math.max(2, Math.round(2.0 * ratio)), same: slow, eye, hub, x: [LENS, 0, 0], y: ABOVE.map(q => q * LENS), z: AHEAD, rush: h, open: [wide, 0.5 + 0.5 * span(18.8, 19.6, t) + 0.15 * wide, mix(-2.6, -0.95, out), mix(0.16, 1.4, out)], stay: tall ? [-1.0 * a, 1.05, 0.50, 2.3 * end] : [1.0 * a, -0.86, 1.05, 2.3 * end], much: [much, veils, 1.9 * (1 - end), 1], lamp: [0, 0, mix(0.9, 5, span(LIGHTS[0], 20.6, t)), 0.9 * span(18.35, 19.1, t) * mix(1, 0.35, span(19.8, 21.2, t))], shades: DUSK.map((v, i) => mix(v, MOONSHINE[i], span(18.5, 19.7, t)) * mix(1, 0.86, end)), key: [-0.70, 0.64, 0.32], time: clock, slide, thick: mix(5.4, 1.15, span(19.8, 21.2, t)), fine: mix(1, 0.42, span(19.6, 20.5, t)), veil: mix(0.36, 0.72, span(18.3, 19.2, t)) });
  }

  /* ---- who may go when ---- */
  function world(dt, t) {
    if (t < LIFT[0]) { if (!posed) { T.want = 0; T.hold = true; T.seat(true); posed = true; mind = null; patience = 0; } return; }
    posed = false; const leaving = t >= GO; T.want = t < LIFT[0] + 2 ? 0 : 1; T.hold = !leaving; T.hurry = T.away = leaving;
    let e = T.ego; if (!leaving) { ride = null; start = 0; empty = false; if (!e || e.go) { T.seat(false); mind = null; e = T.ego; } }
    else if (!ride) { if (!mind?.road) think(true); ride = launch(mind.road, mind.lanes[mind.pick]); mind.gone ||= 0.01; mind.age = Math.max(mind.age, 5); }
    if (ride) { if (run?.on) run.step(dt); else { errands(dt, t); run?.rest(); } const s = ride.at(t); if (s < ride.edge + 2) { if (!e) { T.seat(false); empty = false; } T.drive(ride.road, ride.lane, s, (s - ride.at(t - 0.02)) / 0.02 / HASTE); } else { T.leave(); empty = true; } }
    T.quiet = t > PLANE[0] && !(leaving && empty);                                               // everybody has left the middle before our light turns green, in a hurry if need be
    if (t < SWAP) for (let q = dt * (!leaving ? 1 : empty ? 1.75 : 14); q > 1e-4; q -= 1 / 40) { if (leaving && !empty && T.clear) { empty = true; T.quiet = false; break; } T.step(Math.min(q, 1 / 40)); }
    if (mind) { mind.age += dt * WITS; learn(); if (mind.age > 5.1) mind.ready = true; if (mind.gone) mind.gone += dt * (leaving ? 1.6 : 1); else if (!leaving && mind.age > 11) mind.gone = 0.01; if (mind.gone > 1.7 || t < THINK - 0.6 || (!leaving && mind.want !== T.want)) mind = null; }
    if (!leaving && t >= THINK && !mind && T.waiting) { const m = T.mate; patience += dt; if (!T.want || (m && m.v < 0.4 && m.s > 38) || patience > 0.35) { patience = 0; think(); } }
  }
  /** Our car from its line on: along the path it has chosen and out into the street. `at(t)`: metres at that moment of the film. */
  function launch(road, lane) {
    const p = []; for (const q of road.points) { if (q[0] < -41 && q[1] < 0) break; p.push(q); } const z = p.at(-1)[1]; const over = x => z * (1 - soft((-42 - x) / 230)); for (let x = -46; x > -112; x -= 4) p.push([x, over(x)]); const reach = [0]; { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); net.west.slice(1).map(crossing).forEach(([x, y]) => { const q = [x, y + over(x)], l = p.at(-1); s += Math.hypot(q[0] - l[0], q[1] - l[1]); p.push(q); reach.push(s); }); } const way = track(p); let edge = 60; while (way.at(edge)[0] > -HALF) edge += 0.5;
    const S = [start ||= T.ego?.s ?? 39.8]; for (let v = 0, s = S[0]; S.length < 280; S.push(s)) for (let i = 0; i < 4; i++) { const d = HASTE / 240, b = Math.max(way.bend(s + 1), way.bend(s + 5)), v0 = Math.min(s > edge ? 17 : 11, Math.sqrt(3.6 / Math.max(b, 0.012))); v = Math.max(0.2, v + 3 * (1 - (v / v0) ** 4) * d); s += v * d; }
    let out = GO + 0.1; for (let i = 0; i < S.length && S[i] < edge; i++) out = GO + 0.1 + (i + 1) / 60;
    return { road, lane, way, edge, /** Metres along it to every crossing of the road out of the junction. */ reach, /** When it leaves the junction. */ out, at(t) { const u = Math.min(S.length - 1.001, Math.max(0, (t - GO - 0.1) * 60)), i = Math.floor(u); return mix(S[i], S[i + 1], u - i); } };
  }

  /* the film for nobody: what it takes is got ready before somebody watches */
  const FILM = [[1.2, CUES.hour], [3.8, CUES.hour, 0, EARLY] /* and a look indoors */, [9.6, CUES.hour], [14, CUES.hour], [THINK + 0.6, CUES.hour], [GO + 0.4, CUES.hour], [CLIMB[0] + 0.9, CUES.hour], [AGAIN[0] + 0.4, 18.8], [LIGHTS[0] + 0.7, 19.6], [SWAP + 0.4, 21.6], [SEEK[0] + 2, 21.6], [SEEK[1] + 0.9, 21.6], [END, 21.6], [END, 21.6, 1.2]];
  let rehearsed = false, busy = false; const tries = rehearsal(gl), front = { x: 0, y: 0 }, show = ([t, hour, dusk = 0, indoors = false]) => { let set = false; return () => { if (!set) { set = true; seenAt = t; world(0, t); } if (indoors && homes) dry = { list: [model ??= homes.model()], within: null }; try { paint(t, front, hour, dusk); } finally { dry = null; } }; }; let primed = false, tried = 0, model = null;
  const anew = shade => { posed = empty = false; ride = mind = null; start = extra = 0; hazeAt = moodAt = -1; dark.forget(); return R.ready(shade ? mood(CUES.hour).dir : null, [ground], greens); };

  const api = {
    get baked() { return baked; }, /** The large programs have been used once: the film can begin without a halt. */ get rehearsed() { return rehearsed; }, /** The card is learning the programs just now, for the first time, and pictures come late: nothing should move much. */ get strains() { return busy && tries.cost > 45; }, get cost() { return [busy, tries.cost]; }, get mind() { return mind; }, get ride() { return ride; }, get job() { return job; }, /** Where a place of the city lies on the map. */ onmap: (x, z) => (home?.view ? project(x, 0, z, home.view) : null), traffic: T, renderer: R,
    /** What the search has to say: how many crossings it has looked at, and the length of the way in km once that is known. `stage`: 0 searching, 1 found. */
    /** Whether the back of the island is there as well. */
    get complete() { return !!rear; }, /** Fireworks go off over the island. */ get fires() { return !!magic && magic.show.on && !magic.show.over; },
    get tally() { if (!job || !ride) return null; if (job.q.stays) return { stage: 1, looks: job.first.order.length, km: (job.first.metres / 1000).toFixed(1) }; const sec = since(seenAt), k = looked(sec, LONG); return { stage: sec >= LONG ? 1 : 0, looks: Math.round(k * job.q.order.length), km: (job.q.metres / 1000).toFixed(1) }; },
    /** `share`: how much of the height belongs to the picture, from the top; `right`: how far to the right the room for the words goes, `reach`: how far the lines themselves; the junction (113 m from corner to corner) finds its place beside them. `floor`: how much of the height at the bottom belongs to the bar; as long as there are no words the junction fills the rest. */
    resize(w, h, rooms = room) { const same = w === W && h === H && rooms.share === room.share; W = w; H = h; room = { ...room, ...rooms }; if (!same) plan(); const most = w < 700 ? 2.3e6 : 5.4e6, dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h))) * sharp; R.resize(w, h, dpr); dark.forget(); hazeAt = -1; },
    /** Another page covers the junction: no fireworks are left when it comes back. */
    rest() { if (magic && (magic.dusk > 0 || magic.show.on)) magic.forget(); },
    /** Measure a little more of the sky light; true once all of it is there. */
    warm() { return (baked ||= bakeSome(still ? 128 : 3)); },
    /** Go through the whole film once, unseen and on one pixel, as long as `go()` is true: afterwards nothing has to be got ready while somebody is watching. The large programs come first, in a `lull` { fall, rise, rest } of the page that is being looked at. */
    async rehearse(go, lull) {
      busy = true; try { await lull.fall(); if (go()) { R.painter.prime(); primed = true; await tries.walk([show(FILM[1]), show([SWAP + 0.4, 21.6])], go, lull.fall, true, lull.hurry); /* somebody has come straight to this page and waits: the small ones as well, rather now than in the middle of the film */ if (lull.hurry()) for (const f of FILM) { tries.rush(show(f)); await tries.idle(); if (!lull.hurry()) break; } } else while (lull.hurry() && api.rush()) await tries.idle(); } finally { rehearsed = true; lull.rise(); }
      if (go() && await tries.walk(FILM.map(show), go, lull.rest)) tried = FILM.length; busy = false; if (go()) await breath(); for (const _ of anew(go())) { await breath(); if (!go()) break; }
      if (go()) { await backs; while (go() && fit) { await lull.rest(); equip(); await breath(); } }
    },
    /** The next piece of the film at once, if there has been no time for it before: for the moment in which the finished painting stands still. False when nothing is left to do. */
    rush() { if (still || tried >= FILM.length || !api.warm()) return false; primed = true; R.painter.prime(); tries.rush(show(FILM[tried++])); for (const _ of anew(tried === FILM.length)); return true; },
    /** `t`: place on the film; `live`: false while it is frozen; `dusk`: seconds since the stars have begun to take over; `blind`: let the time pass without drawing anything. */
    frame({ dt, t, live = true, hour, look, dusk = 0, guest = null, blind = false }) {
      if (painting && !still && W && (room.share < 1) !== (hung === 'tall') && (walker?.state ?? 'off') === 'off') { const want = hung = room.share < 1 ? 'tall' : 'wide'; numbers([ART[want]])[0].then(p => (want === hung ? R.setArt(p) : null)).catch(() => {}); }      // the phone has been turned: the painting that was made for this shape
      const now = performance.now(); if (!still && baked && last && now - last < 120) { pace += ((now - last) / 1000 - pace) * 0.05; if (++frames > 50 && pace > 0.0215 && sharp > 0.55) { sharp *= 0.84; frames = 0; pace = 0.0167; api.resize(W, H, room); } } last = now;
      if (!api.warm()) return null; if (t > PAINTED || still) { R.painter.prime(); primed = true; } seenAt = t;
      if (live) gust += (0.1 + 0.05 * Math.sin(clock * 0.9) + Math.min(1.3, (T.ego?.v ?? 0) / 6) - gust) * Math.min(1, dt * 2.5);
      if (still) settle(t); else { if (live) { clock += dt; world(dt, t); } else if (t < LIFT[0] || (t >= GO && !ride)) world(0, t); }
      const day = hour; if (walker) walker.foot.dim = M?.night ?? 0; if (magic) { if (live) magic.step(dt, walker, !!guest?.free, attend(dt)); hour = magic.hour(day); } if (live) feast(dt, t);
      if (guest?.free) for (let i = 0; i < (Math.abs(guest.az) > 10 ? 4 : 1) && !equip(); i++);
      return blind ? null : paint(t, look, hour, dusk, guest, day);
    },
    /** Where the brush is that paints the picture (also a little before and after), or the place of the line that turns it into the model. Pixels; `dir` 1 to the right. */
    brush(t) {
      const i = Math.min(STROKES - 1, Math.max(0, Math.floor(t / PACE))), k = stroked(t, i) * 1.16 - 0.04, odd = i % 2, x = odd ? 1 - k : k; return { x: x * W, y: ((i + 0.5) / STROKES + 0.010 * Math.sin(x * 7 + 2 * i) - (x - 0.5) * 0.055) * H, dir: odd ? -1 : 1, half: 0.118 * H, on: t >= 0 && t < STROKES * PACE + 0.02, line: ((t - WIPE[0]) / (WIPE[1] - WIPE[0])) * (1.03 + BAND) * W };
    },
    /** The race through the city. `toy`: where our car is on the map while it can be asked for, `hire` gets it ready, `race` begins it. */
    get run() { return run; }, /** Our car stands somewhere on the map, and nobody would notice if the picture stood still as well. */ get parked() { const q = job?.q; return !q || q.stays || (ride ? since(seenAt) - LONG - AFTER - q.ride > 0.5 : false); }, get toy() { return run?.on ? null : toyAt; }, hire, race() { return !!run && !run.on && !!toyAt && run.begin(trip(END)); }, trip: () => trip(END), get job() { return job; },
    get painting() { return !!painting; }, get homes() { return homes; }, get walker() { return walker; }, get magic() { return magic; }, get traffic() { return T; },
    /** Where Elaina is while the island hangs there, on her car at the line: the middle of her, and how tall she is just then; null if she is not there. */
    get witch() { const e = T.ego, k = 1.12 * mix(1, 1.8, span(LIFT[0], LIFT[1], seenAt) * (1 - 0.9 * smooth((seen?.close ?? 0) * 1.3))), o = leap(part(CUES.hop, seenAt)), X = SEAT[0] + o[0], Z = SEAT[2] + o[2]; return e?.x === undefined || ride ? null : { at: [e.x + X * e.c + Z * e.n, SEAT[1] + o[1] + k * 0.45, e.z - X * e.n + Z * e.c], tall: k }; },
    /** What lies under a place on the picture, [x, y, z] on the island, or null. */
    spot(x, y) { if (!seen) return null; const [X, Y, Z] = seen.behind, p = (x / W) * 2 - 1, q = 1 - (y / H) * 2; return strike(town.relief, seen.eye, Z.map((v, i) => v + X[i] * p + Y[i] * q)); },
    /** Where a point of the island is on the picture, in pixels, and whether nothing stands in front of it; null behind the camera. */
    mark(p, among = 1.8) {
      if (!seen) return null; const { eye, sx, sy, behind: [X, Y, Z] } = seen, v = p.map((q, i) => q - eye[i]), dot = q => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], d = dot(Z) + dot(X) * sx + dot(Y) * sy; if (d < 1) return null;
      const hit = strike(town.relief, eye, v), l = Math.hypot(...v); return { x: (dot(X) / (d * Math.hypot(...X) ** 2) + sx + 1) * W / 2, y: (1 - dot(Y) / (d * Math.hypot(...Y) ** 2) - sy) * H / 2, clear: !hit || Math.hypot(hit[0] - eye[0], hit[1] - eye[1], hit[2] - eye[2]) > l - among };
    },
    /** How much larger it is after a click, as a logarithm; the same for somebody who wants to see `w` by `h` metres. */ get deep() { return nearer; }, reach: (w, h) => reach(w, h),
    /** How far down and up a visitor may tilt it, in degrees, who has tilted it by `el` and looks at `p` from near by, starting from `from`, where all was well: under the street and in the rock there is nothing to see. */
    tilt(p, el, from = el) {
      const all = [-27 - lean, 82 - lean]; if (!seen || !p || seen.close < 0.02) return all; const { eye, cut, wide, sx, sy, az } = seen, a = W / H, c = Math.cos(az), s = Math.sin(az), frame = e => { const C = Math.cos(e), S = Math.sin(e), b = [-c * C, S, s * C], x = [s * wide * a, 0, c * wide * a], y = [c * S * wide, C * wide, -s * S * wide]; return [x, y, b.map((q, i) => -q - x[i] * sx - y[i] * sy), b]; };
      const v = p.map((q, i) => q - eye[i]), dot = (q, r) => q[0] * r[0] + q[1] * r[1] + q[2] * r[2], [X, Y, Z, B] = frame(seen.el), d = -dot(v, B), nx = dot(v, X) / d / (wide * a) ** 2 + sx, ny = dot(v, Y) / d / wide ** 2 + sy;      // where on the picture it is and stays
      const free = e => { const [x, y, z] = frame(seen.el + (e - el) * RAD), o = p.map((q, i) => q - (z[i] + x[i] * nx + y[i] * ny) * d), at = (h, u, t) => buried(town.relief, o[0] + (z[0] + x[0] * h + y[0] * u) * t, o[1] + (z[1] + x[1] * h + y[1] * u) * t, o[2] + (z[2] + x[2] * h + y[2] * u) * t); if (at(0, 0, 0)) return false; for (const u of [-1, 0, 1]) for (let h = -6; h <= 6; h++) if (at(h / 6, u, cut)) return false; return true; };      // the camera itself, and what is nearest to it all over the picture
      const was = from; for (let i = 1; i < 60 && !free(from); i++) from = was + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2;      // something near turned round, and now it is in there: out again by the shortest way
      return [-1, 1].map((q, i) => { let e = from; while ((all[i] - e) * q > 0 && free(e + 2 * q)) e += 2 * q; for (let r = 1; r > 0.05; r /= 2) if (free(e + r * q)) e += r * q; return q * Math.min(q * e, q * all[i]); });
    },
    /** Places on the picture where the city is brightest, the star first: they rise and become stars. */
    stops() {
      if (!job) return []; const o = [], { q } = job, add = i => { const p = project(net.xy[i * 2], 0, net.xy[i * 2 + 1], home.view); if (p.x > W * 0.04 && p.x < W * 0.96 && p.y > H * 0.04 && p.y < H * room.share * 0.92 && !o.some(v => Math.hypot(v.x - p.x, v.y - p.y) < Math.min(W, H) * 0.11)) o.push(p); };
      add(q.end); for (let i = 0; i < q.order.length * 3 && o.length < 24; i++) add(q.order[(i * 611 + 97) % q.order.length]); return o;
    },
  };
  /* Without motion every page shows its last frame. */
  let at = -1;
  function settle(t) {
    if (t === at) return; at = t; clock = 3; posed = false; world(0, 0); if (t < LIFT[0]) return; T.want = 1; T.hold = true; for (let i = 0; i < 700; i++) T.step(1 / 40);
    if (t >= THINK) { think(true); mind.age = 9; mind.ready = true; } if (t >= GO) { ride = launch(mind.road, 3); mind = null; extra = 0; }
  }
  return api;
}
