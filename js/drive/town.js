// The junction as a finished model: five houses with their shops, a park, the streets and everything that stands in them.
// Measures are in plan.js. x points east, z south, y up, in metres.
import { Kit, dice } from './kit.js';
import { rockets } from './spells.js';
import { Green, HABIT } from './green.js';
import { workshop, DARK, GOLD } from './parts.js';
import { houses, dormers, PLACES } from './houses.js';
import { streets } from './street.js';
import { park } from './park.js';
import { isle } from './isle.js';
import { HALF, CURB, WEST, EAST, turn } from './plan.js';
export * from './plan.js';

const TAU = Math.PI * 2;
/* Trees along the kerbs: place, kind, size. The four on the right-hand side of the picture stand where the painting has them. */
const TREES = [
  [15.5, 20.1, 'green', 1.09, 1], [15.5, 26.9, 'gold', 1.09, 1], [15.5, 32.7, 'green', 1.09, 1], [15.5, 38.7, 'deep', 0.87, 1], [23.6, 12.2, 'green', 1.03], [29.8, 12.2, 'gold', 0.89], [35.8, 12.2, 'green', 1.04],
  [-12.2, 23.4, 'gold', 1.0], [-12.2, 36.4, 'rust', 0.92], [-19.9, 15.5, 'gold', 1.13], [-27.5, 15.5, 'rust', 1.06], [-32.7, 15.5, 'gold', 1.0], [-38.7, 15.5, 'gold', 0.92],
  [-23.6, -12.2, 'green', 0.94], [-29.6, -12.2, 'lime', 1.0], [-35.8, -12.2, 'green', 0.9], [-15.5, -20.3, 'plum', 0.98], [-15.5, -27.1, 'green', 1.04], [-15.5, -32.1, 'lime', 1.05], [-15.5, -38.3, 'green', 1.0],
  [12.2, -23.4, 'gold', 0.9], [12.2, -29.4, 'gold', 1.02], [12.2, -35.6, 'rust', 0.92], [20.3, -15.5, 'gold', 0.92], [26.7, -15.5, 'rust', 0.95], [32.1, -15.5, 'green', 0.94], [38.3, -15.5, 'gold', 0.98],
];
const GROVE = [[-20.9, 24.2, 'green', 0.84, 'broad'], [-28.3, 24.4, 'gold', 0.86], [-33.6, 23.2, 'lime', 0.72, 'slim'], [-38.8, 24.6, 'gold', 0.80, 'slim'], [-28.0, 31.0, 'lime', 0.66], [-34.2, 32.0, 'plum', 0.80, 'broad'], [-31.6, 36.4, 'green', 0.92, 'plane'], [-28.4, 37.6, 'gold', 0.70, 'slim'], [-19.0, 28.0, 'deep', 0.70], [-18.9, 33.8, 'plum', 0.66]];
const YARDS = [[36.6, 20.1, 'green', 0.9], [36.0, 25.7, 'gold', 0.86], [37.0, 31.1, 'green', 0.92], [36.2, 36.7, 'lime', 0.96], [35.4, -37.4, 'green', 0.95], [22.0, -38.0, 'gold', 0.9], [-17.8, -36.0, 'green', 0.9]];
/** Every tree on this side of the houses: where it stands, how large it is, what colour. */
export const STEMS = [...TREES, ...GROVE, ...YARDS, [-36.4, 28.6, 'lime', 1], [-38.6, 38.6, 'deep', 0.95], [-37.2, 33.6, 'deep', 0.72]].map(([x, z, kind, s]) => ({ x, z, kind, s }));

/** What the shops put out on the pavement; the frame is the wall's, the way in is free. */
export function display(k, g, P, T, roll) {
  const pick = a => a[Math.floor(roll() * a.length)]; return (o, { x, w, dx, W, doors }) => {
    const L = x - w / 2, along = (n, f) => { for (let i = 0; i < n; i++) f(L + (i + 0.5) * w / n, i); }, what = o.goods;
    if (what === 'flower') { along(Math.round(w / 0.36), (X, i) => { P.bucket(X, 0, 0.66 + 0.06 * (i % 2), pick(['rose', 'sun', 'blue', 'white', 'red', 'mixed']), 1.35); }); k.fine(() => { k.use('wood', '#a8744c'); k.slab(x, 0.42, 0.26, w * 0.96, 0.05, 0.36, 0.015, 'b', 0.4); for (const q of [-1, 1]) k.slab(x + q * w * 0.42, 0, 0.26, 0.06, 0.42, 0.32, 0.01, 'b', 0); }, 0.6); along(Math.round(w / 0.4), (X, i) => (i % 3 === 2 ? P.pot(X, 0.47, 0.26, 0.13, 'bloom') : P.bucket(X, 0.47, 0.26, pick(['rose', 'sun', 'blue', 'white', 'red']), 1.05))); P.pot(dx - doors * 0.78, 0, 0.42, 0.24, 'tall'); P.pot(dx + doors * 0.74, 0, 0.32, 0.2, 'cone', '#f2e3d0'); P.easel(L + w * 0.12, 0, 1.35, 0.3); }
    else if (what === 'fruit') { for (let r = 0; r < 2; r++) along(Math.round(w / 0.62), (X, i) => { k.fine(() => { k.use('wood', '#a8744c'); k.box(X, 0, 0.34 + (1 - r) * 0.42, 0.54, 0.26 + r * 0.26, 0.34, 'nb', 0); }); P.crate(X, 0.26 + r * 0.26, 0.34 + (1 - r) * 0.42, 0.52, 0.36, ['#e0483f', '#f29a3a', '#f2cf4a', '#7fb04a', '#8a4a86', '#e87a4a', '#c9d860'][(i * 2 + r * 3) % 7]); }); P.crate(L + 0.2, 0, 1.25, 0.5, 0.36, '#e87a4a'); k.fine(() => { for (let i = 0; i < 4; i++) { k.use('plain', ['#e8893a', '#d9702e', '#f0a848', '#e8893a'][i]); const X = x + (i - 1.5) * 0.36, Z = 1.18 + 0.1 * (i % 2), R = 0.15 + 0.05 * roll(); k.loft(Array.from({ length: 7 }, (_, j) => { const a = (j / 6 - 0.5) * Math.PI, c = Math.max(0.05, Math.cos(a)) * R; return Array.from({ length: 16 }, (_, q) => { const t = q / 16 * TAU, e = c * (0.9 + 0.12 * Math.abs(Math.cos(t * 4))); return [X + Math.cos(t) * e, R * 0.72 + Math.sin(a) * R * 0.72, Z - Math.sin(t) * e]; }); }), { caps: 'az' }); k.use('bark', '#6f7a4a'); k.rod([X, R * 1.36, Z], [X + 0.03, R * 1.36 + 0.08, Z], 0.02, 5, 0); } }); P.easel(dx - doors * 0.9, 0, 1.0, -doors * 0.4); }
    else if (what === 'bread') { P.easel(L + 0.35, 0, 1.15, 0.25); P.table(x + 0.1, 0, 0.85, '#fff6ea'); for (const q of [-1, 1]) P.chair(x + 0.1 + q * 0.62, 0, 0.85, -q * Math.PI / 2, '#b8473f'); for (const q of [-1, 1]) P.pot(dx + q * 0.72, 0, 0.3, 0.2, 'cone', '#f2e3d0'); }
    else if (what === 'book') { k.at(0, 0, 0, 0, () => { const y = CURB; k.at(x - 0.1, -y, 0.85, 0, () => T.cart(0, 0, 0)); }); P.easel(dx - doors * 0.85, 0, 0.9, -doors * 0.35); P.pot(dx + doors * 0.6, 0, 0.3, 0.2, 'bush', '#6d8f8a'); P.cat(L + 0.35, 0.57, 0.08, 0.4, '#d9a05a', false); }
    else if (what === 'hat') { P.easel(L + 0.3, 0, 0.8, 0.3); P.pot(dx - doors * 0.72, 0, 0.3, 0.22, 'cone', '#5b4a9c'); P.pot(dx + doors * 0.74, 0, 0.3, 0.2, 'bloom', '#5b4a9c'); P.bench(x + 0.1, 0, 0.5, 0, 1.25); }
    else if (what === 'cup') { P.easel(dx - doors * 0.86, 0, 1.25, -doors * 0.4); P.pot(dx + doors * 0.62, 0, 0.3, 0.22, 'tall'); P.pot(L + 0.1, 0, 0.42, 0.24, 'tall'); }
    else if (what === 'potion') { for (const [X, r, c] of [[L + 0.35, 0.27, 'deep'], [L + 0.95, 0.23, 'plum']]) { k.fine(() => { k.use('wood', '#8a5a40', 0, 1); k.lathe(X, 0, 0.5, [[r * 0.8, 0], [r, 0.22], [r, 0.40], [r * 0.82, 0.62], [r * 0.7, 0.62]], 14, { lines: [1, 7, 0.4] }); k.use('metal', DARK); for (const y of [0.12, 0.48]) k.lathe(X, y, 0.5, [[r * 0.94, 0], [r * 0.98, 0.05]], 14, { lines: null }); }, 0.6); g.bush(X, 0.5, 0.5, r * 1.2, c, { size: 0.08, dense: 180, petals: 'blue' }); } P.pot(dx - doors * 0.7, 0, 0.35, 0.2, 'grass'); P.easel(x + w * 0.2, 0, 0.8, 0.2); }
    else if (what === 'toy') { k.at(x - w * 0.2, 0, 0.75, 0.3, () => k.fine(() => { k.use('wood', '#c98a4f'); for (const q of [-0.16, 0.16]) k.pipe(Array.from({ length: 9 }, (_, i) => { const t = (i / 8 - 0.5) * 1.5; return [Math.sin(t) * 0.62, 0.66 - Math.cos(t) * 0.62, q]; }), 0.022, 5, { w: 0.3 }); k.use('wood', '#fff0dc'); k.pipe([[-0.32, 0.50, 0], [-0.1, 0.52, 0], [0.12, 0.52, 0], [0.28, 0.6, 0], [0.38, 0.80, 0], [0.42, 0.90, 0]], t => 0.05 + 0.09 * Math.sin(Math.min(1, t * 1.35) * 3), 9, { w: 0 }); k.rod([0.40, 0.90, 0], [0.58, 0.80, 0], 0.065, 7, 0, 0.045); k.use('cloth', '#d8574f'); k.slab(-0.05, 0.60, 0, 0.26, 0.06, 0.24, 0.02, '', 0); k.use('wood', '#fff0dc'); for (const X of [-0.24, 0.2]) for (const q of [-0.11, 0.11]) k.rod([X, 0.48, q * 0.6], [X * 1.35, 0.10, q * 1.45], 0.026, 5, 0); }, 0.6)); k.fine(() => { for (let i = 0; i < 6; i++) { const X = dx - doors * 0.8 + 0.10 * Math.cos(i * 1.1), Y = 1.85 + 0.16 * i % 0.5 + 0.1 * i, Z = 0.55 + 0.2 * Math.sin(i * 1.9); k.use('enamel', ['#e8627f', '#ffd45c', '#5f86d8', '#7fbf8f', '#ff9f52', '#b88ae0'][i]); k.ball(X, Y, Z, 0.17, 12, 8, 1.15, null); k.use('metal', '#fff4e8'); k.rod([X, Y - 0.18, Z], [dx - doors * 0.8, 0.5, 0.5], 0.005, 3, 0); } }); P.pot(dx - doors * 0.8, 0, 0.5, 0.18, 'bloom'); P.pot(dx + doors * 0.62, 0, 0.35, 0.18, 'cone'); }
    else if (what === 'broom') { k.fine(() => { k.use('wood', '#8a5a40', 0, 1); k.lathe(L + 0.4, 0, 0.5, [[0.20, 0], [0.25, 0.2], [0.25, 0.36], [0.21, 0.56], [0.18, 0.56]], 14, { lines: [1, 7, 0.4] }); for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, X = L + 0.4, Z = 0.5; k.use('wood', pick(['#a8744c', '#c08a5a', '#7a5040'])); k.pipe([[X + Math.cos(a) * 0.08, 0.1, Z + Math.sin(a) * 0.08], [X + Math.cos(a) * 0.17, 1.0, Z + Math.sin(a) * 0.17]], 0.014, 5, { w: 0 }); k.use('wood', '#d8a860', 0, 1); k.pipe([[X + Math.cos(a) * 0.165, 0.94, Z + Math.sin(a) * 0.165], [X + Math.cos(a) * 0.19, 1.16, Z + Math.sin(a) * 0.19], [X + Math.cos(a) * 0.21, 1.38, Z + Math.sin(a) * 0.21]], t => 0.022 + 0.055 * Math.sin(Math.min(1, t * 1.2) * 2), 8, { w: 0 }); } }, 0.6); P.pot(dx + doors * 0.74, 0, 0.32, 0.2, 'bush'); P.easel(x + w * 0.15, 0, 0.75, -0.2); }
    else if (what === 'post') { k.fine(() => { let y = 0; for (const [w0, h, c, r] of [[0.52, 0.34, '#c99a62', 0.1], [0.42, 0.26, '#b98a5e', -0.2], [0.3, 0.2, '#d9b07a', 0.3]]) { k.at(L + 0.5, y, 0.55, r, () => { k.use('plain', c); k.slab(0, 0, 0, w0, h, w0 * 0.8, 0.015, 'b', 0.3); k.use('plain', '#e8627f'); k.box(0, 0, 0, 0.03, h + 0.006, w0 * 0.8 + 0.01, 'b', 0); k.box(0, 0, 0, w0 + 0.01, h + 0.006, 0.03, 'b', 0); }); y += h; } }, 0.6); P.pot(dx + doors * 0.62, 0, 0.35, 0.2, 'bloom'); }
    else for (const q of [-1, 1]) P.pot(dx + q * 0.74, 0, 0.32, 0.2, q > 0 ? 'cone' : 'bloom', '#f2e3d0');
  };
}

export function buildTown() {
  const roll = dice(20261), k = new Kit(80), g = new Green(k, roll), P = workshop(k, g, roll), H = houses(k, g, P, roll), S = streets(k, g, P, roll), T = S.things, pick = a => a[Math.floor(roll() * a.length)], say = globalThis.NOTE ? (name, f) => { const a = [k.t, g.n, k.l, performance.now(), k.b]; f(); globalThis.NOTE(name, (k.t - a[0]) / 3, g.n - a[1], (k.l - a[2]) / 7, performance.now() - a[3], (k.b - a[4]) / 3); } : (_, f) => f();

  P.front = display(k, g, P, T, roll);

  /* ---- ground ---- */
  say('road', () => { S.road(); S.rose(); }); say('pavement', S.pavement);
  for (const [x0, z0, x1, z1] of [[33.2, 17.3, 39.8, 39.8], [20.6, 39.4, 33.2, 39.8], [16.8, -39.8, 31.6, -34.9], [32, -39.8, 39.8, -33.7], [-19.7, -39.8, -16.9, -31.0]]) { k.use('lawn', '#a3bd78'); S.flat(x0, z0, x1, z1, CURB + 0.02, 3); g.grass(Math.round((x1 - x0) * (z1 - z0) * 5), q => [x0 + q() * (x1 - x0), z0 + q() * (z1 - z0)], CURB + 0.02, { size: 0.15 }); }

  /* ---- houses ---- */
  PLACES.forEach(({ name, x, z }, i) => say(name, () => { k.house = i + 1; k.at(x, CURB, z, 0, H[name]); k.house = 0; }));
  say('park', () => park(k, g, P, T, roll));

  /* ---- trees ---- */
  const nearby = (x, z) => x > 12 && x < 18 && z > 12;
  say('trees', () => { for (const [x, z, kind, s, close] of TREES) { T.pit(x, z); g.tree(x, CURB, z, s, kind, close ? { size: 0.135, dense: 92 } : { size: 0.19, dense: 46, habit: roll() < 0.3 ? HABIT.round : HABIT.plane }); g.litter(close ? 90 : 34, q => { const a = q() * TAU, r = 0.5 + 2.4 * q(); return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }, CURB + 0.004, { kind: kind === 'deep' || kind === 'lime' ? 'gold' : kind, size: 0.075 }); } for (const [x, z, kind, s, habit] of GROVE) g.tree(x, CURB, z, s, kind, { size: 0.175, dense: 54, habit: HABIT[habit ?? 'round'], bark: habit === 'slim' ? '#e6dcd6' : undefined }); g.willow(-36.4, CURB, 28.6, 1.0); g.fir(-38.6, CURB, 38.6, 0.95); g.fir(-37.2, CURB, 33.6, 0.72); for (const [x, z, kind, s] of YARDS) g.tree(x, CURB, z, s, kind, { size: 0.21, dense: 38 }); });

  say('lamps', S.lamps); say('signals', S.signals);

  /* ---- on the pavements ---- */
  const chain = (points, y = CURB + 0.62) => { for (const p of points) P.bollard(p[0], CURB, p[1]); for (let i = 1; i < points.length; i++) P.chain(points[i - 1], points[i], y); }, around = (cx, cz, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + Math.cos(t) * r, cz + Math.sin(t) * r]; }), sit = (x, z, yaw, l = 1.8) => P.bench(x, CURB, z, yaw, l), bin = (x, z, c) => P.bin(x, CURB, z, c), W = -Math.PI / 2;
  say('south-east', () => {
    chain(around(21, 17.7, 6.45, 206, 244, 5)); T.column(17.7, 15.7); bin(16.1, 22.5, '#4f6f6a'); T.bikes(15.3, 24.9, 0, 3); sit(15.2, 29.8, Math.PI / 2, 2.0); bin(15.2, 31.2, '#4f6f6a'); sit(15.2, 35.0, Math.PI / 2, 1.8); P.postbox(15.0, CURB, 22.7, W); T.plate(14.9, 18.6, 0.02, 0, 3.0);
    T.terrace([[19.1, 18.4], [19.05, 20.0], [18.55, 21.6, true]], ['#d8674a', '#f2e3d0']); for (const z of [28.0, 34.0]) T.planter(14.9, z, 0.36, 'mixed'); P.lights([[14.95, 4.7, 23.9], [20.2, 5.6, 21.0]], 0.5); P.lights([[14.95, 4.7, 23.9], [20.2, 5.6, 27.2]], 0.5); P.lights([[14.95, 4.7, 36.2], [20.2, 5.5, 33.4]], 0.5); P.lights([[14.95, 4.7, 36.2], [20.2, 5.5, 38.8]], 0.5);
    for (const [x, z, r, c] of [[17.0, 25.6, 2.2, '#a9a6c9'], [17.5, 26.1, 4.0, '#e6e0ea'], [16.8, 26.5, 0.4, '#8f8fb9'], [17.9, 30.6, 1.0, '#a9a6c9'], [18.2, 31.0, 5.0, '#c9c4dc']]) P.pigeon(x, CURB, z, r, c); P.bicycle(19.75, CURB, 31.4, W - 0.08, '#3f8f86', { flowers: 'mixed' }); chain([[34.6, 11.2], [37.0, 11.2], [39.4, 11.2]]); sit(26.6, 12.0, Math.PI, 1.8); sit(32.8, 12.0, Math.PI, 1.8);
  });
  say('north-east', () => {
    chain(around(17.7, -21, 6.45, 118, 152, 5)); k.at(15.2, CURB, -21.6, 0.4, () => k.fine(() => { for (const [x, z, w, h, d, c] of [[0, 0, 0.62, 0.44, 0.24, '#8a5a3e'], [0.05, 0.34, 0.5, 0.36, 0.2, '#b2453f'], [0.02, 0.02, 0.44, 0.62, 0.24, '#8a5a3e']].slice(0, 2)) { k.use('wood', c); k.slab(x, 0, z, w, h, d, 0.04, 'b', 0.5); k.use('brass', GOLD); for (const q of [-1, 1]) k.box(x + q * w * 0.28, 0, z, 0.04, h + 0.005, d + 0.01, 'b', 0); k.pipe([[x - 0.09, h, z], [x - 0.07, h + 0.06, z], [x + 0.07, h + 0.06, z], [x + 0.09, h, z]], 0.012, 5, { w: 0 }); } }, 0.7));
    T.papers(29.6, -16.3, 0); T.bikes(12.2, -32.5, W, 4); sit(12.0, -26.4, W, 1.8); sit(23.4, -15.9, 0, 1.8); sit(35.2, -15.9, 0, 1.8); bin(25.0, -15.6, '#8a4a5a'); bin(12.1, -27.8, '#8a4a5a'); for (const [x, z] of [[17.9, -18.4], [22.2, -15.5], [29.0, -14.95], [34.0, -15.0]]) T.planter(x, z, 0.4, pick(['mixed', 'rose', 'sun']), x < 20); T.plate(18.9, -14.9, 0.0, 0, 3.0); T.stall(33.6, -18.3, 0, '#5f86d8', 'cheese', 2.5);
    P.lights([[23.9, 4.6, -14.95], [21.6, 5.6, -20.9]], 0.5); P.lights([[23.9, 4.6, -14.95], [30.6, 5.6, -20.9]], 0.6); P.lights([[36.2, 4.6, -14.95], [31.6, 5.6, -20.9]], 0.5); P.flags([11.65, 5.2, -25.8], [16.6, 6.2, -29.6], 0.6); for (const [x, z, r] of [[21.0, -17.2, 1.2], [21.5, -17.7, 2.8], [20.6, -17.9, 5.1], [14.4, -24.6, 0.3]]) P.pigeon(x, CURB, z, r, pick(['#a9a6c9', '#8f8fb9', '#e6e0ea'])); T.shelter(12.9, -37.4, W);
  });
  say('north-west', () => {
    chain(around(-21, -17.7, 6.45, 28, 62, 5)); T.terrace([[-38.75, -15.9], [-37.75, -14.45, true], [-36.65, -15.95], [-34.0, -14.8, true]], ['#2f7278', '#f2e3d0']); T.stall(-19.6, -19.6, 0, '#d8574f', 'flower', 2.8); T.stall(-19.6, -24.2, 0, '#7f9f4a', 'fruit', 2.8); T.stall(-19.6, -28.8, 0, '#e0a84c', 'cheese', 2.8); P.lights([[-22.9, 5.4, -18.4], [-14.95, 4.6, -23.9]], 0.6); P.lights([[-22.9, 5.4, -28.6], [-14.95, 4.6, -23.9]], 0.6); P.flags([-22.9, 6.6, -23.6], [-14.95, 5.4, -36.2], 0.8);
    T.bikes(-26.9, -12.0, W, 4); sit(-33.2, -12.0, 0, 1.8); sit(-21.4, -12.3, 0, 1.8); bin(-32.0, -11.8, '#4f6f6a'); bin(-15.2, -25.4, '#4f6f6a'); T.column(-24.6, -13.9); for (const [x, z] of [[-31.8, -11.8], [-27.9, -11.6], [-15.1, -29.6], [-37.4, -11.9 + 0.5], [-17.4, -16.7]]) T.planter(x, z, 0.38, pick(['mixed', 'white', 'rose'])); T.plate(-17.2, -11.6, 0, 1, 3.0); P.postbox(-22.6, CURB, -16.6, 0); for (const [x, z, r] of [[-18.0, -15.6, 1], [-18.6, -15.2, 2.6], [-17.5, -15.0, 4.4], [-28.4, -14.2, 0.2], [-28.9, -14.6, 3]]) P.pigeon(x, CURB, z, r, pick(['#a9a6c9', '#8f8fb9', '#e6e0ea']));
    k.at(-17.4, CURB, -26.4, W, () => k.fine(() => { for (let i = 0; i < 5; i++) { k.use('wood', '#a8744c', 0, 1); k.at((i % 3) * 0.44 - 0.4, i > 2 ? 0.34 : 0, i > 2 ? -0.05 : 0, 0.1 * i, () => { k.box(0, 0, 0, 0.4, 0.32, 0.32, 'b', 0.3); }); } }, 0.6));
  });
  say('south-west', () => {
    chain(around(-17.7, 21, 6.45, 298, 332, 5)); T.shelter(-13.2, 30.4, Math.PI / 2); T.bikes(-12.1, 27.0, Math.PI / 2, 3); sit(-15.9, 24.6, Math.PI / 2, 1.8); sit(-15.9, 35.6, Math.PI / 2, 1.8); bin(-15.9, 26.0, '#8a4a5a'); sit(-22.0, 18.9, Math.PI, 1.8); sit(-30.2, 18.9, Math.PI, 1.8); sit(-36.0, 18.9, Math.PI, 1.8); bin(-23.4, 18.9, '#4f6f6a'); for (const [x, z] of [[-26.9, 19.3], [-22.8, 19.3], [-16.2, 28.7], [-16.2, 32.6]]) T.planter(x, z, 0.42, pick(['mixed', 'rose', 'white']), true); T.plate(-17.4, 14.9, 0, 1, 3.0); T.column(-20.6, 17.6); T.stall(-33.4, 17.3, Math.PI, '#e8a03c', 'flower', 2.4); P.lights([[-23.9, 4.6, 14.95], [-26.0, 1.6 + 1.4, 20.75]], 0.3); P.postbox(-25.6, CURB, 14.9, 0); for (const [x, z, r] of [[-28.6, 17.3, 1], [-28.0, 17.6, 2.6], [-29.1, 17.7, 4.4]]) P.pigeon(x, CURB, z, r, pick(['#a9a6c9', '#8f8fb9', '#e6e0ea'])); g.bed(-39.4, 19.7, -28.2, 19.7, CURB + 0.02, 0.7, 'mixed', { h: 0.3, leaves: 80, blooms: 66, size: 0.09 });
  });
  g.litter(700, q => { const a = Math.floor(q() * 4), u = -WEST + q() * (WEST + EAST), v = EAST + q() * (HALF - EAST), t = turn(a), c = Math.cos(t), s = Math.sin(t), e = Math.min(u + WEST, EAST - u); return e < 0.9 || q() < 0.10 ? [u * c + v * s, -u * s + v * c] : null; }, 0.02, { size: 0.075 }); g.litter(260, q => { const u = q() < 0.5 ? 13.98 - q() * 0.7 : 14 + q() * 6, v = 15 + q() * 24; return [u, v]; }, 0.02, { size: 0.07 });

  /* ---- the ground it all stands on ---- */
  let rock; say('slab', () => { rock = isle(k, g, P, roll); }); say('rockets', () => k.at(26.35, 13.08, 26.45, 0.42, () => rockets(k))); k.later(() => dormers(k, g)); say('plain sides', () => k.finish());

  return { mesh: k.data(), greens: g.trim(k.holes).data(), lamps: S.lampSpots, glows: S.glows, clocks: H.clocks, holes: k.holes, spots: k.spots, lives: k.lives, rock };
}
