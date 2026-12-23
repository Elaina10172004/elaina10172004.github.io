// A*: find the quickest way through the city without looking at all of it. Always goes on from the crossing where the time it took to
// get there and the straight line to the goal, at the best possible speed, add up to the least.
import { PACE } from './city.js';

const speed = k => PACE[Math.min(2, k)];

/** `order`: the crossings in the order in which they were looked at; `at`: when each of them was, −1 for never; `path`: the quickest way; `metres` along it. */
export function search({ n, xy, m, ends, kind, first, to, by }, from, goal) {
  const top = PACE[2], gx = xy[goal * 2], gz = xy[goal * 2 + 1], ahead = i => Math.hypot(xy[i * 2] - gx, xy[i * 2 + 1] - gz) / top, far = e => Math.hypot(xy[ends[e * 2] * 2] - xy[ends[e * 2 + 1] * 2], xy[ends[e * 2] * 2 + 1] - xy[ends[e * 2 + 1] * 2 + 1]);
  const g = new Float64Array(n).fill(1e18), f = new Float64Array(n), at = new Int32Array(n).fill(-1), back = new Int32Array(n).fill(-1), order = [], heap = [], place = new Int32Array(n).fill(-1);
  const swap = (i, j) => { const a = heap[i], b = heap[j]; heap[i] = b; heap[j] = a; place[a] = j; place[b] = i; }, up = i => { while (i && f[heap[i]] < f[heap[(i - 1) >> 1]]) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } }, down = i => { for (;;) { let k = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < heap.length && f[heap[j]] < f[heap[k]]) k = j; if (k === i) return; swap(i, k); i = k; } };
  g[from] = 0; f[from] = ahead(from); heap.push(from); place[from] = 0;
  while (heap.length) {
    const u = heap[0]; swap(0, heap.length - 1); heap.pop(); place[u] = -1; down(0); at[u] = order.length; order.push(u); if (u === goal) break;
    for (let q = first[u]; q < first[u + 1]; q++) { const v = to[q], w = g[u] + far(by[q]) / speed(kind[by[q]]); if (at[v] >= 0 || w >= g[v]) continue; g[v] = w; back[v] = u; f[v] = w + ahead(v); if (place[v] < 0) { place[v] = heap.length; heap.push(v); } up(place[v]); }
  }
  const path = []; for (let u = goal; u >= 0; u = back[u]) path.push(u); path.reverse(); let metres = 0; for (let i = 1; i < path.length; i++) metres += Math.hypot(xy[path[i] * 2] - xy[path[i - 1] * 2], xy[path[i] * 2 + 1] - xy[path[i - 1] * 2 + 1]); return { order: Int32Array.from(order), at, path, metres, m };
}

/** The crossing nearest to a place, among those `ok` agrees with. */
export function nearest({ n, xy }, x, z, ok = () => true) { let best = -1, d = 1e18; for (let i = 0; i < n; i++) { const q = (xy[i * 2] - x) ** 2 + (xy[i * 2 + 1] - z) ** 2; if (q < d && ok(i)) { d = q; best = i; } } return best; }
