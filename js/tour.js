/** Exact shortest closed tour for a handful of points (Held–Karp). */
export function shortestTour(pts) {
  const n = pts.length, m = n - 1, full = 1 << m;
  const d = pts.map(a => pts.map(b => Math.hypot(a.x - b.x, a.y - b.y)));
  const cost = new Float64Array(full * m).fill(Infinity), from = new Int8Array(full * m).fill(-1);
  for (let j = 0; j < m; j++) cost[(1 << j) * m + j] = d[0][j + 1];
  for (let s = 1; s < full; s++) for (let j = 0; j < m; j++) {
    const c = cost[s * m + j];
    if (c === Infinity) continue;
    for (let k = 0; k < m; k++) {
      if (s & (1 << k)) continue;
      const t = (s | (1 << k)) * m + k, v = c + d[j + 1][k + 1];
      if (v < cost[t]) { cost[t] = v; from[t] = j; }
    }
  }
  let best = Infinity, j = 0;
  for (let k = 0; k < m; k++) {
    const v = cost[(full - 1) * m + k] + d[k + 1][0];
    if (v < best) { best = v; j = k; }
  }
  const order = [];
  for (let s = full - 1; j >= 0;) { order.push(j + 1); const p = from[s * m + j]; s ^= 1 << j; j = p; }
  order.push(0);
  return { order: order.reverse(), length: best };
}
