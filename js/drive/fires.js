// The whole city keeps the feast, once somebody has put a match to the box on the roof at the junction (spells.js). They are the shells of the island (show.js), but five times as large,
// and they go up from everywhere. Seen from above they are small flowers of light among the streets; whoever drives has them before her, over the end of the street, on the walls and in
// the wet stones. The first trip has a score of its own: a fan of palms when the clock starts, a salute over the bridge, a cat at the end of the avenue of blossoms, a bird of fire that
// flies ahead of her for the last mile, and when she is home everything at once.
import { createShow, PAIRS, GOLD, PALE, EMBER } from './show.js';

const K = 5, RAD = Math.PI / 180, TAU = Math.PI * 2, unit = v => Math.min(1, Math.max(0, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = unit(t); return t * t * (3 - 2 * t); };      // a metre of the show is so many in the city
const KINDS = ['peony', 'aster', 'rainbow', 'saturn', 'palm', 'split', 'galaxy', 'aster', 'peony', 'rainbow', 'petals', 'split', 'strobe', 'saturn', 'galaxy', 'peony', 'willow', 'rainbow', 'aster'], WILD = ['peony', 'aster', 'saturn', 'split', 'peony', 'aster', 'palm', 'galaxy', 'rainbow'];

/** `blaze`: what paints the sparks; the island has the same one, so only one of the two can be on. */
export function createFires(blaze) {
  const stage = { eye: [0, 60, 0], right: [1, 0, 0], ahead: [0, 0, -1], big: 1, fat: 1.7, foot: false }, heard = [], big = new Float32Array(16); let on = false, look = null, kit = null, near = 0, far = 0, small = 0, treat = 0, lead = null, from = -1, news = [];
  const show = createShow(blaze, (what, p, more) => { if (heard.length < 40) heard.push({ what, p: p.map(v => v * K), ...more }); }), at3 = (x, y, z) => [x / K, y / K, z / K], { any, pick } = { any: (a, b) => a + (b - a) * Math.random(), pick: l => l[Math.floor(Math.random() * l.length)] };

  /* ---- over the streets ---- */
  /** A place over the end of the street as she will see it in `t` seconds: `d` metres before her, `up` degrees over it and `side` degrees beside it, to the right. */
  const place = (t, d, up, side) => { const [x, z, ux, uz] = look.front(t), c = Math.cos(side * RAD), s = Math.sin(side * RAD); return [x + (ux * c - uz * s) * d, d * Math.tan(up * RAD), z + (uz * c + ux * s) * d]; };
  /** One goes up there and bursts `wide` degrees large. */
  function over(kind, { d = any(340, 700), up = any(11, 21), side = any(-0.95, 0.95) * up, wide = any(8, 13.5), pair = pick(PAIRS), long = any(1.0, 1.35), quiet = false, loud = 1 } = {}) {
    const p = place(long, d, up, side), R = d * Math.tan(wide * RAD) / K; kit.send(at3(p[0] + any(-30, 30), 14, p[2] + any(-30, 30)), at3(...p), q => kit.shell(kind, q, R, pair, loud), { long, c: pair, wind: 0.8, quiet }); }
  /** Far away over the roofs, too small for a rocket to be seen. */
  function distant() { const d = any(900, 2200), p = at3(...place(0, d, any(4, 12), near > 1.5 ? pick([-1, 1]) * any(17, 34) : any(-34, 34))), R = d * Math.tan(any(2.6, 5.2) * RAD) / K, [a, b] = pick(PAIRS), r = 0.12 * d / 520; kit.ball(p, 120, R, { hot: a, cool: b, r, trail: any(0.1, 0.5) }, { long: any(1.8, 2.6) }); if (Math.random() < 0.5) kit.ball(p, 50, R * 0.5, { hot: b, cool: a, r, trail: 0.1 }, { long: 1.7 }); kit.shine(p, a, 0.35); heard.push({ what: 'boom', big: 0.35, p: p.map(v => v * K) }); }
  /** Several at once, spread like a fan over the end of the street. */
  function fan(kind, n, { wide = 9, open = 18, d = 460, up = 13, pairs = PAIRS, long = 1.2, bow = 5 } = {}) { for (let i = 0; i < n; i++) { const e = n > 1 ? i / (n - 1) * 2 - 1 : 0; over(kind, { d, up: up + bow * (1 - e * e), side: e * open, wide, pair: pairs[i % pairs.length], long: long + 0.10 * Math.abs(e), quiet: i > 0, loud: i ? 0.3 : 1 }); } }
  const later = (t, f) => kit.at(t, () => { if (look?.front) f(); });

  /* what the first trip has at certain places: metres along it, and what happens there */
  const CUES = [
    [1960, () => { over('galaxy', { d: 620, up: 15, side: -11, wide: 13, pair: [GOLD, [0.62, 0.36, 1]] }); later(0.7, () => over('galaxy', { d: 600, up: 17, side: 12, wide: 13, pair: [[0.56, 0.86, 1], [0.92, 0.42, 1]] })); later(2.4, () => over('rainbow', { d: 560, up: 17, side: 0, wide: 16 })); }],
    [2285, () => { fan('aster', 5, { d: 420, up: 13, open: 21, wide: 10 }); later(0.9, () => over('heart', { d: 430, up: 18, side: 0, wide: 13, pair: [[1, 0.42, 0.62], [1, 0.82, 0.62]] })); }],
    [2560, () => { over('willow', { d: 520, up: 20, side: 6, wide: 14, pair: [GOLD, EMBER] }); later(1.6, () => over('saturn', { d: 480, up: 15, side: -10, wide: 12 })); }],
    [3112, () => { const [x, z, ux, uz] = look.route(3130), p = at3(x + ux * 960, 214, z + uz * 960); kit.send(at3(p[0] * K, 14, p[2] * K), p, q => { kit.picture(['cat', 'hat', 'moth'], q, 150 / K, [[1, 0.78, 0.36], [0.55, 0.88, 1]], 2.5, 2.7); kit.shine(q, GOLD, 0.9); heard.push({ what: 'boom', big: 0.9, p: q.map(v => v * K) }); }, { long: 1.0, wind: 1.2, c: PAIRS[0] }); near = 5.2; treat = 16; later(7.9, () => { for (const s of [-1, 1]) over('petals', { d: 420, up: 16, side: s * 12, wide: 12, pair: [[1, 0.62, 0.80], [1, 0.86, 0.92]] }); }); }],
    [4300, () => fan('palm', 3, { d: 440, up: 15, open: 15, wide: 12, pairs: [PAIRS[0], PAIRS[2], PAIRS[0]] })],
    [4800, () => phoenix()],
  ];
  /** The bird of fire: it comes up behind the roofs, and flies before her over the last street until it is above the town. */
  function phoenix() {
    const p = (s, v, y) => { const [x, z, ux, uz] = look.route(Math.min(s, 6005)), m = Math.max(0, s - 6005); return at3(x + ux * m - uz * v, y, z + uz * m + ux * v); }, s = look.s, way = kit.curve([p(s + 90, -50, 6), p(s + 140, -36, 32), p(s + 230, 4, 62), p(s + 370, 18, 60), p(5400, -15, 70), p(5620, 16, 62), p(5830, -12, 72), p(5980, 8, 74), p(6090, 0, 92), p(6190, 6, 140), p(6230, 0, 205)]);
    lead = { way, s0: s + 90 }; near = 2.5; treat = 40; kit.shine(way.at(0), [1, 0.55, 0.2], 1.1); heard.push({ what: 'cry', p: way.at(0).map(v => v * K), near: true }); kit.fly(way, way.long * K / 52, 7.0, q => { lead = null; kit.shell('willow', q, 118 / K, [GOLD, EMBER]); kit.shell('rainbow', q, 62 / K, undefined, 0.4); }); }
  /** It keeps some way ahead of her, whatever she does. */
  function pace(dt) { const b = show.bird; if (!b || !lead) return; const v = b.way.long / b.long * K, gone = b.t / b.long * b.way.long * K, want = look.s - lead.s0 + lerp(110, 265, smooth(b.t / 5)); b.rate = lerp(b.rate ?? 1, Math.min(2.4, Math.max(0.35, ((look.v ?? 40) + (want - gone) * 0.8) / v)), 1 - Math.exp(-dt * 3)); }
  /** Home: circles over the square, everything at once, and last of all gold that hangs down and rains. */
  function finale() {
    near = far = 16; treat = 40; kit.circle({ at: at3(0, 0.10, 0), r: 16.5 / K, draw: 1.6, long: 17, spin: 0.22, star: 12, big: true }); heard.push({ what: 'swell', p: [0, 0, 0], near: true });
    { const p = at3(...place(0.5, 420, 15, 0)), [x, y] = kit.facing(p); const c = kit.circle({ at: p, x, y, r: 96 / K, draw: 1.5, long: 12, spin: -0.16, star: 12, big: true, ink: [0.72, 0.62, 1], tint: [1, 0.70, 0.36], power: 0.85 }); later(1.5, () => kit.beat(c)); later(9.6, () => kit.beat(c)); }
    fan('palm', 5, { d: 380, up: 14, open: 22, wide: 11 }); for (let i = 0; i < 46; i++) later(1.0 + i * 0.185, () => over(WILD[i % WILD.length], { d: any(330, 620), up: any(9, 24), side: any(-28, 28), wide: any(8, 13), long: any(0.85, 1.15), quiet: i % 3 > 0, loud: 0.6 })); later(3.2, () => over('cat', { d: 460, up: 17, side: -9, wide: 10, pair: [[1, 0.78, 0.36], [0.55, 0.88, 1]] })); later(6.0, () => over('hat', { d: 460, up: 17, side: 9, wide: 10, pair: [[1, 0.78, 0.36], [0.78, 0.52, 1]] }));
    [[-11, 15, 11], [11, 16, 11], [0, 18, 15]].forEach(([side, up, wide], i) => later(9.4 + i * 0.4, () => over('willow', { d: 430, up, side, wide, pair: [GOLD, EMBER], long: 1.1 }))); later(11.6, gold); }
  /** Gold rains down round her. */
  function gold() { const [x, z] = look.front(0.6), n = 1500 * kit.much; heard.push({ what: 'shimmer', p: [x, 10, z], near: true }); for (let i = 0; i < n; i++) { const e = Math.random() * TAU, q = 6 + 120 * Math.sqrt(Math.random()), y = any(30, 95), v = any(11, 17); kit.spark(at3(x + Math.cos(e) * q, y, z + Math.sin(e) * q), [0, -v / K, 0], show.now + Math.random() * 3.4, (y - 1) / v * any(0.8, 1), { hot: Math.random() < 0.3 ? PALE : GOLD, cool: Math.random() < 0.3 ? [1, 0.5, 0.62] : [1, 0.52, 0.16], r: any(0.012, 0.030), trail: 0.12, drag: 0.01, fall: 0, back: -any(0.1, 0.3), sparkle: 1, glow: 0.5, rays: Math.random() < 0.2 ? 1 : 0 }); } }

  function streets(dt) {
    for (const n of news) { if (n.what === 'go') { from = -1; near = 1.6; treat = 9; fan('palm', 5, { d: 380, up: 13, open: 22, wide: 11, pairs: [PAIRS[0], PAIRS[2], PAIRS[0], PAIRS[2], PAIRS[0]] }); later(0.75, () => over('rainbow', { d: 480, up: 19, side: 0, wide: 17 })); } if (n.what === 'goal') finale(); else if (n.what === 'star' && !(look.on && Math.abs(look.s - 3118) < 50)) fan(pick(['peony', 'aster', 'split']), 3, { d: any(380, 520), up: 14, open: 15, wide: 11 }); }
    if (look.on) { const s = look.s; for (const [m, f] of CUES) if (from < m && s >= m) { if (s < m + 120) f(); } from = from > s + 200 ? -1 : Math.max(from, s); } else from = -1; pace(dt);
    const wide = look.on && look.s > 1960 && look.s < 3110 ? 0.7 : 1; if ((near -= dt) < 0) { near = any(0.50, 1.05) * wide / lerp(0.6, 1, kit.much); over(pick(KINDS)); } if ((far -= dt) < 0) { far = any(0.20, 0.50) / lerp(0.5, 1, kit.much); distant(); } if ((treat -= dt) < 0) { treat = any(11, 19); over(pick(['cat', 'hat', 'moth', 'heart', 'star']), { d: 470, up: 17, side: any(-7, 7), wide: 11, pair: [[1, 0.78, 0.36], pick([[0.55, 0.88, 1], [1, 0.56, 0.84], [0.78, 0.52, 1]])] }); } }

  /* ---- from above ---- */
  /** Flowers of light all over the map, one after the other; now and then a larger one, or a star. `spot()`: a crossing that can be seen, and how many pixels a metre is there. */
  function roofs(dt) {
    if ((small -= dt) >= 0) return; small = any(0.07, 0.24); const q = look.spot?.(); if (!q) return; const large = (treat -= 1) < 0, px = (large ? any(44, 62) : any(17, 33)) * look.fine, R = px / q.metre / K, p = at3(q.x, 90 / q.metre * 0.14 + 60, q.z), [a, b] = pick(PAIRS), r = 1.7 * look.fine / q.metre / K / stage.fat; if (large) treat = Math.floor(any(9, 16));
    const kind = large ? pick(['two', 'star', 'heart', 'ring']) : pick(['one', 'one', 'two', 'ring', 'drop']); if (kind === 'star' || kind === 'heart') { figure(kind, p, R, r, a, b); return; }
    kit.ball(p, kind === 'ring' ? 40 : large ? 130 : 74, R, { hot: a, cool: b, r, trail: kind === 'drop' ? 0.7 : 0.22, fall: (kind === 'drop' ? 0.45 : 0.12) * R, glow: 0.7 }, { long: any(1.7, 2.6), rays: 0.6 }); if (kind === 'two' || kind === 'ring') kit.ball(p, large ? 60 : 30, R * 0.52, { hot: b, cool: a, r, trail: 0.12, fall: 0.1 * R }, { long: 1.5 }); if (kind === 'ring') { const n = 46; for (let i = 0; i < n; i++) { const e = i / n * TAU, v = R * 1.2 * 2.1; kit.spark(p, [Math.cos(e) * v, 0, Math.sin(e) * v], show.now, any(1.4, 1.9), { hot: PALE, cool: a, r, trail: 0.1, fall: 0.1 * R, sparkle: 0.6 }); } } kit.shine(p, a, R * 0.10); }
  function figure(kind, p, R, r, a, b) { const n = 90, [x, y] = kit.facing(p); for (let i = 0; i < n; i++) { const e = i / n * TAU; let u, v; if (kind === 'heart') { u = 0.95 * Math.sin(e) ** 3; v = 0.80 * Math.cos(e) - 0.31 * Math.cos(2 * e) - 0.12 * Math.cos(3 * e) - 0.05 * Math.cos(4 * e) + 0.08; } else { const w = (e / TAU * 10) % 2, q = lerp(1, 0.42, 1 - Math.abs(1 - w)), h = Math.PI / 2 + e; u = Math.cos(h) * q; v = Math.sin(h) * q; } kit.spark(p, [0, 1, 2].map(k => (x[k] * u + y[k] * v) * R * 3.2), show.now, any(1.9, 2.5), { hot: a, cool: b, r, trail: 0.08, drag: 3.2, fall: 0, sparkle: 0.5, glow: 0.7, rays: i % 6 ? 0 : 0.5 }); } kit.shine(p, a, R * 0.05); }

  return {
    get on() { return on; }, show,
    /** `w`: how somebody looks on. `eye`, `f` the line of sight; from above `spot()` and `fine`, pixels of the page for a point of the picture; from the car `front(t)`: where she will be in t seconds and which way that street leads, `route(s)`, `s`, `on`: the first trip, `v` her speed, `news` of the race. */
    step(dt, w) {
      look = w; stage.eye = w.eye.map(v => v / K); const l = Math.hypot(w.f[0], w.f[2]) || 1; stage.ahead = [w.f[0] / l, 0, w.f[2] / l]; stage.right = [-w.f[2] / l, 0, w.f[0] / l]; news = w.news ?? []; if (!on) { on = true; near = 0.4; far = small = 0; treat = 8; from = -1; lead = null; heard.length = 0; blaze.clear(); show.start(stage, k => { kit = k; }); }
      if (w.front) streets(dt); else roofs(dt); show.step(dt, stage); },
    stop() { if (!on) return; on = false; lead = null; heard.length = 0; show.stop(); },
    /** `wide`: the tangent of half the angle of the lens; `least`: pixels of the sheet for one of the page. `dry`: only so that the card gets to know the programs. */
    draw({ view, size, wide, axis, least = 1, dry = false }) { if (!on && !dry) return; for (let i = 0; i < 16; i++) big[i] = i < 12 ? view[i] * K : view[i]; blaze.draw({ view: big, size, lens: size[1] / 2 / wide * K * stage.fat, axis, now: show.now, least, gain: show.gain, circles: show.circles, dry }); },
    /** What they throw on the walls and streets round `x`, `z`: { c: colour, p: where from }, or null. */
    flash(x, z) { if (!on) return null; const c = [0, 0, 0], p = [0, 0, 0]; let s = 0; const add = (q, d, k) => { const g = k / (1 + (Math.hypot(q[0] * K - x, q[2] * K - z) / 430) ** 2); if (g < 0.006) return; s += g; for (let i = 0; i < 3; i++) { c[i] += d[i] * g; p[i] += q[i] * K * g; } }; for (const l of show.lights) { const t = show.now - l.at; if (t > 0) add(l.p, l.c, 1.7 * l.k * Math.exp(-t * l.slow) * unit(t * 14)); } if (show.bird?.p) add(show.bird.p, [1, 0.5, 0.2], 0.55 * smooth(show.bird.t)); if (s < 0.01) return null; const m = Math.max(1, s / 1.3); return { c: c.map(v => v / m), p: p.map(v => v / s) }; },
    /** What is to be heard since the last time: { what, p in metres of the city, big, near }. */ get heard() { return heard.splice(0); },
  };
}
