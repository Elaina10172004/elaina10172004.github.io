// Elaina on foot: what carries her, what stops her, and what she can reach. Metres and seconds; yaw 0 looks east, a quarter turn more
// looks north. The page says where she wants to go (see ../walk.js), and `foot` tells the camera where her eyes are.
import { Ground } from './tread.js';
import { ROPE } from './yard.js';
import { HALF } from './plan.js';

const EYE = 1.5, WIDTH = 0.16, SPEED = 2.5, HASTE = 2.05, ARM = 1.9, LEAF = 0.03, TAU = Math.PI * 2;      // how high her eyes are; half of what she needs to pass; metres a second, and how much faster in a hurry; how far she reaches; half the thickness of a door
const HOP = 6.3, PULL = 18, DROP = 13, SOFT = 6.5, SINK = -30, HIGH = 42;      // metres a second a jump begins with, and what brings her back; the fastest she falls and how fast she arrives at most, for a witch comes down gently; how deep one falls out of the world, and how high above it one comes in again
const GLIDE = 8.5, RUSH = 17, AWAY = 78, HUNG = 1.27, SLIM = [0.30, 0.20, 0.13, 0.08, 0.04];      // on the broom: metres a second, the same in a hurry, how far from the middle the wind turns her round, and the room she takes up there: how high, and half of how wide, at best and when it is narrow
const LESS = 0.2, SPELL = 45, NOT = /^(seat|bed|swing|telescope|hammock|rock|ice)$/;      // what a potion makes of her, for how many seconds, and what is of no use to somebody so small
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
  let state = 'off', way = 0, x = 0, z = 0, y = 0, tall = EYE, vx = 0, vz = 0, here = null, land = null, stride = 0, sway = 0, at = null, house = null, room = 0, glide = null, target = null, narrow = 1, zoom = 1, wide = 1.6, point = null, pushed = 0, slip = 0, events = [], cone = null, swings = 0;
  let air = false, vy = 0, perch = false, loose = 0, deck = null, carry = null, soaked = false, clear = 9, brink = 0, given = 0, dip = 0, sag = 0, rest_ = 0, lost = 0, broom = null, hurry = 0, was = 0, bobbing = 0; const safe = [-14.5, 14.5];      // in the air, and how fast upwards; on something that is no floor, and how long she has to stay that way; on a car; what the car she jumped off still gives her; in the water; room above her; how long she has pushed towards an edge; the broom, once she has found it; the last place under the open sky where she stood
  const chains = [], yard = { no: 0, stage: 3, far: 0, things: [], parts: [], rooms: [null] };      // what can be touched out of doors, as if it were a house without walls
  const say = (what, more) => { events.push({ what, ...more }); };

  let grow = 1, brew = 0, plunge = null;                          // how large she is, how long the potion still works, and her way into the small island
  /** What is a step for her is less of one when she is small. */
  const low = v => (grow > 0.98 ? v : Math.max(0.05, v * (0.1 + 0.9 * grow)));

  /* ---- the ground ---- */
  /** The house whose plan a place belongs to, or is next to. */
  const beside = (px, pz) => { let best = null, least = 1e9; for (const h of homes.homes) { if (h.stage !== 3 || !h.ground?.covers(px, pz, 0.34)) continue; const b = h.plan ??= [h.box[0] + 1.3, h.box[2] + 1.3, h.box[3] - 1.3, h.box[5] - 1.3], d = Math.hypot(Math.max(b[0] - px, 0, px - b[2]), Math.max(b[1] - pz, 0, pz - b[3])); if (d < least) { least = d; best = h; } } return best; };
  const floor = (px, pz, py) => { const h = beside(px, pz); return h ? h.ground.at(px, pz, py) : land?.at(px, pz, py) ?? null; };
  /** The closest place to stand around here, for the rare case that she has lost the ground under her feet. */
  const rescue = (px, pz, py) => { for (let r = 0; r < 2.4; r += 0.08) for (let i = 0, n = Math.max(1, Math.round(r * 40)); i < n; i++) { const a = (i / n) * TAU, qx = px + Math.cos(a) * r, qz = pz + Math.sin(a) * r, g = floor(qx, qz, py); if (g && g.free >= WIDTH) return { x: qx, z: qz, g }; } return null; };
  /** One small step; along the wall if there is one. */
  function pace(dx, dz) {
    const go = (ax, az) => {
      let px = x + ax, pz = z + az, g = floor(px, pz, y); if (!g || Math.abs(g.y - y) > 0.42) return false;
      for (let i = 0; i < 4 && g.free < WIDTH; i++) { const l = Math.hypot(g.gx, g.gz); if (l < 0.12) break; const m = Math.min(0.05, (WIDTH - g.free) / Math.max(l, 0.55)) + 0.0015; px += (g.gx / l) * m; pz += (g.gz / l) * m; const q = floor(px, pz, g.y); if (!q) break; g = q; }
      if (g.free < WIDTH * 0.72 && g.free <= (here?.free ?? 0) + 1e-4) return false; x = px; z = pz; y = g.y; here = g; return true;
    };
    return go(dx, dz) || (Math.abs(dx) > Math.abs(dz) ? go(dx, 0) || go(0, dz) : go(0, dz) || go(dx, 0));
  }

  /** She walks against an edge, a door frame or the corner of a table: the side on which the way goes on within half a step (1 right, −1 left), 0 if it goes on straight ahead or not at all. */
  function aside(ux, uz) {
    const free = (a, b, w = WIDTH) => { const g = floor(x + ux * a - uz * b, z + uz * a + ux * b, y); return !!g && g.free >= w && Math.abs(g.y - y) < 0.42; }; if (free(0.10, 0) && free(0.22, 0)) return 0;
    let side = 0, least = 9; for (const s of [1, -1]) for (let d = 0.06; d < Math.min(least, 0.53); d += 0.06) { if (!free(0, s * d, WIDTH * 0.72)) break; if (free(0.14, s * d) && free(0.30, s * d) && free(0.46, s * d)) { least = d; side = s; break; } }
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
  /** What is under her and above her at a place, if there is room for her: { base, roof, wet }. */
  const berth = (px, pz, py, lift, h = size(), r = girth) => (beside(px, pz)?.ground ?? land)?.space(px, pz, py, lift, h, r) ?? null;
  /** The same for where she is. If it is narrow she turns sideways, if it is low she bends, and as soon as she can she steps out of there. */
  function fit(lift, wide = THIN, step = 0.012) {
    const most = wide[0] * grow; for (const h of state === 'fly' ? [HUNG * grow] : [size(), BENT * grow]) for (const part of wide) { const r = part * grow, q = berth(x, z, y, lift, h, r); if (!q) continue; girth = r; lost = 0; if (r < most) for (let i = 0; i < 12; i++) { const c = Math.cos(i * 0.5236), s = Math.sin(i * 0.5236), d = most - r + 0.01; if (!berth(x + c * d, z + s * d, y, lift, h, most)) continue; const e = berth(x + c * step, z + s * step, y, lift, h, r); if (e) { x += c * step; z += s * step; return e; } } return q; }
    return null;
  }
  /** One small step, along whatever is in the way; what is under her then, or null if there is no way at all. */
  function drift(dx, dz, lift) {
    for (const a of FAN) { const c = Math.cos(a), s = Math.sin(a), px = x + (dx * c - dz * s) * c, pz = z + (dx * s + dz * c) * c, q = berth(px, pz, y, lift); if (q) { x = px; z = pz; return q; } if (!a && state !== 'fly' && tall > BENT * grow && (dx || dz) && berth(px, pz, y, lift, BENT * grow)) { duck = 0.3; return berth(x, z, y, lift); } } return null;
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
    const cx = vx + (carry?.[0] ?? 0), cz = vz + (carry?.[1] ?? 0), n = Math.max(1, Math.ceil((Math.hypot(cx, cz) * dt) / 0.06)); let q = fit(0.06); if (!q) { free(dt); return; } for (let i = 0; i < n; i++) { q = drift((cx * dt) / n, (cz * dt) / n, low(vy > -3 ? 0.32 : 0.12)); if (!q) { vx *= 0.4; vz *= 0.4; carry = null; break; } if (q.base > y + 0.002) { if (vy <= 0) { arrive(q); return; } y = q.base; } }
    q = fit(0.06) ?? fit(low(0.32)); if (!q) return; clear = q.roof - y; vy = Math.max(vy - PULL * dt, -DROP, -Math.sqrt(SOFT * SOFT + 44 * Math.max(0, y - q.base))); let to = y + vy * dt; if (vy > 0 && to + tall + 0.13 * grow > q.roof) { to = Math.max(y, q.roof - tall - 0.13 * grow); vy = 0; }
    if (vy <= 0) { const d = roofed(y, to); if (d && d.top > q.base) { vy = Math.min(vy, -1); arrive({ base: d.top, roof: Infinity, wet: false }, d); return; } if (to <= q.base) { arrive(q); return; } }
    given += to - y; y = to; if (broom && y < -9 && q.base < -99) { mount(); say('catch', { p: [x, y, z] }); } else if (y < SINK) { x = safe[0]; z = safe[1]; y = sway = HIGH; given = 0; carry = null; vx = vz = 0; say('cloud', { p: [x, y, z] }); }
  }
  /** On a table, a wall, a roof: over the edge if she likes. */
  function clamber(dt) {
    const n = Math.max(1, Math.ceil((Math.hypot(vx, vz) * dt) / 0.045)); const up = low(0.26), over_ = low(0.3); let q = fit(up); if (!q) { free(dt); return; } y = q.base > y - over_ ? q.base : y; for (let i = 0; i < n; i++) { q = drift((vx * dt) / n, (vz * dt) / n, up); if (!q) break; if (q.base < y - over_) { air = true; perch = false; vy = 0; return; } y = q.base; }
    if (!q && !(q = fit(up))) return; clear = q.roof - y; if (q.wet && !soaked) say('splash', { p: [x, y, z], hard: 2 }); soaked = q.wet; loose -= dt; if (loose > 0 || soaked || grow < 0.98) return; const g = floor(x, z, y); if (g && Math.abs(g.y - y) < 0.06 && g.free >= WIDTH) { here = g; y = g.y; perch = false; }
  }
  /** On a car: it takes her along, and turns her round with it. */
  function aboard(dt) {
    const { c } = deck, off_ = () => { carry = [c.v * c.c, -c.v * c.n]; air = true; vy = 0; deck = null; }; if (!T.cars.includes(c) || !whole(c)) { off_(); return; }
    const a = Math.atan2(c.n, c.c), by = near(a, deck.a); foot.yaw += by; const wx = vx * Math.cos(by) + vz * Math.sin(by); vz = vz * Math.cos(by) - vx * Math.sin(by); vx = wx; deck.a = a; const u = deck.u + (vx * c.c - vz * c.n) * dt, v = deck.v + (vx * c.n + vz * c.c) * dt, top = lid(c, u, v); if (top >= 0 && top - y > 0.36) { vx = vz = 0; } else { deck.u = u; deck.v = v; if (top >= 0) y = top; }
    x = c.x + deck.u * c.c + deck.v * c.n; z = c.z - deck.u * c.n + deck.v * c.c; clear = 9; if (top < 0) off_();
  }

  /* ---- the broom ---- */
  function mount() {
    if (!broom || !['walk', 'rest', 'ride'].includes(state) || way < 1) return false; if (state === 'rest') rise(); if (state === 'ride') { y = sway = 0; } if (deck) { vx += deck.c.v * deck.c.c; vz -= deck.c.v * deck.c.n; } if (carry) { vx += carry[0]; vz += carry[1]; }
    pass(0.5); state = 'fly'; air = perch = soaked = false; deck = here = carry = null; vy = Math.max(vy * 0.35, 2.4); lost = 0; was = foot.yaw; say('mount', { p: [x, y, z] }); return true;
  }
  function dismount() { state = 'walk'; air = true; here = null; perch = false; const k = Math.min(1, 4.5 / (Math.hypot(vx, vz) || 1)); vx *= k; vz *= k; vy = Math.min(vy, 0) * 0.5; pass(0.35); say('hop', { p: [x, y, z] }); }
  function soar(dt, wish) {
    const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw), C = Math.cos(foot.pitch), S = Math.sin(foot.pitch), top = (wish.fast ? RUSH : GLIDE) * (house ? 0.34 : 1) * (grow > 0.98 ? 1 : 0.55), side = wish.x * 0.75, w = [c * C * wish.z + s * side, S * wish.z + (wish.y ?? 0) * 0.72, -s * C * wish.z + c * side], l = Math.hypot(...w), k = top / Math.max(1, l), far = Math.hypot(x, z) || 1, out = Math.max(0, far - AWAY) / 12, up = Math.max(0, y - 64) / 10, down = Math.max(0, -44 - y) / 10;
    const to = [w[0] * k - (x / far) * out * RUSH, w[1] * k + (down - up) * RUSH * 0.6, w[2] * k - (z / far) * out * RUSH], q = 1 - Math.exp(-dt * (l > 0.1 ? 2.4 : 1.6)); vx += (to[0] - vx) * q; vy += (to[1] - vy) * q; vz += (to[2] - vz) * q;
    if (!fit(0.2, SLIM, 0.02)) { free(dt); others(); return; }
    const pace_ = Math.hypot(vx, vz); if (pace_ > 0.3) { const px = x + (vx / pace_) * 0.26 * grow, pz = z + (vz / pace_) * 0.26 * grow; if (!berth(px, pz, y, low(0.25))) for (const d of [-0.2, 0.45, -0.4, 0.7, -0.6, 0.95, -0.8, -1]) if (berth(px, pz, y + d, 0.06) && berth(x, z, y + d, 0.06)) { vy += (Math.sign(d) * 2.2 - vy) * (1 - Math.exp(-dt * 12)); break; } }      /* the broom finds the opening by itself: under the lintel, over the sill */
    const n = Math.max(1, Math.ceil((Math.hypot(vx, vz) * dt) / (grow > 0.98 ? 0.09 : 0.05))), ox = x, oz = z; for (let i = 0; i < n; i++) { const b = drift((vx * dt) / n, (vz * dt) / n, low(0.25)); if (!b) { vx *= 0.3; vz *= 0.3; break; } if (b.base > y) y = b.base; } const v = Math.hypot(vx, vz) * dt; if (v > 1e-4) { const real = Math.min(1, Math.hypot(x - ox, z - oz) / v + 0.1), e = unit(dt * 10); vx *= mix(1, real, e); vz *= mix(1, real, e); }
    const b = fit(0.12, SLIM, 0.02) ?? fit(0.25, SLIM, 0.02); if (b) {
      clear = b.roof - y; let ny = y + vy * dt, least = b.base + 0.04; if (ny + HUNG * grow > b.roof) { ny = Math.max(Math.min(y, b.roof - HUNG * grow), least); vy = Math.min(vy, 0); } const d = roofed(y + 0.3, Math.min(ny, y)), low = d && d.top > least; if (low) least = d.top; if (ny < least) { ny = least; if ((wish.y ?? 0) < -0.3) { state = 'walk'; vy = -2.4; pass(0.3); y = least; arrive(low ? { base: d.top, roof: Infinity, wet: false } : b, low ? d : null); return; } vy = Math.max(vy, 0); } given += ny - y; y = ny;
    }
    others(); doors(dt); hurry += (Math.min(1, Math.hypot(vx, vy, vz) / RUSH) - hurry) * (1 - Math.exp(-dt * 3));
  }

  /* ---- doors ---- */
  /** A leaf as a line on the floor: from its hinge to its other edge. */
  const leaf = (h, g) => { const p = h.parts[g.moves[0]], u = g.lie ??= (() => { const [ax, , az] = [g.a[0] + g.b[0], 0, g.a[2] + g.b[2]], dx = ax / 2 - p.at[0], dz = az / 2 - p.at[2], e = [g.way[2], -g.way[0]], s = dx * e[0] + dz * e[1] < 0 ? -1 : 1, l = Math.hypot(...e) || 1; return [(e[0] / l) * s, (e[1] / l) * s]; })(), c = Math.cos(p.now), s = Math.sin(p.now) * p.axis[1]; return { p, ax: p.at[0], az: p.at[2], ux: u[0] * c + u[1] * s, uz: u[1] * c - u[0] * s, w: p.w }; };
  const middle = g => g.a.map((v, i) => (v + g.b[i]) / 2);
  /** Both leaves of a door with two of them. */
  const leaves = (h, g) => (g.both ??= h.things.filter(q => { if (q === g) return true; if (q.kind !== 'door' || !q.pair || !g.pair || q.room !== g.room || q.way[0] * g.way[0] + q.way[2] * g.way[2] < 0.99) return false; const m = middle(q), n = middle(g); return Math.abs(m[1] - n[1]) < 0.1 && Math.hypot(m[0] - n[0], m[2] - n[2]) < h.parts[g.moves[0]].w * 1.4; }));
  /** Open or shut; it opens away from whoever stands before it. */
  function swing(h, g, open) {
    const all = leaves(h, g); open ??= !all.some(q => Math.abs(h.parts[q.moves[0]].aim) > 0.3);
    for (const q of all) { const p = h.parts[q.moves[0]], { ux, uz, ax, az } = leaf(h, q), side = Math.sign((x - ax) * uz - (z - az) * ux) || 1; if (open) { const away = -side * p.axis[1]; p.aim = Math.abs(p.now) > 0.05 ? Math.sign(p.now) * Math.abs(p.to) : away === Math.sign(p.to) ? p.to : away * 1.5; } else p.aim = 0; p.ghost = 0.9; }
    if (open && g.bell) say('chime', { p: g.b }); say(open ? 'open' : 'shut', { p: g.b }); return open;
  }
  /** Leaves in the way give way, as far as they can; a shut one opens for somebody who walks against it. */
  function doors(dt) {
    let press = null; for (const h of homes.homes) {
      if (h.stage !== 3 || h.far > 3) continue; for (const g of h.things) {
        if (g.kind !== 'door' || !g.moves || g.a[1] > y + 1.2 || g.b[1] < y + 0.3) continue; const { p, ax, az, ux, uz, w } = leaf(h, g); if (p.ghost > 0) { p.ghost -= dt; continue; }
        const dx = x - ax, dz = z - az, s = clamp(dx * ux + dz * uz, 0, w), ox = dx - ux * s, oz = dz - uz * s, d = Math.hypot(ox, oz), need = WIDTH + LEAF - d; if (need <= 0) { if (Math.abs(p.now) < 0.02 && d < WIDTH + LEAF + 0.1 && s > 0.08 && s < w - 0.02 && (vx * ox + vz * oz) / (d || 1) < -0.5) press = [h, g]; continue; }
        const side = Math.sign(dx * uz - dz * ux) || 1, shut = Math.abs(p.now) < 0.02; if (!shut && s > 0.15) { const was = p.now, to = clamp(p.now - side * p.axis[1] * (need / s) * 1.05, Math.min(0, p.to, -1.5), Math.max(0, p.to, 1.5)); p.now = p.aim = Math.abs(to) < 0.03 ? 0 : to; p.v = 0; if (Math.abs(p.now - was) > 1e-5) continue; }
        if (shut && s > 0.08 && s < w - 0.02 && Math.hypot(vx, vz) > 0.4) press = [h, g]; const l = d || 1, nx = d ? ox / l : -uz * side, nz = d ? oz / l : ux * side; shift(nx * need, nz * need);
      }
    }
    pushed = press ? pushed + dt : 0; if (press && pushed > 0.08) { swing(...press, true); pushed = 0; }
  }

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

  /** What happens when she touches it. */
  function use() {
    if (state === 'scope') { unscope(); return true; } seek(); if (state !== 'walk' && state !== 'rest' && state !== 'fly') return false; if (!target) { if (cone && cone.up > 0.9) { lick(); return true; } if (state === 'rest') { rise(); return true; } return false; }
    const { h, g } = target, part = g.moves && h.parts[g.moves[0]], r = h.rooms[g.room], p = middle(g); g.n = (g.n ?? 0) + 1;
    switch (g.kind) {
      case 'door': swing(h, g); break;
      case 'seat': case 'bed': rest(g, h); break;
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
    prepare() { tread().then(t => { if (t) land ??= new Ground(t); }); },
    /** What has happened since the last time somebody asked: { what, p, … }. */
    get news() { const e = events; events = []; return e; },
    /** Into her eyes, on the seat of our car. */
    begin() {
      const e = T.ego; if (e?.x === undefined || state !== 'off') return false; const { x: X, z: Z, c, n } = e; this.prepare(); foot.under = false; foot.roll = foot.veil = brew = 0; grow = foot.size = 1; plunge = null; state = 'ride'; way = 0; air = perch = soaked = false; deck = carry = null; vy = dip = sag = brink = hurry = given = 0; x = X; z = Z; y = 0; vx = vz = 0; tall = EYE; here = at = glide = cone = null; zoom = narrow = 1;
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
    turn(dx, dy) { if (state === 'off' || state === 'up' || state === 'dive') return; const s = state === 'scope' ? 0.22 : 1; foot.yaw -= dx * s; foot.pitch = clamp(foot.pitch - dy * s, -1.45, 1.45); if (glide) glide.yaw = glide.pitch = null; },
    use,
    /** `wish`: { x: to the right, z: ahead, fast }, up to 1 each; `shape`: width by height of the picture. */
    step(dt, wish, shape) {
      wide = shape;
      if (state === 'off') { foot.k = 0; T.walker = null; return; }
      if (state === 'up') { way = Math.max(0, way - dt / UP); foot.k = smooth(way); if (!way) { state = 'off'; T.walker = null; } }
      else if (way < 1) { way = Math.min(1, way + dt / DOWN); foot.k = way < 0.5 ? 4 * way ** 3 : 1 - (2 - 2 * way) ** 3 / 2; }
      const wants = Math.hypot(wish.x, wish.z) > 0.12 && way > 0.86 && state !== 'up', up = !!wish.up && way > 0.86;
      if (state === 'ride' && (wants || up) && land) {      // down from the car: on the side where there is more room
        const { x: X, z: Z, c = 0, n = 1 } = T.ego ?? { x, z }, best = [1, -1].map(s => { const px = X + n * s * 1.25 - c * 0.2, pz = Z + c * s * 1.25 + n * 0.2, g = floor(px, pz, 0); let gap = g?.free ?? 0; for (const q of T.cars) { if (q.x === undefined || q === T.ego) continue; const dx = px - q.x, dz = pz - q.z; gap = Math.min(gap, Math.max(Math.abs(dx * q.c - dz * q.n) - 2.6, Math.abs(dx * q.n + dz * q.c) - 1)); } return { px, pz, gap }; }).sort((a, b) => b.gap - a.gap)[0], r = rescue(best.px, best.pz, 0); if (r) { x = r.x; z = r.z; y = sway = r.g.y; here = r.g; pass(0.55); state = 'walk'; say('step', { p: [x, y, z] }); }
      }
      if (brew > 0) brew -= dt; { const goal = brew > 0 ? LESS : 1; if (grow !== goal) { let to = goal < grow ? Math.max(goal, grow * Math.exp(-dt * 2.6)) : Math.min(goal, grow * Math.exp(dt * 2.2)); if (to > grow && state !== 'rest' && !berth(x, z, y, 0.08, (state === 'fly' ? HUNG : BENT) * to, 0.12 * to)) to = grow; if (to > grow && grow === LESS) say('grow', { p: [x, y, z] }); grow = to > 0.985 && goal === 1 ? 1 : to; } foot.size = grow; if (grow < 0.98 && state === 'walk' && !air && !deck && !perch) { perch = true; here = null; loose = 0; } }
      if (state === 'dive') {                                      // into the small island on its table, through its clouds, and out of the sky over the large one
        const d = plunge; d.t += dt / 1.45; const e = d.t ** 2.4, to = [d.to[0] - d.eye[0], d.to[1] - d.eye[1], d.to[2] - d.eye[2]], q = smooth(d.t * 2.6); foot.eye = d.eye.map((v, i) => v + to[i] * Math.min(e, 1) * 0.96); foot.yaw = d.yaw + near(Math.atan2(-to[2], to[0]), d.yaw) * q; foot.pitch = mix(d.pitch, Math.atan2(to[1], Math.hypot(to[0], to[2])), q); foot.veil = smooth((d.t - 0.52) / 0.46); foot.v = null;
        if (d.t >= 1) { plunge = null; state = 'walk'; air = true; perch = soaked = false; here = deck = carry = null; x = -14.5; z = 14.5; y = sway = HIGH; given = dip = sag = 0; vx = vz = 0; vy = -9; foot.eye = [x, y + tall, z]; foot.yaw = Math.PI / 4; foot.pitch = -1.12; foot.veil = 1; say('cloud', { p: [x, y, z] }); } T.walker = null; return;
      }
      if (state === 'rest' && at.swing && up) leap(); else if (state === 'rest' && (up || wants && !(at.swing && Math.abs(wish.x) < 0.5))) rise(); if (state === 'scope' && (wants || up)) unscope(); if (state === 'fly') soar(dt, wish); if (cone) cone.up = Math.min(1, cone.up + dt * 2.2); for (const n of T.yard?.news ?? []) if (way > 0.5) say(n.what, n); for (const n of magic?.news ?? []) say(n.what, n); foot.v = state === 'fly' ? [vx, vy, vz] : null;
      if (state === 'walk') {
        rest_ += dt; if (up && !air && !glide && rest_ > 0.05) hop(); if (!air && !perch && !deck) { here ??= floor(x, z, y); if (!here) { const r = rescue(x, z, y); if (r) { x = r.x; z = r.z; y = r.g.y; here = r.g; } } }
        const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw), l = Math.max(1, Math.hypot(wish.x, wish.z)), v = wants ? SPEED * (wish.fast ? HASTE : 1) * (tall < 1.25 * grow || soaked ? 0.6 : 1) * (grow > 0.98 ? 1 : 0.35 + 0.65 * grow) : 0, to = [(c * wish.z + s * wish.x) / l * v, (-s * wish.z + c * wish.x) / l * v], q = 1 - Math.exp(-dt * (air ? 3.4 : wants ? 9 : 13)); vx += (to[0] - vx) * q; vz += (to[1] - vz) * q;
        const ox = x, oz = z, fast = Math.hypot(vx, vz), n = Math.max(1, Math.ceil((fast * dt) / 0.045)), walks = !air && !perch && !deck; if (air) airborne(dt); else if (deck) aboard(dt); else if (perch) clamber(dt); else if (fast > 0.01) for (let i = 0; i < n; i++) if (!pace((vx * dt) / n, (vz * dt) / n)) break; if (state === 'walk') { doors(dt); others(); }
        const stuck = walks && wants && !glide && Math.hypot(x - ox, z - oz) < v * dt * 0.42; if (stuck) { const q = berth(x + (to[0] / v) * 0.36, z + (to[1] / v) * 0.36, y, 0.06), deep = q ? y - q.base : 0; brink = q && (deep > 0.28 || q.wet) ? brink + dt : 0; if (brink > (deep < 1.4 ? 0.1 : 0.5)) { perch = true; loose = 0.8; here = null; brink = 0; } } else brink = 0;      /* at an edge: down a low one at once, over a high one if she insists */
        const hung = stuck && !(house === null && over(to[0] / v, to[1] / v)) ? aside(to[0] / v, to[1] / v) : 0; slip += (hung * 1.3 - slip) * (1 - Math.exp(-dt * (hung ? 10 : 22))); if (Math.abs(slip) > 0.05) pace((-to[1] / (v || 1)) * slip * dt, (to[0] / (v || 1)) * slip * dt);
        const gone = deck ? fast * dt : Math.hypot(x - ox, z - oz); if (!air && !deck && dt > 0 && fast > 0.01) { const real = Math.min(1, gone / dt / fast + 0.15); vx *= mix(1, real, unit(dt * 8)); vz *= mix(1, real, unit(dt * 8)); } const was = Math.floor(stride / Math.PI); if (!air) stride += gone * 4.1 / Math.sqrt(grow); if (Math.floor(stride / Math.PI) !== was) say(soaked ? 'wade' : 'step', { p: [x, y, z], fast: fast > 3.4, inside: !!house, small: grow < 0.6 }); if (here && here.up > 60 && Math.max(Math.abs(x), Math.abs(z)) < 37) { safe[0] = x; safe[1] = z; }
      }
      T.walker = state === 'ride' || state === 'up' || deck || y > 0.6 || y < -0.6 ? null : { x, z, fast: Math.hypot(vx, vz) > 3.4 };
      const roof = here ? here.up : air || perch || deck ? clear : 9; duck = Math.max(0, duck - dt); if (state !== 'fly') tall += (Math.min(duck > 0 ? (BENT - 0.1) * grow : (EYE - (soaked ? 0.34 : 0)) * grow, Math.max((BENT - 0.1) * grow, roof - 0.13 * grow)) - tall) * (1 - Math.exp(-dt * (tall > roof - 0.07 ? 28 : 11))); for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n; i++) { const d = dt / n; sag += (-190 * dip - 24 * sag) * d; dip += sag * d; } sway += given; given = 0; sway += (y - sway) * (1 - Math.exp(-dt * (Math.abs(y - sway) > 0.6 ? 30 : 13)));
      if (state === 'scope') foot.eye = lens(); else if (state === 'walk') { const bob = Math.min(1, Math.hypot(vx, vz) / SPEED) * 0.011; foot.eye = [x, sway + tall + (dip + (air ? 0 : Math.sin(stride * 2) * bob)) * grow, z]; } else if (state === 'fly') { bobbing += dt; foot.eye = [x, sway + (1.14 + Math.sin(bobbing * 1.7) * 0.03 * (1 - hurry)) * grow, z]; } else if (at?.swing) ride(wish); else if (state === 'rest') foot.eye = at.eye.slice();
      { const turn = dt > 0 ? near(foot.yaw, was) / dt : 0; was = foot.yaw; const to = state === 'fly' ? clamp(-turn * 0.16 * (0.3 + hurry) + wish.x * 0.10, -0.5, 0.5) : 0; foot.roll += (to - foot.roll) * (1 - Math.exp(-dt * 3.6)); if (state !== 'fly') hurry += ((Math.hypot(vx, vz) > 3.6 && state === 'walk' ? 0.26 : 0) - hurry) * (1 - Math.exp(-dt * 5)); foot.veil = air && y < SINK + 8 ? smooth((SINK + 8 - y) / 7) : Math.max(0, foot.veil - dt / 1.1); }
      if (glide) { glide.t += dt / glide.secs; const e = smooth(glide.t); foot.eye = foot.eye.map((v, i) => mix(glide.eye[i], v, e) + (i === 1 && glide.up ? glide.up * Math.sin(e * Math.PI) : 0)); if (glide.yaw) foot.yaw = glide.yaw[0] + glide.yaw[1] * e; if (glide.pitch) foot.pitch = glide.pitch[0] + glide.pitch[1] * e; if (glide.t >= 1) glide = null; }
      narrow += (zoom - narrow) * (1 - Math.exp(-dt * 9)); foot.fov = 2 * Math.atan(Math.max(Math.tan(0.56), Math.tan(0.50) / Math.max(0.3, shape)) * narrow * (1 + 0.15 * hurry)); seek();
    },
  };
}
