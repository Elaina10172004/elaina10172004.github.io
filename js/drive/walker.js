// Elaina on foot: what carries her, what stops her, and what she can reach. Metres and seconds; yaw 0 looks east, a quarter turn more
// looks north. The page says where she wants to go (see ../walk.js), and `foot` tells the camera where her eyes are.
import { Ground } from './tread.js';
import { ROPE } from './yard.js';
import { HALF } from './plan.js';
import { createDoors, leaf } from './doors.js';

const EYE = 1.5, WIDTH = 0.16, SPEED = 2.5, HASTE = 2.05, ARM = 1.9, TAU = Math.PI * 2;      // how high her eyes are; half of what she needs to pass; metres a second, and how much faster in a hurry; how far she reaches
const HOP = 6.3, PULL = 18, DROP = 13, SOFT = 6.5, SINK = -30, HIGH = 42;      // metres a second a jump begins with, and what brings her back; the fastest she falls and how fast she arrives at most, for a witch comes down gently; how deep one falls out of the world, and how high above it one comes in again
const GLIDE = 8.5, RUSH = 17, AWAY = 78, HUNG = 1.27, SLIM = [0.30, 0.20, 0.13, 0.08, 0.04];      // on the broom: metres a second, the same in a hurry, how far from the middle the wind turns her round, and the room she takes up there: how high, and half of how wide, at best and when it is narrow
const LESS = 0.2, SPELL = 45, NOT = /^(seat|bed|swing|telescope|hammock|rock|ice|car)$/;      // what a potion makes of her, for how many seconds, and what is of no use to somebody so small
const DOWN = 1.75, UP = 1.25;                                    // seconds it takes to come down into her eyes, and to leave them
const unit = t => Math.min(1, Math.max(0, t)), smooth = t => { t = unit(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), near = (a, b) => ((a - b) % TAU + 3 * Math.PI) % TAU - Math.PI;
/** How long and wide the cars are, from their middle. */
const CARS = { sedan: [2.35, 0.92], mini: [2.0, 0.88], suv: [2.3, 0.98], van: [2.5, 1.02], truck: [3.1, 1.1], bus: [5.35, 1.28], ego: [1.95, 0.88] };
/** What one can stand on when one has jumped onto a car: half its length, half its width, and how high it is from the rear to the front. */
const LIDS = {
  sedan: [2.28, 0.98, [0.86, 1, 1.14, 1.43, 1.5, 1.53, 1.53, 1.53, 1.52, 1.49, 1.33, 1.12, 1.03, 1.01, 1.01, 0.79]], mini: [1.86, 0.88, [1.16, 1.16, 1.09, 1.64, 1.65, 1.64, 1.6, 1.59, 1.6, 1.6, 1.6, 1.59, 0.98, 0.93, 0.85, 0.48]],
  suv: [2.31, 0.98, [1.44, 1.87, 2.04, 2.04, 2.04, 1.93, 1.93, 1.81, 1.64, 1.54, 1.36, 1.14, 1.04, 1.02, 0.96, 0.8]], van: [2.43, 1.01, [1.5, 1.87, 2.23, 2.43, 2.43, 2.41, 2.32, 2.23, 2.02, 2.16, 2.02, 1.95, 1.93, 1.85, 1.62, 1.14]],
  truck: [2.5, 1, [1.25, 1.59, 1.67, 1.65, 1.64, 1.65, 1.65, 1.57, 1.43, 1.42, 1.79, 1.82, 1.82, 1.79, 1.62, 1.11]], bus: [5.49, 1.41, [2.95, 3.36, 3.36, 3.24, 2.85, 2.85, 2.85, 2.95, 2.87, 2.95, 2.89, 2.95, 2.91, 2.82, 2.74, 2.47]], ego: [1.97, 0.87, [0.67, 0.8, 0.97, 1.01, 1.01, 0.59, 1.01, 0.99, 0.79, 1.35, 0.87, 0.86, 0.84, 0.81, 0.78, 0.69]],
};
/** What a seat is like if nobody says. */
const SEAT = 1.1, BED = 0.92;

/** `homes`: the houses (homes.js), `magic`: brooms and rockets (spells.js), `traffic`: who else is on the road, `tread()`: a promise of the ground of the whole island, `seat`: where on our car she sits. */
export function createWalker({ homes, traffic: T, tread, seat, magic = null }) {
  const foot = { k: 0, eye: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 1.12, under: false, veil: 0, size: 1, dim: 0 };      // size: 1, or less while she is small; dim: how dark it is; under: she leaves from below a roof; veil: how much of the picture a cloud covers
  let state = 'off', way = 0, x = 0, z = 0, y = 0, tall = EYE, vx = 0, vz = 0, here = null, land = null, stride = 0, sway = 0, at = null, house = null, room = 0, glide = null, target = null, narrow = 1, zoom = 1, wide = 1.6, point = null, slip = 0, round = 0, hold = 0, held = 0, thin = 0, events = [], cone = null, swings = 0;
  let air = false, vy = 0, perch = false, loose = 0, deck = null, carry = null, soaked = false, clear = 9, brink = 0, given = 0, dip = 0, sag = 0, rest_ = 0, lost = 0, broom = null, hurry = 0, was = 0, bobbing = 0; const safe = [-14.5, 14.5], rut = [0, 0];      // in the air, and how fast upwards; on something that is no floor, and how long she has to stay that way; on a car; what the car she jumped off still gives her; in the water; room above her; how long she has pushed towards an edge; the broom, once she has found it; the last place under the open sky where she stood
  let wheel = null, make = null, called = false, quit = false, rode = false, gazed = 9; const door = { kind: 'car', room: 0, a: [0, 0, 0], b: [0, 0, 0], way: [1, 0, 0], at: [0, 0, 0] };      // our car as she drives it (wheel.js); she wants to get out; the space bar was down already; seconds since she looked round; and the car as something to be touched
  const chains = [], yard = { no: 0, stage: 3, far: 0, things: [], parts: [], rooms: [null] };      // what can be touched out of doors, as if it were a house without walls
  const say = (what, more) => { events.push({ what, ...more }); };

  let grow = 1, brew = 0, plunge = null;                          // how large she is, how long the potion still works, and her way into the small island
  /** What is a step for her is less of one when she is small. */
  const low = v => (grow > 0.98 ? v : Math.max(0.05, v * (0.1 + 0.9 * grow)));

  /* ---- the ground ---- */
  /** The house whose plan a place belongs to, or is next to. */
  const beside = (px, pz) => { let best = null, least = 1e9; for (const h of homes.homes) { if (h.stage !== 3 || !h.ground?.covers(px, pz, 0.34)) continue; const b = h.plan ??= [h.box[0] + 1.3, h.box[2] + 1.3, h.box[3] - 1.3, h.box[5] - 1.3], d = Math.hypot(Math.max(b[0] - px, 0, px - b[2]), Math.max(b[1] - pz, 0, pz - b[3])); if (d < least) { least = d; best = h; } } return best; };
  const floor = (px, pz, py) => { const h = beside(px, pz); return h ? h.ground.at(px, pz, py) : land?.at(px, pz, py) ?? null; };
  /** The same for somebody who comes from where she is: the leaf of a door is as much in the way as a wall. */
  const stand = (px, pz, py) => { const g = floor(px, pz, py), l = g && doors.wall(px, pz); if (l && l.d < g.free) { g.free = l.d; g.gx = l.nx; g.gz = l.nz; } return g; };
  /** The closest place to stand around here, for the rare case that she has lost the ground under her feet. */
  const rescue = (px, pz, py, seen = false) => { const from = Math.abs(px - x) + Math.abs(pz - z) < 0.01, open = (qx, qz) => { const d = Math.hypot(qx - px, qz - pz); for (let k = 0.04; k < d; k += 0.04) { const ax = px + ((qx - px) * k) / d, az = pz + ((qz - pz) * k) / d; if (doors.room(ax, az) < 0.03 || !(beside(ax, az)?.ground ?? land)?.space(ax, az, py + 1.3, 0.02, 0.1, 0.02)) return false; } return true; }; for (let r = 0; r < 2.4; r += 0.08) for (let i = 0, n = Math.max(1, Math.round(r * 40)); i < n; i++) { const a = (i / n) * TAU, qx = px + Math.cos(a) * r, qz = pz + Math.sin(a) * r, g = floor(qx, qz, py); if (g && g.free >= WIDTH && !(from && doors.room(qx, qz) < 0) && (!seen || open(qx, qz))) return { x: qx, z: qz, g }; } return null; };
  /** One small step; along the wall if there is one. */
  function pace(dx, dz) {
    const go = (wx, wz) => {
      let ax = wx, az = wz, g = stand(x + ax, z + az, y); if (!g || Math.abs(g.y - y) > 0.42) return false; const now = stand(x, z, y)?.free ?? 0;
      /* of a step into a wall only that part is taken away which goes into it, and nothing may come of it that leads back: whoever leans against something stands still */
      for (let i = 0; i < 5 && g.free < WIDTH; i++) { const l = Math.hypot(g.gx, g.gz); if (l < 0.12) break; const nx = g.gx / l, nz = g.gz / l, m = Math.min(-(ax * nx + az * nz), (WIDTH - g.free) / Math.max(l, 0.55) + 0.0005); if (m < 1e-5) break; const q = stand(x + ax + nx * m, z + az + nz * m, y); if (!q) break; ax += nx * m; az += nz * m; g = q; }
      if (g.free < WIDTH - 0.004) { const l = Math.hypot(g.gx, g.gz), m = Math.min(0.012, (WIDTH - g.free) * 0.3) / (l || 1), q = l < 0.12 ? null : stand(x + ax + g.gx * m, z + az + g.gz * m, y); if (q && q.free > g.free) { ax += g.gx * m; az += g.gz * m; g = q; } }      /* closer than she should be: off it, softly */
      if (now < WIDTH + 0.01 && ax * dx + az * dz < 0.2 * (wx * wx + wz * wz)) {      /* between two things that leave her less room than she likes, off the one is on to the other: straight on, then, if it gets wider soon */
        const l = Math.hypot(wx, wz) || 1; for (let t = 0.05; t < 0.45; t += 0.05) { const q = stand(x + (wx / l) * t, z + (wz / l) * t, y); if (!q || q.free < WIDTH * 0.72 || Math.abs(q.y - y) > 0.3) break; if (q.free > WIDTH + 0.01) { ax = wx; az = wz; g = stand(x + ax, z + az, y) ?? g; break; } }
      }
      if (Math.abs(g.y - y) > 0.42 || ax * dx + az * dz <= 1e-9 || (g.free < WIDTH * 0.72 && g.free <= now + 1e-4) || (g.free < WIDTH && doors.room(x + ax, z + az) < Math.min(WIDTH, doors.room(x, z)) - 1e-4)) return false; x += ax; z += az; y = g.y; here = g; return true;
    };
    return go(dx, dz) || (Math.abs(dx) > Math.abs(dz) ? go(dx, 0) || go(0, dz) : go(0, dz) || go(dx, 0));
  }

  /** She walks against an edge, a door frame or the corner of a table: the side on which the way goes on within half a step (1 right, −1 left), 0 if it goes on straight ahead or not at all. */
  function aside(ux, uz) {
    const free = (a, b, w = WIDTH, at = stand) => { const g = at(x + ux * a - uz * b, z + uz * a + ux * b, y); return !!g && g.free >= w && Math.abs(g.y - y) < 0.42; }; if (free(0.10, 0) && free(0.22, 0)) return 0;
    let side = 0, least = 9; for (const s of [1, -1]) for (let d = 0.06; d < Math.min(least, 0.53); d += 0.06) { if (!free(0, s * d, WIDTH * 0.72)) break; if (free(0.14, s * d) && free(0.30, s * d, WIDTH, floor) && free(0.46, s * d, WIDTH, floor)) { least = d; side = s; break; } }      /* (an open leaf farther on is nothing that ends a way: she glides along it) */
    return side;
  }

  /** Over a low chain with one long step, if there is one right in front of her and room behind it. */
  function over(ux, uz) {
    for (const { ends: [a, b] } of chains) {
      const ex = b[0] - a[0], ez = b[2] - a[2], l = Math.hypot(ex, ez), s = ((x - a[0]) * ex + (z - a[2]) * ez) / l; if (s < 0 || s > l) continue; let nx = -ez / l, nz = ex / l, d = (x - a[0]) * nx + (z - a[2]) * nz; if (d > 0) { nx = -nx; nz = -nz; } else d = -d;
      if (d > 0.42 || ux * nx + uz * nz < 0.5) continue; const m = clamp(s, 0.34, l - 0.34), px = a[0] + (ex / l) * m + nx * 0.40, pz = a[2] + (ez / l) * m + nz * 0.40, g = floor(px, pz, y); if (!g || g.free < WIDTH || Math.abs(g.y - y) > 0.42) continue;
      pass(0.42); glide.up = 0.16; x = px; z = pz; y = sway = g.y; here = g; say('step', { p: [x, y, z] }); return true;
    }
    return false;
  }

  /* ---- in the air, and on top of things: there her whole body counts, as tall and as wide as she is at the moment ---- */
  const BENT = 0.92, THIN = [WIDTH, 0.12, 0.08, 0.04], FAN = [0, 0.3, -0.3, 0.62, -0.62, 0.95, -0.95, 1.25, -1.25, 1.45, -1.45]; let girth = WIDTH, duck = 0; const size = () => (state === 'fly' ? HUNG * grow : tall + 0.1 * grow);
  /** What is under her and above her at a place, if there is room for her: { base, roof, wet }. Up on the highest thing below her she still has to fit under the lowest above her. */
  const berth = (px, pz, py, lift, h = size(), r = girth) => { const q = (beside(px, pz)?.ground ?? land)?.space(px, pz, py, lift, h, r); return q && !(q.base > py && q.roof - q.base < h - 0.01) ? q : null; };
  /** The same for where she is. If it is narrow she turns sideways, if it is low she bends, and as soon as she can she steps out of there, though never against the way she is going. */
  function fit(lift, wide = THIN, step = 0.012) {
    const most = wide[0] * grow; for (const h of state === 'fly' ? [HUNG * grow] : [size(), BENT * grow]) for (const part of wide) { const r = part * grow, q = berth(x, z, y, lift, h, r); if (!q) continue; girth = thin > 0 ? Math.min(r, 0.08 * grow) : r; lost = 0; if (r < most && !(thin > 0)) for (let i = 0; i < 12; i++) { const c = Math.cos(i * 0.5236), s = Math.sin(i * 0.5236), d = most - r + 0.01; if (c * vx + s * vz < -0.02 || !berth(x + c * d, z + s * d, y, lift, h, most) || doors.room(x + c * step, z + s * step) < Math.min(WIDTH * grow, doors.room(x, z)) - 1e-4) continue; const e = berth(x + c * step, z + s * step, y, lift, h, r); if (e) { x += c * step; z += s * step; return e; } } return q; }
    return null;
  }
  /** One small step, along whatever is in the way; what is under her then, or null if there is no way at all. */
  function drift(dx, dz, lift) {
    const need = Math.min(WIDTH * grow, doors.room(x, z)) - 1e-4; for (const a of FAN) { const c = Math.cos(a), s = Math.sin(a), px = x + (dx * c - dz * s) * c, pz = z + (dx * s + dz * c) * c, q = berth(px, pz, y, lift); if (q && doors.room(px, pz) < need) continue; if (q) { x = px; z = pz; return q; } if (!a && state !== 'fly' && tall > BENT * grow && (dx || dz) && berth(px, pz, y, lift, BENT * grow)) { duck = 0.3; return berth(x, z, y, lift); } } return null;
  }
  /** The same for somebody who is pushed, wherever she is. */
  const shift = (dx, dz) => (air || perch || state === 'fly' ? !!drift(dx, dz, 0.12) : pace(dx, dz));
  /** A place as a car sees it, how high the car is there (−1 beside it), and how much of it is still on the island. */
  const within = (c, px, pz) => [(px - c.x) * c.c - (pz - c.z) * c.n, (px - c.x) * c.n + (pz - c.z) * c.c], lid = (c, u, v) => { const [L, W, h] = LIDS[c.body] ?? LIDS.sedan; if (Math.abs(u) > L || Math.abs(v) > W) return -1; const t = clamp(((u + L) / (2 * L)) * h.length - 0.5, 0, h.length - 1), i = Math.floor(t); return mix(h[i], h[Math.min(i + 1, h.length - 1)], t - i); }, whole = c => c.x !== undefined && HALF - Math.max(Math.abs(c.x), Math.abs(c.z)) > (c.size / 2 + 0.1) * 0.7;
  /** The car somebody comes down on who falls from one height to another. */
  const roofed = (from, to) => { for (const c of T.cars) { if (c.x === undefined || Math.abs(c.x - x) > 7 || Math.abs(c.z - z) > 7 || !whole(c)) continue; const [u, v] = within(c, x, z), top = lid(c, u, v); if (top > 0 && from >= top - 0.25 && to <= top) return { c, u, v, a: Math.atan2(c.n, c.c), top }; } return null; };
  function hop() { const c = deck?.c; carry = c ? [c.v * c.c, -c.v * c.n] : null; vy = HOP * (soaked ? 0.8 : 1) * (grow > 0.98 ? 1 : 0.66); air = true; perch = soaked = false; deck = here = null; say('hop', { p: [x, y, z] }); }
  /** Down again, on whatever it is. */
  function arrive(q, on = null) {
    const hard = -vy; y = q.base; vy = 0; air = false; carry = null; deck = on; loose = 0; soaked = !on && q.wet; clear = q.roof - y; sag = -Math.min(hard, 7) * 0.55; rest_ = 0; const g = on || soaked ? null : floor(x, z, y); here = g && Math.abs(g.y - y) < 0.14 && g.free >= WIDTH * 0.72 ? g : null; perch = !on && !here; if (here) y = here.y; say(soaked ? 'splash' : 'land', { p: [x, y, z], hard, inside: !!house });
  }
  /** Inside of something, because a house has been opened or shut around her: out of it, to the closest place with room for her. */
  function free(dt) {
    vx *= 0.8; vz *= 0.8; vy = 0; carry = null; if ((lost += dt) < 0.05) return;
    for (let r = 0; r < 2.4; r += 0.07) for (const up of [0, 0.35, -0.35, 0.8, -0.8]) for (let i = 0, n = Math.max(1, Math.round(r * 30)); i < n; i++) { const a = (i / n) * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = berth(px, pz, y + up, low(0.3), (state === 'fly' ? HUNG : BENT) * grow, 0.12 * grow); if (!q || (q.base < y - 3 && !(state === 'fly'))) continue; pass(0.3); x = px; z = pz; y = sway = Math.max(y + up, q.base); lost = 0; return; }
    if (lost > 0.6) { const r = rescue(x, z, y); pass(0.4); if (r) { x = r.x; z = r.z; y = sway = r.g.y; here = r.g; air = perch = false; if (state === 'fly') state = 'walk'; } else y = sway = y + 2; lost = 0; }
  }
  function airborne(dt) {
    const cx = vx + (carry?.[0] ?? 0), cz = vz + (carry?.[1] ?? 0), n = Math.max(1, Math.ceil((Math.hypot(cx, cz) * dt) / 0.06)); let q = fit(0.06); if (!q) { free(dt); return; } for (let i = 0; i < n; i++) { doors.give((cx * dt) / n, (cz * dt) / n, dt / n); q = drift((cx * dt) / n, (cz * dt) / n, low(vy > -3 ? 0.32 : 0.12)); if (!q) { vx *= 0.4; vz *= 0.4; carry = null; break; } if (q.base > y + 0.002) { if (vy <= 0) { arrive(q); return; } y = q.base; } }
    q = fit(0.06) ?? fit(low(0.32)); if (!q) return; clear = q.roof - y; vy = Math.max(vy - PULL * dt, -DROP, -Math.sqrt(SOFT * SOFT + 44 * Math.max(0, y - q.base))); let to = y + vy * dt; if (vy > 0 && to + tall + 0.13 * grow > q.roof) { to = Math.max(y, q.roof - tall - 0.13 * grow); vy = 0; }
    if (vy <= 0) { const d = roofed(y, to); if (d && d.top > q.base) { vy = Math.min(vy, -1); arrive({ base: d.top, roof: Infinity, wet: false }, d); return; } if (to <= q.base) { arrive(q); return; } }
    given += to - y; y = to; if (broom && y < -9 && q.base < -99) { mount(); say('catch', { p: [x, y, z] }); } else if (y < SINK) { x = safe[0]; z = safe[1]; y = sway = HIGH; given = 0; carry = null; vx = vz = 0; say('cloud', { p: [x, y, z] }); }
  }
  /** On a table, a wall, a roof: over the edge if she likes. */
  function clamber(dt) {
    const n = Math.max(1, Math.ceil((Math.hypot(vx, vz) * dt) / 0.045)); const up = low(0.26), over_ = low(0.3); let q = fit(up); if (!q) { free(dt); return; } y = q.base > y - over_ ? q.base : y; for (let i = 0; i < n; i++) { doors.give((vx * dt) / n, (vz * dt) / n, dt / n); q = drift((vx * dt) / n, (vz * dt) / n, up); if (!q) break; if (q.base < y - over_) { air = true; perch = false; vy = 0; return; } y = q.base; }
    if (!q && !(q = fit(up))) return; clear = q.roof - y; if (q.wet && !soaked) say('splash', { p: [x, y, z], hard: 2 }); soaked = q.wet; loose -= dt; if (loose > 0 || soaked || grow < 0.98) return; const g = floor(x, z, y); if (g && Math.abs(g.y - y) < 0.06 && g.free >= WIDTH) { here = g; y = g.y; perch = false; }
  }
  /** She wants to go, and for a while that has led nowhere. If there is no way at all, whichever way she turns, she makes herself thin; and if that is no help either she is lifted out of there. */
  function unstick(dt, wants) {
    thin = Math.max(0, thin - dt); if (deck || air || Math.hypot(x - rut[0], z - rut[1]) > 0.12 * grow) { rut[0] = x; rut[1] = z; held = 0; return; } if (!wants) return; const n = Math.floor(held / 0.4); held += dt; if (Math.floor(held / 0.4) === n) return;
    const none = ok => { for (let i = 0; i < 16; i++) if (ok(Math.cos((i * TAU) / 16), Math.sin((i * TAU) / 16))) return false; return true; }, way_ = (far, r) => (c, s) => { for (let k = 0.04; k <= far; k += 0.04) if (doors.room(x + c * k, z + s * k) < 0.02 || !berth(x + c * k, z + s * k, y, low(0.26), (state === 'fly' ? HUNG : BENT) * grow, r)) return false; return true; };
    if (state === 'fly') { if (none(way_(0.12, girth))) thin = 1.2; return; }
    if (!perch) { if (none((c, s) => { for (let k = 0.06; k <= 0.3; k += 0.06) { const g = stand(x + c * k, z + s * k, y); if (!g || g.free < WIDTH * 0.72 || Math.abs(g.y - y) > 0.42) return false; } return true; })) { perch = true; here = null; loose = 0.8; thin = 1.2; } return; }
    if (none(way_(0.12, girth))) thin = 1.2; if (held < 2.4 || !none(way_(0.34, 0.06 * grow))) return; const r = rescue(x, z, y, true) ?? rescue(x, z, y); if (r) { pass(0.4); x = r.x; z = r.z; y = r.g.y; here = r.g; perch = soaked = false; vx = vz = held = 0; }
  }
  /** On a car: it takes her along, and turns her round with it. */
  function aboard(dt) {
    const { c } = deck, off_ = () => { carry = [c.v * c.c, -c.v * c.n]; air = true; vy = 0; deck = null; }; if (!T.cars.includes(c) || !whole(c)) { off_(); return; }
    const a = Math.atan2(c.n, c.c), by = near(a, deck.a); foot.yaw += by; const wx = vx * Math.cos(by) + vz * Math.sin(by); vz = vz * Math.cos(by) - vx * Math.sin(by); vx = wx; deck.a = a; const u = deck.u + (vx * c.c - vz * c.n) * dt, v = deck.v + (vx * c.n + vz * c.c) * dt, top = lid(c, u, v); if (top >= 0 && top - y > 0.36) { vx = vz = 0; } else { deck.u = u; deck.v = v; if (top >= 0) y = top; }
    x = c.x + deck.u * c.c + deck.v * c.n; z = c.z - deck.u * c.n + deck.v * c.c; clear = 9; if (top < 0) off_();
  }

  /* ---- behind the wheel ---- */
  /** Where our car is just now, and where her eyes are when she sits in it. */
  const ours = () => wheel?.free ? wheel.pose : T.ego?.x === undefined ? null : { x: T.ego.x, y: 0, z: T.ego.z, c: T.ego.c, n: T.ego.n, v: 0 }, sit = () => { const p = ours(); if (!p) return foot.eye; const { c, n, tilt = 0 } = p, C = Math.cos(tilt), S = Math.sin(tilt), h = seat[1] + 0.70, a = seat[0] * C - h * S; return [p.x + a * c + seat[2] * n, p.y + seat[0] * S + h * C, p.z - a * n + seat[2] * c]; };
  /** Down from the car, on the side where there is more room. */
  function alight() {
    const p = ours() ?? { x, y: 0, z, c: 0, n: 1 }, { x: X, z: Z, c, n } = p, best = [1, -1].map(s => { const px = X + n * s * 1.25 - c * 0.2, pz = Z + c * s * 1.25 + n * 0.2, g = floor(px, pz, p.y); let gap = g?.free ?? 0; for (const q of T.cars) { if (q.x === undefined || q === T.ego) continue; const dx = px - q.x, dz = pz - q.z; gap = Math.min(gap, Math.max(Math.abs(dx * q.c - dz * q.n) - 2.6, Math.abs(dx * q.n + dz * q.c) - 1)); } return { px, pz, gap }; }).sort((a, b) => b.gap - a.gap)[0], r = rescue(best.px, best.pz, p.y); quit = false; if (!r) return; x = r.x; z = r.z; y = sway = r.g.y; here = r.g; vx = vz = 0; pass(0.55); state = 'walk'; say('step', { p: [x, y, z] }); }
  function board() { const p = ours(); if (!p) return; off(); at = null; state = 'ride'; air = perch = soaked = false; deck = here = carry = null; vx = vz = vy = dip = sag = given = 0; tall = EYE; quit = false; rode = true; gazed = 0; pass(0.5, Math.atan2(p.n, p.c), -0.04); say('sit', { p: sit() }); }
  /** Gas, brake and wheel. Her eyes go along with the car, and when she has not looked round for a while they come back to the road. */
  function steer(dt, wish, up, wants) {
    const press = up && !rode, slow = !wheel?.free || Math.abs(wheel.car.speed) < 1.6 && !wheel.falls && !wheel.hops; rode = up; if (!land || way < 0.86) return; if (press && slow) quit = true; if (quit && slow || wants && make === false) { alight(); return; } if (!wheel) return;
    const by = wheel.step(dt, quit ? { gas: -Math.sign(wheel.car.speed), steer: 0 } : { gas: wish.z, steer: clamp(-wish.x, -1, 1), slide: up }); if (!wheel.free) return; const { car, pose } = wheel; x = pose.x; z = pose.z; y = sway = pose.y; vx = car.vx; vz = car.vz; if (glide) glide.yaw = null; foot.yaw += by; gazed += dt;
    const f = wheel.falls; if (f) { foot.pitch += (f.tilt * 0.96 - 0.05 - foot.pitch) * (1 - Math.exp(-dt * (f.high ? 30 : 6))); gazed = 0; } else if (gazed > 0.9 && car.speed > 2) { const k = 1 - Math.exp(-dt * 2.4); foot.yaw += near(car.yaw + car.steer * 0.16, foot.yaw) * k; foot.pitch += (-0.05 - foot.pitch) * k; } for (const h of car.hits) { say(h.what.car ? 'crash' : 'thud', { p: [h.x, 0.6, h.z], hard: Math.min(1, h.hard / 11) }); if (h.tree) say('rustle', { p: [h.x, 3, h.z], hard: h.tree }); } for (const n of wheel.news) say(n, { p: [x, y + 0.6, z] }); }

  /* ---- the broom ---- */
  function mount() {
    if (!broom || !['walk', 'rest', 'ride'].includes(state) || way < 1) return false; if (state === 'rest') rise(); if (state === 'ride') { const p = ours(); if (p) { x = p.x; y = sway = p.y + 0.4; z = p.z; } } if (deck) { vx += deck.c.v * deck.c.c; vz -= deck.c.v * deck.c.n; } if (carry) { vx += carry[0]; vz += carry[1]; }
    pass(0.5); state = 'fly'; air = perch = soaked = false; deck = here = carry = null; vy = Math.max(vy * 0.35, 2.4); lost = 0; was = foot.yaw; say('mount', { p: [x, y, z] }); return true;
  }
  function dismount() { state = 'walk'; air = true; here = null; perch = false; const k = Math.min(1, 4.5 / (Math.hypot(vx, vz) || 1)); vx *= k; vz *= k; vy = Math.min(vy, 0) * 0.5; pass(0.35); say('hop', { p: [x, y, z] }); }
  function soar(dt, wish) {
    const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw), C = Math.cos(foot.pitch), S = Math.sin(foot.pitch), top = (wish.fast ? RUSH : GLIDE) * (house ? 0.34 : 1) * (grow > 0.98 ? 1 : 0.55), side = wish.x * 0.75, w = [c * C * wish.z + s * side, S * wish.z + (wish.y ?? 0) * 0.72, -s * C * wish.z + c * side], l = Math.hypot(...w), k = top / Math.max(1, l), far = Math.hypot(x, z) || 1, out = Math.max(0, far - AWAY) / 12, up = Math.max(0, y - 64) / 10, down = Math.max(0, -44 - y) / 10;
    const to = [w[0] * k - (x / far) * out * RUSH, w[1] * k + (down - up) * RUSH * 0.6, w[2] * k - (z / far) * out * RUSH], q = 1 - Math.exp(-dt * (l > 0.1 ? 2.4 : 1.6)); vx += (to[0] - vx) * q; vy += (to[1] - vy) * q; vz += (to[2] - vz) * q; meet([to[0], to[2]], dt);
    if (!fit(0.2, SLIM, 0.02)) { free(dt); others(); return; }
    const pace_ = Math.hypot(vx, vz); if (pace_ > 0.3) { const px = x + (vx / pace_) * 0.26 * grow, pz = z + (vz / pace_) * 0.26 * grow; if (!berth(px, pz, y, low(0.25))) for (const d of [-0.2, 0.45, -0.4, 0.7, -0.6, 0.95, -0.8, -1]) if (berth(px, pz, y + d, 0.06) && berth(x, z, y + d, 0.06)) { vy += (Math.sign(d) * 2.2 - vy) * (1 - Math.exp(-dt * 12)); break; } }      /* the broom finds the opening by itself: under the lintel, over the sill */
    const n = Math.max(1, Math.ceil((Math.hypot(vx, vz) * dt) / (grow > 0.98 ? 0.09 : 0.05))), ox = x, oz = z; for (let i = 0; i < n; i++) { doors.give((vx * dt) / n, (vz * dt) / n, dt / n); const b = drift((vx * dt) / n, (vz * dt) / n, low(0.25)); if (!b) { vx *= 0.3; vz *= 0.3; break; } if (b.base > y) y = b.base; } const v = Math.hypot(vx, vz) * dt; if (v > 1e-4) { const real = Math.min(1, Math.hypot(x - ox, z - oz) / v + 0.1), e = unit(dt * 10); vx *= mix(1, real, e); vz *= mix(1, real, e); }
    const b = fit(0.12, SLIM, 0.02) ?? fit(0.25, SLIM, 0.02); if (b) {
      clear = b.roof - y; let ny = y + vy * dt, least = b.base + 0.04; if (ny + HUNG * grow > b.roof) { ny = Math.max(Math.min(y, b.roof - HUNG * grow), least); vy = Math.min(vy, 0); } const d = roofed(y + 0.3, Math.min(ny, y)), low = d && d.top > least; if (low) least = d.top; if (ny < least) { ny = least; if ((wish.y ?? 0) < -0.3) { state = 'walk'; vy = -2.4; pass(0.3); y = least; arrive(low ? { base: d.top, roof: Infinity, wet: false } : b, low ? d : null); return; } vy = Math.max(vy, 0); } given += ny - y; y = ny;
    }
    others(); unstick(dt, Math.hypot(wish.x, wish.z) > 0.12); hurry += (Math.min(1, Math.hypot(vx, vy, vz) / RUSH) - hurry) * (1 - Math.exp(-dt * 3));
  }

  /* ---- doors ---- */
  /** What doors.js knows of her: where she is, the room she needs, and how to move her. */
  const doors = createDoors({ homes, say, her: { get x() { return x; }, get z() { return z; }, get need() { return WIDTH * grow; }, shove: (dx, dz) => shift(dx, dz) } }), middle = g => g.a.map((v, i) => (v + g.b[i]) / 2);
  /** Which leaves are close, and those open that she comes towards; `to`: how she would like to move. */
  function meet(to, dt) { const v = [vx + (carry?.[0] ?? 0), vz + (carry?.[1] ?? 0)]; if (!doors.gather(y, size(), 0.6 + 0.42 * Math.hypot(...v))) return; doors.greet(y, v, to); let l = doors.wall(x, z), lack = l ? WIDTH * grow - l.d : 0; if (lack < 0.01) return; doors.give(0, 0, dt); l = doors.wall(x, z); lack = Math.min(WIDTH * grow - l.d, 1.2 * dt); if (lack > 0.01) shift(l.nx * lack, l.nz * lack); }

  /* ---- others on the road ---- */
  function others() {
    if (deck || y > 3.2 || y < -1) return; for (const c of T.cars) { if (c.x === undefined || Math.abs(c.x - x) > 8 || Math.abs(c.z - z) > 8) continue; const [L, W] = CARS[c.body] ?? CARS.sedan, dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.n, v = dx * c.n + dz * c.c; if (y > lid(c, clamp(u, -L, L), 0) - 0.3) continue; const a = L + WIDTH + 0.05 - Math.abs(u), b = W + WIDTH + 0.05 - Math.abs(v); if (a <= 0 || b <= 0) continue; const [mu, mv] = b < a ? [0, Math.sign(v || 1) * b] : [Math.sign(u || 1) * a, 0]; shift(mu * c.c + mv * c.n, -mu * c.n + mv * c.c); }
    const l = T.out.man; for (let i = 0; i < l.length; i += 12) { const dx = x - l[i], dz = z - l[i + 2], d = Math.hypot(dx, dz), need = WIDTH + 0.24 - d; if (need > 0 && d > 1e-3 && Math.abs(l[i + 1] - y) < 1.3) shift((dx / d) * need, (dz / d) * need); }
  }

  /* ---- what she can touch ---- */
  /** The room somebody stands in: its number, or 0. Where one lies within another, the smaller one; `all` collects both. */
  const roomOf = (h, px, py, pz, most = 0.2, all = null) => { let best = 0, least = 1e9; h.rooms.forEach((r, i) => { if (!r || py < r.y - 0.4 || py > r.top) return; const b = r.box, d = Math.hypot(Math.max(b[0] - px, 0, px - b[3]), Math.max(b[2] - pz, 0, pz - b[5])), size = (r.size ??= (b[3] - b[0]) * (b[5] - b[2])); if (d < most && d * 1e4 + size < least) { least = d * 1e4 + size; best = i; } if (all && d < 0.02) all.push(i); }); return best; };
  /** How far along a ray a box is entered; 1e9 if not at all. */
  const strike = (o, d, a, b, more) => { let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { const lo = a[i] - more, hi = b[i] + more; if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo || o[i] > hi) return 1e9; continue; } let p = (lo - o[i]) / d[i], q = (hi - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); } return t0 <= t1 ? t0 : 1e9; };
  /** What a door looks like to a hand: its opening while it is shut, its leaf when it stands open. */
  const span = (h, g) => { if (g.kind !== 'door' || !g.moves) return [g.a, g.b]; const { p, ax, az, ux, uz, w } = leaf(h, g); if (Math.abs(p.now) < 0.05) return [g.a, g.b]; const ex = ax + ux * w, ez = az + uz * w; return [[Math.min(ax, ex) - 0.06, g.a[1], Math.min(az, ez) - 0.06], [Math.max(ax, ex) + 0.06, g.b[1], Math.max(az, ez) + 0.06]]; };
  /** The rooms on both sides of a door; 0 is the street. */
  const sides = (h, g) => (g.sides ??= (() => { const m = middle(g); return [1, -1].map(s => (g.out && s < 0 ? 0 : roomOf(h, m[0] + g.way[0] * s * 0.4, m[1], m[2] + g.way[2] * s * 0.4, 0.4))); })());
  function seek() {
    target = null; if (state !== 'walk' && state !== 'rest' && state !== 'fly') return; const o = foot.eye, C = Math.cos(foot.pitch), S = Math.sin(foot.pitch), c_ = Math.cos(foot.yaw), s_ = Math.sin(foot.yaw), t = Math.tan(foot.fov / 2), [u, v] = point ? [point[0] * t * wide, point[1] * t] : [0, 0], l_ = Math.hypot(1, u, v), d = [c_ * C + s_ * u - c_ * S * v, S + C * v, -s_ * C + c_ * u + s_ * S * v].map(q => q / l_); let least = 1e9; house = null; room = 0;
    const greet = r => { if (r.on || r.mine != null) return; r.mine = r.slow = true; };      // the lamps of a dark room light up for her when she comes in for the first time
    const feel = (h, all) => { for (const g of h.things) {
      if (g === at?.g || (grow < 0.9 && NOT.test(g.kind)) || Math.abs(g.a[1] - y) > 3 && g.kind !== 'gong' || (g.kind === 'door' ? !sides(h, g).some(q => all.includes(q)) : !all.includes(g.room))) continue; const reach = (g.reach ?? ARM) * (grow > 0.98 ? 1 : 0.6), [a, b] = span(h, g), away = Math.hypot(Math.max(a[0] - o[0], 0, o[0] - b[0]), Math.max(a[1] - o[1], 0, o[1] - b[1]), Math.max(a[2] - o[2], 0, o[2] - b[2])); if (away > reach) continue;
      const small = Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.35, t = strike(o, d, a, b, small ? 0.10 : 0.02); let score = t < reach + 0.2 ? t - (small ? 0.35 : 0) : 1e9;      // small things win against the big one they stand on
      if (score === 1e9) { const m = [0, 1, 2].map(i => clamp(o[i] + d[i] * 1.2, a[i], b[i]) - o[i]), l = Math.hypot(...m) || 1, c = (m[0] * d[0] + m[1] * d[1] + m[2] * d[2]) / l; if (c > 0.985) score = 4 + (1 - c) * 60; } if (score < least) { least = score; target = { h, g }; }
    } };
    for (const h of homes.homes) { if (h.stage !== 3 || h.far > 2.6) continue; const all = [], mine = roomOf(h, o[0], y + 0.5, o[2], 0.2, all); if (mine) { house = h; room = mine; if (!all.length) all.push(mine); greet(h.rooms[mine]); } else all.push(0); feel(h, all); }
    if (!house) feel(yard, [0]);
  }

  /** From where her eyes are to a new place, while she sits down or gets up. */
  const pass = (secs, yaw, pitch) => { glide = { t: 0, secs, eye: foot.eye.slice(), yaw: yaw === undefined ? null : [foot.yaw, near(yaw, foot.yaw)], pitch: pitch === undefined ? null : [foot.pitch, pitch - foot.pitch] }; };
  const off = () => { if (at?.swing) at.swing.load = at.swing.push = 0; };
  function rest(g, h) {
    if (air || perch || deck || state === 'fly') { const r = rescue((g.a[0] + g.b[0]) / 2 + g.way[0] * 0.6, (g.a[2] + g.b[2]) / 2 + g.way[2] * 0.6, y); if (r) { x = r.x; z = r.z; y = sway = r.g.y; here = r.g; } air = perch = soaked = false; deck = carry = null; vy = 0; }
    off(); const [wx, , wz] = g.way, yaw = Math.atan2(-wz, wx); at = { g, h }; state = 'rest'; vx = vz = 0;
    if (g.kind === 'bed') { const long = Math.max(g.b[0] - g.a[0], g.b[2] - g.a[2]), top = Math.min(g.a[1] + BED, g.b[1] + 0.35); at.eye = [(g.a[0] + g.b[0]) / 2 - wx * (long / 2 - 0.42), top, (g.a[2] + g.b[2]) / 2 - wz * (long / 2 - 0.42)]; pass(0.9, yaw, 0.5); }
    else { let px = g.at[0], pz = g.at[2]; if (g.wide) { const ex = -wz, ez = wx, s = clamp((x - px) * ex + (z - pz) * ez, -g.wide / 2 + 0.42, g.wide / 2 - 0.42); px += ex * s; pz += ez * s; } at.eye = [px + wx * 0.12, g.at[1] + (g.high ?? SEAT), pz + wz * 0.12]; pass(0.55, yaw, 0); }
    say('sit', { p: at.eye });
  }
  /** Off a swing in the middle of it: as fast as it was, and up. */
  function leap() { const s = at.swing, v = s.v * (ROPE - 0.74), c = Math.cos(s.a), n = Math.sin(s.a), k = Math.cos(s.now); x = foot.eye[0]; z = foot.eye[2]; y = sway = foot.eye[1] - EYE; off(); at = null; state = 'walk'; air = true; perch = false; deck = here = null; carry = [c * v * k, -n * v * k]; vx = vz = 0; vy = Math.max(2.4, v * Math.sin(s.now)) + 2.2; say('hop', { p: [x, y, z] }); }
  function rise() { if (state !== 'rest') return; air = perch = false; deck = null; const g = at.g, s = floor(x, z, y); off(); if (!s || s.free < WIDTH) { const r = rescue(at.eye[0] + g.way[0] * 0.6, at.eye[2] + g.way[2] * 0.6, y); if (r) { x = r.x; z = r.z; y = r.g.y; here = r.g; } } pass(0.4); at = null; state = 'walk'; }

  /** The ice cream becomes less, and in the end the cone goes as well. */
  function lick() { cone.up = 0.55; if (cone.left) { cone.left--; say('lick', { p: foot.eye }); } else { cone = null; say('crunch', { p: foot.eye }); } }

  /** Through a telescope she looks from outside the house, wherever she points it. */
  function lens() { const { g, h } = at, C = Math.cos(foot.pitch), d = [Math.cos(foot.yaw) * C, Math.sin(foot.pitch), -Math.sin(foot.yaw) * C], o = [g.at[0], g.a[1] + 1.3 * at.long, g.at[2]], b = h.box; if (!b) return o.map((v, i) => v + d[i] * 0.95); let t = 1e9; for (let i = 0; i < 3; i++) if (Math.abs(d[i]) > 1e-5) { const lo = b[i], hi = b[i + 3]; t = Math.min(t, Math.max(0, ((d[i] > 0 ? hi : lo) - o[i]) / d[i])); } return o.map((v, i) => v + d[i] * (t + 0.4)); }
  function unscope() { state = 'walk'; zoom = 1; at = null; pass(0.35); }

  /** On a swing: it carries her eyes along, and she gives it a push when it goes the way she wants to go. */
  function ride(wish) {
    const s = at.swing, c = Math.cos(s.a), n = Math.sin(s.a), l = ROPE - 0.74, S = Math.sin(s.now) * l + 0.10, C = Math.cos(s.now) * l; s.load = 1; s.push = wish.z > 0.2 ? 0.5 * wish.z * (Math.abs(s.now) + Math.abs(s.v) / 2.2 < 1.02 ? 1 : 0) * Math.sign(s.v || 1) : wish.z < -0.2 ? -1.6 * s.v : 0;
    foot.eye = [s.at[0] + S * c, s.at[1] - C, s.at[2] - S * n]; const lie = 0.42 * s.now; foot.pitch = clamp(foot.pitch + lie - at.lie, -1.45, 1.45); at.lie = lie; const turn = Math.sign(s.v); if (turn !== at.turn && Math.abs(s.now) > 0.16) { say('creak', { p: s.at }); swings++; } at.turn = turn;
  }

  /** Does our car stand right beside her? */
  const parked = () => { const p = ours(); if (!p) return false; const dx = x - p.x, dz = z - p.z; return Math.abs(y - p.y) < 0.9 && Math.max(Math.abs(dx * p.c - dz * p.n) - 2, Math.abs(dx * p.n + dz * p.c) - 0.9) < 1; };
  /** What happens when she touches it. `near`: with nothing before her the car beside her will do. */
  function use(near = false) {
    if (state === 'scope') { unscope(); return true; } if (state === 'ride') { if (!land || way < 0.86) return false; return quit = true; } seek(); if (state !== 'walk' && state !== 'rest' && state !== 'fly') return false; if (!target) { if (cone && cone.up > 0.9) { lick(); return true; } if (state === 'rest') { rise(); return true; } if (near && state === 'walk' && !air && parked()) { board(); return true; } return false; }
    const { h, g } = target, part = g.moves && h.parts[g.moves[0]], r = h.rooms[g.room], p = middle(g); g.n = (g.n ?? 0) + 1;
    switch (g.kind) {
      case 'door': doors.swing(h, g); break;
      case 'seat': case 'bed': rest(g, h); break;
      case 'car': board(); break;
      case 'switch': r.mine = !r.on; r.slow = false; say('click', { p }); break;
      case 'fire': r.fire = !r.fire; say(r.fire ? 'blaze' : 'hiss', { p }); break;
      case 'telescope': off(); air = false; vy = 0; state = 'scope'; at = { g, h, long: (g.b[1] - g.a[1]) / 1.64 }; zoom = 0.2; vx = vz = 0; pass(0.5, Math.atan2(-g.way[2], g.way[0]), h.rooms[g.room] ? (h.rooms[g.room].y > 6 ? 0.06 : 0.3) : 0.04); say('click', { p }); break;
      case 'broom': broom = g; for (let i = yard.things.length; i--;) if (yard.things[i] === g || yard.things[i].magic) yard.things.splice(i, 1); magic?.take(); target = null; say('found', { p }); mount(); break;
      case 'rockets': if (!magic?.light(foot)) return false; break;
      case 'gong': magic?.ring(); T.yard?.startle(); break;
      case 'potion': if (state === 'rest') rise(); brew = SPELL; zoom = 1; narrow = 1.5; say('potion', { p }); break;
      case 'world': part.aim += part.to * 2.5; part.easy = true; plunge = { t: 0, eye: foot.eye.slice(), to: [p[0], g.at[1] + 0.50, p[2]], yaw: foot.yaw, pitch: foot.pitch }; off(); at = glide = null; state = 'dive'; vx = vz = vy = 0; say('dive', { p }); break;
      case 'ice': cone = { n: (cone?.n ?? Math.floor(T.clock * 7)) + 1, left: 3, up: 0, lean: 0 }; say('ice', { p }); break;
      case 'swing': { off(); air = perch = soaked = false; deck = carry = null; const s = T.yard.swings.reduce((a, b) => (Math.hypot(b.at[0] - g.at[0], b.at[2] - g.at[2]) < Math.hypot(a.at[0] - g.at[0], a.at[2] - g.at[2]) ? b : a)); at = { g, h, swing: s, lie: 0, turn: 0 }; s.v += 0.55; state = 'rest'; vx = vz = 0; pass(0.6, Math.atan2(-g.way[2], g.way[0]), 0); say('sit', { p }); break; }
      case 'till': part.aim = part.aim ? 0 : part.to; say('till', { p }); break;
      case 'clock': say('strike', { p }); break;
      case 'globe': case 'wheel': part.aim += part.to * (g.kind === 'globe' ? 1.5 : 1); part.easy = true; say('whirr', { p }); break;
      case 'train': case 'music': case 'fish': g.on = !g.on; for (let i = g.moves[0]; i < g.moves[1]; i++) h.parts[i].run = g.on ? { train: 1.5, music: 3.4, fish: 1.4 }[g.kind] : 0; say(g.kind, { p, on: g.on, g }); break;
      case 'rock': case 'hammock': for (let i = g.moves[0]; i < g.moves[1]; i++) { const q = h.parts[i]; q.swing = Math.min(1, (q.swing ?? 0) + 0.7); } say('creak', { p }); break;
      default: say(g.kind, { p, n: g.n }); break;
    }
    return true;
  }

  return {
    foot, get state() { return state; }, get target() { return target; }, get room() { return house && room ? { house, no: room, ...house.rooms[room] } : null; }, get place() { return { x, y, z }; }, get land() { return land; },
    /** The ground is there as well; until then nobody can get out of the car. */
    get ready() { return !!land; },
    /** Whether she is there at all, the ground of the island as soon as it is known, and the house she is in. */ get on() { return state !== 'off'; }, get land() { return land; }, get house() { return house; },
    /** Whether she has found the broom, and whether she is on it: { v, lean } then. */ get broom() { return !!broom; }, get flying() { return state === 'fly' ? { v: [vx, vy, vz], hurry } : null; }, get aloft() { return air; }, get size() { return [size(), girth]; }, /** What carries her. */ get how() { return state === 'walk' ? (air ? 'air' : deck ? 'deck' : perch ? 'perch' : 'floor') : state; },
    /** Onto the broom, or down from it. */ mount() { if (state === 'fly') { dismount(); return true; } return mount(); },
    /** The ice cream in her hand: { n, left, up }, or null. */ get cone() { return cone && state !== 'scope' ? cone : null; }, get stride() { return stride; },
    /** Things out of doors that she can touch; the models know of them. */ yard(list) { for (const g of list) { (g.kind === 'chain' ? chains : yard.things).push(g); magic?.know(g); } },
    prepare() { tread().then(t => { if (t) land ??= new Ground(t); }); if (!called) { called = true; import('./wheel.js').then(m => { make = m.createWheel; }, () => { make = false; }); } },
    /** Our car, while she drives it: see motor.js. */ get wheel() { return wheel?.free && state === 'ride' ? wheel.car : null; }, /** She sits in our car. */ get seated() { return state === 'ride'; }, /** For tests. */ get hub() { return wheel; }, /** How far its steering wheel is turned, −1 … 1, to the left. */ get helm() { return wheel?.free ? wheel.car.steer : 0; },
    /** What has happened since the last time somebody asked: { what, p, … }. */
    get news() { const e = events; events = []; return e; },
    /** Into her eyes, on the seat of our car. */
    begin() {
      const e = T.ego; if (e?.x === undefined || state !== 'off') return false; const { x: X, z: Z, c, n } = e; this.prepare(); quit = false; rode = true; gazed = 0; foot.under = false; foot.roll = foot.veil = brew = 0; grow = foot.size = 1; plunge = null; state = 'ride'; way = 0; air = perch = soaked = false; deck = carry = null; vy = dip = sag = brink = hurry = given = 0; x = X; z = Z; y = 0; vx = vz = 0; tall = EYE; here = at = glide = cone = null; zoom = narrow = 1;
      foot.eye = [X + seat[0] * c + seat[2] * n, seat[1] + 0.70, Z - seat[0] * n + seat[2] * c]; foot.yaw = Math.atan2(n, c); foot.pitch = -0.04; return true;
    },
    /** Straight to a place, for tests: eyes included. */
    put(px, pz, py = 0.2, yaw = foot.yaw, pitch = 0) { const g = floor(px, pz, py), r = g && g.free >= WIDTH ? { x: px, z: pz, g } : rescue(px, pz, py); if (!r) return false; x = r.x; z = r.z; y = r.g.y; here = r.g; state = 'walk'; way = 1; foot.k = 1; foot.yaw = yaw; foot.pitch = pitch; foot.roll = 0; vx = vz = vy = dip = sag = given = 0; air = perch = soaked = false; deck = carry = null; at = glide = null; foot.eye = [x, y + EYE, z]; sway = y; return true; },
    /** Into the air at a place, for tests: on the broom, or falling. */
    toss(px, py, pz, fly = false, v = [0, 0, 0]) { x = px; y = sway = py; z = pz; [vx, vy, vz] = v; here = at = glide = deck = carry = null; perch = soaked = false; way = foot.k = 1; if (fly) { broom ??= {}; state = 'fly'; air = false; was = foot.yaw; } else { state = 'walk'; air = true; } },
    /** Small for so many seconds, for tests. */ sip(secs) { brew = secs; },
    leave() { if (state !== 'off') { off(); brew = 0; plunge = null; foot.under = !!house || (here?.up ?? 9) < 6; state = 'up'; target = null; at = null; } },
    /** The place on the picture her hand goes to, [-1 … 1, -1 … 1]; null: the middle. */ set point(p) { point = p; },
    /** Look somewhere else, in radians. */
    turn(dx, dy) { if (state === 'off' || state === 'up' || state === 'dive') return; gazed = 0; const s = state === 'scope' ? 0.22 : 1; foot.yaw -= dx * s; foot.pitch = clamp(foot.pitch - dy * s, -1.45, 1.45); if (glide) glide.yaw = glide.pitch = null; },
    use,
    /** `wish`: { x: to the right, z: ahead, fast }, up to 1 each; `shape`: width by height of the picture. */
    step(dt, wish, shape) {
      wide = shape;
      if (state === 'off') { foot.k = 0; T.walker = null; return; }
      if (!wheel && make && land) { wheel = make({ T, land, sizes: CARS }); yard.things.push(door); }
      if (state === 'up') { way = Math.max(0, way - dt / UP); foot.k = smooth(way); wheel?.back(dt); if (!way) { state = 'off'; T.walker = null; wheel?.drop(); } }
      else if (way < 1) { way = Math.min(1, way + dt / DOWN); foot.k = way < 0.5 ? 4 * way ** 3 : 1 - (2 - 2 * way) ** 3 / 2; }
      const wants = Math.hypot(wish.x, wish.z) > 0.12 && way > 0.86 && state !== 'up', up = !!wish.up && way > 0.86;
      if (state === 'ride') steer(dt, wish, up, wants); else if (wheel?.free && state !== 'up') wheel.step(dt, { gas: Math.abs(wheel.car.speed) > 1 ? -Math.sign(wheel.car.speed) : 0, steer: 0 });      // whoever has got out leaves the car where it rolls to
      { const p = wheel && ours(); if (p) { door.a[0] = p.x - 0.8; door.b[0] = p.x + 0.8; door.a[1] = p.y + 0.3; door.b[1] = p.y + 1.25; door.a[2] = p.z - 0.8; door.b[2] = p.z + 0.8; } }
      if (brew > 0) brew -= dt; { const goal = brew > 0 ? LESS : 1; if (grow !== goal) { let to = goal < grow ? Math.max(goal, grow * Math.exp(-dt * 2.6)) : Math.min(goal, grow * Math.exp(dt * 2.2)); if (to > grow && state !== 'rest' && !berth(x, z, y, 0.08, (state === 'fly' ? HUNG : BENT) * to, 0.12 * to)) to = grow; if (to > grow && grow === LESS) say('grow', { p: [x, y, z] }); grow = to > 0.985 && goal === 1 ? 1 : to; } foot.size = grow; if (grow < 0.98 && state === 'walk' && !air && !deck && !perch) { perch = true; here = null; loose = 0; } }
      if (state === 'dive') {                                      // into the small island on its table, through its clouds, and out of the sky over the large one
        const d = plunge; d.t += dt / 1.45; const e = d.t ** 2.4, to = [d.to[0] - d.eye[0], d.to[1] - d.eye[1], d.to[2] - d.eye[2]], q = smooth(d.t * 2.6); foot.eye = d.eye.map((v, i) => v + to[i] * Math.min(e, 1) * 0.96); foot.yaw = d.yaw + near(Math.atan2(-to[2], to[0]), d.yaw) * q; foot.pitch = mix(d.pitch, Math.atan2(to[1], Math.hypot(to[0], to[2])), q); foot.veil = smooth((d.t - 0.52) / 0.46); foot.v = null;
        if (d.t >= 1) { plunge = null; state = 'walk'; air = true; perch = soaked = false; here = deck = carry = null; x = -14.5; z = 14.5; y = sway = HIGH; given = dip = sag = 0; vx = vz = 0; vy = -9; foot.eye = [x, y + tall, z]; foot.yaw = Math.PI / 4; foot.pitch = -1.12; foot.veil = 1; say('cloud', { p: [x, y, z] }); } T.walker = null; return;
      }
      if (state === 'rest' && at.swing && up) leap(); else if (state === 'rest' && (up || wants && !(at.swing && Math.abs(wish.x) < 0.5))) rise(); if (state === 'scope' && (wants || up)) unscope(); if (state === 'fly') soar(dt, wish); if (cone) cone.up = Math.min(1, cone.up + dt * 2.2); for (const n of [...T.yard?.news ?? [], ...T.news ?? []]) if (way > 0.5) say(n.what, n); for (const n of magic?.news ?? []) say(n.what, n); foot.v = state === 'fly' ? [vx, vy, vz] : null;
      if (state === 'walk') {
        rest_ += dt; if (up && !air && !glide && rest_ > 0.05) hop(); if (!air && !perch && !deck) { here ??= floor(x, z, y); if (!here) { const r = rescue(x, z, y); if (r) { x = r.x; z = r.z; y = r.g.y; here = r.g; } } }
        const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw), l = Math.max(1, Math.hypot(wish.x, wish.z)), v = wants ? SPEED * (wish.fast ? HASTE : 1) * (tall < 1.25 * grow || soaked ? 0.6 : 1) * (grow > 0.98 ? 1 : 0.35 + 0.65 * grow) : 0, to = [(c * wish.z + s * wish.x) / l * v, (-s * wish.z + c * wish.x) / l * v], q = 1 - Math.exp(-dt * (air ? 3.4 : wants ? 9 : 13)); vx += (to[0] - vx) * q; vz += (to[1] - vz) * q; meet(to, dt);
        const ox = x, oz = z, fast = Math.hypot(vx, vz), n = Math.max(1, Math.ceil((fast * dt) / 0.045)), walks = !air && !perch && !deck; if (air) airborne(dt); else if (deck) aboard(dt); else if (perch) clamber(dt); else if (fast > 0.01) for (let i = 0; i < n; i++) { doors.give((vx * dt) / n, (vz * dt) / n, dt / n); if (!pace((vx * dt) / n, (vz * dt) / n)) break; } if (state === 'walk') others(); unstick(dt, wants);
        const stuck = walks && wants && !glide && Math.hypot(x - ox, z - oz) < v * dt * 0.42; if (stuck) { const px = x + (to[0] / v) * 0.36, pz = z + (to[1] / v) * 0.36, q = doors.room(px, pz) > 0 ? berth(px, pz, y, 0.06) : null, deep = q ? y - q.base : 0; brink = q && (deep > 0.28 || q.wet) ? brink + dt : 0; if (brink > (deep < 1.4 ? 0.1 : 0.5)) { perch = true; loose = 0.8; here = null; brink = 0; } } else brink = 0;      /* at an edge: down a low one at once, over a high one if she insists */
        const edge = stuck && !(house === null && over(to[0] / v, to[1] / v)) ? aside(to[0] / v, to[1] / v) : 0; hold = edge ? 0.15 : stuck ? hold - dt : 0; if (edge || hold <= 0) round = edge; const hung = round; slip += (hung * 1.3 - slip) * (1 - Math.exp(-dt * (hung ? 10 : 22))); if (Math.abs(slip) > 0.05) pace((-to[1] / (v || 1)) * slip * dt, (to[0] / (v || 1)) * slip * dt);
        const gone = deck ? fast * dt : Math.hypot(x - ox, z - oz); if (!air && !deck && dt > 0 && fast > 0.01) { const real = Math.min(1, gone / dt / fast + 0.15); vx *= mix(1, real, unit(dt * 8)); vz *= mix(1, real, unit(dt * 8)); } const was = Math.floor(stride / Math.PI); if (!air) stride += gone * 4.1 / Math.sqrt(grow); if (Math.floor(stride / Math.PI) !== was) say(soaked ? 'wade' : 'step', { p: [x, y, z], fast: fast > 3.4, inside: !!house, small: grow < 0.6 }); if (here && here.up > 60 && Math.max(Math.abs(x), Math.abs(z)) < 37) { safe[0] = x; safe[1] = z; }
      }
      doors.run(dt, (state === 'walk' || state === 'fly') && !deck); homes.paced = true;
      T.walker = state === 'ride' && wheel?.free ? { x, z, fast: Math.hypot(vx, vz) > 3.4, car: wheel.pose } : state === 'ride' || state === 'up' || deck || y > 0.6 || y < -0.6 ? null : { x, z, fast: Math.hypot(vx, vz) > 3.4 };
      const roof = here ? here.up : air || perch || deck ? clear : 9; duck = Math.max(0, duck - dt); if (state !== 'fly') tall += (Math.min(duck > 0 ? (BENT - 0.1) * grow : (EYE - (soaked ? 0.34 : 0)) * grow, Math.max((BENT - 0.1) * grow, roof - 0.13 * grow)) - tall) * (1 - Math.exp(-dt * (tall > roof - 0.07 ? 28 : 11))); for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n; i++) { const d = dt / n; sag += (-190 * dip - 24 * sag) * d; dip += sag * d; } sway += given; given = 0; sway += (y - sway) * (1 - Math.exp(-dt * (Math.abs(y - sway) > 0.6 ? 30 : 13)));
      if (state === 'scope') foot.eye = lens(); else if (state === 'walk') { const bob = Math.min(1, Math.hypot(vx, vz) / SPEED) * 0.011; foot.eye = [x, sway + tall + (dip + (air ? 0 : Math.sin(stride * 2) * bob)) * grow, z]; } else if (state === 'fly') { bobbing += dt; foot.eye = [x, sway + (1.14 + Math.sin(bobbing * 1.7) * 0.03 * (1 - hurry)) * grow, z]; } else if (at?.swing) ride(wish); else if (state === 'rest') foot.eye = at.eye.slice(); else if (state === 'ride') foot.eye = sit();
      { const turn = dt > 0 ? near(foot.yaw, was) / dt : 0; was = foot.yaw; const to = state === 'fly' ? clamp(-turn * 0.16 * (0.3 + hurry) + wish.x * 0.10, -0.5, 0.5) : state === 'ride' && wheel?.free ? wheel.car.lean * 0.4 : 0; foot.roll += (to - foot.roll) * (1 - Math.exp(-dt * 3.6)); if (state !== 'fly') hurry += ((state === 'ride' ? 0.05 * Math.min(12, Math.hypot(vx, vz)) : Math.hypot(vx, vz) > 3.6 && state === 'walk' ? 0.26 : 0) - hurry) * (1 - Math.exp(-dt * 5)); foot.veil = (air || state === 'ride' && wheel?.falls) && y < SINK + 8 ? smooth((SINK + 8 - y) / 7) : Math.max(0, foot.veil - dt / 1.1); }
      if (glide) { glide.t += dt / glide.secs; const e = smooth(glide.t); foot.eye = foot.eye.map((v, i) => mix(glide.eye[i], v, e) + (i === 1 && glide.up ? glide.up * Math.sin(e * Math.PI) : 0)); if (glide.yaw) foot.yaw = glide.yaw[0] + glide.yaw[1] * e; if (glide.pitch) foot.pitch = glide.pitch[0] + glide.pitch[1] * e; if (glide.t >= 1) glide = null; }
      narrow += (zoom - narrow) * (1 - Math.exp(-dt * 9)); foot.fov = 2 * Math.atan(Math.max(Math.tan(0.56), Math.tan(0.50) / Math.max(0.3, shape)) * narrow * (1 + 0.15 * hurry)); seek();
    },
  };
}
