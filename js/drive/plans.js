// How the houses are laid out inside. Every house in its own metres: x east, z south from its middle, y above the pavement.
// A room is [kind, x0, z0, x1, z1, more] (`more.p`: its corners, when it is no rectangle); lines between two rooms are the middle of the wall that
// stands there. A door is [x, z, more], on such a line. Stairs: a spiral around (x, z), or two flights side by side.

/* `both`: with two narrow leaves, where there is no room for a wide one */
const door = (x, z, o = {}) => ({ x, z, ...o }), way = (x, z, w, o = {}) => ({ x, z, w, bare: true, h: 2.45, ...o });

const flat = (y, next, rooms, doors, o = {}) => ({ y, top: next, rooms, doors, ...o });

/* ---- cream: café, cakes, hats and books, three flats, a garden on the roof ---- */
const cream = (() => {
  const upper = (y, top, [living, kitchen, mid, ne, sw, sm, se], o = {}) => flat(y, top, [
    ['landing', -1.24, -1.32, 5.9, 1.32], [kitchen, -5.9, -1.32, -1.24, 1.32], [living, -5.9, -6.3, -1.24, -1.32], [mid, -1.24, -6.3, 1.24, -1.32], [ne, 1.24, -6.3, 5.9, -1.32], [sw, -5.9, 1.32, 0, 6.3], [sm, 0, 1.32, 3.1, 6.3], [se, 3.1, 1.32, 5.9, 6.3]],
  [door(-1.24, 0), way(-3.6, -1.32, 1.7), door(0, -1.32), door(1.85, -1.32), door(-0.62, 1.32), door(1.5, 1.32), door(4.75, 1.32)], o);
  return { w: 12.4, d: 13.2, floors: [
    flat(0.12, 3.8, [
      ['shop', -5.9, -6.3, 2.2, -2.08, { goods: ['cup', 'clock'], name: 'cafe' }], ['shop', 2.2, -6.3, 5.9, -1.85, { goods: ['bread'], name: 'cakes' }], ['passage', -5.9, -2.08, 0.9, -0.66], ['hall', 0.9, -1.85, 5.9, 1.45], ['shop', -5.9, -0.66, 0.9, 2.9, { goods: ['hat'], name: 'hats' }], ['shop', -5.9, 2.9, 0.9, 6.3, { goods: ['book'], name: 'books' }], ['reading', 0.9, 1.45, 5.9, 6.3]],
    [way(2.2, -4.3, 1.9), door(-2.2, -2.08), way(0.9, -1.27, 0.92, { h: 2.3 }), door(4.95, -1.85), door(0.9, 0.55), way(0.9, 4.5, 1.7), door(1.6, 1.45)]),
    upper(3.83, 6.95, ['living', 'kitchen', 'study', 'bed', 'master', 'bath', 'kids']), upper(6.98, 9.95, ['music', 'dining', 'bath', 'kitchen', 'master', 'kids', 'study']), upper(9.98, 12.9, ['library', 'kitchen', 'bath', 'studio', 'master', 'bed', 'sewing']),
    flat(12.94, 15.36, [['hut', 1.55, -5.15, 5.25, -2.02]], [], { hut: true })],
  stairs: [{ x: 3.3, z: -0.34, r: 0.93, from: 0, to: 3, out: Math.PI }, { x: 4.2, z: -4.1, r: 0.98, from: 3, to: 4, out: Math.PI * 1.12 }] };
})();

/* ---- rose: bread and flowers, two flats, a painter under the roof ---- */
const rose = (() => {
  const upper = (y, top, [nw, sw, kitchen, se, ne]) => flat(y, top, [
    ['landing', -1.27, -3.8, 3.3, -0.95], [nw, -5.9, -3.8, -1.27, -1.36], [sw, -5.9, -1.36, -1.27, 3.8], [kitchen, -1.27, -0.95, 1.24, 3.8], [se, 1.24, -0.95, 5.9, 3.8], [ne, 3.3, -3.8, 5.9, -0.95]],
  [door(-1.27, -2.55), door(-0.66, -0.95), way(-1.27, 1.6, 1.5), door(2.72, -0.95), door(3.3, -2.9), way(1.24, 2.2, 1.1)]);
  return { w: 12.4, d: 8.2, floors: [
    flat(0.12, 3.8, [
      ['shop', -5.9, -3.8, -1.75, -0.02, { goods: ['bread'], name: 'bakery' }], ['shop', -5.9, -0.02, -1.75, 3.8, { goods: ['flower', 'fruit'], name: 'flowers' }], ['passage', -1.75, -0.9, -0.35, 3.8], ['shop', -0.35, -0.9, 3.75, 3.8, { goods: ['dress'], name: 'dresses' }], ['hall', -1.75, -3.8, 5.9, -0.9], ['passage', 3.75, -0.9, 5.9, 0.95], ['laundry', 3.75, 0.95, 5.9, 3.8]],
    [way(-1.05, -0.9, 0.96, { h: 2.3 }), door(-1.75, -2.6), door(-1.75, 1.3), door(-0.35, 1.0), way(4.82, -0.9, 1.5), door(4.82, 0.95)]),
    upper(3.83, 6.85, ['bath', 'living', 'kitchen', 'master', 'study']), upper(6.88, 9.9, ['bath', 'music', 'kitchen', 'kids', 'bed']),
    flat(9.93, 12.6, [['studio', -5.9, -3.0, 5.9, 3.0, { roof: { eaves: 9.9, rise: 3.5, half: 4.1, along: 'x' }, stacks: [[4.3, 1.1, 1.25, 0.62], [-0.9, -0.9, 0.85, 0.62]] }]], [], { attic: true })],
  stairs: [{ x: 1.15, z: -2.01, r: 1.0, from: 0, to: 3, out: Math.PI * 1.22 }] };
})();

/* ---- steps: the post office, three flats, a sail loft under the roof ---- */
const steps = (() => {
  const upper = (y, top, [south, sw, east, nw, ne]) => flat(y, top, [
    ['landing', -3.5, -2.6, 0.2, 0.6], [south, -1.26, 0.6, 3.5, 5.9], [sw, -3.5, 0.6, -1.26, 5.9], [east, 0.2, -2.6, 3.5, 0.6], [nw, -3.5, -5.9, 1.26, -2.6], [ne, 1.26, -5.9, 3.5, -2.6]],
  [door(-0.53, 0.6), door(-1.95, 0.6, { both: true }), door(0.2, -1.0), door(-0.5, -2.6), door(2.0, -2.6), way(1.4, 0.6, 1.3)]);
  return { w: 7.6, d: 12.4, floors: [
    flat(0.12, 3.7, [
      ['shop', -3.5, 2.4, 0.5, 5.9, { goods: ['post'], name: 'post' }], ['passage', 0.5, 2.4, 3.5, 5.9], ['hall', -3.5, -2.35, 3.5, 2.4], ['passage', -1.2, -5.9, 1.2, -2.35], ['workshop', -3.5, -5.9, -1.2, -2.35], ['laundry', 1.2, -5.9, 3.5, -2.35]],
    [way(2.0, 2.4, 1.6), door(0.5, 3.9), way(0.1, -2.35, 1.4), door(-1.2, -4.0), door(1.2, -4.0)]),
    upper(3.73, 6.75, ['living', 'bed', 'kitchen', 'master', 'bath']), upper(6.78, 9.8, ['music', 'bath', 'kitchen', 'master', 'study']), upper(9.83, 12.85, ['living', 'kids', 'kitchen', 'master', 'bath']),
    flat(12.88, 15.7, [['loft', -2.72, -5.9, 2.72, 5.9, { roof: { eaves: 12.85, rise: 4.1, half: 3.8, along: 'z' }, stacks: [[1.9, 1.6, 0.6, 0.9]] }]], [], { attic: true })],
  stairs: [{ x: -2.2, z: -1.0, r: 1.0, from: 0, to: 4, out: 0 }] };
})();

/* ---- the hotel: a hall with a great staircase, a restaurant, five shops, rooms on four floors, a tower to look at the stars ---- */
const hotel = (() => {
  const cx = -5.7, cz = 4.9, eight = (A = 2.6) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4, q = A / Math.cos(Math.PI / 8); return [cx + Math.sin(a) * q, cz + Math.cos(a) * q]; });
  const A = [-4.39, 2.53], B = [-3.33, 3.59];
  const upper = (y, top, n, [n1, n2, n3, s1, s2, w1, t]) => flat(y, top, [
    ['corridor', -4.1, -1.0, 4.2, 1.0, { no: n }], ['stairs', 4.2, -1.0, 7.3, 1.0], [n1, -7.3, -6.5, -1.52, -1.0, { no: n * 100 + 1 }], [n2, -1.52, -6.5, 1.52, -1.0, { no: n * 100 + 2 }], [n3, 1.52, -6.5, 7.3, -1.0, { no: n * 100 + 3 }], [s1, -2.3, 1.0, 2.4, 6.5, { no: n * 100 + 5 }], [s2, 2.4, 1.0, 7.3, 6.5, { no: n * 100 + 4 }], [w1, -7.3, -1.0, -4.1, 2.0, { no: n * 100 + 7 }],
    ['link', 0, 0, 0, 0, { p: [A, B, [-2.36, 1.06], [-3.42, 1.06]] }], [t, 0, 0, 0, 0, { p: eight(), no: n * 100 + 6 }]],
  [way(4.2, 0, 1.86), door(-3.4, -1.0, { no: n * 100 + 1 }), door(0, -1.0, { no: n * 100 + 2 }), door(2.5, -1.0, { no: n * 100 + 3 }), door(0.4, 1.0, { no: n * 100 + 5 }), door(3.3, 1.0, { no: n * 100 + 4 }), door(-4.1, 0, { no: n * 100 + 7 }), way(-2.89, 1.0, 0.92, { h: 2.3 }), door(-3.86, 3.06, { no: n * 100 + 6, thick: 0.1 })]);
  const Y = [4.2, 7.3, 10.4, 13.5, 16.6];
  return { w: 15.2, d: 13.6, floors: [
    flat(0.32, 4.2, [
      ['tower', 0, 0, 0, 0, { p: eight(), y: 0.44 }], ['link', 0, 0, 0, 0, { p: [A, B, [-2.2, 2.6], [-3.9, 1.95]] }], ['lobby', 0, 0, 0, 0, { p: [[-3.84, -2.34], [-3.84, 1.97], [-2.18, 2.6], [7.3, 2.6], [7.3, -2.34]].map(q => q), edge: true }], ['restaurant', -4.56, -6.5, 7.3, -2.4],
      ['shop', -7.3, -6.5, -4.56, -2.4, { goods: ['potion'], name: 'potions', y: 0.12 }], ['shop', -7.3, -2.4, -3.9, 1.9, { goods: ['broom'], name: 'brooms', y: 0.12 }], ['shop', -2.72, 3.1, 1.3, 6.5, { goods: ['toy'], name: 'toys', y: 0.12 }], ['shop', 1.3, 2.72, 4.6, 6.5, { goods: ['clock'], name: 'clocks', y: 0.12 }], ['shop', 4.6, 2.72, 7.3, 6.5, { goods: ['dress'], name: 'dresses', y: 0.12 }]],
    [way(-3.86, 3.06, 1.36, { h: 2.6, thick: 0.1 }), way(-3.05, 2.275, 1.5, { h: 2.6, thick: 0.1 }), way(-0.6, -2.4, 1.9, { h: 2.6 }), way(3.9, -2.4, 1.5, { h: 2.6 }), door(-6.0, -2.4, { y: 0.12 }), door(1.3, 3.7, { y: 0.12 }), door(4.6, 3.6, { y: 0.12 })]),
    upper(Y[0] + 0.03, Y[1], 1, ['suite', 'room', 'suite', 'suite', 'suite', 'bath', 'suite']), upper(Y[1] + 0.03, Y[2], 2, ['suite', 'room', 'library', 'suite', 'room', 'room', 'music']), upper(Y[2] + 0.03, Y[3], 3, ['suite', 'bath', 'suite', 'study', 'suite', 'room', 'suite']), upper(Y[3] + 0.03, Y[4], 4, ['suite', 'room', 'suite', 'suite', 'studio', 'room', 'suite']),
    flat(Y[4] + 0.03, 19.4, [['attic', -6.5, -5.75, 6.5, 5.75, { nooks: [...[-5.2, -1.75, 1.75, 5.2].map(x => [x - 0.75, -6.75, x + 0.75, -5.74]), ...[-0.6, 2.4, 5.4].map(x => [x - 0.75, 5.74, x + 0.75, 6.75]), ...[-3.9, 3.9].map(z => [6.49, z - 0.75, 7.55, z + 0.75]), ...[-4.6, -1.1].map(z => [-7.55, z - 0.75, -6.49, z + 0.75])], p: [[-6.5, -5.75], [-6.5, 1.0], [-3.5, 1.0], [-2.3, 2.6], [-2.3, 5.75], [6.5, 5.75], [6.5, -5.75]] }], ['link', 0, 0, 0, 0, { p: [A, B, [-2.24, 2.68], [-3.45, 1.07]] }], ['observatory', 0, 0, 0, 0, { p: eight() }]], [door(-3.86, 3.06, { thick: 0.1 }), way(-2.87, 1.84, 1.1, { h: 2.2, thick: 0.1 })], { attic: true })],
  stairs: [{ kind: 'flights', x0: 4.25, x1: 7.25, z0: -0.96, z1: 0.96, from: 0, to: 5, first: 4.2 }] };
})();

/* ---- brick: eight shops around a bakehouse, four storeys of flats ---- */
const brick = (() => {
  const upper = (y, top, [nw, w, sw, s, se, e, ne]) => flat(y, top, [
    ['stairs', -2.63, -0.75, 2.63, 2.1], ['corridor', -2.63, -2.4, 2.63, -0.75], [nw, -7.6, -6.6, -2.63, -1.38], [w, -7.6, -1.38, -2.63, 1.38], [sw, -7.6, 1.38, -2.63, 6.6], [s, -2.63, 2.1, 2.63, 6.6], [se, 2.63, 1.38, 7.6, 6.6], [e, 2.63, -1.38, 7.6, 1.38], [ne, 2.63, -6.6, 7.6, -1.38], ['bath', -2.63, -6.6, 0, -2.4], ['laundry', 0, -6.6, 2.63, -2.4]],
  [way(-1.6, -0.75, 1.5), door(-2.63, -1.91), door(2.63, -1.91), door(-2.63, 0.2), door(-1.9, 2.1), door(-2.63, 4.0), door(2.63, 4.0), way(5.1, 1.38, 1.5), door(-1.3, -2.4), door(1.3, -2.4), door(5.1, -1.38)]);
  return { w: 15.8, d: 13.8, floors: [
    flat(0.12, 3.7, [
      ['shop', -7.6, -6.6, -2.5, -2.32, { goods: ['potion'], name: 'potions' }], ['shop', 2.5, -6.6, 7.6, -2.32, { goods: ['bread'], name: 'bakery' }], ['bakehouse', -2.5, -6.6, 2.5, -2.32], ['passage', -7.6, -2.32, 7.6, -0.75], ['shop', -7.6, -0.75, -3.2, 3.6, { goods: ['toy'], name: 'toys' }], ['shop', -7.6, 3.6, -3.2, 6.6, { goods: ['cup', 'post'], name: 'corner' }], ['passage', -3.2, 2.1, -1.75, 6.6], ['stairs', -3.2, -0.75, 2.9, 2.1], ['shop', -1.75, 2.1, 2.45, 6.6, { goods: ['fruit'], name: 'fruit' }], ['shop', 2.45, 3.5, 5.65, 6.6, { goods: ['flower'], name: 'flowers' }], ['shop', 2.9, -0.75, 7.6, 3.5, { goods: ['hat'], name: 'hats' }], ['shop', 5.65, 3.5, 7.6, 6.6, { goods: ['clock', 'book'], name: 'antiques' }]],
    [door(-2.5, -4.6), door(2.5, -4.6), door(0, -2.32), way(-1.9, -0.75, 1.6), way(-2.475, 2.1, 1.0), door(-3.2, 1.35), door(-3.2, 5.2), door(-1.75, 3.4), door(2.45, 4.2), door(4.6, -0.75), way(6.6, 3.5, 1.2)]),
    upper(3.73, 6.75, ['bed', 'kitchen', 'master', 'living', 'music', 'dining', 'study']), upper(6.78, 9.8, ['kids', 'kitchen', 'bed', 'library', 'living', 'kitchen', 'master']), upper(9.83, 12.85, ['studio', 'kitchen', 'master', 'living', 'kids', 'dining', 'bed']), upper(12.88, 15.9, ['study', 'dining', 'music', 'living', 'master', 'kitchen', 'sewing'])],
  stairs: [{ kind: 'flights', x0: -0.95, x1: 2.55, z0: -0.66, z1: 2.02, from: 0, to: 4, first: -0.9 }] };
})();

/* ---- timber: old books, brooms, a tavern kitchen, and a long library under the beams ---- */
const timber = (() => {
  const upper = (y, top, [midN, midS, wN, wS, eN, eM, eS]) => flat(y, top, [
    ['landing', 1.33, -3.8, 3.66, 3.8], [midN, -3.99, -3.8, 1.33, -0.1], [midS, -3.99, -0.1, 1.33, 3.8], [wN, -9.0, -3.8, -3.99, 1.37], [wS, -9.0, 1.37, -3.99, 3.8], [eN, 3.66, -3.8, 9.0, -1.37], [eM, 3.66, -1.37, 9.0, 1.37], [eS, 3.66, 1.37, 9.0, 3.8]],
  [door(1.33, -1.9), door(1.33, 0.47), door(-3.99, -1.9), door(-3.99, 2.6), door(3.66, -2.4), door(3.66, -0.3), door(6.4, 1.37), way(-2.0, -0.1, 1.5)]);
  return { w: 18.6, d: 8.2, floors: [
    flat(0.12, 3.4, [
      ['shop', -9.0, -3.8, -4.0, 0.55, { goods: ['book'], name: 'oldbooks' }], ['hall', -9.0, 0.55, -4.0, 3.8], ['tavern', -4.0, -3.8, 1.33, 3.8], ['hall', 1.33, -3.8, 3.66, 3.8], ['passage', 3.66, -0.72, 9.0, 0.72], ['shop', 3.66, 0.72, 9.0, 3.8, { goods: ['broom'], name: 'brooms' }], ['workshop', 3.66, -3.8, 9.0, -0.72]],
    [door(-5.2, 0.55), door(-4.0, 2.2), door(1.33, -1.8), way(3.66, 0, 1.1), door(5.0, 0.72), door(6.2, -0.72), door(-4.0, -1.6)]),
    upper(3.43, 6.25, ['kitchen', 'dining', 'living', 'bath', 'bed', 'study', 'kids']), upper(6.28, 9.1, ['kitchen', 'living', 'master', 'bath', 'sewing', 'bed', 'bath']), upper(9.13, 11.95, ['living', 'kitchen', 'kids', 'study', 'master', 'music', 'bath']),
    flat(11.98, 16.0, [['longroom', -9.0, -2.9, 9.0, 2.9, { roof: { eaves: 11.95, rise: 4.4, half: 4.1, along: 'x', open: true }, stacks: [[-4.4, -0.6, 1.0, 0.7], [4.6, 0.7, 1.3, 0.7]] }]], [], { attic: true })],
  stairs: [{ x: 2.44, z: 1.66, r: 0.98, from: 0, to: 4, out: Math.PI / 2 }] };
})();

export const PLANS = { cream, rose, hotel, steps, brick, timber };

/** The room a house has inside, storey by storey, as upright prisms with convex floors: { p: [[x, z], …], y0, y1 }. Under a roof they end at its `slopes`, each of them given by three points. */
export const insides = name => PLANS[name].floors.flatMap(f => f.rooms.flatMap(([kind, x0, z0, x1, z1, o = {}]) => {
  if (o.roof) { const { eaves, rise, half, along, open } = o.roof, high = v => eaves + rise * (1 - v / half) - 0.24, at = (u, v, y) => (along === 'x' ? [u, y, v] : [v, y, u]); return [{ p: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y0: f.y - 0.02, y1: open ? high(0) : f.top, slopes: [-1, 1].map(s => [at(0, 0, high(0)), at(1, 0, high(0)), at(0, s * half, high(half))]) }]; }
  const y0 = (o.y ?? f.y) - 0.02, y1 = f.top + 0.03, box = (a, b, c, d) => ({ p: [[a, b], [a, d], [c, d], [c, b]], y0, y1 });
  if (!o.p) return [box(x0, z0, x1, z1)]; if (kind === 'attic') return [...(o.nooks ?? []).map(q => ({ ...box(...q), y1: y0 + 2.24 })), box(-6.5, -5.75, 6.5, 1.0), box(-2.3, 0.9, 6.5, 5.75), { p: [[-3.575, 0.9], [-2.3, 2.6], [-2.1, 2.6], [-2.1, 0.9]], y0, y1 }]; return [{ p: o.p, y0, y1, grow: 0.03 }];
}));
