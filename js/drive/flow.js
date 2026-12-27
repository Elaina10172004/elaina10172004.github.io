// Runs a small flow-matching model (12,394 numbers, trained for this page) in the visitor's browser.
// Every sample starts as pure noise and is carried along x' = (x1(x, t) - x) / (1 - t) until it is a path through the junction.

import { get } from '../gl.js';

export async function loadFlow(url) {
  const buffer = await get(url, 'arrayBuffer'), head = new Uint16Array(buffer, 0, 8), [WP, K, TF, CT, HID] = head, D = WP * 2, IN = K + TF + CT; let o = 16;
  const f32 = n => { const a = new Float32Array(buffer.slice(o, o + n * 4)); o += n * 4; return a; }, [SPREAD] = f32(1), mean = f32(D), basis = f32(K * D), scale = f32(6), shape = [[IN, HID], [HID, HID], [HID, K]];
  const layers = shape.map(([a, b], l) => [a * b, b].map((n, s) => { const q = new Int16Array(buffer.slice(o, o + n * 2)); o += n * 2; return Float32Array.from(q, v => v * scale[l * 2 + s]); }));
  const h = [new Float32Array(IN), new Float32Array(HID), new Float32Array(HID), new Float32Array(K)];
  /** The net's guess of the finished path, in basis coordinates. */
  function guess(y, at, t, c) {
    const x = h[0]; for (let k = 0; k < K; k++) x[k] = y[at + k];
    x[K] = t * 2 - 1; for (let k = 0; k < 3; k++) { x[K + 1 + 2 * k] = Math.sin(Math.PI * (k + 1) * t); x[K + 2 + 2 * k] = Math.cos(Math.PI * (k + 1) * t); } x[K + 7] = Math.log(1.02 - t) * 0.5; for (let i = 0; i < CT; i++) x[K + TF + i] = i === c ? 1 : 0;
    for (let l = 0; l < 3; l++) { const [n, m] = shape[l], [w, b] = layers[l], a = h[l], z = h[l + 1]; z.set(b); for (let i = 0; i < n; i++) { const v = a[i]; if (v) for (let j = 0, p = i * m; j < m; j++) z[j] += v * w[p + j]; } if (l < 2) for (let j = 0; j < m; j++) z[j] /= 1 + Math.exp(-z[j]); }
    return h[3];
  }
  const gauss = roll => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(6.2831853 * roll());
  return {
    waypoints: WP,
    /** N fresh samples. `points` always holds their current waypoints (x, z), `t` how far the flow has come. */
    start(N, context, roll = Math.random) {
      const noise = new Float32Array(N * D).map(() => gauss(roll)), y = new Float32Array(N * K), points = new Float32Array(N * D); let t = 0;
      for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { let s = 0; for (let d = 0; d < D; d++) s += noise[i * D + d] * basis[k * D + d]; y[i * K + k] = s; }
      const y0 = y.slice();
      const place = () => { for (let i = 0; i < N; i++) for (let d = 0; d < D; d++) { let rest = noise[i * D + d], s = 0; for (let k = 0; k < K; k++) { const b = basis[k * D + d]; rest -= y0[i * K + k] * b; s += y[i * K + k] * b; } points[i * D + d] = mean[d] * t + (s + rest * (1 - t)) * SPREAD + mean[d] * (1 - t); } };
      place();
      return {
        N, points, get t() { return t; },
        /** Carry every sample from the current time to `to` with one step. */
        flow(to) { to = Math.min(1, to); if (to <= t) return; const dt = (to - t) / (1 - t); for (let i = 0; i < N; i++) { const g = guess(y, i * K, t, context); for (let k = 0; k < K; k++) y[i * K + k] += (g[k] - y[i * K + k]) * dt; } t = to; place(); },
      };
    },
  };
}
