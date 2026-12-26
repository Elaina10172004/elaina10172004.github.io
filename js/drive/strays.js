// The other cars on the island have weight. When she runs into one it slides and turns and leans on its springs; whoever sits in it gets a fright and puts the hazard lights on, and after a moment looks for the
// lane again, forwards and backwards, like anybody who has to turn in a street.
import { place, box, meet, blow, inertia, skid, sway, seek, halt } from '../race/bodies.js';
import { LONG, WIDE, HEFT } from '../race/motor.js';

const TAU = Math.PI * 2, near = a => ((a % TAU) + 3 * Math.PI) % TAU - Math.PI, LOST = 15;      // seconds of looking about after which a car is helped

/** `T`: the traffic; `press(x, z, r, y)`: the way out of whatever stands there, [nx, nz, how deep] or null; `floor(x, z, y)`: how high the ground is; `room(x, z)`: whether somebody could stand there; `sizes`: how long and wide they are, from their middle. */
export function createStrays(T, { press, floor, room, sizes }) {
  const hers = box(), probe = box(), rings = new Map(); let turn = 0; const roll = () => (Math.abs(Math.sin(++turn * 12.9898)) * 43758.5453) % 1, size = c => sizes[c.body] ?? sizes.sedan;
  /** Circles along a car that fill it. */
  const circles = (L, W) => { let r = rings.get(L); if (!r) { const n = Math.ceil((L - W) / W) + 1; rings.set(L, r = Array.from({ length: n }, (_, i) => (L - W) * (2 * i / (n - 1) - 1))); } return r; };
  /** The outline of a car as it stands now. */
  const outline = c => { const [L, W] = size(c), o = c.box ??= Object.assign(box(), { car: c }), b = c.b; return b ? place(o, b.x, b.z, b.yaw, L, W) : place(o, c.x, c.z, Math.atan2(c.n, c.c), L, W); };
  /** The body of a car that has been touched. */
  function body(c) {
    let b = c.b; if (!b) { const [L, W] = size(c), m = HEFT[c.body] ?? 1.3, yaw = Math.atan2(c.n, c.c); b = c.b = { x: c.x, z: c.z, y: floor(c.x, c.z, 0), yaw, vx: c.c * c.v, vz: -c.n * c.v, spin: 0, m, I: inertia(m, L, W), L, W, c: c.c, n: c.n, v: c.v, slip: 0, went: 0, good: [c.x, c.z, yaw], room }; c.off = null; } return b; }
  /** It has been struck, so many metres a second hard: from now on it goes where it is pushed. Whoever is only leaned against comes to their senses all the same, and makes room. */
  function wake(b, hard) { if (b.loose) { if (hard > 0.9) b.calm = 0; return; } if (b.plan && hard < 1.2) return; b.loose = true; b.went = 0; b.plan = null; b.shock = 0.9 + 1.3 * roll(); b.calm = 0; }
  /** Off everything that stands. Gives how hard it ran into it, or -1 when there was nothing. */
  function firm(b) {
    let hard = -1; for (let t = 0; t < 2; t++) {
      const C = Math.cos(b.yaw), S = Math.sin(b.yaw); let best = null; for (const a of circles(b.L, b.W)) { const x = b.x + C * a, z = b.z - S * a, o = press(x, z, b.W * 0.96, b.y); if (o && o[2] > (best?.[2] ?? 0.004)) best = [...o, x, z]; }
      if (!best) { if (!t) { b.good[0] = b.x; b.good[1] = b.z; b.good[2] = b.yaw; } return hard; } const [nx, nz, deep, x, z] = best; if (!nx && !nz) { [b.x, b.z, b.yaw] = b.good; b.vx *= -0.2; b.vz *= -0.2; b.spin *= -0.2; return Math.max(hard, 0); }      // in the middle of something: back to where it was
      b.x += nx * Math.min(deep, 0.4); b.z += nz * Math.min(deep, 0.4); hard = Math.max(hard, blow(b, null, nx, nz, x - nx * b.W, z - nz * b.W, { bounce: 0.14, rough: 0.3 })[0]); }
    return hard; }
  /** Everybody who stands close beside a car: which way they are, seen from it. */
  function beside(b, L, W, f) {
    const C = Math.cos(b.yaw), S = Math.sin(b.yaw); for (const p of T.people) { if (p.X === undefined || p.stay || p.home) continue; const X = p.X - b.x, Z = p.Z - b.z; if (X * X + Z * Z > (L + 1) ** 2) continue; const u = X * C - Z * S, v = X * S + Z * C, du = Math.abs(u) - L, dv = Math.abs(v) - W; if (du > 0.35 || dv > 0.35) continue;
      if (du > dv) f(C * Math.sign(u), -S * Math.sign(u)); else f(S * Math.sign(v), C * Math.sign(v)); } }
  /** It slides on, but never into somebody who has not got out of its way yet. */
  function slide(b, dt) { if (!(dt > 0)) return; beside(b, b.L, b.W, (nx, nz) => { const q = b.vx * nx + b.vz * nz; if (q > 0) { b.vx -= nx * q; b.vz -= nz * q; } b.spin *= Math.exp(-dt * 20); }); skid(b, dt); }

  /** The place on its road that is closest to where it stands, among those so far behind and ahead. */
  function onto(c, from, to, step) { const b = c.b, r = c.kind === 'bus' ? 3 : 1.35, C = Math.cos(b.yaw), S = Math.sin(b.yaw); let best = c.s, least = 1e9; for (let d = from; d <= to; d += step) { const s = c.s + d; if (s < 4 || s > c.path.length - 7) continue; const [x, z, cs, sn] = c.path.pose(s, r), e = (x - b.x) ** 2 + (z - b.z) ** 2 + 1.5 * (1 - cs * C - sn * S); if (e < least) { least = e; best = s; } } return best; }
  /** Whether another car stands where this one would be after so many metres. */
  const taken = (c, by) => { const { b } = c; place(probe, b.x + Math.cos(b.yaw) * by, b.z - Math.sin(b.yaw) * by, b.yaw, b.L, b.W); return T.cars.some(o => o !== c && o.x !== undefined && Math.abs(o.x - b.x) + Math.abs(o.z - b.z) < 16 && meet(probe, o === T.ego && T.free ? place(hers, T.free.x, T.free.z, Math.atan2(T.free.n, T.free.c), LONG, WIDE) : outline(o))); };
  function find(c, b, dt) {
    const p = b.plan, r = c.kind === 'bus' ? 3 : 1.35, far = 3.4 + b.L; c.s = onto(c, -0.8, 0.8, 0.2); const [tx, tz] = c.path.at(c.s + far), [free] = T.before(c, dt), wait = free < 1.4; if (!wait) p.t += dt;
    const way = seek(b, p, dt, near(Math.atan2(-(tz - b.z), tx - b.x) - b.yaw), far, w => { const C = Math.cos(b.yaw) * w, S = Math.sin(b.yaw) * w, l = b.L + 0.5; return !!press(b.x + C * l, b.z - S * l, b.W * 0.7, b.y) || taken(c, w * 0.9); }, goal => Math.min(goal, Math.max(0, (free - 1) * 1.2)), roll);
    let shut = firm(b) >= 0; for (const o of T.cars) { if (o === c || o.x === undefined || Math.abs(o.x - b.x) + Math.abs(o.z - b.z) > 14 || o === T.ego && T.free) continue; const w = meet(outline(c), outline(o)); if (!w) continue; const d = Math.min(w[2], 0.02 + 2 * dt); b.x += w[0] * d; b.z += w[1] * d; if ((w[0] * Math.cos(b.yaw) - w[1] * Math.sin(b.yaw)) * way < -0.35) shut = true; /* who only rubs against its side does not stop it */ } if (shut) halt(b, p, dt); c.v = Math.max(0, b.v); c.brake = b.brake;
    const [x, z, cs, sn] = c.path.pose(c.s, r), d = near(b.yaw - Math.atan2(sn, cs)); if (way > 0 && Math.abs((b.x - x) * sn + (b.z - z) * cs) < 0.4 && Math.abs(d) < 0.13) { c.off = { x: b.x - x, z: b.z - z, a: d, y: b.y }; c.b = null; } else if (p.t > LOST) c.fade = Math.max(0, (c.fade ?? 1) - dt * 2); }

  return {
    outline, room,
    /** Nobody has touched it, but it does not get on where it stands: it leaves its lane and looks for a way, as those do that have been struck. */
    lose(c) { const b = body(c); b.loose = false; b.calm = 0; b.shock = 0; b.plan = { back: 0.8, shut: 0, t: 0 }; },
    /** Her car leans against those of `list`, outlines: whoever it touches is pushed away, and pushes back. Those that slide do so in the same small steps as she drives. */
    press(car, dt, list) {
      for (const { car: c } of list) { if (c.b?.loose) { slide(c.b, dt); c.b.went += dt; firm(c.b); } for (let i = 0; i < 2; i++) {
        const w = meet(place(hers, car.x, car.z, car.yaw, LONG, WIDE), outline(c)); if (!w) break; const q = body(c), [nx, nz, deep, x, z] = w, [hard] = blow(car, q, nx, nz, x, z, { bounce: 0.15, rough: 0.3 }); let k = q.m / (q.m + car.m); beside(car, LONG, WIDE, (a, b) => { if (a * nx + b * nz < 0.3) return; k = 0; const v = car.vx * a + car.vz * b; if (v > 0) { car.vx -= a * v; car.vz -= b * v; } }); /* nobody pushes her against somebody on foot */ wake(q, hard); q.lean = 0.3; if (q.plan) q.plan.t = 0; car.x += nx * (deep * k + 1e-3); car.z += nz * (deep * k + 1e-3); q.x -= nx * deep * (1 - k); q.z -= nz * deep * (1 - k); firm(q); if (hard > 1.2) { car.hits.push({ x, z, nx, nz, hard, what: c.box }); car.shaken(hard * k * 1.1); } } } },
    /** A car that is not on its lane, for as long as T.step() lasts. */
    step(c, dt) {
      const b = c.b; if (b.loose) {
        slide(b, Math.max(0, dt - b.went)); b.went = 0; const hard = firm(b); if (hard > 2) T.tell({ what: 'thud', p: [b.x, 0.6, b.z], hard: Math.min(1, hard / 9) }); c.v = 0; c.brake = 1;
        b.lean = Math.max(0, (b.lean ?? 0) - dt); if (b.calm < 0.2 || b.lean > 0) for (const o of T.cars) { if (o === c || o.x === undefined || Math.abs(o.x - b.x) + Math.abs(o.z - b.z) > 14 || o === T.ego && T.free) continue; const w = meet(outline(c), outline(o)); if (!w) continue; const [nx, nz, over, x, z] = w; if (o === T.ego) { b.x += nx * over; b.z += nz * over; blow(b, null, nx, nz, x, z); continue; } const v = o.b ? [o.b.vx, o.b.vz] : [o.c * o.v, -o.n * o.v], deep = Math.min(over, 0.05 + 4 * dt + Math.hypot(b.vx - v[0], b.vz - v[1]) * dt * 1.5), q = body(o), k = q.m / (q.m + b.m), [hard] = blow(b, q, nx, nz, x, z, { bounce: 0.15 }); wake(q, hard); b.x += nx * deep * k; b.z += nz * deep * k; q.x -= nx * deep * (1 - k); q.z -= nz * deep * (1 - k); if (hard > 1.5) T.tell({ what: 'crash', p: [x, 0.6, z], hard: Math.min(1, hard / 11) }); }
        const C = Math.cos(b.yaw), S = Math.sin(b.yaw); b.v = b.vx * C - b.vz * S; b.slip = Math.abs(b.vx * S + b.vz * C); if (Math.hypot(b.vx, b.vz) < 0.25 && Math.abs(b.spin) < 0.15) { b.vx = b.vz = b.spin = b.v = b.slip = 0; b.calm += dt; if (b.calm > b.shock) { b.loose = false; b.plan = { back: 0, shut: 0, t: 0 }; c.s = onto(c, -14, 14, 0.25); } }
      } else { b.calm += dt; b.slip = 0; find(c, b, dt); }
      b.yaw = near(b.yaw); b.c = Math.cos(b.yaw); b.n = Math.sin(b.yaw); sway(b, dt); b.y += (floor(b.x, b.z, b.y) - b.y) * (1 - Math.exp(-dt * 16)); },
  };
}
