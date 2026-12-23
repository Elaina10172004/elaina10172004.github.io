// How high everything on the island reaches, in cells of half a metre: enough to know what somebody points at.
const CELL = 0.5, SIDE = 43, N = (SIDE * 2) / CELL, LOW = -8, TOP = 34;

/** From the model's large faces; a wall counts up to its upper edge. */
export function relief({ pos, big }) {
  const high = new Float32Array(N * N).fill(LOW - 1), P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let t = 0; t < big.length; t += 3) {
    const a = P(big[t]), b = P(big[t + 1]), c = P(big[t + 2]), n = Math.max(1, Math.ceil(Math.max(far(a, b), far(b, c), far(c, a)) / 0.4));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = Math.floor((a[0] * w + b[0] * u + c[0] * v + SIDE) / CELL), z = Math.floor((a[2] * w + b[2] * u + c[2] * v + SIDE) / CELL), y = a[1] * w + b[1] * u + c[1] * v; if (x >= 0 && z >= 0 && x < N && z < N && y > high[z * N + x]) high[z * N + x] = y; }
  }
  return high;
}

/** The first thing a line of sight meets, [x, y, z], or null where it only finds the sky. */
export function strike(high, eye, ray) {
  let from = 0, to = 1e9; for (const [i, a, b] of [[0, -42.4, 42.4], [1, LOW, TOP], [2, -42.4, 42.4]]) { const p = (a - eye[i]) / ray[i], q = (b - eye[i]) / ray[i]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q)); }
  const step = 0.3 / Math.hypot(...ray); for (let s = from + step * 0.1; s < to; s += step) { const x = eye[0] + ray[0] * s, y = eye[1] + ray[1] * s, z = eye[2] + ray[2] * s; if (y <= high[Math.floor((z + SIDE) / CELL) * N + Math.floor((x + SIDE) / CELL)]) return [x, y, z]; }
  return null;
}
