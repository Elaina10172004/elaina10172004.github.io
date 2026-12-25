// The doors of the houses. A leaf is as solid as a wall at every moment, shut, open or on its way, and it stands where it is drawn. It opens for whoever
// comes towards it before they are there, and always away from them. Somebody who leans on an open one pushes it along; somebody who stands in the way of one
// that moves is shoved aside, and where there is no room for that it waits. Angles in radians, 0 is shut; `lo` and `hi` are how far a leaf gets either way when
// somebody leans on it, by itself it opens to about a right angle.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LEAF = 0.03, OTHER = 1.5, WAY = 0.66, FLAT = 3.0;            // half as thick as a leaf; how far it opens against its own way; how wide the way through has to be, whatever stands behind the door; how far it gets at most, flat against the wall
const SPEED = 4.7, START = 32, EASE = 8;                           // opening: radians a second at most, how quickly it gets there, and how gently it ends
const FALL = 3.3, PULL = 15, LOCK = 1.3;                           // shutting: the same, and what is left of its speed when it falls into the lock
const LEAD = 0.36, PUSH = 9, SHOVE = 2.2;                          // seconds before she would touch it a door begins to open; the fastest she can push it along; metres a second it moves her at most

/** A leaf on its way for `dt` seconds, a short time. True when it has just fallen shut. */
function creep(p, dt) {
  if (p.loose) {      // somebody has pushed it: it goes on for a little while, and what is all but shut falls shut
    p.v *= Math.exp(-dt * 5.5); p.now = clamp(p.now + p.v * dt, p.lo ?? -OTHER, p.hi ?? OTHER); p.aim = p.now; if (Math.abs(p.v) > 0.05) return false; p.loose = false; p.v = 0; if (Math.abs(p.now) < 0.14) p.aim = 0; return false;
  }
  const rest = p.aim - p.now, way = Math.sign(rest) || Math.sign(p.v) || 1, k = p.haste ?? 1, open = p.aim !== 0, top = open ? Math.min(SPEED, Math.sqrt(2 * EASE * Math.abs(rest)) + 0.06) * k : Math.min(FALL, LOCK + 2.6 * Math.abs(rest)), quick = (open ? START * k * k : PULL) * dt;
  p.v += clamp(way * top - p.v, p.v * way < 0 ? -60 * dt : -quick, p.v * way < 0 ? 60 * dt : quick); const to = p.now + p.v * dt; if ((p.aim - to) * way > 0) { p.now = to; return false; } p.now = p.aim; p.v = 0; return !open;
}
/** The same for any time, for a leaf that nobody stands at. */
export function turn(p, dt) { let fell = false; if (p.now === p.aim && !p.v) return false; for (let i = 0, n = Math.ceil(dt / 0.017); i < n; i++) fell = creep(p, dt / n) || fell; return fell; }

/** How far every leaf gets before it meets something, be it a flower pot; whoever has to get through does so all the same. `G`: the ground of the house, see tread.js. */
export function leeway(G, things, moves) {
  for (const g of things) {
    if (g.kind !== 'door' || !g.moves) continue; const p = moves[g.moves[0]], L = line(g, p);
    const far = way => { for (let t = 0.3; t < FLAT + 0.07; t += 0.035) { const c = Math.cos(t * way), s = Math.sin(t * way) * p.axis[1], X = L.ex * c + L.ez * s, Z = L.ez * c - L.ex * s; for (let q = 0.34; q <= p.w - 0.02; q += 0.05) if (!G.space(p.at[0] + X * q, p.at[2] + Z * q, g.a[1] + 0.03, 0.03, 1.5, 0.02)) return t - 0.07; } return FLAT; };
    p.hi = far(1); p.lo = -far(-1);
  }
  /* one leaf of two may stay where it is as long as the other one opens */
  const all = things.filter(g => g.kind === 'door' && g.moves), free = new Map(all.map(g => { const p = moves[g.moves[0]]; return [g, [p.hi, -p.lo]]; }));
  for (const g of all) { const p = moves[g.moves[0]], other = g.pair && free.get(all.find(q => q !== g && q.pair === g.pair)), least = i => (other ? (other[1 - i] >= 1.3 ? 0.3 : 1.0) : Math.min(1.3, Math.asin(Math.min(1, WAY / p.w)))); p.hi = Math.max(p.hi, least(0)); p.lo = -Math.max(-p.lo, least(1)); }
}
/** A leaf as a line on the floor: its hinge, the way it lies when it is shut, how long it is. */
function line(g, p) { const dx = (g.a[0] + g.b[0]) / 2 - p.at[0], dz = (g.a[2] + g.b[2]) / 2 - p.at[2], l = Math.hypot(g.way[0], g.way[2]) || 1, e = [g.way[2] / l, -g.way[0] / l], s = dx * e[0] + dz * e[1] < 0 ? -1 : 1; return { g, p, ax: p.at[0], az: p.at[2], ex: e[0] * s, ez: e[1] * s, ux: e[0] * s, uz: e[1] * s, lies: 0, w: p.w, y0: g.a[1], y1: g.b[1] }; }
/** How far a leaf opens by itself, to one side (1) or the other (−1). */
export const ajar = (p, way) => (way > 0 ? Math.min(p.hi ?? OTHER, p.to > 0 ? p.to : OTHER) : Math.max(p.lo ?? -OTHER, p.to < 0 ? p.to : -OTHER));
/** The leaf of a door, as it lies now. */
export const leaf = (h, g) => lie(g.leaf ??= Object.assign(line(g, h.parts[g.moves[0]]), { h }));
const lie = L => { const { now, axis } = L.p; if (L.lies !== now) { const c = Math.cos(now), s = Math.sin(now) * axis[1]; L.ux = L.ex * c + L.ez * s; L.uz = L.ez * c - L.ex * s; L.lies = now; } return L; };

/** `homes`: the houses; `say(what, more)`: something is to be heard. `her`: { x, z, need, shove(dx, dz) }: where she is, how much room she needs around her, and something that moves her. */
export function createDoors({ homes, say, her }) {
  let clock = 0; const near = [], out = { d: 0, nx: 0, nz: 0, s: 0 }, all = h => (h.things.leaves ??= h.things.filter(g => g.kind === 'door' && g.moves).map(g => leaf(h, g)));
  /** On which side of a leaf a place is. */
  const side = (L, x, z) => ((x - L.ax) * L.uz - (z - L.az) * L.ux < 0 ? -1 : 1);
  /** How much room there is between a place and a leaf, less than none if somebody from side `from` would have had to go through it; and the way that leads off it. */
  function gap(L, x, z, from) {
    const dx = x - L.ax, dz = z - L.az, s = dx * L.ux + dz * L.uz, n = dx * L.uz - dz * L.ux; if (n * from < 0 && s > 0 && s < L.w) { out.d = -Math.abs(n) - LEAF; out.nx = L.uz * from; out.nz = -L.ux * from; out.s = s; return out; }
    const q = clamp(s, 0, L.w), ex = dx - L.ux * q, ez = dz - L.uz * q, d = Math.hypot(ex, ez); out.d = d - LEAF; out.nx = d > 1e-6 ? ex / d : L.uz * from; out.nz = d > 1e-6 ? ez / d : -L.ux * from; out.s = q; return out;
  }

  /** Both leaves of a door with two of them. */
  const pair = L => (L.both ??= all(L.h).filter(q => q === L || (q.g.pair && q.g.pair === L.g.pair && Math.abs(q.y0 - L.y0) < 0.1)));
  /** Open or shut, by hand or because she comes with so many metres a second. It opens away from her, unless it stands open the other way already. */
  function swing(h, g, open, fast = 0) {
    const L0 = leaf(h, g), both = pair(L0); open ??= !both.some(q => Math.abs(q.p.aim) > 0.3);
    for (const L of both) { const { p } = L, n = (her.x - L.ax) * L.ez - (her.z - L.az) * L.ex, away = (n < 0 ? 1 : -1) * p.axis[1], way = Math.abs(p.now) > 0.5 ? Math.sign(p.now) : away; p.aim = open ? ajar(p, way) : 0; p.loose = false; p.haste = clamp(0.8 + fast * 0.13, 0.8, 1.8); }
    if (open && g.bell) say('chime', { p: g.b }); say(open ? 'open' : 'hinge', { p: g.b }); return open;
  }

  return {
    swing,
    /** The leaves she could touch before long, at her height: `tall`, within `reach` metres. */
    gather(y, tall, reach) { near.length = 0; for (const h of homes.homes) if (h.stage === 3 && h.far <= reach) for (const L of all(h)) if (L.y0 < y + tall - 0.05 && L.y1 > y + 0.05 && Math.abs(her.x - L.ax) < reach + L.w && Math.abs(her.z - L.az) < reach + L.w) near.push(lie(L)); return near.length; },
    /** The closest leaf to a place, for somebody who comes from where she is: { d, nx, nz }, or null if there is none around. */
    wall(x, z) { let best = null; for (const L of near) { const q = gap(L, x, z, side(L, her.x, her.z)); if (!best || q.d < best.d) best = { d: q.d, nx: q.nx, nz: q.nz }; } return best; },
    /** Only how far it is. */
    room(x, z) { let d = 99; for (const L of near) d = Math.min(d, gap(L, x, z, side(L, her.x, her.z)).d); return d; },

    /** Shut doors open for her: `v` is how she moves, `to` how she would like to, in metres a second. */
    greet(y, v, to) {
      for (const L of near) {
        const { p } = L; if (Math.abs(p.now) > 0.5 || y < L.y0 - 0.5 || y > L.y1 - 0.7) continue; const dx = her.x - L.ax, dz = her.z - L.az, n = dx * L.ez - dz * L.ex, s = dx * L.ex + dz * L.ez, on = n < 0 ? -1 : 1, away = -on * p.axis[1]; if (side(L, her.x, her.z) !== on || (Math.abs(p.aim) > 0.9 && Math.sign(p.aim) === away)) continue;      /* behind a leaf that stands ajar she pushes it open herself */
        for (const [x, z, secs] of [[v[0], v[1], LEAD], [to[0], to[1], 0.08]]) { const fast = Math.hypot(x, z), come = -(x * L.ez - z * L.ex) * on; if (come < 0.45 || come < fast * 0.4) continue; const t = Math.max(0, Math.abs(n) - her.need - LEAF) / come, at = s + (x * L.ex + z * L.ez) * t; if (t > secs || at < -0.1 || at > L.w + 0.1) continue; swing(L.h, L.g, true, fast); break; }
      }
    },
    /** She is about to take a small step: a leaf in her way that is not in its lock turns away from her. */
    give(dx, dz, dt) {
      const need = her.need + LEAF; for (const L of near) {
        const { p, w } = L; if (!p.now && !p.v && !p.aim) continue; const x = her.x + dx, z = her.z + dz, on = side(L, her.x, her.z); if (gap(L, x, z, on).d >= her.need) continue; const rx = x - L.ax, rz = z - L.az, r = Math.hypot(rx, rz); if (r < need + 0.03) continue;
        const has = Math.atan2(on * (rx * L.uz - rz * L.ux), rx * L.ux + rz * L.uz), wants = r * r - need * need <= w * w ? Math.asin(need / r) : Math.acos(clamp((r * r + w * w - need * need) / (2 * r * w), -1, 1)), by = Math.min(wants - has + 0.002, PUSH * dt); if (by <= 0) continue;
        const way = -on * p.axis[1], end = way > 0 ? (p.now < -0.01 && !(p.aim > 0) ? 0 : p.hi ?? OTHER) : p.now > 0.01 && !(p.aim < 0) ? 0 : p.lo ?? -OTHER, to = way > 0 ? Math.min(p.now + by, end) : Math.max(p.now - by, end); if ((to - p.now) * way <= 0) continue;
        const stood = p.aim === p.now || p.loose || ((dx || dz) && (to - p.aim) * way > 0), v = (to - p.now) / dt;      /* pushed on from where it stood, past where it was going, or back while it came towards her: there it stays */
        p.now = to; if (p.v * way < v * way) p.v = v; if (stood) { if (!p.loose && clock - (p.heard ?? -9) > 1.5) { p.heard = clock; say('hinge', { p: L.g.b }); } p.loose = true; p.aim = to; } if (!to) { p.loose = false; p.aim = p.v = 0; say('shut', { p: L.g.b }); } lie(L);
      }
    },
    /** Every leaf on its way moves on. `solid`: she stands where she is, and not on a chair or in a car. */
    run(dt, solid) {
      clock += dt;
      for (const h of homes.homes) if (h.stage === 3) for (const L of all(h)) {
        const { p } = L; if (p.now === p.aim && !p.v) continue; if (!solid || !near.includes(L)) { if (turn(p, dt)) say('shut', { p: L.g.b }); lie(L); continue; }
        for (let i = 0, n = Math.max(Math.ceil(dt / 0.017), Math.ceil((Math.abs(p.v) + 30 * dt) * dt * L.w / 0.04)); i < n; i++) {
          const was = p.now, on = side(L, her.x, her.z), had = gap(L, her.x, her.z, on).d, fell = creep(p, dt / n); lie(L); let q = gap(L, her.x, her.z, on);
          if (q.d < her.need && q.d < had - 1e-6) { const by = her.need - q.d, most = SHOVE / Math.max(0.25, q.s); her.shove(q.nx * by, q.nz * by); q = gap(L, her.x, her.z, on); if (q.d < Math.min(her.need - 0.009, had) - 1e-4) { p.now = was; p.v = 0; lie(L); break; } p.v = clamp(p.v, -most, most); }
          if (fell) say('shut', { p: L.g.b }); if (p.now === p.aim && !p.v) break;
        }
      }
    },
  };
}
