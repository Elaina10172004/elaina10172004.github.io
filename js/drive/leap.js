// Her leap from the back of the car to the wheel. The figure has bones for it: both baked poses (driver.js) are held by the same skeleton, and on the way from one to the other
// the skeleton moves as somebody does who has made up their mind: the map goes into the coat, she leans forward, pushes herself off with both feet, draws up her knees over the seat, one hand on her hat,
// the other one in the air, and drops behind the wheel. Hair, train, sleeves and the tip of the hat come after her. Everything is a function of `u`, 0 … 1, and can be played backwards.
import { MOVE } from './driver.js';

export const SECONDS = 1.5, BONES = 28;
const [HIPS, SPINE, CHEST, HEAD, THIGH, SHIN, FOOT, , , , ARM, FORE, HAND, , , , BELL, , TAILA, TAILB, LOCKA, LOCKB, TIP, MAP, NECK, BRIM, DROP, STUB] = Array.from({ length: BONES }, (_, i) => i);
const unit = v => Math.min(1, Math.max(0, v)), ease = (a, b, v) => { const u = unit((v - a) / (b - a)); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1)), lerp = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/* a rotation is the list of what becomes of x, y and z */
const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], turn = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]], by = (A, B) => B.map(v => turn(A, v)), back = R => [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
const pitch = a => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], yaw = a => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]], roll = a => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]], pose3 = (y, lean, r) => by(yaw(y), by(pitch(-lean), roll(r)));
/** The shortest turn that takes one direction to another. */
const swing = (a, b) => { const v = cross(a, b), k = 1 / (1 + dot(a, b) + 1e-9), [x, y, z] = v; return [[1 - k * (y * y + z * z), z + k * x * y, -y + k * x * z], [-z + k * x * y, 1 - k * (x * x + z * z), x + k * y * z], [y + k * x * z, -x + k * y * z, 1 - k * (x * x + y * y)]]; };
const quat = R => { const [[a, b, c], [d, e, f], [g, h, i]] = R, t = a + e + i; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(f - h) / s, (g - c) / s, (b - d) / s, s / 4]; } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (b + d) / s, (g + c) / s, (f - h) / s]; } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (g - c) / s]; } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / s, (f + h) / s, s / 4, (b - d) / s]; } return q; };
const slerp = (A, B, k) => { if (k <= 0) return A; if (k >= 1) return B; let p = quat(A), q = quat(B), d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]; if (d < 0) { q = q.map(v => -v); d = -d; } const a = Math.acos(Math.min(1, d)), s = Math.sin(a), m = s < 1e-4 ? 1 - k : Math.sin((1 - k) * a) / s, n = s < 1e-4 ? k : Math.sin(k * a) / s, [x, y, z, w] = p.map((v, i) => v * m + q[i] * n); return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]]; };

/** A curve through moments [t, …values]: it never goes beyond them, and rests where they turn round. */
function curve(rows) {
  const n = rows.length, T = rows.map(r => r[0]), dims = rows[0].length - 1, M = [];
  for (let d = 1; d <= dims; d++) { const v = rows.map(r => r[d]), s = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) s.push((v[i + 1] - v[i]) / (T[i + 1] - T[i])); for (let i = 1; i < n - 1; i++) if (s[i - 1] * s[i] > 0) { const a = T[i] - T[i - 1], b = T[i + 1] - T[i], p = 2 * b + a, q = b + 2 * a; m[i] = (p + q) / (p / s[i - 1] + q / s[i]); } M.push(m); }
  const at = t => { let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], x = unit((t - T[i]) / h), a = x * x * (3 - 2 * x), b = x * (1 - x) * (1 - x) * h, c = x * x * (x - 1) * h, out = []; for (let d = 0; d < dims; d++) out.push(mix(rows[i][d + 1], rows[i + 1][d + 1], a) + b * M[d][i] + c * M[d][i + 1]); return dims === 1 ? out[0] : out; };
  return at;
}

/* ---- the two baked poses, as joints (from the source model: homepage-tools/v22/rig) ---- */
const deg = Math.PI / 180, dir = (d, z) => norm([Math.cos(d * deg), Math.sin(d * deg), z]), SHANK = [0.4544, 0.4551], HIP = [-1.0401, 1.096, 0], HIPJ = [[-1.0401, 1.096, -0.0787], [-1.0401, 1.096, 0.0787]], WAIST = [-1.0362, 1.1935, 0], BACK = [-1.0323, 1.291, 0], NAPE = [-1.017, 1.486, 0], CROWN = [-1.017, 1.547, 0], SHOULDER = [[-1.0337, 1.4518, -0.0972], [-1.0337, 1.4518, 0.0972]];
const leg = (i, top, low) => { const h = HIPJ[i], k = add(h, mul(top, SHANK[0])); return { h, k, a: add(k, mul(low, SHANK[1])) }; };
const POSE = [
  { legs: [leg(0, dir(3.84, -0.005), dir(-102.9, -0.091)), leg(1, dir(2.96, -0.109), dir(-108.1, -0.007))], feet: [by(yaw(0.15), pitch(0.5 * deg)), by(yaw(-0.01), pitch(0.5 * deg))], arms: [{ e: [-0.960, 1.332, -0.316], w: [-0.836, 1.5705, -0.3892] }, { e: [-0.982, 1.237, 0.257], w: [-0.7587, 1.3416, 0.2145] }], yaw: 0.318 },
  { legs: [leg(0, dir(-8.25, -0.017), dir(-32.5, -0.015)), leg(1, dir(-8.25, 0.017), dir(-35.5, 0.015))], feet: [by(yaw(0.03), pitch(5 * deg)), by(yaw(-0.03), pitch(9 * deg))], arms: [{ e: [-0.897, 1.262, -0.255], w: [-0.6827, 1.3453, -0.1778] }, { e: [-0.897, 1.262, 0.255], w: [-0.6827, 1.3453, 0.1778] }], yaw: 0 }];
/* how the hands lie in the two poses: palm, knuckles, thumb (only the turn from one to the other matters) */
const cols = (a, b, c) => [a, b, c], times = (F, R) => by(F, R), fan = d => { const c = Math.cos(d * deg), s = Math.sin(d * deg); return [[1, 0, 0], [0, c, s], [0, -s, c]]; }, dip = d => { const c = Math.cos(d * deg), s = Math.sin(d * deg); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const HAT = cols([-0.44, 0, 0.898], [0, 1, 0], [-0.898, 0, -0.44]), SHEET = cols([-0.82125, 0.47595, -0.31467], [0.27226, -0.15779, -0.9492], [0.50142, 0.8652, 0]), RIM = cols([-0.18286, -0.32167, 0.92903], [0.86935, -0.4942, 0], [0.45912, 0.80765, 0.37001]), other = F => F.map(v => [v[0], v[1], -v[2]]), proper = F => dot(cross(F[0], F[1]), F[2]) < 0 ? [mul(F[0], -1), F[1], F[2]] : F;
const HANDS = [[proper(times(times(HAT, fan(-12.5)), dip(-20))), proper(times(times(SHEET, dip(-38)), fan(1)))], [proper(times(RIM, dip(-4))), proper(other(times(RIM, dip(-4))))]];

/* ---- the skeleton ---- */
const TRAIN = [[-1.100, 1.075, 0], [-1.300, 1.040, 0]], LOCKS = [[-1.060, 1.690, 0], [-1.105, 1.440, 0]], PEAK = [-1.010, 1.900, 0], EDGE = [-1.000, 1.780, 0.150], RING = [-0.979, 2.012, -0.296] /* where the pendant hangs on the hat */, OUTWARD = i => norm([0.30, -0.45, i ? 0.84 : -0.84]), along = (a, b, k) => lerp(a, b, k);
/** Where every bone is and how it is turned, from the joints of a pose. */
function skeleton(q) {
  const o = [], f = [], set = (i, at, F) => { o[i] = at; f[i] = F; };
  set(HIPS, q.hips, q.R.hips); set(SPINE, q.waist, q.R.spine); set(CHEST, q.back, q.R.chest); set(NECK, q.nape, q.R.neck); set(HEAD, q.crown, q.R.head);
  for (const i of [0, 1]) { const { h, k, a } = q.legs[i], t = norm(sub(k, h)), s = norm(sub(a, k)), T = by(q.R.hips, swing([0, -1, 0], turn(back(q.R.hips), t))); set(THIGH + 3 * i, h, T); set(SHIN + 3 * i, k, by(swing(t, s), T)); set(FOOT + 3 * i, a, q.feet[i]); }
  for (const i of [0, 1]) { const { s, e, w } = q.arms[i], t = norm(sub(e, s)), v = norm(sub(w, e)), side = OUTWARD(i), T = by(q.R.chest, swing(side, turn(back(q.R.chest), t))), F = by(swing(t, v), T); set(ARM + 3 * i, s, T); set(FORE + 3 * i, e, F); set(HAND + 3 * i, w, q.hands[i] ?? by(F, q.wrist[i])); set(BELL + i, along(e, w, 0.55), q.bells[i]); if (i) { const s = q.stub ?? 0, r = 1 - 0.18 * s, n = OUTWARD(1); set(STUB, w, by(F, I.map((v, j) => add(mul(v, r), mul(n, (1 - 0.55 * s - r) * n[j]))))); } }
  set(TAILA, q.train[0], q.R.train[0]); set(TAILB, q.train[1], q.R.train[1]); set(LOCKA, q.locks[0], q.R.locks[0]); set(LOCKB, q.locks[1], q.R.locks[1]); set(TIP, q.peak, q.R.tip); set(BRIM, q.edge, q.R.brim); set(DROP, q.ring, q.R.drop); set(MAP, q.sheet, q.R.sheet);
  return { o, f };
}
const still = (p, i) => { const h = yaw(p.yaw), nod = v => add(CROWN, turn(h, sub(v, CROWN))); return skeleton({ hips: HIP, waist: WAIST, back: BACK, nape: NAPE, crown: CROWN, legs: p.legs, feet: p.feet, arms: p.arms.map((a, j) => ({ s: SHOULDER[j], ...a })), hands: HANDS[i], bells: [I, I], train: TRAIN, locks: LOCKS.map(nod), peak: PEAK, edge: EDGE, ring: RING, sheet: p.arms[1].w, R: { hips: I, spine: I, chest: I, neck: I, head: I, train: [I, I], locks: [h, h], tip: I, brim: I, drop: I, sheet: I } }); };
/* the head is baked straight and turned as a whole; only her long hair at the back has the turn in it */
const BIND = POSE.map(still), WRIST = BIND.map(b => [0, 1].map(i => by(back(b.f[FORE + 3 * i]), b.f[HAND + 3 * i])));
/** The joint between two limbs that shall reach from one point to another. */
function reach(from, to, pole, a, b) { let d = sub(to, from), l = len(d); const most = (a + b) * 0.992, n = mul(d, 1 / (l || 1)); if (l > most) { l = most; to = add(from, mul(n, l)); } const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), p = norm(sub(pole, mul(n, dot(pole, n)))); return [add(from, add(mul(n, x), mul(p, h))), to]; }
const poleOf = (a, m, b) => { const n = norm(sub(b, a)), d = sub(m, a); return norm(sub(d, mul(n, dot(d, n)))); };

/* ---- what she does, in seconds: forward and down are positive leans, a turn to her left is a positive yaw, z > 0 is her right ---- */
const [LA, RA] = POSE[0].legs.map(l => l.a), [LB, RB] = POSE[1].legs.map(l => add(l.a, MOVE));
const at = {
  hips: curve([[0, -1.0401, 1.096, 0], [0.12, -1.044, 1.091, 0], [0.26, -1.000, 1.072, 0], [0.40, -0.915, 1.165, -0.008], [0.54, -0.775, 1.345, -0.035], [0.64, -0.615, 1.465, -0.065], [0.74, -0.460, 1.505, -0.110], [0.84, -0.325, 1.478, -0.160], [0.94, -0.225, 1.360, -0.210], [1.03, -0.155, 1.150, -0.255], [1.11, -0.115, 0.900, -0.285], [1.18, -0.098, 0.684, -0.300], [1.23, -0.092, 0.652, -0.302], [1.31, -0.0901, 0.699, -0.300], [1.40, -0.0901, 0.682, -0.300], [1.5, -0.0901, 0.686, -0.300]]),
  lean: curve([[0, 0], [0.12, 0.02], [0.30, 0.20], [0.46, 0.16], [0.60, -0.02], [0.76, -0.20], [0.94, -0.22], [1.10, -0.12], [1.22, 0.02], [1.34, -0.02], [1.5, 0]]),
  bend: curve([[0, 0], [0.12, 0.06], [0.28, 0.38], [0.42, 0.34], [0.56, 0.06], [0.70, 0.16], [0.84, 0.26], [0.98, 0.18], [1.12, 0.06], [1.235, 0.28], [1.34, 0.05], [1.43, -0.02], [1.5, 0]]),
  hipYaw: curve([[0, 0], [0.35, 0], [0.60, -0.10], [0.85, -0.28], [1.05, -0.30], [1.20, -0.12], [1.36, 0], [1.5, 0]]), twist: curve([[0, 0], [0.30, 0.06], [0.54, -0.10], [0.80, 0.24], [1.00, 0.28], [1.20, 0.12], [1.36, 0], [1.5, 0]]), tilt: curve([[0, 0], [0.30, 0], [0.55, 0.05], [0.78, -0.10], [1.00, -0.12], [1.18, 0.03], [1.32, -0.015], [1.5, 0]]),
  face: curve([[0, 0.318, 0, 0], [0.14, 0.28, 0.20, 0], [0.30, 0.12, 0.30, 0.02], [0.46, 0.12, 0.12, 0.04], [0.60, 0.26, -0.06, 0.06], [0.78, 0.36, 0.04, 0.10], [0.96, 0.26, 0.18, 0.05], [1.12, 0.10, 0.10, 0], [1.245, 0.03, 0.24, -0.04], [1.35, 0.01, 0.02, 0.01], [1.43, 0, -0.02, 0], [1.5, 0, 0, 0]]),
  ankles: [curve([[0, ...LA], [0.44, ...LA], [0.54, -0.672, 0.735, -0.115], [0.66, -0.585, 0.930, -0.10], [0.78, -0.405, 1.135, -0.09], [0.88, -0.205, 1.140, -0.085], [0.98, 0.000, 0.830, -0.08], [1.06, 0.085, 0.700, -0.08], [1.14, 0.270, 0.575, -0.07], [1.22, 0.600, 0.430, -0.12], [1.31, 0.720, 0.385, -0.29], [1.41, ...LB], [1.5, ...LB]]), curve([[0, ...RA], [0.40, ...RA], [0.51, -0.715, 0.745, 0.03], [0.63, -0.615, 0.960, 0.05], [0.75, -0.425, 1.165, 0.06], [0.85, -0.220, 1.165, 0.06], [0.95, -0.010, 0.840, 0.06], [1.03, 0.080, 0.705, 0.06], [1.12, 0.270, 0.575, 0.05], [1.20, 0.590, 0.430, 0.01], [1.29, 0.700, 0.370, -0.12], [1.40, ...RB], [1.5, ...RB]])],
  toes: curve([[0, 0], [0.36, 0], [0.54, -0.85], [0.70, -0.70], [0.88, -0.35], [1.04, 0.02], [1.20, 0.10], [1.40, 0], [1.5, 0]]),
  /* her right hand, as seen from her chest: it puts the map away, swings back, and flies up */
  right: curve([[0, ...POSE[0].arms[1].w], [0.10, -0.785, 1.345, 0.165], [0.19, -0.850, 1.335, 0.095], [0.28, -0.930, 1.210, 0.280], [0.39, -1.130, 1.110, 0.380], [0.54, -0.960, 1.170, 0.480], [0.66, -0.830, 1.430, 0.540], [0.78, -0.880, 1.620, 0.550], [0.92, -0.820, 1.570, 0.530], [1.04, -0.690, 1.440, 0.420], [1.16, -0.660, 1.380, 0.230], [1.26, ...POSE[1].arms[1].w], [1.5, ...POSE[1].arms[1].w]]),
  /* and her left one between the hat and the wheel, in the car */
  left: curve([[1.20, 0, 0, 0, 0], [1.31, 0.45, 0.030, 0.075, -0.075], [1.43, 1, 0, 0, 0], [1.5, 1, 0, 0, 0]]),
  car: curve([[0, 0], [1.5, 0]]),
};
const AIR = curve([[0, 0], [0.34, 0], [0.58, 1], [1.08, 1], [1.30, 0], [1.5, 0]]);

/* ---- what comes after her: found once, step by step, as springs that hang on what she does ---- */
const STEP = 1 / 240, STEPS = Math.round(SECONDS / STEP), trail = new Float32Array((STEPS + 2) * 12);
function follow() {
  const s = new Float64Array(24), pull = (i, to, w, z) => { s[i + 12] += ((to - s[i]) * w * w - 2 * z * w * s[i + 12]) * STEP; s[i] += s[i + 12] * STEP; };
  for (let n = 0; n <= STEPS + 1; n++) {
    const t = n * STEP, p = at.hips(t - 0.012), q = at.hips(t + 0.012), v = mul(sub(q, p), 1 / 0.024), m = at.hips(t), g = mul(add(sub(q, m), sub(p, m)), 1 / 0.000144), air = AIR(t), out = 1 - ease(1.34, 1.49, t);
    const lie = Math.asin(unit((m[1] - 1.096) / 0.46)), fall = Math.atan2(-(1 + v[1] * 0.62), 0.55 + Math.max(0, v[0]) * 0.60);      // the way the train hangs in the wind of the leap, against lying flat behind her
    pull(0, air * Math.min(0.95, Math.max(-0.95, -fall)) * (m[0] < -0.62 ? Math.min(1, lie / Math.max(0.05, -fall)) : 1), 17, 0.62); pull(1, air * Math.min(1.35, Math.max(-1.25, -fall * 1.25)), 13, 0.42);
    const rise = v[1] * 0.40, blow = Math.max(0, v[0]) * 0.16; pull(2, air * Math.min(0.75, Math.max(-0.15, blow - rise * 0.62)), 15, 0.50); pull(3, air * Math.min(1.15, Math.max(-0.45, blow * 0.8 - rise)), 12, 0.36);
    pull(4, Math.max(-0.30, Math.min(0.30, -g[1] * 0.007 - v[1] * 0.04)), 24, 0.22); pull(5, Math.max(-0.35, Math.min(0.35, -v[1] * 0.075 - g[1] * 0.003)), 21, 0.28);
    pull(6, air * Math.max(-0.3, Math.min(0.9, -v[1] * 0.26 + 0.10)), 15, 0.38); pull(7, air * Math.max(-0.5, Math.min(1.1, -v[1] * 0.34 + 0.15)), 13, 0.34);
    /* the car on its springs: she pushes it down as she leaves, and comes down on it */
    pull(8, (t > 0.26 && t < 0.52 ? 0.020 : 0) + (t > 1.15 && t < 1.27 ? 0.085 : 0), 14.5, 0.24); pull(9, (t > 0.26 && t < 0.52 ? 0.012 : 0) - (t > 1.15 && t < 1.27 ? 0.008 : 0), 13, 0.26); pull(10, t > 1.15 && t < 1.27 ? 0.020 : 0, 13, 0.26); pull(11, Math.max(-0.9, Math.min(0.9, g[0] * 0.05 + v[0] * 0.12 - v[1] * 0.10)), 11, 0.16);        // … and the pendant swings
    for (let i = 0; i < 12; i++) trail[n * 12 + i] = s[i] * out;
  }
}
const after = t => { const x = Math.min(STEPS, Math.max(0, t / STEP)), n = Math.floor(x), k = x - n, r = []; for (let i = 0; i < 12; i++) r.push(mix(trail[n * 12 + i], trail[n * 12 + 12 + i], k)); return r; };
let ready = false;

/** The whole skeleton at `u`; also how far each of its parts has changed from one baked pose to the other, and what the car does. */
export function moment(u) {
  if (!ready) { follow(); ready = true; }
  const t = unit(u) * SECONDS, h = at.hips(t), lean = at.lean(t), bend = at.bend(t), hy = at.hipYaw(t), tw = at.twist(t), ti = at.tilt(t), [fy, fl, fr] = at.face(t), [tail1, tail2, lock1, lock2, tip, brim, bellL, bellR, down, dive, sway, swingBy] = after(t);
  const hips = pose3(hy, lean, ti * 0.4), spine = pose3(hy + tw * 0.4, lean + bend * 0.45, ti * 0.7), chest = pose3(hy + tw, lean + bend, ti), neck = pose3(mix(hy + tw, fy, 0.5) + 0.5 * (POSE[0].yaw * (1 - unit(t / 0.2))), mix(lean + bend, fl, 0.5), mix(ti, fr, 0.5)), head = pose3(fy, fl, fr);
  const waist = add(h, turn(hips, sub(WAIST, HIP))), spot = add(waist, turn(spine, sub(BACK, WAIST))), onChest = v => add(spot, turn(chest, sub(v, BACK))), nape = onChest(NAPE), crown = add(nape, turn(neck, sub(CROWN, NAPE))), onHead = v => add(crown, turn(head, sub(v, CROWN)));
  const k = { legs: ease(0.62, 1.12, t), cloth: ease(0.92, 1.28, t), left: ease(1.20, 1.40, t), right: ease(0.98, 1.24, t), hair: ease(1.00, 1.34, t), handL: ease(1.20, 1.36, t), handR: ease(0.20, 0.36, t), trunk: ease(0.6, 1.1, t) };
  /* legs */
  const legs = [0, 1].map(i => { const hj = add(h, turn(hips, sub(HIPJ[i], HIP))), A = POSE[0].legs[i], B = POSE[1].legs[i], m = ease(0.30, 0.62, t), n = ease(1.10, 1.40, t), pole = norm(lerp(lerp(poleOf(A.h, A.k, A.a), norm([0.75, 0.75, i ? 0.10 : -0.06]), m), poleOf(B.h, B.k, B.a), n)), [kn, an] = reach(hj, at.ankles[i](t), pole, SHANK[0], SHANK[1]); return { h: hj, k: kn, a: an }; });
  const toe = at.toes(t), feet = [0, 1].map(i => by(slerp(POSE[0].feet[i], POSE[1].feet[i], ease(0.9, 1.35, t)), pitch(toe)));
  /* arms */
  const long = (i, j) => { const l = POSE.map(p => i === 0 ? len(sub(p.arms[j].e, SHOULDER[j])) : len(sub(p.arms[j].w, p.arms[j].e))); return mix(l[0], l[1], j ? k.right : k.left); }, wheel = i => add(POSE[1].arms[i].w, MOVE);
  const hold = onHead(add(CROWN, turn(back(yaw(POSE[0].yaw)), sub(POSE[0].arms[0].w, CROWN)))), [away, bx, by_, bz] = at.left(t), wl = add(lerp(hold, wheel(0), away), [bx, by_, bz]), grab = ease(1.12, 1.26, t), wr = lerp(onChest(at.right(t)), wheel(1), grab);
  const poles = POSE.map(p => p.arms.map((a, j) => poleOf(SHOULDER[j], a.e, a.w))), pl = turn(chest, norm(lerp(poles[0][0], poles[1][0], k.left))), free = ease(0.16, 0.44, t) * (1 - ease(1.00, 1.24, t)), pr = turn(chest, norm(lerp(lerp(poles[0][1], poles[1][1], k.right), norm([-0.55, -0.62, 0.35]), free)));
  const arms = [[wl, pl, 0], [wr, pr, 1]].map(([w, p, j]) => { const s = onChest(SHOULDER[j]), [e, end] = reach(s, w, p, long(0, j), long(1, j)); return { s, e, w: end }; });
  const wrist = [slerp(WRIST[0][0], WRIST[1][0], k.left), slerp(WRIST[0][1], WRIST[1][1], ease(0.16, 0.60, t))], q = { hips: h, waist, back: spot, nape, crown, legs, feet, arms, hands: [null, null], wrist, bells: [I, I], train: TRAIN, locks: LOCKS, peak: PEAK, edge: EDGE, ring: RING, stub: ease(0.30, 0.50, t) * (1 - ease(1.08, 1.22, t)), sheet: arms[1].w, R: { hips, spine, chest, neck, head, train: [I, I], locks: [I, I], tip: I, brim: I, drop: I, sheet: I } };
  const loose = skeleton(q), onHat = 1 - ease(1.20, 1.30, t), rim = ease(1.30, 1.42, t), hatHand = by(by(head, back(yaw(POSE[0].yaw))), HANDS[0][0]);
  q.hands = [slerp(slerp(loose.f[HAND], hatHand, onHat), HANDS[1][0], rim), slerp(loose.f[HAND + 3], HANDS[1][1], ease(1.10, 1.25, t))];
  /* what follows */
  const drop = pose3(hy, 0, 0), hang = by(drop, pitch(tail1)), hang2 = by(drop, pitch(tail2)); q.R.train = [by(hang, pitch(-lean * 0.3)), hang2]; q.train = [add(h, turn(hips, sub(TRAIN[0], HIP))), null]; q.train[1] = add(q.train[0], turn(q.R.train[0], sub(TRAIN[1], TRAIN[0])));
  const nodded = by(yaw(fy), roll(fr * 0.5)), lockA = by(nodded, pitch(-fl * 0.35 - lock1)), lockB = by(nodded, pitch(-lock1 * 0.4 - lock2)); q.R.locks = [lockA, lockB]; q.locks = [onHead(LOCKS[0]), null]; q.locks[1] = add(q.locks[0], turn(lockA, sub(LOCKS[1], LOCKS[0])));
  q.R.tip = by(head, by(pitch(tip), roll(tip * 0.35))); q.peak = onHead(PEAK); q.ring = add(q.peak, turn(q.R.tip, sub(RING, PEAK))); q.R.drop = by(yaw(fy), by(pitch(-swingBy), roll(swingBy * 0.5))); q.R.brim = by(head, roll(-brim)); q.edge = onHead(EDGE);
  q.bells = [bellL, bellR].map((a, i) => { const f = norm(sub(arms[i].w, arms[i].e)), side = norm([f[0], 0, f[2]]), axis = cross([0, 1, 0], side); return by(yaw(0), turnAbout(axis, a * (i ? 1 : 0.6))); });
  const fold = 1 - ease(0.05, 0.21, t); q.R.sheet = by(by(q.hands[1], back(HANDS[0][1])), I).map((v, i) => mul(v, i === 1 ? Math.max(0, fold) : Math.max(0, Math.sqrt(Math.max(0, fold)))));
  return { ...skeleton(q), k, off: sub(h, HIP), open: [ease(1.22, 1.30, t) * (1 - ease(1.34, 1.43, t)), ease(0.24, 0.40, t) * (1 - ease(1.12, 1.24, t))], car: [down, dive, sway] };
}
const turnAbout = (a, w) => { const [x, y, z] = a, c = Math.cos(w), s = Math.sin(w), k = 1 - c; return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; };

/** For the shaders: every bone as three rows for the first pose and three for the second, relative to where she is (`off`); and how far each part has changed. */
export function rows(u, out = new Float32Array(BONES * 24)) {
  const m = moment(u); for (let b = 0; b < BONES; b++) for (const p of [0, 1]) { const from = BIND[p], R = by(m.f[b], back(from.f[b])), o = from.o[b], T = sub(sub(m.o[b], m.off), turn(R, o)), i = b * 24 + p * 12; for (let r = 0; r < 3; r++) { out[i + r * 4] = R[0][r]; out[i + r * 4 + 1] = R[1][r]; out[i + r * 4 + 2] = R[2][r]; out[i + r * 4 + 3] = T[r]; } }
  const { k } = m; return { out, off: m.off, car: m.car, share: [k.trunk, ease(0.24, 0.30, unit(u) * SECONDS), k.legs, k.cloth, k.right, k.left, k.hair, k.handL, k.handR], open: m.open };
}

/* ---- on the page ---- */
/** Which bones hold every point of hers, and what of the car are wheels (homepage-tools/v22/rig/pack.mjs). */
export async function loadBones(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('no bones (' + r.status + ')'); const raw = new Uint8Array(await r.arrayBuffer()), size = new DataView(raw.buffer).getUint32(0, true), many = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size))), out = {}; let at = 4 + size;
  for (const k of ['body', 'head']) { const n = many[k], bones = new Uint8Array(n * 4), hold = new Uint8Array(n * 4).fill(0); for (let i = 0; i < n; i++) hold[i * 4] = 255; for (let j = 0; j < 7; j++, at += n) for (let i = 0; i < n; i++) { const v = raw[at + i]; if (j < 4) bones[i * 4 + j] = v; else { hold[i * 4 + j - 3] = v; hold[i * 4] -= v; } } out[k] = { bones, hold }; }
  const bones = new Uint8Array(many.car * 4), hold = new Uint8Array(many.car * 4); for (let i = 0; i < many.car; i++) { bones[i * 4] = raw[at + i]; hold[i * 4] = 255; } out.car = { bones, hold }; return out;
}
/** Bones for the three meshes on the screen: her body, her head, and the car that gives way under her. `rigged` is the renderer's. */
export function createLimbs(rigged, held, { body, head, car }, [trunk, top, ego]) {
  const { n, rig: { target, normal, phase, palm } } = body; if (held.body.bones.length !== n * 4 || held.head.bones.length !== head.n * 4 || held.car.bones.length !== car.n * 4) return null;
  const toDir = new Int8Array(n * 4), open = new Int8Array(n * 4), fingers = palm ? palm.delta.length / 3 : 0; for (let i = 0; i < n; i++) { const h = palm ? i - palm.first : -1, hand = h >= 0 && h < fingers; for (let j = 0; j < 3; j++) { toDir[i * 4 + j] = normal[i * 3 + j]; if (hand) open[i * 4 + j] = palm.delta[h * 3 + j]; } toDir[i * 4 + 3] = hand ? (phase[i] === 5 ? 7 : 8) : phase[i]; }
  const a = rigged(trunk, { ...held.body, to: target, toDir, open }), b = rigged(top, held.head), c = rigged(ego, held.car), out = new Float32Array(BONES * 24), under = new Float32Array(BONES * 24); a.rows = b.rows = out; c.rows = under; under.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  return {
    /** Is she on her way just now? Otherwise the baked poses are drawn as they are. */
    show(on) { a.on = b.on = c.on = on; },
    /** Where she is at `u`, and how the car gives way: down, nose up, and to its right. */
    at(u) {
      const m = rows(u, out), t = unit(u) * SECONDS, [down, dive, sway] = m.car, lean = Math.round(-sway / 0.0025) * 0.0025; a.share = m.share; a.open = m.open;
      const R = back(by(pitch(dive), roll(lean))), T = turn(R, [0, down, 0]); for (let r = 0; r < 3; r++) under.set([R[0][r], R[1][r], R[2][r], T[r]], 24 + r * 4);        // the wheels stay on the road
      const flies = ease(0.50, 0.58, t) * (1 - ease(1.08, 1.20, t)); return { off: [m.off[0], m.off[1] + down * flies, m.off[2]], down, spin: dive + 8 * Math.round(lean / 0.0025) };
    },
  };
}
