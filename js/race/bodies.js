// What has weight. Two things that meet share the swing they bring along, by how heavy they are; what is struck beside its middle begins to turn; tyres hold what slides;
// and what has been torn loose tumbles over its own corners until it lies.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Metres a second squared: how well tyres hold sideways, and how hard somebody brakes who has got a fright. */
const GRIP = 8.8, BRAKE = 5.6;

/** The outline of a car in the plane: corners and which way its sides look. */
export const box = () => ({ p: [[0, 0], [0, 0], [0, 0], [0, 0]], n: [[1, 0], [0, 1], [-1, 0], [0, -1]] });
/** Puts it where the car is. L, W: half its length and its width. */
export function place(b, x, z, yaw, L, W) {
  const C = Math.cos(yaw), S = Math.sin(yaw), { p, n } = b; p[0][0] = x + C * L - S * W; p[0][1] = z - S * L - C * W; p[1][0] = x + C * L + S * W; p[1][1] = z - S * L + C * W; p[2][0] = x - C * L + S * W; p[2][1] = z + S * L + C * W; p[3][0] = x - C * L - S * W; p[3][1] = z + S * L - C * W;
  n[0][0] = C; n[0][1] = -S; n[1][0] = S; n[1][1] = C; n[2][0] = -C; n[2][1] = S; n[3][0] = -S; n[3][1] = -C; return b; }
/** Whether two outlines overlap: [nx, nz, how deep, x, z], the shortest way out of `b` for `a` and the middle of what they have in common. Or null. */
export function meet(a, b) {
  let least = 1e9, nx = 0, nz = 0; const over = (A, B, w) => { for (let i = 0; i < B.n.length; i++) { const n = B.n[i], q = B.p[i]; let deep = -1e9; for (const v of A.p) deep = Math.max(deep, (q[0] - v[0]) * n[0] + (q[1] - v[1]) * n[1]); if (deep <= 0) return false; if (deep < least) { least = deep; nx = n[0] * w; nz = n[1] * w; } } return true; }; if (!over(a, b, 1) || !over(b, a, -1)) return null;
  let o = a.p; for (let i = 0; i < b.n.length && o.length; i++) { const n = b.n[i], q = b.p[i], r = [], d = v => (v[0] - q[0]) * n[0] + (v[1] - q[1]) * n[1]; for (let j = 0; j < o.length; j++) { const u = o[j], v = o[(j + 1) % o.length], du = d(u), dv = d(v); if (du <= 0) r.push(u); if (du > 0 !== dv > 0) { const t = du / (du - dv); r.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } } o = r; }
  let x = 0, z = 0; const s = o.length ? o : a.p; for (const v of s) { x += v[0] / s.length; z += v[1] / s.length; } return [nx, nz, least, x, z]; }
/** How a body of that weight, half as long and wide as this, resists being turned. */
export const inertia = (m, L, W) => m * (L * L + W * W) / 3 * 1.1;

/**
 * A blow: `a` against `b`, or against something that stands (null), at the place x, z; nx, nz is the way out for `a`. Bodies are { x, z, vx, vz, spin, m, I }.
 * It is never harder than `most`. Gives how fast they met, in metres a second, and how much swing changed hands.
 */
export function blow(a, b, nx, nz, x, z, { bounce = 0.2, rough = 0.32, most = Infinity } = {}) {
  const ax = x - a.x, az = z - a.z, bx = b ? x - b.x : 0, bz = b ? z - b.z : 0, vx = a.vx + a.spin * az - (b ? b.vx + b.spin * bz : 0), vz = a.vz - a.spin * ax - (b ? b.vz - b.spin * bx : 0), vn = vx * nx + vz * nz; if (vn >= 0) return [0, 0];
  const weigh = (x, z) => { const p = x * az - z * ax, q = x * bz - z * bx; return 1 / a.m + p * p / a.I + (b ? 1 / b.m + q * q / b.I : 0); }, e = clamp(bounce * 1.8 - 0.014 * -vn, 0.06, bounce * 1.8), J = Math.min(most, -(1 + e) * vn / weigh(nx, nz)), tx = -nz, tz = nx, F = clamp(-(vx * tx + vz * tz) / weigh(tx, tz), -rough * J, rough * J), jx = nx * J + tx * F, jz = nz * J + tz * F;
  a.vx += jx / a.m; a.vz += jz / a.m; a.spin += (jx * az - jz * ax) / a.I; if (b) { b.vx -= jx / b.m; b.vz -= jz / b.m; b.spin -= (jx * bz - jz * bx) / b.I; } return [-vn, J]; }

/** A car that nobody steers just now: it slides, turns, and its tyres hold it back; whoever sits in it stands on the brake. */
export function skid(q, dt) {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw); let f = q.vx * c - q.vz * s, r = q.vx * s + q.vz * c; const v = Math.hypot(f, r), k = v > 1e-3 ? 1 / v : 0;
  q.spin -= 2.1 * Math.atan2(r, Math.abs(f) + 0.5) * Math.min(1, Math.abs(f) / 9) * dt * Math.sign(f || 1); f -= Math.sign(f) * Math.min(Math.abs(f), BRAKE * dt * (0.35 + 0.65 * Math.abs(f) * k)); r -= Math.sign(r) * Math.min(Math.abs(r), GRIP * dt * (0.3 + 0.7 * Math.abs(r) * k));
  q.spin -= Math.sign(q.spin) * Math.min(Math.abs(q.spin), 5.4 * dt * (0.45 + 0.55 * Math.min(1, v / 5))); q.yaw += q.spin * dt; q.vx = f * c + r * s; q.vz = -f * s + r * c; q.x += q.vx * dt; q.z += q.vz * dt; return v; }
/** How the body of a car sways on its springs when it is pushed: `q.nod` its nose upwards, `q.tilt` to its right. */
export function sway(q, dt) {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw), ax = (q.vx - (q.wx ?? q.vx)) / Math.max(dt, 1e-3), az = (q.vz - (q.wz ?? q.vz)) / Math.max(dt, 1e-3); q.wx = q.vx; q.wz = q.vz; const f = clamp((ax * c - az * s) * 0.0034, -0.9, 0.9), r = clamp((ax * s + az * c) * 0.0042, -1.2, 1.2), h = Math.min(dt, 0.03);
  q.nods = (q.nods ?? 0) + ((f - (q.nod ?? 0)) * 95 - (q.nods ?? 0) * 8) * h; q.nod = clamp((q.nod ?? 0) + q.nods * h, -0.16, 0.16); q.tilts = (q.tilts ?? 0) + ((-r - (q.tilt ?? 0)) * 80 - (q.tilts ?? 0) * 7) * h; q.tilt = clamp((q.tilt ?? 0) + q.tilts * h, -0.30, 0.30); }

/**
 * Somebody stands across the street and looks for the lane again, forwards and backwards, like anybody who has to turn there. `p` { back, shut, turned }: what they are about; `off`: how far to the left of their nose the way goes on, `far` metres ahead.
 * `blocked(way)`: whether something stands close in front of them (1) or behind them (-1); `limit(goal)`: how fast whoever is in front lets them go; `roll()`: 0 to 1. Gives which way they go.
 */
export function seek(q, p, dt, off, far, blocked, limit, roll) {
  if (p.back > 0) { p.back -= dt; if (blocked(-1)) p.back = 0; } else if (Math.abs(off) > 0.5 && blocked(1) || Math.abs(off) > 2.1 && !p.turned) { p.back = 0.9 + 0.5 * roll(); p.turned = true; }
  const way = p.back > 0 ? -1 : 1; let goal = way * (Math.abs(off) > 0.7 ? 3 : 5.5); if (way > 0) goal = limit(goal); q.v += clamp(goal - q.v, -9 * dt, 3.5 * dt); const bend = clamp((way > 0 ? 2 * Math.sin(clamp(off, -1.5, 1.5)) / far : -Math.sign(off) * -0.19) * (way > 0 ? 1 : -1), -0.2, 0.2);
  q.spin = q.v * bend; q.yaw += q.spin * dt; q.vx = Math.cos(q.yaw) * q.v; q.vz = -Math.sin(q.yaw) * q.v; q.x += q.vx * dt; q.z += q.vz * dt; q.brake = goal < q.v - 0.4 || Math.abs(q.v) < 0.2 ? 1 : 0; return way; }
/** It has run into something while it looked for its way: the other way, then. */
export function halt(q, p, dt) { q.v *= 0.3; p.shut += dt * 3; if (p.back <= 0 && p.shut > 0.2) { p.back = 1; p.shut = 0; } else if (p.back > 0) p.back = 0; }

/* ---- what tumbles: a middle, a turn, and the corners it lies on ---- */
const FALL = 14, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Columns of a 3 × 3 matrix, as the card wants them. */
export const on = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const times = (a, b) => { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; }, flip = m => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
export const round = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return new Float32Array([t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c]); };
/** Keeps a matrix from wearing out. */
const true_ = m => { let l = Math.hypot(m[0], m[1], m[2]) || 1; for (let i = 0; i < 3; i++) m[i] /= l; const d = m[0] * m[3] + m[1] * m[4] + m[2] * m[5]; for (let i = 0; i < 3; i++) m[3 + i] -= d * m[i]; l = Math.hypot(m[3], m[4], m[5]) || 1; for (let i = 0; i < 3; i++) m[3 + i] /= l; const z = cross([m[0], m[1], m[2]], [m[3], m[4], m[5]]); m[6] = z[0]; m[7] = z[1]; m[8] = z[2]; return m; };
/**
 * One step for something that has been torn loose: { p its middle, v, w how it turns, m the turn it has made, hull [[x, y, z] seen from its middle], k how far its weight lies from there, light }.
 * `floor(x, z)` how high the ground is, `wall(x, z)` the way out of what stands there, [nx, nz, deep] or null. Gives how hard it came down.
 */
export function tumble(o, dt, floor, wall) {
  let hard = 0; const n = Math.max(1, Math.ceil(dt / 0.011)), h = dt / n, kk = o.k * o.k; for (let i = 0; i < n; i++) {
    o.v[1] -= FALL * h; for (let e = 0; e < 3; e++) o.p[e] += o.v[e] * h; const l = Math.hypot(...o.w); if (l > 1e-4) o.m = true_(times(round(o.w[0] / l, o.w[1] / l, o.w[2] / l, l * h), o.m)); let sunk = 0, touch = 0;
    for (const q of o.hull) {
      const r = on(o.m, q), g = floor(o.p[0] + r[0], o.p[2] + r[2]), deep = g - o.p[1] - r[1]; if (deep <= 0) continue; sunk = Math.max(sunk, deep); touch++; const s = cross(o.w, r), v = [o.v[0] + s[0], o.v[1] + s[1], o.v[2] + s[2]]; if (v[1] >= 0) continue;
      hard = Math.max(hard, -v[1]); const a = [-r[2], 0, r[0]] /* r × up */, j = -(1 + (v[1] < -1.2 ? o.bounce ?? 0.24 : 0)) * v[1] / (1 + (a[0] * a[0] + a[2] * a[2]) / kk), t = Math.hypot(v[0], v[2]); push(o, r, [0, j, 0]); if (t > 1e-3) { const d = [-v[0] / t, 0, -v[2] / t], b = cross(r, d), f = Math.min(t / (1 + (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]) / kk), (o.rough ?? 0.55) * j); push(o, r, [d[0] * f, 0, d[2] * f]); } }
    if (sunk) o.p[1] += Math.max(0, sunk - 0.012) * 0.55; if (touch) { const q = Math.exp(-h * (touch > 1 ? 3.6 : 1.4)); o.w[0] *= q; o.w[1] *= q; o.w[2] *= q; }
    if (wall && i === 0 && Math.abs(o.v[0]) + Math.abs(o.v[2]) + Math.hypot(...o.w) > 0.7) for (const q of o.far) { const r = on(o.m, q), b = wall(o.p[0] + r[0], o.p[2] + r[2]); if (!b) continue; const d = Math.min(b[2], 0.4), s = cross(o.w, r), v = (o.v[0] + s[0]) * b[0] + (o.v[2] + s[2]) * b[1]; o.p[0] += b[0] * d * 0.5; o.p[2] += b[1] * d * 0.5; if (v < 0) { const a = cross(r, [b[0], 0, b[1]]), j = -1.25 * v / (1 + (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) / kk); push(o, r, [b[0] * j, 0, b[1] * j]); hard = Math.max(hard, -v * 0.6); } } }
  return hard; }
/** Swing for something that tumbles, at the place `r` from its middle, for every unit of its weight. */
export function push(o, r, j) { const kk = o.k * o.k, a = cross(r, j); for (let e = 0; e < 3; e++) { o.v[e] += j[e]; o.w[e] += a[e] / kk; } }
export const spun = (o, r) => { const s = cross(o.w, r); return [o.v[0] + s[0], o.v[1] + s[1], o.v[2] + s[2]]; };
