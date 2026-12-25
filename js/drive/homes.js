// The houses from within. Nobody needs their rooms before somebody comes near: then one house after the other is furnished on the side, laid out bit by bit,
// and opened once everything is in its place: the painted windows become glass, the doors can be opened, the lamps go on.
import { PLACES } from './houses.js';
import { Ground } from './tread.js';
import { LASTING } from './plan.js';
import { turn, ajar } from './doors.js';

const TAU = Math.PI * 2, unit = t => Math.min(1, Math.max(0, t)), smooth = t => { t = unit(t); return t * t * (3 - 2 * t); }, ramp = (a, b, t) => smooth((t - a) / (b - a)), own = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const SIZE = [[12.4, 13.2, 15.4], [12.4, 8.2, 12.6], [15.2, 13.6, 19.4], [7.6, 12.4, 15.7], [15.8, 13.8, 15.9], [18.6, 8.2, 16.0]];
/** In which order the houses are furnished as long as nobody comes near one of them: those first whose fronts one sees best when the island comes to rest. */
const FIRST = [3, 5, 1, 4, 6, 2];
/** Doors that stand open when somebody comes in for the first time, by how much. */
const AJAR = (h, i) => (own(h * 13 + 5, i) < 0.62 ? 0.62 + 0.36 * own(h, i * 3 + 1) : 0);

/** `ask(no)`: a promise of the rooms of a house, `hands`: how many of them can be asked for at a time; `live(no, lives)`: somebody lives there from now on, or, with null, no longer. */
export function createHomes({ R, ask, hands = 1, live = () => {} }) {
  const { gl, painter } = R, shells = [], wreaths = [], homes = PLACES.map((p, i) => { const [w, d, top] = SIZE[i]; return { no: i + 1, name: p.name, box: [p.x - w / 2, 0, p.z - d / 2, p.x + w / 2, top, p.z + d / 2], stage: 0, clear: 0, age: 0, far: 1e9, want: 0, idle: 0 }; });
  let job = null, asking = 0, casts = null, clock = 0, shown = '', watched = 0, afoot = false, paced = false;

  /** What stands around: a mesh, how much of it is drawn when all is closed, and where in it the parts lie that close the houses. `hung`: the wreaths on their doors. */
  const shell = (m, count, shuts, hung) => { shells.push({ m, count, shuts }); wreaths.push(...hung); };
  const without = (count, shuts, open) => { const cuts = [], runs = []; for (const h of open) { const q = shuts[h]; if (q) for (const j of [0, 2]) if (q[j + 1]) cuts.push([q[j], q[j + 1]]); } cuts.sort((a, b) => a[0] - b[0]); let at = 0; for (const [a, n] of cuts) { if (a > at) runs.push([at, a - at]); at = Math.max(at, a + n); } if (count > at) runs.push([at, count - at]); return runs; };
  /** Take the fronts off the houses that are open, for this picture. */
  function lids(open) { const key = open.join(); if (key === shown) return; shown = key; for (const s of shells) s.m.runs = open.length ? without(s.count, s.shuts, open) : null; }
  /** A wreath turns with the leaf it hangs on. */
  function wear(open) {
    for (const w of wreaths) {
      const h = open.includes(w.of) ? homes.find(q => q.no === w.of) : null; if (!h) { w.turn = null; continue; }
      if (w.among !== h.things) { const g = h.things.find(q => q.kind === 'door' && q.out && q.moves && w.at.every((v, i) => v > Math.min(q.a[i], q.b[i]) - 0.15 && v < Math.max(q.a[i], q.b[i]) + 0.15)); w.among = h.things; w.leaf = g ? h.parts[g.moves[0]] : null; }
      const p = w.leaf; w.turn = p ? [p.at[0], p.at[2], Math.cos(p.now), Math.sin(p.now) * p.axis[1]] : null;
    }
  }
  const away = (b, e) => Math.hypot(Math.max(b[0] - e[0], 0, e[0] - b[3]), Math.max(b[1] - e[1], 0, e[1] - b[4]), Math.max(b[2] - e[2], 0, e[2] - b[5]));
  /** Is a box, [x0, y0, z0, x1, y1, z1], in the picture? */
  const seen = (v, b) => { let out = 63; for (let i = 0; i < 8; i++) { const x = b[i & 1 ? 3 : 0], y = b[i & 2 ? 4 : 1], z = b[i & 4 ? 5 : 2], X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13], Z = v[2] * x + v[6] * y + v[10] * z + v[14], W = v[3] * x + v[7] * y + v[11] * z + v[15]; let o = 0; if (X < -W) o |= 1; if (X > W) o |= 2; if (Y < -W) o |= 4; if (Y > W) o |= 8; if (Z < -W) o |= 16; if (Z > W) o |= 32; out &= o; if (!out) return true; } return false; };

  /* ---- furnishing ---- */
  /** What the programs read about a house: how its doors stand, which lamps are lit. */
  const book = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + painter.UNIT.state); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 256, 3); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
  /** A house of one triangle, for the rehearsal: whoever has drawn it has used everything once that rooms are drawn with. */
  const model = () => { const state = book(), few = n => new Uint8Array(n), s = shells[0].m; return { no: 0, m: R.mesh({ pos: new Float32Array(9), dir: new Int8Array(12), col: few(12), uv: new Int16Array(6), look: few(12), more: few(12), idx: new Uint32Array([0, 1, 2]), t: 3, lin: new Float32Array(7), edges: 0 }, false), state, runs: [[0, 3]], glass: [[0, 3]], leaves: Object.assign(painter.greens({ data: few(28), n: 1, inside: true }), { state }), clear: 1, within: false, panes: [[s.vao, 0, 3, s.light]] }; };
  function* fit(h) {
    const r = h.data, later = [], m = R.mesh(r.mesh, false, later); yield; for (const _ of R.pour(later, 4 << 20)) yield; const { shuts, p, t, b } = r.mesh, q = shuts[1] ?? [t, 0, t, 0]; m.casts = [[0, q[0] + q[1]]];
    const leaves = painter.greens({ ...r.greens, inside: true }), S = new Float32Array(256 * 3 * 4); yield; const state = book();
    r.moves.forEach((v, i) => { if (!v) return; S.set([...v.at, 0], i * 4); S.set([...v.axis, 0], 1024 + i * 4); }); leaves.state = state;
    Object.assign(h, { m, leaves, state, S, box: r.box, glass: [[t + b, p], [q[2], q[3]]], moving: [q[0], q[1]], parts: r.moves.map((v, i) => v && { ...v, now: 0, aim: 0, v: 0 }), rooms: r.rooms.map(v => v && { ...v, box: [v.box[0], v.y - 0.3, v.box[1], v.box[2], v.top + (v.kind === 'attic' || v.kind === 'loft' || v.kind === 'longroom' || v.kind === 'studio' ? 3 : 0.3), v.box[3]], lamp: 0, mine: null, sun: v.sun, fire: true }), things: r.things, lamps: r.lamps, loose: r.loose, ground: r.ground ? new Ground(r.ground) : null });
    for (const g of r.things) if (g.kind === 'door' && g.moves && !g.out) { const a = AJAR(h.no, (g.pair ? r.things.find(q => q.pair === g.pair) : g).moves[0]); for (let i = g.moves[0]; i < g.moves[1]; i++) { const p = h.parts[i]; p.aim = p.now = ajar(p, Math.sign(p.to)) * a; } }
    r.mesh = r.greens = null; lamps(h, 1e9); note(h); send(h);
    if (casts) { for (let go = 0; go < 40; go++) { const { list, greens, base } = casts(), others = homes.filter(o => o.stage === 3), all = [...list, ...others.map(o => o.m), m], was = shown, open = [...others.map(o => o.no), h.no].sort(); let ok = false; const it = R.opening(all, [...greens, ...others.map(o => o.leaves), leaves], { base, open: open.join(''), fresh: [leaves] }); while (true) { lids(open); const q = it.next(); lids(was ? was.split(',').map(Number) : []); if (q.done) { ok = q.value; break; } yield; } if (ok) break; yield; } }
    h.stage = 3; h.age = 0; h.clear = 0; live(h.no, r.lives);
  }
  function drop(h) { if (h.stage === 2) { h.data = null; h.stage = 0; return; } live(h.no, null); painter.drop(h.m, h.leaves); if (h.state) gl.deleteTexture(h.state); Object.assign(h, { m: null, leaves: null, state: null, S: null, data: null, parts: null, rooms: null, things: null, lamps: null, ground: null, stage: 0, clear: 0 }); }
  /** One more piece of the work, if there is any. */
  function work() { if (job) { if (job.next().done) job = null; return true; } const h = homes.find(q => q.stage === 2); if (!h) return false; if (!painter.furnished) { painter.furnish(); return true; } job = fit(h); return true; }

  /* ---- light and what moves ---- */
  let light = { dusk: 0, dir: [0, 1, 0], up: 0 };
  function lamps(h, dt) {
    const k = 1 - Math.exp(-dt * 9); h.rooms.forEach((r, i) => { if (!r) return; const always = r.kind === 'shop' || !r.sun.length || LASTING.test(r.kind), on = r.mine ?? (always || own(h.no, i + 3) < light.dusk); r.lamp += ((on ? 1 : 0) - r.lamp) * (r.slow ? 1 - Math.exp(-dt * 2.8) : k); if (Math.abs((on ? 1 : 0) - r.lamp) < 0.004) r.lamp = on ? 1 : 0; r.on = on;
      const flick = r.fire ? 0.86 + 0.14 * Math.sin(clock * 11.3 + i * 2.1) * Math.sin(clock * 7.1 + i) + 0.07 * Math.sin(clock * 23.7 + i * 5) : 0; let s = 0; for (const [x, z, a] of r.sun) s += a * Math.max(0, x * light.dir[0] + z * light.dir[2]); const [x0, y0, z0, x1, y1, z1] = r.box, w = x1 - x0, d = z1 - z0; h.S.set([r.lamp, flick, 4 * light.up * s / (2 * w * d + 2 * (w + d) * (y1 - y0)), 1], 2048 + i * 4); });
  }
  /** The picture is told how every part stands, whether it moves or not: what is drawn has to be where one runs into it. */
  const note = h => h.parts.forEach((p, i) => { if (p) h.S[(p.kind === 'slide' ? 1024 : 0) + i * 4 + 3] = p.now; });
  /** Pendulums swing, fish swim round; `run`: how fast something keeps turning, `swing`: how far something still rocks; whatever has an `aim` goes there. Doors are moved by whoever walks about, see doors.js, and here only while nobody does. */
  function motion(h, dt) {
    h.parts.forEach((p, i) => {
      if (!p) return;
      if (p.kind === 'door') { if (!paced) turn(p, dt); }
      else if (p.kind === 'pendulum') p.now = p.to * Math.sin(clock * 3.1 + i);
      else if (p.kind === 'drift' || p.run !== undefined) { p.v += ((p.run || (p.kind === 'drift' ? 0.3 : 0)) - p.v) * (1 - Math.exp(-dt * 1.6)); if (Math.abs(p.v) < 1e-3) { p.v = 0; return; } p.now = (p.now + p.v * dt) % TAU; }
      else if (p.swing > 0) { p.swing = p.swing > 0.01 ? p.swing * Math.exp(-dt * 0.32) : 0; p.beat = (p.beat ?? 0) + dt * 3.3; p.now = p.to * p.swing * Math.sin(p.beat); }
      else { if (Math.abs(p.aim - p.now) < 1e-4 && Math.abs(p.v) < 1e-4) return; const n = Math.ceil(dt / 0.017); for (let q = 0; q < n; q++) { p.v += ((p.aim - p.now) * (p.easy ? 1.6 : 22) - p.v * (p.easy ? 1.9 : 8.4)) * dt / n; p.now += p.v * dt / n; } if (Math.abs(p.aim - p.now) < 1e-4 && Math.abs(p.v) < 1e-3) { p.now = p.aim; p.v = 0; } }
    }); note(h);
  }
  function send(h) { gl.activeTexture(gl.TEXTURE0 + painter.UNIT.state); gl.bindTexture(gl.TEXTURE_2D, h.state); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RGBA, gl.FLOAT, h.S); }

  /** The next house is furnished on the side; if there are `most` of them already, `worst` makes room for it. */
  function take(h, worst) { if (worst) drop(worst); h.stage = 1; asking++; ask(h.no).then(r => { asking--; if (r?.mesh) { h.data = r; h.stage = 2; } else h.stage = -1; }); }
  /** `who`: a visitor's eye, the way they look, `view`, `fine` (metres a pixel at one metre's distance), `foot` when they walk, `to`: the spot they are coming closer to, or, on foot, the number of the house they are being led to. Gives what is to be drawn, and takes the fronts off those houses.
   *  `soon`: somebody may come near before long, so that the houses are got ready in advance; from 1 on they are furnished on the side, with 2 there is time to open them, too. */
  function look(who, mood, hour, dt, most, soon = 0) {
    clock += dt; watched = performance.now(); afoot = !!who?.foot; light = { dusk: hour > 12 ? 0.72 * ramp(16.4, 18.6, hour) - 0.36 * ramp(22, 24, hour) : 0.36 - 0.26 * ramp(0, 3, hour) - 0.08 * ramp(5, 7, hour), dir: mood.dir, up: unit((mood.sun[0] - 0.2) / 1.2) };
    const free = hands > 1 ? asking < hands && homes.filter(h => h.stage === 2).length < 2 : !asking && !job, next = () => (soon && free && homes.filter(h => h.stage > 0).length < most ? homes.filter(h => h.stage === 0) : []);
    if (!who) {
      lids([]); wear([]); for (const h of homes) h.idle = soon ? 0 : h.idle + dt; const old = homes.find(h => h.stage > 1 && h.idle > 45); if (old) drop(old);
      const h = next().sort((a, b) => FIRST.indexOf(a.no) - FIRST.indexOf(b.no))[0]; if (h) take(h); if (soon > 1) work(); return { list: [], within: null };
    }
    const { eye, ahead, view, fine, foot, to } = who; for (const h of homes) { h.far = away(h.box, eye); const c = [0, 1, 2].map(i => (h.box[i] + h.box[i + 3]) / 2 - eye[i]), l = Math.hypot(...c) || 1, front = (c[0] * ahead[0] + c[1] * ahead[1] + c[2] * ahead[2]) / l; const off = !foot && to?.length ? away(h.box, to) : 1e9; h.score = foot ? h.far - 9 * Math.max(0, front) - (h.no === to ? 40 : 0) : h.far * (1.6 - 0.6 * front) + (seen(view, h.box) ? 0 : 60) - (off < 8 ? 1e3 - off : 0); const near = foot ? h.far < (h.stage === 3 ? 48 : 42) || h.no === to : off < 8 || h.far * fine < (h.stage === 3 ? 0.085 : 0.062) && seen(view, h.box); h.want = near && h.stage >= 0; h.idle = near ? 0 : h.idle + dt; }
    const wanted = homes.filter(h => h.want).sort((a, b) => a.score - b.score).slice(0, most), full = homes.filter(h => h.stage > 0);
    if (free) { const h = wanted.find(q => q.stage === 0); if (h) { const worst = full.length >= most ? full.filter(q => !wanted.includes(q) && q.stage === 3).sort((a, b) => b.score - a.score)[0] : null; if (full.length < most || worst) take(h, worst); } else { const h = next().sort((a, b) => a.score - b.score)[0]; if (h) take(h); } }
    work(); const list = []; let within = null;
    for (const h of homes) {
      if (h.stage !== 3) continue; h.age += dt; const inside = h.far < 0.01, mpp = h.far * fine, goal = inside ? 1 : foot ? 1 - ramp(20, 34, h.far) : 1 - ramp(0.024, 0.052, mpp); h.clear = Math.min(goal, unit(h.age / 0.7)); if (inside) within = h; if (goal <= 0 || !seen(view, h.box)) continue;
      lamps(h, dt); motion(h, dt); send(h); const runs = [[h.moving[0], h.moving[1]]]; if (h.loose?.[1]) runs.push(h.loose); h.rooms.forEach(r => { if (r && seen(view, r.box)) runs.push(r.run); });
      list.push({ no: h.no, m: h.m, runs, state: h.state, leaves: h.leaves, glass: h.glass, clear: h.clear, within: inside, panes: shells.filter(s => s.panes !== false).map(s => { const q = s.shuts[h.no]; return q ? [s.m.vao, q[2], q[3], s.m.light] : null; }).filter(Boolean) });
    }
    if (within) list.sort((a, b) => (b.within ? 1 : 0) - (a.within ? 1 : 0)); const open = homes.filter(h => h.stage === 3 && list.some(l => l.no === h.no)).map(h => h.no); lids(open); wear(open); paced = false; return { list, within };
  }
  /* the reader has gone on to other pages: what nobody has looked at for a while gives its room back, unless she stands in it */
  setInterval(() => { if (!afoot && !job && performance.now() - watched > 45e3) for (const h of homes) if (h.stage > 1) drop(h); }, 15e3);
  return { homes, shell, look, model, set around(f) { casts = f; }, /** The doors have had their turn already, for this picture. */ set paced(v) { paced = v; }, get busy() { return !!(asking || job || homes.some(h => h.stage === 2)); } };
}
