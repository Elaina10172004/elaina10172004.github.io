// A night of fireworks that goes off by itself: circles of light open on the square and over the roofs, lights rise from them and burst, a cat of sparks
// winks and turns into a hat, time runs backwards for a moment, a bird of fire flies round the tower, and gold rains down at the end. What is lit
// here is moved and painted by the graphics card (blaze.js); this is the score.
import { dice } from './kit.js';

const TAU = Math.PI * 2, GOLDEN = 2.399963, lerp = (a, b, t) => a + (b - a) * t, unit = t => Math.min(1, Math.max(0, t)), smooth = t => { t = unit(t); return t * t * (3 - 2 * t); }, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const hue = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.4), GOLD = [1, 0.74, 0.28], PALE = [1, 0.93, 0.74], EMBER = [1, 0.34, 0.10];
export { GOLD, PALE, EMBER };
/** Colours that belong together: how a shell looks at first, and what it fades into. */
export const PAIRS = [['#ffd36a', '#ff5f9e'], ['#7fd4ff', '#a06bff'], ['#ff7a55', '#ffd76a'], ['#ff86c8', '#ffe9a8'], ['#7df0b8', '#5fa0ff'], ['#b98cff', '#ff8fc0'], ['#ffe27a', '#8affd6'], ['#ff6a7f', '#b07cff']].map(p => p.map(hue));
/** Any colour of the rainbow, h from 0 to 1 and round again. */
const BOW = ['#ff5c93', '#ff8a4a', '#ffd84f', '#7df089', '#4fe0e0', '#5f9dff', '#b27bff'].map(hue), wheel = h => { h = (((h % 1) + 1) % 1) * BOW.length; const i = Math.floor(h); return mix3(BOW[i], BOW[(i + 1) % BOW.length], smooth(h - i)); };

/* ---- pictures in the sky, about as large as from −1 to 1: lines of [x, y], and which of the two colours each of them has ---- */
const round = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * TAU, i)), starry = (x, y, r, q = 0.42) => round(10, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, s = i % 2 ? r * q : r; return [x + Math.cos(a) * s, y + Math.sin(a) * s]; });
/** The same line without corners. */
const soft = (l, n = 5) => { const at = i => l[Math.min(l.length - 1, Math.max(0, i))], o = []; for (let i = 0; i < l.length - 1; i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } o.push(l.at(-1)); return o; }, both = f => [f(1), f(-1)];
const EYE = q => round(12, a => [q * 0.29 + Math.cos(a) * 0.10, 0.12 + Math.sin(a) * 0.14]), WINK = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.12 + 0.76 * i / 8); return [0.29 + Math.cos(a) * 0.15, 0.06 + Math.sin(a) * 0.10]; });
const FIGURES = {
  star: [[starry(0, 0, 1), 0], [starry(0, 0, 0.52), 1]],
  heart: [[round(40, a => [0.95 * Math.sin(a) ** 3, 0.80 * Math.cos(a) - 0.31 * Math.cos(2 * a) - 0.12 * Math.cos(3 * a) - 0.05 * Math.cos(4 * a) + 0.08]), 0], [round(30, a => [0.55 * Math.sin(a) ** 3, 0.46 * Math.cos(a) - 0.18 * Math.cos(2 * a) - 0.07 * Math.cos(3 * a) - 0.03 * Math.cos(4 * a) + 0.08]), 1]],
  hat: [[soft([[-0.44, -0.30], [-0.30, 0.10], [-0.16, 0.52], [0.02, 0.86], [0.22, 1.06], [0.46, 1.08], [0.58, 0.94], [0.52, 0.80], [0.38, 0.86], [0.30, 0.74], [0.32, 0.40], [0.40, 0.02], [0.46, -0.30]]), 0], [round(32, a => [Math.cos(a) * 1.18, Math.sin(a) * 0.24 - 0.44]), 0], [[[-0.42, -0.20], [0, -0.32], [0.45, -0.20]], 1], [starry(0.02, -0.05, 0.17), 1]],
  cat: [[[[-0.62, 0.30], [-0.72, 0.98], [-0.28, 0.66], [0.28, 0.66], [0.72, 0.98], [0.62, 0.30], [0.70, -0.06], [0.52, -0.46], [0.20, -0.66], [-0.20, -0.66], [-0.52, -0.46], [-0.70, -0.06], [-0.62, 0.30]], 0], [EYE(-1), 1], ...[-1, 1].flatMap(q => [[[[q * 0.40, -0.20], [q * 0.98, -0.12]], 0], [[[q * 0.40, -0.30], [q * 0.94, -0.38]], 0]]), [[[-0.18, -0.34], [-0.08, -0.40], [0, -0.28], [0.08, -0.40], [0.18, -0.34]], 1]],
  moth: [...both(q => [soft([[0, 0.26], [0.16, 0.62], [0.52, 0.98], [0.98, 0.96], [1.06, 0.56], [0.76, 0.16], [0.34, 0.02], [0.02, 0.04]].map(([x, y]) => [x * q, y])), 0]), ...both(q => [soft([[0.04, 0.02], [0.42, -0.06], [0.74, -0.32], [0.70, -0.68], [0.50, -0.80], [0.42, -1.06], [0.32, -0.76], [0.14, -0.46], [0.02, -0.16]].map(([x, y]) => [x * q, y])), 0]), [soft([[0, 0.34], [0.03, 0.10], [0, -0.42]]), 1], ...both(q => [soft([[0, 0.34], [0.08, 0.62], [0.24, 0.84], [0.32, 0.80]].map(([x, y]) => [x * q, y])), 1]), ...both(q => [round(14, a => [q * 0.66 + Math.cos(a) * 0.17, 0.60 + Math.sin(a) * 0.17]), 1]), ...both(q => [round(10, a => [q * 0.46 + Math.cos(a) * 0.10, -0.42 + Math.sin(a) * 0.12]), 1])],
};
const length = l => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
/** `n` points on the lines of a picture, evenly spread: [x, y, colour]. */
function points(lines, n) {
  const all = lines.map(([l]) => length(l)), sum = all.reduce((a, b) => a + b), o = []; let i = 0, gone = 0; for (let k = 0; k < n; k++) { const s = (k + 0.5) / n * sum; while (i < all.length - 1 && s > gone + all[i]) gone += all[i++]; const [l, c] = lines[i]; let r = s - gone, j = 1, d; while (j < l.length - 1 && r > (d = Math.hypot(l[j][0] - l[j - 1][0], l[j][1] - l[j - 1][1]))) { r -= d; j++; } const t = r / (Math.hypot(l[j][0] - l[j - 1][0], l[j][1] - l[j - 1][1]) || 1); o.push([lerp(l[j - 1][0], l[j][0], t), lerp(l[j - 1][1], l[j][1], t), c]); } return o;
}
/** A smooth way through some places: `at(s)` metres along it, `long` how long it is. */
function curve(P) {
  const q = [], n = 26, end = (a, b) => a.map((v, i) => 2 * v - b[i]), L = [end(P[0], P[1]), ...P, end(P.at(-1), P.at(-2))]; for (let i = 1; i < L.length - 2; i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [L[i - 1], L[i], L[i + 1], L[i + 2]]; q.push([0, 1, 2].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } q.push(P.at(-1));
  const s = [0]; for (let i = 1; i < q.length; i++) s.push(s[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2])); const long = s.at(-1);
  return { long, at(v) { if (v <= 0) { const d = norm([0, 1, 2].map(e => q[1][e] - q[0][e])); return q[0].map((x, e) => x + d[e] * v); } if (v >= long) { const d = norm([0, 1, 2].map(e => q.at(-1)[e] - q.at(-2)[e])); return q.at(-1).map((x, e) => x + d[e] * (v - long)); } let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= v) a = m; else b = m; } return mix3(q[a], q[b], (v - s[a]) / (s[b] - s[a] || 1)); } };
}

/** Where circles open over the roofs and the park: the place, how large, and a tone for each. */
export const ROOFS = [{ p: [-31.2, 18.6, -23.9], r: 7.6 }, { p: [16.6, 25.6, -20.7], r: 9.4 }, { p: [26.8, 15.2, 23.4], r: 6.6 }, { p: [-26, 7.2, 27.5], r: 7.4 }, { p: [26.6, 16.0, 35.6], r: 4.6 }, { p: [-29.2, 20.4, -36.4], r: 4.8 }];
const SQUARE = [0, 0.10, 0];

/**
 * `stage`: where the audience is, brought up to date with every picture: `eye`; `place(u, v, d)`: a spot in the sky as they see it, u from left (−1) to right (1), v from the roofs (0) to the upper edge of the picture (1), d metres behind the island; `right` and `ahead`: level directions; `big`: how large a shell has to be; `foot`: somebody stands on the island.
 * `say(what, p, more)`: something is to be heard.
 */
export function createShow(blaze, say) {
  const roll = dice(90121), any = (a, b) => a + (b - a) * roll(), few = blaze.few, much = few ? 0.58 : 1, pick = l => l[Math.floor(roll() * l.length) % l.length], O = {};
  let now = 0, S = null, score = [], circles = [], rockets = [], flock = [], lights = [], bird = null, gain = 1, over = false, began = -1, note = 0, eyes = null;

  /** Level and upright directions of a picture in the sky at `p` that faces the audience. */
  const facing = p => { const f = norm(p.map((v, i) => v - S.eye[i])), r = norm(cross(f, [0, 1, 0])); return [r, cross(r, f)]; };
  const spark = (p, v, t, long, o) => blaze.light(p[0], p[1], p[2], t, v[0], v[1], v[2], long, o);
  /** Light that a shell throws on everything, and the glow in its middle. */
  const shine = (p, c, k = 1, slow = 1.9, at = now) => lights.push({ p, c, k, slow, at });
  /** n sparks in all directions, which come to rest R metres from p. */
  function ball(p, n, R, o, { rough = 0.05, long = 2.7, late = 0, flat = 1, rays = 0, colour = null } = {}) {
    n = Math.max(6, Math.round(n * much)); const turn = roll() * TAU, k = o.drag ?? 2.1, q = Object.assign(O, { drag: 2.1, fall: 1.5, trail: 0.2, r: 0.15, cool: o.hot, sparkle: 0.5, glow: 0.6, swirl: 0, back: 0, rays: 0 }, o); for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - h * h), a = turn + i * GOLDEN, v = R * k * (1 + any(-rough, rough)); if (colour) colour(q, a / TAU, h); q.rays = roll() < 0.35 ? rays : 0; blaze.light(p[0], p[1], p[2], now + late, Math.cos(a) * s * v, h * v * flat, Math.sin(a) * s * v, long * any(0.72, 1), q); }
  }
  /** Where a spark is t seconds after it has left with the speed v. */
  const after = (p, v, k, fall, t) => { const g = (1 - Math.exp(-k * t)) / k; return [p[0] + v[0] * g, p[1] + v[1] * g - fall * (t - g) / k, p[2] + v[2] * g]; };
  const crackle = (p, R, from, n = 150) => { for (let i = 0; i < n * much; i++) { const h = any(-1, 1), a = roll() * TAU, s = Math.sqrt(1 - h * h), q = R * any(0.72, 1.04), t = from + roll() * 0.9; spark([p[0] + Math.cos(a) * s * q, p[1] + h * q - 0.6 * t * t, p[2] + Math.sin(a) * s * q], [0, 0, 0], now + t, any(0.07, 0.15), { hot: PALE, r: 0.20, trail: 0, fall: 0, sparkle: 0, glow: 1, rays: 0.8 }); } score.push({ t: now + from, f: () => say('crackle', p) }); };

  /* ---- the shells: p where, R how many metres, a and b the colours ---- */
  const SHELLS = {
    peony(p, R, a, b) { ball(p, 380, R, { hot: a, cool: b, r: 0.17, trail: 0.30 }, { rays: 0.5 }); ball(p, 170, R * 0.58, { hot: b, cool: a, r: 0.15, trail: 0.18 }, { long: 2.3 }); if (roll() < 0.4) crackle(p, R, 1.2); },
    aster(p, R, a, b) { ball(p, 400, R, { hot: a, cool: b, r: 0.13, trail: 0.80, drag: 1.7, fall: 2 }, { long: 3.2, rough: 0.03, rays: 0.4 }); ball(p, 90, R * 0.40, { hot: PALE, cool: b, r: 0.14, trail: 0.2 }, { long: 2.0 }); },
    /* a ball of every colour */
    rainbow(p, R) { const o = roll(), tint = (q, a, h) => { q.hot = wheel(o + a + h * 0.18); q.cool = wheel(o + a + 0.22 + h * 0.18); }; ball(p, 560, R, { hot: PALE, r: 0.17, trail: 0.50, drag: 1.8 }, { long: 3.8, rays: 0.6, colour: tint }); ball(p, 150, R * 0.55, { hot: PALE, cool: GOLD, r: 0.14, trail: 0.2 }, { long: 2.4 }); },
    saturn(p, R, a, b) { ball(p, 200, R * 0.62, { hot: a, cool: b, r: 0.17, trail: 0.2 }, { rays: 0.5 }); const x = norm([any(-1, 1), any(-0.5, 0.5), any(-1, 1)]), y = norm(cross(x, [any(-0.4, 0.4), 1, any(-0.4, 0.4)])), n = 130 * much; for (let i = 0; i < n; i++) { const e = i / n * TAU, c = Math.cos(e) * R * 1.16 * 2.1, s = Math.sin(e) * R * 1.16 * 2.1; spark(p, [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s], now, any(2.2, 2.9), { hot: b, cool: PALE, r: 0.18, trail: 0.13, fall: 1.2, sparkle: 0.7, rays: i % 3 ? 0 : 0.6 }); } },
    /* gold that hangs down to the roofs; along the way of every spark smaller ones are lit and glimmer on */
    willow(p, R, a = GOLD, b = EMBER) {
      const n = Math.round(210 * much), k = 1.3, fall = 5.4, steps = few ? 7 : 13; for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - h * h), e = i * GOLDEN, q = R * k * (i % 3 ? any(0.82, 1.05) : any(0.35, 0.8)), v = [Math.cos(e) * s * q, h * q * 0.92 + 3.6, Math.sin(e) * s * q], long = any(4.3, 5.6); spark(p, v, now, long, { hot: PALE, cool: a, r: 0.17, trail: 1.6, drag: k, fall, sparkle: 0.10, glow: 0.55 });
        for (let j = 1; j <= steps; j++) { const t = (j + any(-0.4, 0.4)) / steps * 3.9, w = after(p, v, k, fall, t), g = 0.14 * Math.exp(-k * t); spark([w[0] + any(-0.25, 0.25), w[1] + any(-0.25, 0.25), w[2] + any(-0.25, 0.25)], [v[0] * g, v[1] * g - 0.8, v[2] * g], now + t, any(1.0, 2.3), { hot: a, cool: b, r: any(0.09, 0.17), trail: 0.12, drag: 1.2, fall: 1.4, sparkle: 0.9, glow: 0.5, rays: roll() < 0.14 ? 0.9 : 0 }); } }
    },
    palm(p, R, a, b) { const n = 11, turn = roll() * TAU; for (let i = 0; i < n; i++) { const e = turn + i / n * TAU + any(-0.1, 0.1), h = 0.62 + any(-0.14, 0.14); for (let j = 0; j < 20 * (few ? 0.6 : 1); j++) { const q = R * 1.65 * (0.36 + j * 0.036), d = e + any(-0.05, 0.05); spark(p, [Math.cos(d) * q, h * q + any(-0.6, 0.6), Math.sin(d) * q], now, any(2.6, 3.7), { hot: j > 14 ? PALE : a, cool: b, r: 0.17, trail: 0.42, drag: 1.65, fall: 4.0, sparkle: 0.5, glow: 0.6 }); } } },
    /* a disc that turns: arms of stars, from gold in the middle to violet outside */
    galaxy(p, R, a, b) { const [x, y] = facing(p), n = Math.round(90 * much), way = roll() < 0.5 ? -1 : 1; for (let m = 0; m < 5; m++) for (let j = 0; j < n; j++) { const u = (j + roll()) / n, e = way * (m * TAU / 5 + u * 0.8) + any(-0.13, 0.13) * (1 - u * 0.4), q = R * 1.9 * (0.10 + 1.06 * u), c = Math.cos(e) * q, s = Math.sin(e) * q, w = any(-1.4, 1.4) * (1 - u), hot = u < 0.3 ? mix3(PALE, a, u / 0.3) : mix3(a, b, (u - 0.3) / 0.7); spark(p, [x[0] * c + y[0] * s + w, x[1] * c + y[1] * s + w, x[2] * c + y[2] * s - w], now, any(2.8, 4.0), { hot, cool: mix3(hot, b, 0.6), r: any(0.10, 0.19), trail: 0.42, drag: 1.9, fall: 0.35, swirl: way * lerp(3.4, 2.0, u), sparkle: 0.7, glow: 0.7, rays: roll() < 0.16 ? 0.9 : 0 }); } ball(p, 70, R * 0.22, { hot: PALE, cool: GOLD, r: 0.18, trail: 0.05 }, { long: 2.6, rays: 0.8 }); },
    /* few large ones fly out, and each of them bursts again */
    split(p, R, a, b) { const n = few ? 14 : 24, k = 1.9, T = 0.86; for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - h * h), e = i * GOLDEN, q = R * 0.98 * k, v = [Math.cos(e) * s * q, h * q, Math.sin(e) * s * q], w = after(p, v, k, 1.5, T); spark(p, v, now, T * 1.12, { hot: PALE, cool: a, r: 0.24, trail: 0.34, drag: k, sparkle: 0, glow: 0.8 }); const c = i % 2 ? a : b; for (let j = 0; j < 16; j++) { const h2 = 1 - 2 * (j + 0.5) / 16, s2 = Math.sqrt(1 - h2 * h2), e2 = j * GOLDEN + i, q2 = R * 0.34 * 2.8; spark(w, [Math.cos(e2) * s2 * q2, h2 * q2, Math.sin(e2) * s2 * q2], now + T, any(1.1, 1.7), { hot: c, cool: i % 2 ? b : a, r: 0.14, trail: 0.16, drag: 2.8, sparkle: 0.8, rays: j % 4 ? 0 : 0.7 }); } } score.push({ t: now + T, f: () => { shine(p, b, 0.7); say('crackle', p); } }); },
    /* it opens, stands still in the air, and then time runs backwards: everything returns to where it came from, and bursts anew */
    again(p, R) { const o = roll(), D = 2.35, tint = (q, a, h) => { q.hot = wheel(o + a); q.cool = wheel(o + a + 0.45); }; ball(p, 380, R, { hot: PALE, r: 0.18, trail: 0.15, drag: 3.2, back: D, sparkle: 0.85, glow: 0.7 }, { long: D, rough: 0.12, rays: 0.8, colour: (q, a, h) => tint(q, a, h) }); score.push({ t: now + D - 0.62, f: () => say('draw', p) }, { t: now + D - 0.03, f: () => { ball(p, 40, R * 0.3, { hot: PALE, r: 0.2 }, { long: 0.8 }); shell('rainbow', p, R * 1.18); } }); },
    /* petals that sway as they fall */
    petals(p, R, a, b) { ball(p, 230, R, { hot: a, cool: b, r: 0.19, trail: 0.05, drag: 1.5, fall: 1.0, back: -1.3, sparkle: 0.35, glow: 0.5 }, { long: 5.6, rough: 0.34, rays: 0.3 }); ball(p, 60, R * 0.4, { hot: PALE, cool: a, r: 0.15 }, { long: 1.6 }); },
    /* a cloud of stars that flash up here and there */
    strobe(p, R, a) { const n = 260 * much; for (let i = 0; i < n; i++) { const h = any(-1, 1), e = roll() * TAU, s = Math.sqrt(1 - h * h), q = R * Math.cbrt(roll()); spark([p[0] + Math.cos(e) * s * q, p[1] + h * q * 0.8, p[2] + Math.sin(e) * s * q], [0, -0.4, 0], now + 0.05 + roll() * 1.9, any(0.10, 0.24), { hot: roll() < 0.6 ? [0.86, 0.94, 1] : a, r: any(0.16, 0.30), trail: 0, sparkle: 0, glow: 1, rays: 1 }); } },
  };
  /** One of them bursts. */
  function shell(kind, p, R, [a, b] = pick(PAIRS), loud = 1) {
    if (FIGURES[kind]) picture([kind], p, R, [a, b], 3.2); else SHELLS[kind](p, R, a, b); const c = kind === 'willow' ? GOLD : kind === 'rainbow' || kind === 'again' ? PALE : a; shine(p, c, (kind === 'strobe' ? 0.35 : 1) * Math.min(1.7, R / 19 / S.big)); if (kind !== 'strobe') say('boom', p, { big: Math.min(1.6, R / 19 / S.big) * loud, kind });
  }
  /** Pictures of sparks: the first one opens from its middle, and every next one is what the one before turns into. */
  function picture(names, p, R, [a, b], stay = 2.1, thick = 1) {
    const [x, y] = facing(p), n = Math.round((few ? 170 : 420)), k = 3.4, lists = names.map(m => points(FIGURES[m], n)), put = ([u, v]) => [0, 1, 2].map(e => p[e] + (x[e] * u + y[e] * v) * R);
    const step = (i, from) => {
      const l = lists[i], last = i === lists.length - 1, way = i % 2 ? 1.5 : -1.5, c = Math.cos(way), s = Math.sin(way), hold = last ? stay * 1.25 : stay; for (let j = 0; j < n; j++) { const [u, v, w] = l[j], [u0, v0] = from ? from[j] : [0, 0], du = (u + any(-0.012, 0.012) - u0) * R * k, dv = (v + any(-0.012, 0.012) - v0) * R * k, U = from ? du * c - dv * s : du, V = from ? du * s + dv * c : dv;      /* the swirl brings this back to (du, dv) */ spark(put([u0, v0]), [0, 1, 2].map(e => x[e] * U + y[e] * V), now, hold * any(1.02, 1.3), { hot: w ? b : a, cool: w ? b : a, r: 0.18 * thick, trail: 0.12, drag: k, fall: last ? 0.3 : 0, swirl: from ? way : 0, sparkle: 0.45, glow: 0.8, rays: j % 5 ? 0 : 0.8 }); }
      for (let j = 0; j < 80 * much; j++) { const [u, v] = l[Math.floor(roll() * n)]; spark(put([u, v]), [any(-0.6, 0.6), any(-1.4, 0), any(-0.6, 0.6)], now + any(0.4, hold), any(0.7, 1.5), { hot: PALE, cool: a, r: any(0.06, 0.11), trail: 0.05, drag: 0.6, fall: 0.8, sparkle: 1, glow: 0.4, rays: 0.6 }); }
      if (names[i] === 'cat') { const wink = (line, t, long) => { for (const [u, v] of points([[line, 1]], few ? 9 : 16)) spark(put([u, v]), [0, 0, 0], now + t, long, { hot: b, cool: b, r: 0.18 * thick, trail: 0, fall: 0, sparkle: 0.2, glow: 0.8, rays: 0.4 }); }; wink(EYE(1), 0.45, 0.95); wink(WINK, 1.28, 0.62); wink(EYE(1), 1.78, hold - 1.5); score.push({ t: now + 1.28, f: () => say('ting', p) }); }
      if (i) { say('turn', p); shine(p, b, 0.8); } if (!last) score.push({ t: now + hold, f: () => step(i + 1, l) });
    }; step(0, null);
  }

  /* ---- what rises ---- */
  /** A light goes up from one place to another, winding round its way, and does something there. */
  function send(from, to, then, { long = 1.35, c = pick(PAIRS), wind = 0.8, quiet = false } = {}) { const [x, y] = facing(from.map((v, i) => (v + to[i]) / 2)), lean = any(-0.16, 0.16) * Math.hypot(...to.map((v, i) => v - from[i])); rockets.push({ from, mid: from.map((v, i) => lerp(v, to[i], 0.45) + x[i] * lean + (i === 1 ? 3 : 0)), to, then, long, t: 0, c, wind, x, y, ph: roll() * TAU, left: 0, p: from }); if (!quiet) say('rise', from); }
  const path = (r, u) => { const e = 1 - (1 - u) ** 1.75, q = 1 - e, w = r.wind * smooth(u * 5) * (1 - 0.7 * u), a = r.ph + u * r.long * 9; return [0, 1, 2].map(i => q * q * r.from[i] + 2 * q * e * r.mid[i] + e * e * r.to[i] + (r.x[i] * Math.cos(a) + (i === 1 ? 0 : r.y[i]) * Math.sin(a)) * w); };
  function rise(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], was = r.t; r.t += dt; const u = r.t / r.long; if (u >= 1) { rockets.splice(i, 1); r.then(r.to); continue; } r.p = path(r, u); r.left += dt * (few ? 80 : 170);
      while (r.left > 1) { r.left--; const t = lerp(was, r.t, roll()), q = path(r, unit(t / r.long)), g = 1 - 0.55 * u; spark(q, [any(-0.5, 0.5), any(-1.8, 0.2), any(-0.5, 0.5)], now - (r.t - t), any(0.45, 1.15) * g, { hot: roll() < 0.4 ? PALE : r.c[0], cool: r.c[1], r: any(0.05, 0.13), trail: 0.06, drag: 1.2, fall: 1.4, sparkle: 0.8, glow: 0.5, rays: roll() < 0.10 ? 1 : 0 }); }
    }
  }
  /** A fountain on a roof. */
  function fountain(p, secs, high, [a, b]) { const n = 150 * secs * much; for (let i = 0; i < n; i++) { const e = roll() * TAU, w = 0.30 * Math.sqrt(roll()), v = Math.sqrt(2 * 9 * high) * any(0.82, 1.08); spark(p, [Math.cos(e) * w * v, v, Math.sin(e) * w * v], now + roll() * secs, any(0.9, 1.7), { hot: roll() < 0.35 ? PALE : a, cool: b, r: any(0.08, 0.14), trail: 0.12, drag: 0.35, fall: 9, sparkle: 0.7, glow: 0.45, rays: roll() < 0.08 ? 0.8 : 0 }); } }
  /** Small lights drift up from the streets. */
  function motes(n, secs, R = 40, c = [GOLD, [0.76, 0.56, 1]]) { for (let i = 0; i < n * much; i++) { const e = roll() * TAU, q = R * Math.sqrt(roll()), k = pick(c); spark([Math.cos(e) * q, any(0.2, 1.4), Math.sin(e) * q], [0, any(1.2, 4.2), 0], now + roll() * secs, any(2.4, 4.6), { hot: k, cool: mix3(k, [1, 0.6, 0.86], 0.5), r: any(0.06, 0.15), trail: 0.05, drag: 0.14, fall: -0.1, back: -any(0.3, 1.1), sparkle: 0.8, glow: 0.7, rays: roll() < 0.2 ? 0.8 : 0 }); } }
  /** Gold comes down over the whole island. */
  function rain(secs, R = 46) { const n = 2600 * much; for (let i = 0; i < n; i++) { const e = roll() * TAU, q = R * Math.sqrt(roll()), y = any(24, 60), v = any(5.0, 8.5); spark([Math.cos(e) * q, y, Math.sin(e) * q], [0, -v, 0], now + roll() * secs, (y - 0.4) / v * any(0.75, 1), { hot: roll() < 0.3 ? PALE : GOLD, cool: roll() < 0.3 ? [1, 0.5, 0.62] : [1, 0.52, 0.16], r: any(0.05, 0.11), trail: 0.12, drag: 0.01, fall: 0, back: -any(0.5, 1.3), sparkle: 1, glow: 0.5, rays: roll() < 0.18 ? 1 : 0 }); } }

  /* ---- circles ---- */
  /** `x` and `y`: its two directions; `draw`: seconds until it is drawn; `long`: until it goes out. */
  function circle({ at, x = [1, 0, 0], y = [0, 0, -1], r, draw = 1.2, long = 9, spin = 0.35, star = 8, big = false, ink = GOLD, tint = [0.74, 0.50, 1], power = 1, follow = null, bare = false, roof = null }) { const c = { at, X: x, Y: y, r, t: 0, draw, long, spin, turn: roll() * TAU, which: Math.floor(roll() * 60), star, big, ink, tint, strong: power, waved: 9, x: x.map(v => v * r), y: y.map(v => v * r), drawn: 0, gone: 0, wave: 0, power: 1, fast: 0, follow, bare, roof }; circles.push(c); return c; }
  /** Something goes out from it: it turns faster for a moment, and a ring runs to its edge. */
  const beat = c => { if (c) { c.waved = 0; c.fast = 1; } };
  function turning(dt) {
    for (let i = circles.length - 1; i >= 0; i--) {
      const c = circles[i], was = c.t; c.t += dt; c.fast *= Math.exp(-dt * 1.6); c.turn += c.spin * dt * (1 + 5 * c.fast); c.waved += dt; c.drawn = c.t / c.draw; c.gone = unit((c.t - c.long) / (c.bare ? 0.6 : 0.9)); c.wave = unit(c.waved / 0.8); c.power = c.strong * (0.85 + 0.55 * c.fast + 0.25 * Math.exp(-((c.t - c.draw) ** 2) * 9)); if (c.follow) c.at = c.follow(c); if (c.roof) { const e = S.eye, h = e[1] - c.roof[1], under = S.foot && Math.hypot(e[0] - c.roof[0], e[2] - c.roof[2]) < c.r * 1.7 && h > -5 && h < 3.5; c.up = lerp(c.up ?? 0, under ? h + 5.2 : 0, 1 - Math.exp(-dt * 2.2)); c.at = [c.roof[0], c.roof[1] + c.up, c.roof[2]]; }      // above whoever stands on that roof
      if (was < c.long && c.t >= c.long) for (let j = 0; j < (c.bare ? 34 : 120) * much; j++) { const e = roll() * TAU, q = c.r * (roll() < 0.6 ? any(0.80, 1) : any(0.2, 0.8)), u = Math.cos(e) * q, v = Math.sin(e) * q; spark([0, 1, 2].map(k => c.at[k] + c.X[k] * u + c.Y[k] * v), [any(-0.7, 0.7), any(0.2, 2.6), any(-0.7, 0.7)], now + roll() * 0.6, any(0.9, 2.2), { hot: roll() < 0.6 ? c.ink : c.tint, cool: c.tint, r: any(0.06, 0.14), trail: 0.05, drag: 0.6, fall: -0.4, sparkle: 0.9, glow: 0.6, rays: roll() < 0.2 ? 0.8 : 0 }); }
      if (c.gone >= 1) circles.splice(i, 1); else { c.x = c.X.map(v => v * c.r); c.y = c.Y.map(v => v * c.r); }
    }
  }

  /* ---- the bird of fire ---- */
  /** It flies along `way` in `long` seconds, L is how long its body is; `then(p)`: what becomes of it. All of it is drawn with lines of light: x is forwards, y upwards, z to its right. */
  function fly(way, long, L, then) { bird = { way, long, L, then, t: 0, phase: 0, left: 0, up: S.ahead.map(v => -v) }; say('cry', way.at(0)); }
  const FEATHERS = few ? 11 : 16, FLAME = u => (u < 0.35 ? mix3([1, 0.88, 0.56], [1, 0.62, 0.20], u / 0.35) : u < 0.70 ? mix3([1, 0.62, 0.20], [1, 0.28, 0.20], (u - 0.35) / 0.35) : mix3([1, 0.28, 0.20], [0.80, 0.26, 0.92], (u - 0.70) / 0.30)), SPINE = curve([[-0.40, -0.01, 0], [-0.12, -0.05, 0], [0.16, -0.02, 0], [0.36, 0.05, 0], [0.49, 0.18, 0], [0.60, 0.295, 0], [0.73, 0.315, 0]]), GIRTH = [0.020, 0.085, 0.118, 0.090, 0.050, 0.034, 0.040];
  function soar(dt) {
    const b = bird; if (!b) return; b.t += dt * (b.rate ?? 1); const u = b.t / b.long; if (u >= 1) { bird = null; b.then(b.way.at(b.way.long)); return; }
    const v = b.way.long / b.long, s = v * b.t, c = b.way.at(s), a = b.way.at(s - v * 0.10), z = b.way.at(s + v * 0.10), F = norm(z.map((q, i) => q - a[i])), pull = z.map((q, i) => (q + a[i] - 2 * c[i]) * 7), wish = [pull[0], 1 + pull[1] * 0.2, pull[2]], down = dot3(wish, F), lift = wish.map((q, i) => q - F[i] * down), firm = Math.hypot(...lift); if (firm > 0.02) b.up = b.up.map((q, i) => lerp(q, lift[i] / firm, (1 - Math.exp(-dt * 3.2)) * smooth(firm * 1.6)));      // it leans into the turn; as long as it climbs straight up it shows its back
    const R = norm(cross(F, b.up)), U = cross(R, F), on = smooth(b.t * 2) * smooth((1 - u) * 9), L = b.L * smooth(b.t * 1.3) * lerp(0.35, 1, on) + 0.01, climb = unit(0.55 + F[1] * 1.1), old = b.phase; b.up = U; b.phase += dt * lerp(3.2, 7.2, climb); const f = b.phase, amp = lerp(0.28, 0.72, climb), tips = [], thin = L / S.fat; b.p = c; if (Math.floor(old / TAU) !== Math.floor(f / TAU)) say('flap', c);
    const at3 = q => [0, 1, 2].map(i => c[i] + (F[i] * q[0] + U[i] * q[1] + R[i] * q[2]) * L), line = (l, r0, r1, tone, al = 1, glow = 0.35, core = 0.6) => { let was = l[0]; for (let i = 1; i < l.length; i++) { const h = (i - 0.5) / (l.length - 1); blaze.stroke(was, l[i], lerp(r0, r1, h) * thin, tone(h), al * on, glow, core * (1 - 0.6 * h)); was = l[i]; } return was; }, drop = (p, r, tone, rays = 0, al = 1) => blaze.loose(p[0], p[1], p[2], 0, 0, 0, r * thin, tone, al * on, 0.6, rays);
    /* wings: an arm that beats, its outer half a little later; from the arm feathers point backwards, from the hand they spread like fingers */
    for (const q of [-1, 1]) {
      const a1 = 0.18 + amp * Math.sin(f), a2 = a1 * 0.5 + 0.78 * amp * Math.sin(f - 0.95) + 0.05, fold = 0.16 + 0.30 * Math.max(0, -Math.cos(f)), sh = [0.17, 0.06, q * 0.07], e1 = norm([0.26, Math.sin(a1), q * Math.cos(a1)]), e2 = norm([-fold, Math.sin(a2), q * Math.cos(a2)]), el = sh.map((x, i) => x + e1[i] * 0.52), tip = el.map((x, i) => x + e2[i] * 0.48), arm = w => { const m = 1 - w; return [0, 1, 2].map(i => m * m * sh[i] + 2 * m * w * (el[i] * 1.5 - (sh[i] + tip[i]) * 0.25) + w * w * tip[i]); }, back = [-1, -0.10 * Math.cos(f - 0.6), 0], sag = -0.17 * Math.sin(f - 1.8) - 0.03;
      const plume = (w, l, n, r0, r1, from, to, al) => { const p = arm(w), e = norm(mix3(e1, e2, smooth(w * 1.25))), g = lerp(1.52, 0.20, w ** 1.2), d = [0, 1, 2].map(i => e[i] * Math.cos(g) + back[i] * Math.sin(g)); return line(Array.from({ length: n + 1 }, (_, i) => { const h = i / n; return at3([p[0] + d[0] * l * h - 0.12 * l * h * h, p[1] + d[1] * l * h + sag * l * h * h, p[2] + d[2] * l * h]); }), r0, r1, h => FLAME(lerp(from, to, h)), al, 0.30, 0.55); };
      for (let i = 1; i < FEATHERS; i += 2) { const w = 0.04 + 0.96 * i / (FEATHERS - 1); plume(w, 0.52 + 0.54 * Math.sin(Math.PI * (0.04 + 0.60 * w)), 2, 0.085, 0.050, 0.45, 0.90, 0.20); }
      for (let i = 0; i < FEATHERS; i++) { const w = 0.04 + 0.96 * i / (FEATHERS - 1), end = plume(w, 0.58 + 0.60 * Math.sin(Math.PI * (0.04 + 0.60 * w)), few ? 3 : 5, 0.030, 0.013, 0.20, 0.72 + 0.28 * w, 0.92); tips.push(end); drop(end, 0.024, i % 2 ? [1, 0.62, 0.90] : [1, 0.80, 0.50], i % 2 ? 0 : 0.5); }
      for (let i = 0; i < FEATHERS * 0.7; i++) plume(0.03 + 0.90 * i / (FEATHERS * 0.7 - 1), 0.30 + 0.12 * (i / FEATHERS), 2, 0.026, 0.016, 0.02, 0.40, 0.75);
      line(Array.from({ length: 9 }, (_, i) => at3(arm(i / 8))), 0.036, 0.018, h => mix3([1, 0.95, 0.76], [1, 0.72, 0.34], h), 1, 0.45, 0.9);
    }
    /* body, long neck, head, beak and crest */
    const nod = 0.025 * Math.sin(f - 0.6), rib = (h, e) => { const k = h * 6, i = Math.min(5, Math.floor(k)), r = lerp(GIRTH[i], GIRTH[i + 1], k - i), p = SPINE.at(h * SPINE.long); return [p[0], p[1] + nod * h * h * 2 + Math.cos(e) * r, Math.sin(e) * r]; }; for (let i = 0; i < 6; i++) line(Array.from({ length: 11 }, (_, j) => at3(rib(j / 10, i * TAU / 6 + 0.5))), 0.026, 0.017, h => FLAME(0.42 - 0.40 * h), 0.62, 0.30, 0.6);
    const hx = 0.735, hy = 0.318 + nod * 2; drop(at3([hx, hy, 0]), 0.050, [1, 0.90, 0.62]); line([[hx + 0.03, hy + 0.012, 0], [hx + 0.10, hy + 0.005, 0], [hx + 0.155, hy - 0.035, 0]].map(at3), 0.024, 0.008, () => [1, 0.66, 0.22], 1, 0.2, 0.7); for (const q of [-1, 1]) drop(at3([hx + 0.022, hy + 0.018, q * 0.030]), 0.013, [0.70, 0.96, 1]);
    for (let i = 0; i < 5; i++) { const e = 0.36 + i * 0.27, l = 0.40 - 0.035 * Math.abs(i - 1.5), end = line(Array.from({ length: 6 }, (_, j) => { const h = j / 5; return at3([hx - 0.01 - Math.cos(e) * l * h - 0.10 * h * h, hy + 0.03 + Math.sin(e) * l * h - 0.09 * h * h, (i - 2) * 0.035 * h + 0.022 * Math.sin(f * 0.9 + h * 4 + i)]); }), 0.015, 0.008, h => FLAME(0.1 + 0.8 * h), 1, 0.3, 0.5); drop(end, 0.020, [0.60, 0.86, 1], 0.4); }
    /* its train follows the way it has come: long plumes with barbs, and an eye at the end of each */
    const T = few ? 5 : 7, M = few ? 10 : 17; for (let i = 0; i < T; i++) {
      const g = (i - (T - 1) / 2) / ((T - 1) / 2), l = lerp(3.4, 2.2, Math.abs(g) ** 1.4), spot = h => { const d = (0.34 + h * l) * L, q = b.way.at(s - d), w = (0.03 + 0.62 * h * l / (h * l + 1.6)) * L, o = 0.12 * L * h * Math.sin(h * 6 - f * 0.8 + i * 1.7); return [0, 1, 2].map(e => q[e] + R[e] * g * w * 1.25 + U[e] * (o - 0.08 * h * h * L)); }, way = Array.from({ length: M + 1 }, (_, j) => spot(j / M)), tone = h => (h < 0.55 ? FLAME(0.15 + h) : mix3(FLAME(0.70), [0.46, 0.44, 1], (h - 0.55) / 0.45)), end = line(way, 0.024, 0.013, tone, 0.95, 0.32, 0.55); tips.push(end, way[M >> 1]);
      for (let j = Math.ceil(M * 0.30); j < M; j++) { const h = j / M, A = way[j], B = way[j + 1], d = norm(A.map((x, e) => x - B[e])), n = 0.17 * Math.sin(Math.PI * (0.12 + 0.80 * (h - 0.30) / 0.70)) * L; for (const q of [-1, 1]) blaze.stroke(A, [0, 1, 2].map(e => A[e] + (R[e] * q * 0.8 - d[e] * 0.75) * n), 0.012 * thin, tone(Math.min(1, h + 0.1)), 0.7 * on, 0.25, 0.3); }
      const d = norm(way[M].map((x, e) => x - way[M - 1][e])), O = [0, 1, 2].map(e => end[e] + d[e] * 0.10 * L), rim = Array.from({ length: 9 }, (_, j) => { const k = j / 8 * TAU; return [0, 1, 2].map(e => O[e] + (R[e] * Math.sin(k) * 0.085 - d[e] * Math.cos(k) * 0.115) * L); }); line(rim, 0.013, 0.013, () => [0.44, 0.84, 1], 1, 0.3, 0.4); blaze.stroke([0, 1, 2].map(e => O[e] - d[e] * 0.045 * L), [0, 1, 2].map(e => O[e] + d[e] * 0.050 * L), 0.050 * thin, [0.24, 0.42, 1], 0.95 * on, 0.5, 0.05); drop(O, 0.024, [1, 0.74, 0.30], 0);
    }
    /* embers fall from wing tips and train */
    b.left += dt * (few ? 130 : 460); while (b.left > 1) { b.left--; const p = pick(tips), k = roll(); spark([p[0] + any(-0.05, 0.05) * L, p[1] + any(-0.05, 0.05) * L, p[2] + any(-0.05, 0.05) * L], [F[0] * v * 0.3 + any(-1, 1), F[1] * v * 0.3 + any(-1.4, 0.5), F[2] * v * 0.3 + any(-1, 1)], now, any(0.8, 2.8), { hot: FLAME(k * 0.6), cool: k < 0.3 ? [0.62, 0.34, 1] : [1, 0.24, 0.22], r: any(0.05, 0.12), trail: 0.06, drag: 1.1, fall: 1.5, sparkle: 0.95, glow: 0.5, rays: roll() < 0.12 ? 1 : 0 }); }
    blaze.loose(c[0], c[1], c[2], 0, 0, 0, 0.50 * thin, [1, 0.46, 0.16], 0.26 * on, 1, 0);
  }

  /* ---- butterflies of light ---- */
  function swarm(p, n) { for (let i = 0; i < n * (few ? 0.5 : 1); i++) { const h = any(-0.5, 1), a = roll() * TAU, s = Math.sqrt(1 - h * h), v = any(9, 30) * (S.foot ? 0.6 : S.big); flock.push({ p: [...p], v: [Math.cos(a) * s * v, h * v, Math.sin(a) * s * v], t: -any(0, 0.7), long: any(6, 9), f: any(13, 21), ph: roll() * 9, size: any(0.62, 1.15) * (S.foot ? 1 : 1.9 * S.big), c: pick([[0.42, 0.74, 1], [0.78, 0.52, 1], [1, 0.56, 0.84], [1, 0.80, 0.38], [0.50, 1, 0.86]]), yaw: a, near: S.foot && i % 3 === 0 ? i : -1, small: 1, left: 0 }); } say('moths', p); }
  function flutter(dt) {
    for (let i = flock.length - 1; i >= 0; i--) {
      const m = flock[i]; m.t += dt; if (m.t < 0) continue; if (m.t > m.long) { flock.splice(i, 1); continue; } const k = 1 - Math.exp(-dt * 1.5), w = m.ph + m.t, wish = [Math.sin(w * 1.3) * 2.2 + Math.sin(w * 0.47 + 2) * 2.4, 0.7 + Math.sin(w * 2.1) * 1.5, Math.cos(w * 1.1) * 2.2 + Math.cos(w * 0.53) * 2.4];
      if (m.near >= 0 && m.t > 1.2) { const a = m.near * 2.4 + m.t * 0.7, to = [S.eye[0] + Math.cos(a) * 3.0, S.eye[1] + 0.35 + 0.6 * Math.sin(a * 1.7), S.eye[2] + Math.sin(a) * 3.0], d = to.map((q, e) => q - m.p[e]), l = Math.hypot(...d) || 1, g = Math.min(15, l * 1.3); m.small = lerp(0.20, 1, smooth((l - 5) / 26)); for (let e = 0; e < 3; e++) wish[e] = wish[e] * 0.4 + d[e] / l * g; }      // some of them come and dance round whoever stands there
      for (let e = 0; e < 3; e++) { m.v[e] += (wish[e] - m.v[e]) * k; m.p[e] += m.v[e] * dt; } const a = Math.atan2(-m.v[2], m.v[0]); m.yaw += (((a - m.yaw) % TAU + 3 * Math.PI) % TAU - Math.PI) * (1 - Math.exp(-dt * 3)); m.left += dt * 9 * much; if (m.left > 1) { m.left--; spark(m.p, [any(-0.2, 0.2), any(-0.7, 0), any(-0.2, 0.2)], now, any(0.6, 1.4), { hot: PALE, cool: m.c, r: any(0.03, 0.07) * m.size, trail: 0.04, drag: 0.8, fall: 0.5, sparkle: 1, glow: 0.5, rays: 0.6 }); }
    }
  }

  /* ---- the score ---- */
  const at = (t, f) => score.push({ t: now + t, f }), sky = (u, v, d = 8) => S.place(u, v, d), size = k => 19 * k * S.big;
  /** A light from circle i, which bursts at (u, v). */
  const shoot = (i, u, v, kind, k = 1, pair = pick(PAIRS), o = {}) => { const from = ROOFS[i % ROOFS.length].p, to = sky(u, v, o.d), long = o.long ?? 1.35; beat(open[i % ROOFS.length]); if (!o.bare) at(long - 0.42, () => gate(to, size(k) * 0.60, pair)); send(from, to, p => shell(kind, p, size(k), pair, o.loud), { c: pair, ...o }); };
  /** A small circle that opens in the sky just before something comes out of it. */
  const gate = (p, r, [a, b] = pick(PAIRS)) => { const [x, y] = facing(p); circle({ at: p, x, y, r, draw: 0.42, long: 0.86, spin: 1.8, star: pick([7, 8, 9]), ink: mix3(a, PALE, 0.4), tint: b, power: 1.0, bare: true }); };
  const open = []; let square = null, vault = null;
  function play() {
    open.length = 0; note = 0; const T = 31, bell = p => say('spell', p, { n: note++ });
    /* light is drawn on the square, then over one roof after the other */
    square = circle({ at: SQUARE, r: 16.5, draw: 1.9, long: T - 4.2, spin: 0.22, star: 12, big: true, power: 1.0 }); say('swell', SQUARE); motes(420, 5); at(3, () => motes(500, 22));
    ROOFS.forEach((q, i) => at(1.1 + i * 0.17, () => { const c = PAIRS[[5, 1, 0, 4, 3, 2][i]]; open[i] = circle({ at: q.p, roof: q.p, r: q.r, draw: 0.8, long: T - 6.2 + i * 0.12, spin: i % 2 ? 0.5 : -0.5, star: [8, 9, 7, 8, 7, 7][i], ink: mix3(c[0], PALE, 0.25), tint: c[1], power: 1.1 }); bell(q.p); }));
    /* one: five lights wind up into the sky, a great flower of every colour, and rings round it */
    at(2.5, () => { beat(square); at(1.1, () => gate(sky(0, 0.60, 6), size(1.0), PAIRS[0])); for (let i = 0; i < 5; i++) { beat(open[i]); send(ROOFS[i].p, sky(0, 0.60, 6), i ? () => {} : p => { shell('rainbow', p, size(1.55)); crackle(p, size(1.55), 1.5, 260); }, { long: 1.55, c: PAIRS[[5, 1, 0, 4, 3][i]], wind: 1.7, quiet: i > 1 }); } });
    at(3.7, () => { shoot(0, -0.62, 0.46, 'saturn', 0.80, PAIRS[1]); shoot(2, 0.62, 0.50, 'saturn', 0.80, PAIRS[3]); });
    at(4.9, () => shoot(5, -0.46, 0.80, 'aster', 1.0, PAIRS[5])); at(5.3, () => shoot(4, 0.48, 0.84, 'aster', 1.0, PAIRS[2])); at(5.9, () => shoot(3, -0.80, 0.22, 'palm', 0.95, PAIRS[0])); at(6.3, () => shoot(2, 0.82, 0.24, 'split', 0.95, PAIRS[4]));
    for (let t = 4.4; t < 24; t += any(0.5, 0.95)) if (t < 13.2 || t > 17) at(t, () => { const p = sky(any(-1.02, 1.02), any(0.02, 0.62), any(70, 150)); shell(pick(['peony', 'aster', 'peony', 'split', 'strobe']), p, size(any(0.42, 0.66)), undefined, 0.35); });
    /* two: a cat that winks, turns into a hat and then into a butterfly, and that into a swarm of them */
    at(7.0, () => { beat(square); send([0, 1, 0], sky(-0.54, 0.50, 0), p => { picture(['cat', 'hat', 'moth'], p, size(0.84), [[1, 0.78, 0.36], [0.55, 0.88, 1]], 2.3); shine(p, GOLD, 0.8); say('boom', p, { big: 0.5 }); at(6.6, () => { swarm(p, 46); shine(p, [0.7, 0.6, 1], 0.7); }); }, { long: 1.2, wind: 1.2 }); });
    at(8.4, () => shoot(1, 0.56, 0.58, 'galaxy', 1.05, [GOLD, [0.62, 0.36, 1]])); at(10.6, () => shoot(0, -0.84, 0.50, 'petals', 0.95, [[1, 0.62, 0.80], [1, 0.86, 0.92]])); at(11.7, () => shoot(2, 0.84, 0.30, 'strobe', 1.0, PAIRS[1])); at(12.6, () => shoot(4, 0.40, 0.90, 'split', 0.85, PAIRS[7]));
    /* three: circles rise over the square, and out of them the bird of fire */
    at(13.4, () => { beat(square); say('swell', SQUARE); for (const [h, r, s, d] of [[5.5, 10.5, -0.7, 0], [10.5, 6.6, 1.0, 0.35]]) circle({ at: [0, 0.2, 0], r, draw: 0.8, long: 4.6, spin: s, star: 8, ink: [1, 0.62, 0.26], tint: [1, 0.36, 0.40], power: 1.15, follow: c => [0, 0.2 + h * smooth((c.t - d) / 1.3), 0] }); fountain([0, 0.4, 0], 2.4, 13, [[1, 0.66, 0.24], [1, 0.26, 0.18]]); });
    at(14.9, () => { beat(square); const way = curve(S.round(S.foot ? sky(0.02, 0.62, 30) : sky(0, 0.52, 30))); shine([0, 8, 0], [1, 0.55, 0.2], 1.2); fly(way, 8.0, S.foot ? 5.2 : 10.2 * S.big, p => { shell('willow', p, size(1.75)); shell('rainbow', p, size(0.85), undefined, 0.4); beat(vault); }); });
    at(16.6, () => shoot(0, -0.78, 0.62, 'peony', 0.8, PAIRS[7])); at(18.0, () => shoot(2, 0.78, 0.60, 'galaxy', 0.85, [[0.56, 0.86, 1], [0.92, 0.42, 1]])); at(19.4, () => shoot(5, -0.70, 0.40, 'palm', 0.8, PAIRS[2]));
    /* a great circle stands in the sky: the bird goes into it */
    at(19.6, () => { const p = S.foot ? sky(0.02, 0.62, 34) : sky(0, 0.47, 64), [x, y] = facing(p); vault = circle({ at: p, x, y, r: size(S.foot ? 1.9 : 1.46), draw: 1.7, long: 8.4, spin: -0.16, star: 12, big: true, ink: [0.72, 0.62, 1], tint: [1, 0.70, 0.36], power: 0.85 }); say('swell', p); });
    /* four: time stands still, and runs backwards */
    at(23.2, () => { [[-0.60, 0.62], [0.58, 0.66]].forEach(([u, v], i) => { at(0.6, () => gate(sky(u, v, 6), size(0.62), PAIRS[i * 3 + 1])); send(ROOFS[i * 2].p, sky(u, v, 6), p => shell('again', p, size(0.98)), { long: 1.0, quiet: i > 0 }); }); });
    /* five: everything at once */
    const wild = ['peony', 'aster', 'saturn', 'split', 'peony', 'aster', 'palm', 'galaxy', 'peony', 'rainbow', 'aster', 'split', 'strobe', 'peony', 'saturn', 'aster', 'rainbow', 'peony']; [...wild, ...wild.slice(0, 9)].forEach((k, i) => at(25.6 + i * 0.145, () => shoot(i, any(-0.92, 0.92), any(0.18, 0.96), k, any(0.72, 1.05), undefined, { long: any(0.95, 1.25), quiet: i % 3 > 0, loud: 0.7, d: any(-4, 22), bare: i % 4 > 0 || few }))); at(25.9, () => ROOFS.forEach((q, i) => i < 4 && fountain(q.p, 3.4, 8, PAIRS[[5, 1, 0, 4][i]])));
    /* and last of all three willows of gold that hang down over the island */
    [[-0.56, 0.60, 1.35], [0.58, 0.64, 1.35], [0.0, 0.78, 1.9]].forEach(([u, v, k], i) => at(29.6 + i * 0.36, () => shoot(i, u, v, 'willow', k, [GOLD, EMBER], { long: 1.2, d: 10 }))); at(31.6, () => { rain(4.2); const p = sky(0, 0.7, 6); crackle(p, size(1.9), 0.9, 360); say('shimmer', p); }); at(33.4, () => say('shimmer', sky(0, 0.5, 6)));
    at(36.6, () => { over = true; });
  }

  return {
    /** Whether anything is left to be seen or to come. */ get on() { return began >= 0; }, /** Nothing new will be lit. */ get over() { return over; }, /** Seconds since it began. */ get age() { return began < 0 ? 0 : now - began; },
    /** `score`: another one than ours. It gets everything that can be lit, and `at(t, f)` for what is to come in t seconds. */
    start(stage, score = play) { if (began >= 0) return false; S = stage; began = now; over = false; gain = 1; eyes = null; score({ at, any, pick, ball, shell, send, gate, circle, beat, fly, picture, crackle, shine, facing, curve, size, spark, say, much }); return true; },
    /** One shell more, for whoever lights one. */ shell(kind, p, stage, k = 1, pair) { S = stage; shell(kind, p, size(k), pair); }, kinds: Object.keys(SHELLS), /** For tests. */ picture, swarm, fly, circle, curve, rain, get now() { return now; }, set stage(s) { S = s; }, size,
    /** `stage`: see above; `leave`: the audience is going. */
    step(dt, stage, leave = false) {
      S = stage; now += dt; blaze.begin(); if (began < 0 && !circles.length && !lights.length && !blaze.alive(now)) return; if (leave) { gain -= dt / 0.55; if (gain <= 0) { this.stop(); return; } }
      for (let i = score.length - 1; i >= 0; i--) if (score[i].t <= now) { const [e] = score.splice(i, 1); (e.t > now - 1 ? e.f : () => {})(); i = Math.min(i, score.length); } turning(dt); rise(dt); soar(dt); flutter(dt);
      for (const r of rockets) { const u = unit(r.t / r.long), q = path(r, Math.max(0, u - 0.05)); blaze.loose(...r.p, ...q.map((v, i) => v - r.p[i]), 0.26, PALE, 1, 1, 1.1); blaze.loose(...r.p, 0, 0, 0, 0.9, r.c[0], 0.45, 1, 0); }
      for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i], t = now - l.at; if (t > 3) { lights.splice(i, 1); continue; } if (t < 1.2) { const e = Math.exp(-t * 4) * unit(t * 30), g = l.k * S.big; blaze.loose(...l.p, 0, 0, 0, 4.6 * g * (0.6 + 0.4 * unit(t * 8)), l.c, 0.55 * e, 1, 0); if (t < 0.4) blaze.loose(...l.p, 0, 0, 0, 1.5 * g, PALE, Math.exp(-t * 9), 1, 1.4); } }
      if (over && !blaze.alive(now) && !circles.length && !score.length) this.stop();
    },
    stop() { began = -1; over = false; score = []; circles = []; rockets = []; flock = []; lights = []; bird = null; square = vault = null; open.length = 0; gain = 1; blaze.clear(); },
    /** What it throws onto everything: { c: colour, p: where from }, or null. */
    get flash() { let c = [0, 0, 0], p = [0, 0, 0], s = 0; const add = (q, d, k) => { if (k < 0.008) return; s += k; for (let i = 0; i < 3; i++) { c[i] += d[i] * k; p[i] += q[i] * k; } }; for (const l of lights) { const t = now - l.at; add(l.p, l.c, 1.7 * l.k * Math.exp(-t * l.slow) * unit(t * 14) * gain); } if (bird?.p) add(bird.p, [1, 0.5, 0.2], 0.34 * smooth(bird.t) * gain); return s > 0.01 ? { c: c.map(v => v / Math.max(1, s / 2.2)), p: p.map(v => v / s) } : null; },
    get circles() { return circles; }, /** Something is still to be seen. */ get busy() { return circles.length > 0 || rockets.length > 0 || lights.length > 0 || blaze.alive(now); }, get gain() { return Math.max(0, gain); }, get flock() { return flock; }, /** What shines just now: { p, c, k, at }. */ get lights() { return lights; }, get bird() { return bird; },
  };
}
