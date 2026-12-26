// Our car in her own hands, here on the island. It drives as it does in the race, only more gently, for the island is small: a kerb is nothing, what stands is in the way, people run aside, the other cars wait for
// her, and are pushed about when she does not wait for them (strays.js). Where it goes neither forwards nor backwards any more magic lifts it out, and over the edge of the world it falls through the clouds and out
// of the sky again. When she has gone it leaps back to its line.
import { createCar, createGround, LONG, WIDE } from '../race/motor.js';
import { createStrays } from './strays.js';
import { createShaken } from './shaken.js';

const GENTLE = { top: 12.5, flash: 12.5, pull: 0.40, turns: 0.78, back: 5, skid: 5.5 }, STEP = 0.24, HOME = 1.14;      // how the engine of motor.js is held back; what is too high for the wheels, in metres; seconds back to the line
const SINK = -30, HIGH = 40, PULL = 18, DROP = 21;                 // how deep it falls out of the world, how high above it it comes in again, and how fast
/** Circles that fill the car: along it, to its right, how wide. */
const RINGS = [[1.08, 0, WIDE], [0, 0, WIDE], [-1.08, 0, WIDE], [1.56, 0.5, 0.36], [1.56, -0.5, 0.36], [-1.56, 0.5, 0.36], [-1.56, -0.5, 0.36]], WHEELS = [[1.16, 0.67], [1.16, -0.67], [-1.14, 0.67], [-1.14, -0.67]], WALL = {};
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, near = a => ((a % TAU) + 3 * Math.PI) % TAU - Math.PI, soft = k => k * k * (3 - 2 * k);
/** The leap home: how far across the roofs, and how high, after a part of its time. First of all it goes up. */
const across = t => soft(clamp((t - 0.12) / 0.76, 0, 1)), over = t => soft(clamp(t / 0.27, 0, 1)) * soft(clamp((1 - t) / 0.27, 0, 1)), bend = (a, m, b, k) => (1 - k) * (1 - k) * a + 2 * k * (1 - k) * m + k * k * b;
const ROUND = Array.from({ length: 12 }, (_, i) => [Math.cos(i * TAU / 12), Math.sin(i * TAU / 12)]);

/** `T`: the traffic; `land`: the ground of the island (tread.js); `sizes`: how long and wide the others are, from their middle. */
export function createWheel({ T, land, sizes }) {
  const none = createGround(new Map(), []), q = {}, w = {}, boxes = [], good = { x: 0, z: 0, yaw: 0 }; let free = false, held = 0, home = null, hop = null, fall = null, crumbs = [], tried = [0, 0], anchor = [0, 0], slope = 0, rise = 0, news = [];
  /** Nothing there but sky, or the rock below the rim. */
  const sky = (x, z, y = car.y) => { const v = land.space(x, z, y, STEP, 0.6, 0.05, w); return !!v && v.base < y - 0.5; };
  /** What presses on a circle: [nx, nz, how deep], or null. The edge of the island does not. */
  const press = (x, z, r, level = car.y) => {
    const g = land.at(x, z, level, q), there = g && Math.abs(g.y - level) <= STEP; if (there && g.free >= r) return null;
    if (Math.max(Math.abs(x), Math.abs(z)) > 37 && (sky(x, z, level) || ROUND.some(([c, s], i) => i % 3 === 0 && sky(x + c * (r + 0.4), z + s * (r + 0.4), level)))) {      /* by the edge: only what really stands there */
      let nx = 0, nz = 0, most = 0; for (const [c, s] of ROUND) for (const k of [0.3, 0.65, 1]) { const X = x + c * r * k, Z = z + s * r * k, v = land.space(X, Z, level, STEP, 0.6, 0.05, w); if (v && v.base <= level + STEP) continue; const d = r * (1 - k) + 0.05; nx -= c * d; nz -= s * d; most = Math.max(most, d); break; } const l = Math.hypot(nx, nz); return most && l > 1e-3 ? [nx / l, nz / l, most] : null; }
    if (!there) return [0, 0, 1]; const l = Math.hypot(g.gx, g.gz); return l < 0.12 ? [0, 0, r - g.free] : [g.gx / l, g.gz / l, Math.min(0.4, (r - g.free) / Math.max(l, 0.6))]; };
  /** Out of whatever the car stands in: [nx, nz, how far], as motor.js wants it. Inside of something it goes back to where it was a moment ago. */
  const clash = (x, z, c, s, L, W, others) => {
    let best = none.clash(x, z, c, s, L, W, others); const C = Math.cos(good.yaw), S = Math.sin(good.yaw);
    for (const [a, b, r] of RINGS) {
      const px = x + c * a + s * b, pz = z - s * a + c * b, o = press(px, pz, r); if (!o) continue; let [nx, nz, deep] = o;
      if (!nx && !nz) { if (deep < 1) continue; /* right between two things: hold() sees to that */ nx = good.x + C * a + S * b - px; nz = good.z - S * a + C * b - pz; const l = Math.hypot(nx, nz); if (l < 1e-4) continue; nx /= l; nz /= l; deep = Math.min(l, 0.4); }
      if (deep > 0.004 && (!best || deep > best[2])) best = [nx, nz, deep, WALL];
    }
    return best; };
  /** How deep it stands in something, at most: in what stands about, in another car. */
  const deep = () => { const c = Math.cos(car.yaw), s = Math.sin(car.yaw); let most = none.clash(car.x, car.z, c, s, LONG, WIDE, boxes)?.[2] ?? 0; for (const [a, b, r] of RINGS) most = Math.max(most, press(car.x + c * a + s * b, car.z - s * a + c * b, r)?.[2] ?? 0); return most; };
  /** Whatever the pushing about has come to: it never gets any deeper into a thing than a hand's breadth. Then it stays where it was a moment ago. */
  const hold = () => { const d = deep(); if (d > 0.10 && d > held + 1e-4) { car.x = good.x; car.z = good.z; car.yaw = good.yaw; car.vx *= 0.3; car.vz *= 0.3; car.speed *= 0.3; car.spin *= 0.3; } else { good.x = car.x; good.z = car.z; good.yaw = car.yaw; held = d; } };
  const floor = (x, z) => { const c = Math.cos(car.yaw), s = Math.sin(car.yaw), h = WHEELS.map(([a, b]) => { const g = land.at(x + c * a + s * b, z - s * a + c * b, car.y, q); return g && Math.abs(g.y - car.y) < 0.4 ? g.y : car.y; }); rise = Math.atan2((h[0] + h[1] - h[2] - h[3]) / 2, WHEELS[0][0] - WHEELS[2][0]); return (h[0] + h[1] + h[2] + h[3]) / 4; };
  /** Whether there is room for the car. */
  const fits = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return RINGS.every(([a, b, r]) => { const g = land.at(x + c * a + s * b, z - s * a + c * b, car.y, q); return g && g.free > r + 0.06 && Math.abs(g.y - car.y) < STEP; }) && !none.clash(x, z, c, s, LONG + 0.2, WIDE + 0.2, boxes); };
  const car = createCar({ clash, post: () => null }, floor, GENTLE);
  /** Whoever else stands or drives close by, as boxes. */
  const others = () => { boxes.length = 0; for (const o of T.cars) if (o !== T.ego && o.x !== undefined && Math.abs(o.x - car.x) + Math.abs(o.z - car.z) < 18) boxes.push(strays.outline(o)); return boxes; };
  const place = (x, z, y = car.y) => { const g = land.at(x, z, y, q); return !!g && g.free > 0.24 && Math.abs(g.y - y) < 0.4; }, under = (x, z, y) => { const g = land.at(x, z, y, q); return g && Math.abs(g.y - y) < 0.4 ? g.y : y; }, trees = createShaken(under), strays = createStrays(T, { press, floor: under, room: (x, z) => place(x, z, 0.1), sizes }); T.wild = strays; boxes.press = (car, dt) => strays.press(car, dt, boxes);
  /** What the others on the island see of it. */
  const pose = { x: 0, y: 0, z: 0, c: 1, n: 0, v: 0, brake: 1, tilt: 0, L: LONG, W: WIDE, room: (x, z) => place(x, z) };
  const show = (y = car.y + car.height, tilt = slope + car.pitch) => { Object.assign(pose, { x: car.x, y, z: car.z, c: Math.cos(car.yaw), n: Math.sin(car.yaw), v: car.speed, tilt }); T.free = pose; };
  /** Somebody on foot whom the car, as it stands now, would touch. */
  const upon = p => { const X = p.X - car.x, Z = p.Z - car.z, c = Math.cos(car.yaw), s = Math.sin(car.yaw); return Math.abs(X * c - Z * s) < LONG + 0.07 && Math.abs(X * s + Z * c) < WIDE + 0.07; };
  const settle = () => { tried = [0, 0]; anchor = [car.x, car.z]; Object.assign(good, { x: car.x, z: car.z, yaw: car.yaw }); held = 0; };

  /** A hop to where it still had room, or wherever there is some. */
  function hops(dt) {
    if (!hop) { let to = crumbs.findLast(p => Math.hypot(p[0] - car.x, p[1] - car.z) > 1.5 && fits(...p)); for (let r = 1.5; r < 12 && !to; r += 0.75) for (let i = 0; i < 16 && !to; i++) { const p = [car.x + r * Math.cos(i * TAU / 16), car.z + r * Math.sin(i * TAU / 16)]; for (const a of [0, 0.5, -0.5, 1, -1, 1.57]) if (!to && fits(...p, car.yaw + a)) to = [...p, near(car.yaw + a)]; } tried = [0, 0]; if (!to) return; hop = { from: [car.x, car.z, car.yaw], to, t: 0, high: 1 + 0.22 * Math.hypot(to[0] - car.x, to[1] - car.z) }; news.push('lift'); }
    hop.t += dt / 0.62; const k = Math.min(1, hop.t), u = soft(k), { from, to, high } = hop; car.x = mix(from[0], to[0], u); car.z = mix(from[1], to[1], u); car.yaw = near(from[2] + near(to[2] - from[2]) * u); car.vx = car.vz = car.speed = car.spin = 0; show(car.y + high * 4 * k * (1 - k)); pose.brake = 1; if (k >= 1) { hop = null; settle(); car.jolt = 0.4; } }
  /** Over the edge: first it tips over it, then it falls, and it comes in again high above the middle of the junction. */
  function falls(dt) {
    if (!fall) { const v = Math.hypot(car.vx, car.vz) || 1, k = Math.max(1, 5.5 / v), way = car.speed < 0 ? -1 : 1; fall = { vx: car.vx * k, vz: car.vz * k, vy: 0, far: 0, way, tilt: 0, high: false }; news.push('swoop'); }
    const f = fall; if (!f.high) {
      car.x += f.vx * dt; car.z += f.vz * dt; f.far += Math.hypot(f.vx, f.vz) * dt; if (f.far < LONG) { f.tilt = -0.62 * soft(f.far / LONG); car.y = f.far * Math.sin(f.tilt); f.vy = Math.min(-2, f.vy - PULL * 0.6 * dt); } else { f.vy = Math.max(-DROP, f.vy - PULL * dt); car.y += f.vy * dt; f.tilt = Math.max(-1.12, f.tilt - 0.9 * dt); f.vx *= Math.exp(-dt * 0.5); f.vz *= Math.exp(-dt * 0.5); }
      if (car.y < SINK) { f.high = true; const spots = [[0, 0], [0, 7], [7, 0], [-7, 0], [0, -7], [5, 5], [-5, -5]], room = ([x, z]) => Math.min(9, ...T.cars.filter(o => o !== T.ego && o.x !== undefined).map(o => Math.hypot(o.x - x, o.z - z))); [car.x, car.z] = spots.reduce((a, b) => (room(b) > room(a) + 1 ? b : a)); car.y = HIGH; f.tilt = -0.9; f.way = 1; car.yaw = near(Math.round(car.yaw / (Math.PI / 2)) * Math.PI / 2); news.push('cloud'); } }
    else { f.vy = -DROP; car.y += f.vy * dt; f.tilt = -0.9 * soft(clamp((car.y - 1.5) / 13, 0, 1)); if (car.y <= 0) { car.y = 0; fall = null; car.put(car.x, car.z, car.yaw, 3); car.y = slope = 0; car.up = 3.4; car.height = 0.01; car.jolt = 1; settle(); crumbs = []; news.push('down'); show(); return; } }
    car.speed = 0; show(car.y, f.tilt * f.way); pose.brake = 0; }

  return {
    car, pose, /** The leaves that come down, and the tree that shakes. */ trees, /** What has happened to it since the last time somebody asked. */ get news() { const n = news; news = []; return n; }, /** In the air: hopping; falling. */ get hops() { return !!hop; }, get falls() { return fall ? { tilt: fall.tilt * fall.way, high: fall.high } : null; },
    /** For tests: how deep it stands in what. */ get deep() { return [deep(), held, RINGS.map(([a, b, r]) => press(car.x + Math.cos(car.yaw) * a + Math.sin(car.yaw) * b, car.z - Math.sin(car.yaw) * a + Math.cos(car.yaw) * b, r)?.map(v => +v.toFixed(2)) ?? 0)]; }, /** Whether the car has left its line. */ get free() { return free; },
    /** She drives, or lets it roll out: gas and steer −1 … 1 (left is plus), slide. Gives how far the car has turned round. */
    step(dt, hands) {
      const e = T.ego; if (!e || e.x === undefined) return 0; if (!free) { if (!hands.gas) return 0; free = true; home = hop = fall = null; crumbs = []; news = []; car.y = slope = rise = 0; car.put(e.x, e.z, Math.atan2(e.n, e.c)); settle(); }
      const was = car.yaw; others(); trees.step(dt); if (hop) { hops(dt); return near(car.yaw - was); } if (fall) { falls(dt); return near(car.yaw - was); }
      const ahead = T.ahead?.(pose) ?? 9; let { gas } = hands; if (ahead < 0.5 + car.speed ** 2 / 22 && car.speed > 0.4) gas = -1; else if (ahead < 0.5 && gas > 0) gas = 0;      // for somebody who cannot get out of the way she brakes
      const x0 = car.x, z0 = car.z, by = T.people.filter(p => p.X !== undefined && !p.stay && !p.home && Math.abs(p.X - x0) + Math.abs(p.Z - z0) < 6 && !upon(p));
      car.step(dt, { gas, steer: hands.steer, slide: !!hands.slide, boost: false }, boxes); for (const h of car.hits) if (!h.what.car) h.tree = trees.struck(car.x, car.z, -h.nx, -h.nz, h.hard);
      if (by.some(upon)) { car.yaw = was; car.spin = 0; if (by.some(upon)) { car.x = x0; car.z = z0; car.vx *= 0.2; car.vz *= 0.2; car.speed *= 0.2; } }      // its tail swings out, or something pushes it: never over anybody's feet
      hold(); if (Math.max(Math.abs(car.x), Math.abs(car.z)) > 38 && sky(car.x, car.z)) { falls(dt); return near(car.yaw - was); }
      if (Math.hypot(car.x - anchor[0], car.z - anchor[1]) > 0.45) { anchor = [car.x, car.z]; tried = [0, 0]; } else if (hands.gas) tried[hands.gas > 0 ? 0 : 1] += dt; const l = crumbs.at(-1); if ((!l || Math.hypot(car.x - l[0], car.z - l[1]) > 0.8) && fits(car.x, car.z, car.yaw)) { crumbs.push([car.x, car.z, car.yaw]); if (crumbs.length > 16) crumbs.shift(); } if (tried[0] > 0.7 && tried[1] > 0.7) hops(0);
      slope += (rise - slope) * (1 - Math.exp(-dt * 16)); if (!hop) show(); pose.brake = car.brake > 0.5 || Math.abs(car.speed) < 0.25 && !hands.gas ? 1 : 0; return near(car.yaw - was); },
    /** Back to its line, in one leap: as long as this gives true. */
    back(dt) {
      if (!free) return false; const e = T.ego; if (!e) { free = false; return false; }
      if (!home) { const [x, z, c, n] = e.path.pose(e.s, 1.35), from = [car.x, pose.y, car.z, car.yaw], to = [x, 0, z, Math.atan2(n, c)], d = Math.hypot(x - car.x, z - car.z); let top = 1e3, mid = null; for (const [mx, mz] of [[(car.x + x) / 2, (car.z + z) / 2], [(car.x + x) / 4, (car.z + z) / 4], [0, 0]]) { /* straight, or round by the middle of the junction, whichever is lower */ let need = Math.min(9, 1.2 + d * 0.22); for (let i = 1; i < 72 && need < top; i++) { const k = across(i / 72), X = bend(car.x, mx, x, k), Z = bend(car.z, mz, z, k); if (Math.hypot(X - car.x, Z - car.z) < 2.4 || Math.hypot(X - x, Z - z) < 2.4) continue; /* through the leaves above it, if need be */ for (const [e, f] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) { const b = land.space(X + e, Z + f, 60, 0, 1, 1.4)?.base ?? 0; if (b > 1.2) need = Math.max(need, (b + 0.8) / Math.max(0.2, over(i / 72))); } } if (need < top) { top = need; mid = [mx, mz]; } }
        home = { from, to, mid, tilt: pose.tilt, top: d < 0.05 && Math.abs(near(to[3] - car.yaw)) < 0.02 ? 0 : Math.min(48, top), t: 0 }; hop = fall = null; }
      home.t += dt / HOME; const k = Math.min(1, home.t), u = across(k), { from, to, mid, top } = home; car.x = bend(from[0], mid[0], to[0], u); car.z = bend(from[2], mid[1], to[2], u); car.yaw = near(from[3] + near(to[3] - from[3]) * u); car.speed = car.pitch = slope = 0; show(mix(from[1], to[1], from[1] < -1 ? soft(clamp(k / 0.3, 0, 1)) : u) + top * over(k), home.tilt * (1 - soft(clamp(k / 0.4, 0, 1)))); pose.brake = 1; if (k >= 1) this.drop(); return k < 1; },
    /** Nobody drives any more, and the car belongs to its line again. */
    drop() { free = false; home = hop = fall = null; T.free = null; },
  };
}
export { HOME };
