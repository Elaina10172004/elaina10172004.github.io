// What lives out of doors besides people and cars: pigeons that walk about, peck and fly up, two swings above the clouds, and the ice cream
// she may carry in her hand. The shapes are made beforehand by a worker, `createYard` moves them.
import { Kit, dice, tint } from './kit.js';
import { buildSpells } from './spells.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), near = d => ((d % TAU) + 3 * Math.PI) % TAU - Math.PI, both = f => { f(1); f(-1); };

/* ---- shapes: they look along +x, `dyed` parts take their colour from the instance ---- */
/** `neck`: 0 upright, 1 stretched forward, 2 down to the ground; `wing`: null while folded, else how far up they are, in radians. */
function pigeon(neck, wing) {
  const k = new Kit(0.15), fly = wing !== null, n = 12, dyed = hex => { k.use('plain', hex); k.warm = 255; }, own = (stuff, hex) => { k.use(stuff, hex); k.warm = 0; };
  const S = fly ? [[-0.135, 0.104, 0], [-0.085, 0.101, 0], [-0.035, 0.100, 0], [0.015, 0.103, 0], [0.060, 0.109, 0], [0.090, 0.117, 0], [0.112, 0.125, 0], [0.126, 0.130, 0]]
    : [[-0.125, 0.092, 0], [-0.075, 0.094, 0], [-0.030, 0.098, 0], [0.015, 0.104, 0], ...[[[0.050, 0.116, 0], [0.070, 0.138, 0], [0.078, 0.165, 0], [0.080, 0.182, 0]], [[0.052, 0.114, 0], [0.078, 0.132, 0], [0.096, 0.156, 0], [0.103, 0.172, 0]], [[0.050, 0.104, 0], [0.086, 0.094, 0], [0.114, 0.076, 0], [0.128, 0.060, 0]]][neck]];
  const [hx, hy] = fly ? [0.140, 0.133] : [[0.083, 0.190], [0.108, 0.180], [0.138, 0.047]][neck], [bx, by] = fly ? [0.034, -0.003] : neck === 2 ? [0.020, -0.026] : [0.032, -0.009];
  k.fine(() => {
    dyed('#ffffff'); k.pipe(S, t => 0.012 + 0.054 * Math.sin(Math.PI * Math.min(1, 0.02 + 1.12 * t)) ** 0.8 + 0.014 * t, n, { w: 0 }); own('enamel', '#6aa694'); k.pipe([S[5], S[6]], 0.0325, n, { w: 0 }); own('enamel', '#8f72bd'); k.pipe([S[4].map((v, i) => lerp(v, S[5][i], 0.6)), S[5]], 0.0385, n, { w: 0 }); dyed('#d9d4ec'); k.ball(hx, hy, 0, 0.0285, n, 8, 1, null);
    if (!fly) {
      dyed('#a8a2c2'); k.pipe([[-0.10, 0.092, 0], [-0.15, 0.080, 0], [-0.185, 0.074, 0]], t => 0.020 - 0.006 * t, 8, { w: 0 }); both(q => { dyed('#a8a2c2'); k.pipe([[0.035, 0.118, q * 0.048], [-0.02, 0.116, q * 0.058], [-0.08, 0.104, q * 0.046], [-0.145, 0.090, q * 0.018]], t => 0.022 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.74 * t)) + 0.003, 8, { w: 0 }); own('plain', '#4a4676'); for (const X of [-0.045, -0.085]) k.pipe([[X, 0.134, q * 0.050], [X - 0.012, 0.112, q * 0.0735], [X - 0.022, 0.092, q * 0.064]], 0.0055, 5, { w: 0 }); });
      own('plain', '#e58a6f'); both(q => { const s = neck === 1 ? q * 0.026 : 0; k.rod([0.0, 0.06, q * 0.020], [0.004 + s, 0.012, q * 0.022], 0.0055, 5, 0); for (const e of [-0.5, 0, 0.5]) k.rod([0.004 + s, 0.008, q * 0.022], [0.034 + s, 0.004, q * 0.022 + e * 0.034], 0.0038, 4, 0); });
    } else {
      const I = 6, J = 3, tip = wing * 0.72 - 0.14; both(q => { const at = (i, j) => { const t = i / I, r = 0.030 + 0.285 * t, a = Math.min(r, 0.135), b = Math.max(0, r - 0.135); return [0.050 + 0.030 * Math.sin(Math.PI * t ** 0.8) - 0.115 * t ** 3 - (lerp(0.135, 0.045, t ** 1.5) * j) / J, 0.116 + Math.sin(wing) * a + Math.sin(tip) * b, q * (0.016 + Math.cos(wing) * a + Math.cos(tip) * b)]; }; for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { if (j === 1 && i > 0 && i < 4) own('plain', '#5a5686'); else dyed(j === 2 || i === I - 1 ? '#a8a2c2' : '#ffffff'); const p = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]; k.two(() => k.face(...(q > 0 ? p : p.reverse()), 9)); } });
      const T = i => { const a = (i / 5 - 0.5) * 1.05; return [-0.115 - Math.cos(a) * 0.105, 0.102, Math.sin(a) * 0.105]; }; for (let i = 0; i < 5; i++) { dyed(i % 2 ? '#c4bfda' : '#a8a2c2'); k.two(() => k.corner([-0.112, 0.104, 0], T(i), T(i + 1))); }
    }
    both(q => { own('enamel', '#e8803c'); k.ball(hx + 0.010, hy + 0.006, q * 0.0225, 0.0075, 8, 5, 1, null); own('enamel', '#241a34'); k.ball(hx + 0.0115, hy + 0.0065, q * 0.0265, 0.0045, 6, 4, 1, null); }); own('plain', '#6a5a78'); k.rod([hx + 0.023, hy - 0.003, 0], [hx + 0.017 + bx, hy - 0.001 + by, 0], 0.0075, 7, 0, 0.002); own('plain', '#fff3ea'); k.ball(hx + 0.026, hy + 0.004, 0, 0.0085, 7, 5, 0.8, null);
  });
  return k.data();
}
/** Hangs from its origin and swings along x. */
export const ROPE = 1.97;
function swing() {
  const k = new Kit(0.1); k.fine(() => {
    both(q => { k.use('cloth', '#e6d3b0'); k.pipe([[0, 0.02, q * 0.21], [0, -ROPE * 0.5, q * 0.21], [0, -ROPE - 0.03, q * 0.21]], 0.011, 7, { w: 0.4 }); k.ball(0, -ROPE - 0.045, q * 0.21, 0.026, 9, 6, 0.9, null); k.use('metal', '#6a6490'); k.pipe(Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * TAU) * 0.075, Math.sin(i / 10 * TAU) * 0.075, q * 0.21]), 0.010, 6, { w: 0, closed: true }); k.use('plain', '#e8909a'); k.lathe(0, -ROPE + 0.62, q * 0.21, [[0.012, 0], [0.018, 0.01], [0.018, 0.10], [0.012, 0.11]], 9, { lines: null }); });
    k.use('wood', '#d8674a', 0, 1); k.slab(0, -ROPE, 0, 0.23, 0.034, 0.54, 0.012, '', 0.4); k.use('wood', '#fff2e2'); for (const x of [-0.07, 0.07]) k.box(x, -ROPE + 0.0345, 0, 0.012, 0.002, 0.50, 'b', 0);
  }, 0.7); return k.data();
}
/** An ice cream in her hand; the origin lies where the fingers hold it, she looks along +x. `left`: how much of it there is, from 3 down to 0. */
function treat(left) {
  const k = new Kit(0.2), n = 18, own = (stuff, hex) => { k.use(stuff, hex); k.warm = 0; }, dyed = hex => { k.use('plain', hex); k.warm = 255; }; k.fine(() => {
    /* the wafer with its crossed lines */
    const y0 = -0.082, h = 0.150, R = t => 0.004 + 0.036 * t; own('plain', '#dfa75f'); k.lathe(0, y0, 0, [[0.004, 0], [R(0.5), h * 0.5], [R(1), h]], n, { lines: null }); own('plain', '#e9b872'); k.lathe(0, y0 + h, 0, [[0.040, -0.004], [0.0455, 0.0], [0.0465, 0.012], [0.0455, 0.022], [0.040, 0.023], [0.036, 0.010]], n, { lines: null }); own('plain', '#b97c3e'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.pipe(Array.from({ length: 6 }, (_, j) => { const t = 0.16 + j / 5 * 0.82, a = i / 6 * TAU + s * t * 1.5; return [Math.cos(a) * (R(t) + 0.0004), y0 + h * t, Math.sin(a) * (R(t) + 0.0004)]; }), 0.0011, 4, { w: 0 });
    /* scoops, with a skirt where they were pressed on */
    const Y = y0 + h + 0.012, scoop = (y, r, hex, cut = 0) => { if (hex) dyed(hex); else own('plain', '#fff3dc');      // the upper one is vanilla
      const ring = (q, v, w) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, e = 1 + w * Math.sin(a * 7 + y * 90) + w * 0.6 * Math.sin(a * 11 + 1); return [Math.cos(a) * q * e, v + (cut && Math.cos(a - 2.6) > 0 ? -cut * Math.cos(a - 2.6) * Math.max(0, v - y) : 0), -Math.sin(a) * q * e]; }); k.loft([ring(r * 0.86, y - 0.002, 0.02), ring(r * 1.13, y + 0.001, 0.055), ring(r * 1.10, y + 0.010, 0.05), ring(r * 0.98, y + 0.015, 0.012), ring(r * 0.985, y + r * 0.55, 0.008), ring(r * 0.88, y + r * 0.95, 0.010), ring(r * 0.66, y + r * 1.30, 0.012), ring(r * 0.36, y + r * 1.52, 0.012), ring(0.002, y + r * 1.60, 0)]); };
    if (left > 0) scoop(Y, 0.0465, '#ffffff', left === 1 ? 0.55 : 0); if (left > 1) scoop(Y + 0.062, 0.0415, null, left === 2 ? 0.6 : 0); if (left > 2) { own('enamel', '#d8303f'); k.ball(0.004, Y + 0.136, 0, 0.0125, 12, 8, 0.96, null); own('wood', '#7a5a3a'); k.pipe([[0.004, Y + 0.146, 0], [0.010, Y + 0.164, 0.004], [0.022, Y + 0.176, 0.006]], 0.0013, 5, { w: 0 }); own('plain', '#e9b872'); k.pipe([[-0.012, Y + 0.080, 0.024], [-0.024, Y + 0.148, 0.050]], 0.0070, 9, { w: 0 }); own('plain', '#8a5236'); for (let i = 0; i < 4; i++) k.pipe([[-0.0145 - i * 0.0028, Y + 0.094 + i * 0.0158, 0.0295 + i * 0.0061], [-0.0156 - i * 0.0028, Y + 0.100 + i * 0.0158, 0.0318 + i * 0.0061]], 0.0074, 9, { w: 0 }); }
    if (!left) { dyed('#ffffff'); k.lathe(0, Y, 0, [[0.038, 0], [0.026, 0.006], [0.0, 0.004]], n, { lines: null }); }
    /* her hand comes from below on the right */
    const skin = '#f8dccb'; own('plain', skin); k.pipe([[-0.016, -0.090, 0.092], [-0.010, -0.052, 0.074], [-0.004, -0.016, 0.054], [0.002, 0.014, 0.040]], t => lerp(0.0215, 0.0265, Math.sin(t * 2.2)), 14, { w: 0 }); [0.030, 0.0125, -0.0045, -0.0205].forEach((y, i) => { const r = 0.0215 + 0.24 * (y + 0.02), f = [1, 1.04, 1, 0.88][i]; k.pipe([[0.010, y + 0.002, 0.046], [0.028 * f, y + 0.003, r + 0.022], [0.0375 * f, y + 0.002, r * 0.40], [0.0365 * f, y, -r * 0.42], [0.0245 * f, y - 0.001, -r - 0.004]], t => 0.0098 - 0.0024 * t - 0.0006 * i, 10, { w: 0 }); });
    k.pipe([[-0.012, -0.012, 0.054], [-0.030, 0.006, 0.036], [-0.036, 0.024, 0.014], [-0.032, 0.036, -0.004]], t => 0.0118 - 0.0030 * t, 10, { w: 0 }); own('plain', '#f6c4bb'); k.at(-0.0405, 0.032, 0.002, 0, () => k.ball(0, 0, 0, 0.0052, 8, 5, 1.2, null));
    own('cloth', '#fffaf4'); k.pipe([[-0.010, -0.072, 0.083], [-0.020, -0.092, 0.095], [-0.026, -0.104, 0.102]], t => 0.030 + 0.012 * t, 16, { w: 0 }); own('cloth', '#3a3466'); k.pipe([[-0.022, -0.098, 0.098], [-0.050, -0.160, 0.132], [-0.100, -0.250, 0.180], [-0.180, -0.380, 0.240]], t => 0.043 + 0.050 * t, 18, { w: 0 }); own('brass', '#e8b04a'); k.pipe([[-0.0225, -0.099, 0.0985], [-0.0255, -0.106, 0.1022]], 0.0455, 18, { w: 0 });
  }); return k.data();
}
export const buildYard = () => ({ b0: pigeon(0, null), b1: pigeon(1, null), b2: pigeon(2, null), b3: pigeon(0, 1.05), b4: pigeon(0, 0.22), b5: pigeon(0, -0.60), swing: swing(), i0: treat(0), i1: treat(1), i2: treat(2), i3: treat(3), ...buildSpells() });

/** Colours of the ice cream, one after the other. */
const FLAVOURS = ['#ffa9bb', '#a9dcb4', '#a9b7f5', '#c99a76', '#ffcf73', '#c8a2ec'], light = s => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);

/** `lives`: what the models know about where something lives, { what, at, a, … }. `out`: lists of 12 numbers for whoever draws, filled by `step`. */
export function createYard(lives = []) {
  const roll = dice(5150), out = { b0: [], b1: [], b2: [], b3: [], b4: [], b5: [], swing: [] }, flock = [], swings = []; let clock = 0, news = [];
  const add = list => { for (const l of list) if (l.what === 'pigeon') flock.push({ x: l.at[0], y: l.at[1], z: l.at[2], a: l.a, home: l.at, tint: light(l.c), wait: roll() * 3, mode: 0, beat: roll() * 9, fly: null, scare: null, lean: 0 }); else if (l.what === 'swing') swings.push({ at: l.at, a: l.a, now: 0.05, v: 0, load: 0, push: 0 }); };
  add(lives);

  /** Up and away: to one of the places where they like to be, not too close to whoever came. */
  function rise(b, who) {
    let best = null, least = 1e9; for (let i = 0; i < 9; i++) { const h = flock[Math.floor(roll() * flock.length)].home, x = h[0] + (roll() - 0.5) * 0.7, z = h[2] + (roll() - 0.5) * 0.7, away = Math.hypot(x - who.x, z - who.z), d = Math.hypot(x - b.x, z - b.z); if (away < 5 || d < 3) continue; const s = d + roll() * 14; if (s < least) { least = s; best = [x, h[1], z, d]; } }
    if (!best) { b.scare = 0.4; return; } const [x, y, z, d] = best; const up = who.far ? 2.1 : 1; b.fly = { t: 0, long: (0.8 + d / 6.2) * (up > 1 ? 1.5 : 1), from: [b.x, b.y, b.z], to: [x, y, z], high: Math.min(6, 1.3 + 0.17 * d) * (0.8 + 0.4 * roll()) * up, side: (roll() - 0.5) * 0.34 * up }; b.scare = null; news.push({ what: 'flutter', p: [b.x, b.y, b.z] });
  }
  function wing(b, dt) {
    const f = b.fly; f.t = Math.min(1, f.t + dt / f.long); const t = f.t, e = lerp(t, t * t * (3 - 2 * t), 0.6), s = Math.sin(Math.PI * t) * f.side, dx = f.to[0] - f.from[0], dz = f.to[2] - f.from[2], x = f.from[0] + dx * e - dz * s, z = f.from[2] + dz * e + dx * s, y = lerp(f.from[1], f.to[1], t) + f.high * Math.sin(Math.PI * t ** 0.74), vx = x - b.x, vy = y - b.y, vz = z - b.z, v = Math.hypot(vx, vz);
    if (v > 1e-4) { b.a += near(Math.atan2(-vz, vx) - b.a) * (1 - Math.exp(-dt * 12)); b.lean += (clamp(Math.atan2(vy, v), -0.35, 0.75) + (t > 0.86 ? 0.5 : 0) - b.lean) * (1 - Math.exp(-dt * 9)); } b.x = x; b.y = y; b.z = z; b.beat += dt * (t < 0.55 || t > 0.86 ? 34 : 24);
    if (t >= 1) { b.fly = null; b.lean = 0; b.mode = 0; b.wait = 0.5 + roll() * 1.5; b.here = f.to; } return [3, 4, 5, 4][Math.floor(b.beat) % 4];
  }
  function walk(b, dt) {
    b.wait -= dt; b.beat += dt; if (b.wait <= 0) { const q = roll(), h = b.here ?? b.home; if (q < 0.42) { b.mode = 2; b.wait = 0.7 + roll() * 1.8; } else if (q < 0.80) { b.mode = 1; const x = h[0] + (roll() - 0.5) * 0.9, z = h[2] + (roll() - 0.5) * 0.9; b.goal = [x, z]; b.wait = Math.min(4, Math.hypot(x - b.x, z - b.z) / 0.24 + 0.1); } else { b.mode = 0; b.wait = 0.5 + roll() * 2.2; b.look = b.a + (roll() - 0.5) * 2; } }
    if (b.mode === 1) { const dx = b.goal[0] - b.x, dz = b.goal[1] - b.z, d = Math.hypot(dx, dz); if (d < 0.02) { b.wait = 0; return 0; } b.a += near(Math.atan2(-dz, dx) - b.a) * (1 - Math.exp(-dt * 7)); const v = Math.min(d, 0.24 * dt); b.x += (dx / d) * v; b.z += (dz / d) * v; return Math.floor(b.beat * 7) % 2; }
    if (b.mode === 2) return Math.sin(b.beat * 15) > -0.1 ? 2 : 1; if (b.look !== undefined) b.a += near(b.look - b.a) * (1 - Math.exp(-dt * 4)); return 0;
  }

  return {
    out, add, swings, /** What has happened since the last time somebody asked. */ get news() { const n = news; news = []; return n; },
    /** `guest`: somebody on foot, { x, z, fast } or null; `man`: everybody else, twelve numbers each. */
    step(dt, guest, man) {
      clock += dt;
      for (const b of flock) {
        let pose; if (b.alarm > 0 && !b.fly && (b.alarm -= dt) <= 0) rise(b, { x: b.x, z: b.z, far: true }); if (b.fly) pose = wing(b, dt); else {
          let who = guest && Math.hypot(guest.x - b.x, guest.z - b.z) < (guest.fast ? 2.9 : 1.55) ? guest : null; if (!who) for (let i = 0; i < man.length; i += 12) if (Math.abs(man[i] - b.x) < 0.62 && Math.abs(man[i + 2] - b.z) < 0.62) { who = { x: man[i], z: man[i + 2] }; break; }
          if (who) { b.scare = (b.scare ?? roll() * 0.28) - dt; if (b.scare <= 0) rise(b, who); } else b.scare = null; pose = walk(b, dt);
        }
        out['b' + pose].push(b.x, b.y, b.z, 1, Math.cos(b.a), Math.sin(b.a), 0, b.lean, ...b.tint, 0);
      }
      swings.forEach((s, i) => { const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let q = 0; q < n; q++) { s.v += (-(9.81 / ROPE) * Math.sin(s.now) - (s.load ? 0.10 : 0.22) * s.v + s.push + (s.load ? 0 : 0.045 * Math.sin(clock * 2.1 + i * 2) * Math.sin(clock * 0.31 + i))) * h; s.now += s.v * h; } out.swing.push(...s.at, 1, Math.cos(s.a), Math.sin(s.a), 0, s.now, 1, 1, 1, 0); });
    },
    /** All of them take to the air, one after the other. */ startle() { for (const b of flock) b.alarm = 0.15 + roll() * 1.5; },
    /** What she carries: `n` its colour, `left` how much there is; `foot`: her eyes. Twelve numbers and the shape's name. */
    hand({ n, left, up = 1 }, { eye, yaw, pitch }, sway = 0) {
      const C = Math.cos(pitch), P = Math.sin(pitch), c = Math.cos(yaw), s = Math.sin(yaw), f = [c * C, P, -s * C], r = [s, 0, c], u = [-c * P, C, s * P], [a, b, d] = [0.40, 0.168 + 0.004 * Math.sin(sway), -0.150 - 0.26 * (1 - up) + 0.005 * Math.cos(sway * 2)];
      return { kind: 'i' + clamp(left, 0, 3), at: [...eye.map((v, i) => v + f[i] * a + r[i] * b + u[i] * d), 1, c, s, 0, pitch * 0.45, ...light(FLAVOURS[n % FLAVOURS.length]), 0] };
    },
  };
}
