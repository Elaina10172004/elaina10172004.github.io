// How high everything on the island reaches and how deep the rock hangs below it, in cells of half a metre: enough to know what somebody points at, and where there is room for a camera.
const CELL = 0.5, SIDE = 43, N = (SIDE * 2) / CELL, LOW = -38, TOP = 34, FLOOR = -8, NONE = 99, cell = (x, z) => Math.floor((z + SIDE) / CELL) * N + Math.floor((x + SIDE) / CELL);

/** From a model's large faces; a wall counts up to its upper edge. With `on`, the relief of the rest of the island, it goes on from there, and then the rock is known all the way round. */
export function relief({ pos, big, idx }, on = null) {
  const high = on?.high ?? new Float32Array(N * N).fill(-NONE), low = on?.low ?? new Float32Array(N * N).fill(NONE), P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const over = (a, b, c, f) => { const n = Math.max(1, Math.ceil(Math.max(far(a, b), far(b, c), far(c, a)) / 0.4)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = a[0] * w + b[0] * u + c[0] * v, z = a[2] * w + b[2] * u + c[2] * v; if (Math.abs(x) < SIDE && Math.abs(z) < SIDE) f(cell(x, z), a[1] * w + b[1] * u + c[1] * v); } };
  for (let t = 0; t < big.length; t += 3) over(P(big[t]), P(big[t + 1]), P(big[t + 2]), (i, y) => { if (y > high[i]) high[i] = y; });
  for (let t = 0; t < idx.length; t += 3) {      // the rock, but not the roots
    if (!(pos[idx[t] * 3 + 1] < -3.4 && pos[idx[t + 1] * 3 + 1] < -3.4 && pos[idx[t + 2] * 3 + 1] < -3.4)) continue; const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]), u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]);
    if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 0.24) over(a, b, c, (i, y) => { if (y < low[i]) low[i] = y; });
  }
  return { high, low, whole: !!on };
}

/** The first thing a line of sight meets, [x, y, z], or null where it only finds the sky. */
export function strike({ high, low, whole }, eye, ray) {
  let from = 0, to = 1e9; for (const [i, a, b] of [[0, -42.4, 42.4], [1, whole ? LOW : FLOOR, TOP], [2, -42.4, 42.4]]) { const p = (a - eye[i]) / ray[i], q = (b - eye[i]) / ray[i]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q)); }
  const step = 0.3 / Math.hypot(...ray); for (let s = from + step * 0.1; s < to; s += step) { const x = eye[0] + ray[0] * s, y = eye[1] + ray[1] * s, z = eye[2] + ray[2] * s, i = cell(x, z); if (y <= high[i] && (!whole || y >= low[i])) return [x, y, z]; }
  return null;
}

/** Whether a camera would be under the street or in the rock there. */
export const buried = ({ low, whole }, x, y, z) => Math.abs(x) < 40.6 && Math.abs(z) < 40.6 && y < 1.1 && y > (whole ? low[cell(x, z)] : FLOOR) - 1;
