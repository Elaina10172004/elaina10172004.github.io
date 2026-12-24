// Elaina on foot: what carries her, what stops her, and what she can reach. Metres and seconds; yaw 0 looks east, a quarter turn more
// looks north. The page says where she wants to go (see ../walk.js), and `foot` tells the camera where her eyes are.
import { Ground } from './tread.js';
import { ROPE } from './yard.js';

const EYE = 1.5, WIDTH = 0.16, SPEED = 2.5, HASTE = 2.05, ARM = 1.9, LEAF = 0.03, TAU = Math.PI * 2;      // how high her eyes are; half of what she needs to pass; metres a second, and how much faster in a hurry; how far she reaches; half the thickness of a door
const DOWN = 1.75, UP = 1.25;                                    // seconds it takes to come down into her eyes, and to leave them
const unit = t => Math.min(1, Math.max(0, t)), smooth = t => { t = unit(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), near = (a, b) => ((a - b) % TAU + 3 * Math.PI) % TAU - Math.PI;
/** How long and wide the cars are, from their middle. */
const CARS = { sedan: [2.35, 0.92], mini: [2.0, 0.88], suv: [2.3, 0.98], van: [2.5, 1.02], truck: [3.1, 1.1], bus: [5.35, 1.28], ego: [1.95, 0.88] };
/** What a seat is like if nobody says. */
const SEAT = 1.1, BED = 0.92;

/** `homes`: the houses (homes.js), `traffic`: who else is on the road, `tread()`: a promise of the ground of the whole island, `seat`: where on our car she sits. */
export function createWalker({ homes, traffic: T, tread, seat }) {
  const foot = { k: 0, eye: [0, 0, 0], yaw: 0, pitch: 0, fov: 1.12, under: false };      // under: she leaves from below a roof
  let state = 'off', way = 0, x = 0, z = 0, y = 0, tall = EYE, vx = 0, vz = 0, here = null, land = null, stride = 0, sway = 0, at = null, house = null, room = 0, glide = null, target = null, narrow = 1, zoom = 1, wide = 1.6, point = null, pushed = 0, slip = 0, events = [], cone = null, swings = 0;
  const chains = [], yard = { no: 0, stage: 3, far: 0, things: [], parts: [], rooms: [null] };      // what can be touched out of doors, as if it were a house without walls
  const say = (what, more) => { events.push({ what, ...more }); };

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
        if (shut && s > 0.08 && s < w - 0.02 && Math.hypot(vx, vz) > 0.4) press = [h, g]; const l = d || 1, nx = d ? ox / l : -uz * side, nz = d ? oz / l : ux * side; pace(nx * need, nz * need);
      }
    }
    pushed = press ? pushed + dt : 0; if (press && pushed > 0.08) { swing(...press, true); pushed = 0; }
  }

  /* ---- others on the road ---- */
  function others() {
    if (y > 0.6) return; for (const c of T.cars) { if (c.x === undefined || Math.abs(c.x - x) > 8 || Math.abs(c.z - z) > 8) continue; const [L, W] = CARS[c.body] ?? CARS.sedan, dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.n, v = dx * c.n + dz * c.c, a = L + WIDTH + 0.05 - Math.abs(u), b = W + WIDTH + 0.05 - Math.abs(v); if (a <= 0 || b <= 0) continue; const [mu, mv] = b < a ? [0, Math.sign(v || 1) * b] : [Math.sign(u || 1) * a, 0]; pace(mu * c.c + mv * c.n, -mu * c.n + mv * c.c); }
    const l = T.out.man; for (let i = 0; i < l.length; i += 12) { const dx = x - l[i], dz = z - l[i + 2], d = Math.hypot(dx, dz), need = WIDTH + 0.24 - d; if (need > 0 && d > 1e-3) pace((dx / d) * need, (dz / d) * need); }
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
    target = null; if (state !== 'walk' && state !== 'rest') return; const o = foot.eye, C = Math.cos(foot.pitch), S = Math.sin(foot.pitch), c_ = Math.cos(foot.yaw), s_ = Math.sin(foot.yaw), t = Math.tan(foot.fov / 2), [u, v] = point ? [point[0] * t * wide, point[1] * t] : [0, 0], l_ = Math.hypot(1, u, v), d = [c_ * C + s_ * u - c_ * S * v, S + C * v, -s_ * C + c_ * u + s_ * S * v].map(q => q / l_); let least = 1e9; house = null; room = 0;
    const greet = r => { if (r.on || r.mine != null) return; r.mine = r.slow = true; };      // the lamps of a dark room light up for her when she comes in for the first time
    const feel = (h, all) => { for (const g of h.things) {
      if (g === at?.g || Math.abs(g.a[1] - y) > 3 || (g.kind === 'door' ? !sides(h, g).some(q => all.includes(q)) : !all.includes(g.room))) continue; const reach = g.reach ?? ARM, [a, b] = span(h, g), away = Math.hypot(Math.max(a[0] - o[0], 0, o[0] - b[0]), Math.max(a[1] - o[1], 0, o[1] - b[1]), Math.max(a[2] - o[2], 0, o[2] - b[2])); if (away > reach) continue;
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
    off(); const [wx, , wz] = g.way, yaw = Math.atan2(-wz, wx); at = { g, h }; state = 'rest'; vx = vz = 0;
    if (g.kind === 'bed') { const long = Math.max(g.b[0] - g.a[0], g.b[2] - g.a[2]), top = Math.min(g.a[1] + BED, g.b[1] + 0.35); at.eye = [(g.a[0] + g.b[0]) / 2 - wx * (long / 2 - 0.42), top, (g.a[2] + g.b[2]) / 2 - wz * (long / 2 - 0.42)]; pass(0.9, yaw, 0.5); }
    else { let px = g.at[0], pz = g.at[2]; if (g.wide) { const ex = -wz, ez = wx, s = clamp((x - px) * ex + (z - pz) * ez, -g.wide / 2 + 0.42, g.wide / 2 - 0.42); px += ex * s; pz += ez * s; } at.eye = [px + wx * 0.12, g.at[1] + (g.high ?? SEAT), pz + wz * 0.12]; pass(0.55, yaw, 0); }
    say('sit', { p: at.eye });
  }
  function rise() { if (state !== 'rest') return; const g = at.g, s = floor(x, z, y); off(); if (!s || s.free < WIDTH) { const r = rescue(at.eye[0] + g.way[0] * 0.6, at.eye[2] + g.way[2] * 0.6, y); if (r) { x = r.x; z = r.z; y = r.g.y; here = r.g; } } pass(0.4); at = null; state = 'walk'; }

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
    if (state === 'scope') { unscope(); return true; } seek(); if (state !== 'walk' && state !== 'rest') return false; if (!target) { if (cone && cone.up > 0.9) { lick(); return true; } if (state === 'rest') { rise(); return true; } return false; }
    const { h, g } = target, part = g.moves && h.parts[g.moves[0]], r = h.rooms[g.room], p = middle(g); g.n = (g.n ?? 0) + 1;
    switch (g.kind) {
      case 'door': swing(h, g); break;
      case 'seat': case 'bed': rest(g, h); break;
      case 'switch': r.mine = !r.on; r.slow = false; say('click', { p }); break;
      case 'fire': r.fire = !r.fire; say(r.fire ? 'blaze' : 'hiss', { p }); break;
      case 'telescope': off(); state = 'scope'; at = { g, h, long: (g.b[1] - g.a[1]) / 1.64 }; zoom = 0.2; vx = vz = 0; pass(0.5, Math.atan2(-g.way[2], g.way[0]), h.rooms[g.room] ? (h.rooms[g.room].y > 6 ? 0.06 : 0.3) : 0.04); say('click', { p }); break;
      case 'ice': cone = { n: (cone?.n ?? Math.floor(T.clock * 7)) + 1, left: 3, up: 0, lean: 0 }; say('ice', { p }); break;
      case 'swing': { off(); const s = T.yard.swings.reduce((a, b) => (Math.hypot(b.at[0] - g.at[0], b.at[2] - g.at[2]) < Math.hypot(a.at[0] - g.at[0], a.at[2] - g.at[2]) ? b : a)); at = { g, h, swing: s, lie: 0, turn: 0 }; s.v += 0.55; state = 'rest'; vx = vz = 0; pass(0.6, Math.atan2(-g.way[2], g.way[0]), 0); say('sit', { p }); break; }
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
    /** The ice cream in her hand: { n, left, up }, or null. */ get cone() { return cone && state !== 'scope' ? cone : null; }, get stride() { return stride; },
    /** Things out of doors that she can touch; the models know of them. */ yard(list) { for (const g of list) (g.kind === 'chain' ? chains : yard.things).push(g); },
    prepare() { tread().then(t => { if (t) land ??= new Ground(t); }); },
    /** What has happened since the last time somebody asked: { what, p, … }. */
    get news() { const e = events; events = []; return e; },
    /** Into her eyes, on the seat of our car. */
    begin() {
      const e = T.ego; if (e?.x === undefined || state !== 'off') return false; const { x: X, z: Z, c, n } = e; this.prepare(); foot.under = false; state = 'ride'; way = 0; x = X; z = Z; y = 0; vx = vz = 0; tall = EYE; here = at = glide = cone = null; zoom = narrow = 1;
      foot.eye = [X + seat[0] * c + seat[2] * n, seat[1] + 0.70, Z - seat[0] * n + seat[2] * c]; foot.yaw = Math.atan2(n, c); foot.pitch = -0.04; return true;
    },
    /** Straight to a place, for tests: eyes included. */
    put(px, pz, py = 0.2, yaw = foot.yaw, pitch = 0) { const g = floor(px, pz, py), r = g && g.free >= WIDTH ? { x: px, z: pz, g } : rescue(px, pz, py); if (!r) return false; x = r.x; z = r.z; y = r.g.y; here = r.g; state = 'walk'; way = 1; foot.k = 1; foot.yaw = yaw; foot.pitch = pitch; vx = vz = 0; at = glide = null; foot.eye = [x, y + EYE, z]; sway = y; return true; },
    leave() { if (state !== 'off') { off(); foot.under = !!house || (here?.up ?? 9) < 6; state = 'up'; target = null; at = null; } },
    /** The place on the picture her hand goes to, [-1 … 1, -1 … 1]; null: the middle. */ set point(p) { point = p; },
    /** Look somewhere else, in radians. */
    turn(dx, dy) { if (state === 'off' || state === 'up') return; const s = state === 'scope' ? 0.22 : 1; foot.yaw -= dx * s; foot.pitch = clamp(foot.pitch - dy * s, -1.45, 1.45); if (glide) glide.yaw = glide.pitch = null; },
    use,
    /** `wish`: { x: to the right, z: ahead, fast }, up to 1 each; `shape`: width by height of the picture. */
    step(dt, wish, shape) {
      wide = shape;
      if (state === 'off') { foot.k = 0; T.walker = null; return; }
      if (state === 'up') { way = Math.max(0, way - dt / UP); foot.k = smooth(way); if (!way) { state = 'off'; T.walker = null; } }
      else if (way < 1) { way = Math.min(1, way + dt / DOWN); foot.k = way < 0.5 ? 4 * way ** 3 : 1 - (2 - 2 * way) ** 3 / 2; }
      const wants = Math.hypot(wish.x, wish.z) > 0.12 && way > 0.86 && state !== 'up';
      if (state === 'ride' && wants && land) {      // down from the car: on the side where there is more room
        const { x: X, z: Z, c = 0, n = 1 } = T.ego ?? { x, z }, best = [1, -1].map(s => { const px = X + n * s * 1.25 - c * 0.2, pz = Z + c * s * 1.25 + n * 0.2, g = floor(px, pz, 0); let gap = g?.free ?? 0; for (const q of T.cars) { if (q.x === undefined || q === T.ego) continue; const dx = px - q.x, dz = pz - q.z; gap = Math.min(gap, Math.max(Math.abs(dx * q.c - dz * q.n) - 2.6, Math.abs(dx * q.n + dz * q.c) - 1)); } return { px, pz, gap }; }).sort((a, b) => b.gap - a.gap)[0], r = rescue(best.px, best.pz, 0); if (r) { x = r.x; z = r.z; y = sway = r.g.y; here = r.g; pass(0.55); state = 'walk'; say('step', { p: [x, y, z] }); }
      }
      if (state === 'rest' && wants && !(at.swing && Math.abs(wish.x) < 0.5)) rise(); if (state === 'scope' && wants) unscope(); if (cone) cone.up = Math.min(1, cone.up + dt * 2.2); for (const n of T.yard?.news ?? []) if (way > 0.5) say(n.what, n);
      if (state === 'walk') {
        here ??= floor(x, z, y); if (!here) { const r = rescue(x, z, y); if (r) { x = r.x; z = r.z; y = r.g.y; here = r.g; } }
        const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw), l = Math.max(1, Math.hypot(wish.x, wish.z)), v = wants ? SPEED * (wish.fast ? HASTE : 1) * (tall < 1.25 ? 0.6 : 1) : 0, to = [(c * wish.z + s * wish.x) / l * v, (-s * wish.z + c * wish.x) / l * v], q = 1 - Math.exp(-dt * (wants ? 9 : 13)); vx += (to[0] - vx) * q; vz += (to[1] - vz) * q;
        const ox = x, oz = z, fast = Math.hypot(vx, vz), n = Math.max(1, Math.ceil((fast * dt) / 0.045)); if (fast > 0.01) for (let i = 0; i < n; i++) if (!pace((vx * dt) / n, (vz * dt) / n)) break; doors(dt); others();
        const stuck = wants && !glide && Math.hypot(x - ox, z - oz) < v * dt * 0.42, hung = stuck && !(house === null && over(to[0] / v, to[1] / v)) ? aside(to[0] / v, to[1] / v) : 0; slip += (hung * 1.3 - slip) * (1 - Math.exp(-dt * (hung ? 10 : 22))); if (Math.abs(slip) > 0.05) pace((-to[1] / (v || 1)) * slip * dt, (to[0] / (v || 1)) * slip * dt);
        const gone = Math.hypot(x - ox, z - oz); if (dt > 0 && fast > 0.01) { const real = Math.min(1, gone / dt / fast + 0.15); vx *= mix(1, real, unit(dt * 8)); vz *= mix(1, real, unit(dt * 8)); } const was = Math.floor(stride / Math.PI); stride += gone * 4.1; if (Math.floor(stride / Math.PI) !== was) say('step', { p: [x, y, z], fast: fast > 3.4, inside: !!house });
      }
      T.walker = state === 'ride' || state === 'up' || y > 0.6 ? null : { x, z, fast: Math.hypot(vx, vz) > 3.4 };
      const roof = here ? here.up : 9; tall += (Math.min(EYE, Math.max(1.0, roof - 0.13)) - tall) * (1 - Math.exp(-dt * 11)); sway += (y - sway) * (1 - Math.exp(-dt * (Math.abs(y - sway) > 0.6 ? 30 : 13)));
      if (state === 'scope') foot.eye = lens(); else if (state === 'walk') { const bob = Math.min(1, Math.hypot(vx, vz) / SPEED) * 0.011; foot.eye = [x, sway + tall + Math.sin(stride * 2) * bob, z]; } else if (at?.swing) ride(wish); else if (state === 'rest') foot.eye = at.eye.slice();
      if (glide) { glide.t += dt / glide.secs; const e = smooth(glide.t); foot.eye = foot.eye.map((v, i) => mix(glide.eye[i], v, e) + (i === 1 && glide.up ? glide.up * Math.sin(e * Math.PI) : 0)); if (glide.yaw) foot.yaw = glide.yaw[0] + glide.yaw[1] * e; if (glide.pitch) foot.pitch = glide.pitch[0] + glide.pitch[1] * e; if (glide.t >= 1) glide = null; }
      narrow += (zoom - narrow) * (1 - Math.exp(-dt * 9)); foot.fov = 2 * Math.atan(Math.max(Math.tan(0.56), Math.tan(0.50) / Math.max(0.3, shape)) * narrow); seek();
    },
  };
}
