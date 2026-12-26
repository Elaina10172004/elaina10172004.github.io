// The first trip in writing: what the clock said at each star, and where the car was, twice a second. Two and a half minutes come to a thousand letters, so that it fits into a link. And
// whoever reads it can see whether it is a trip at all: begun at the gate, over all the stars one after the other, and no faster than this car can go.
import { START, GOAL } from './route.js';

/** A time as it stands on the clock, with `n` figures behind the point. */
export const CLOCK = (t, n = 1) => { const u = 10 ** n, k = Math.floor(t * u + 1e-6), s = Math.floor(k / u); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(k % u).padStart(n, '0')}`; };
export const BEAT = 0.5;      // so many seconds from one place to the next
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', CODE = Object.fromEntries([...ABC].map((c, i) => [c, i])), HALF = 1 << 17, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const put = v => ABC[v >> 12 & 63] + ABC[v >> 6 & 63] + ABC[v & 63], get = (s, i) => CODE[s[i]] << 12 | CODE[s[i + 1]] << 6 | CODE[s[i + 2]];

/** `path`: places [x, z], one for every beat of the clock from the gate on, the last one at the finish. */
export function pack({ splits, path }) {
  const time = splits.at(-1), every = Math.max(1, Math.ceil(time / 240)); if (every > 9 || path.length < 4) return null; const unit = every * BEAT / 2, list = [...path.slice(0, -1).filter((_, i) => i % every === 0), path.at(-1)]; let [x, z] = list[0].map(v => Math.round(v / unit)), s = put(x + HALF) + put(z + HALF);
  for (let i = 1; i < list.length; i++) { const a = clamp(Math.round(list[i][0] / unit) - x, -256, 255), b = clamp(Math.round(list[i][1] / unit) - z, -256, 255); x += a; z += b; s += put(a + 256 << 9 | b + 256); }
  return `1~${every}~${splits.map(v => Math.floor(v * 100 + 1e-6).toString(36)).join('.')}~${s}`; }

/** And back: { time, splits, path, step }, or null when it is something else. */
export function unpack(text) {
  const m = /^1~([1-9])~([0-9a-z]{1,5}(?:\.[0-9a-z]{1,5}){7})~((?:[\w-]{3}){4,1200})$/.exec(text ?? ''); if (!m) return null;
  const step = m[1] * BEAT, unit = step / 2, splits = m[2].split('.').map(v => parseInt(v, 36) / 100), s = m[3]; let x = get(s, 0) - HALF, z = get(s, 3) - HALF; const path = [[x * unit, z * unit]];
  for (let i = 6; i < s.length; i += 3) { const v = get(s, i); x += (v >> 9) - 256; z += (v & 511) - 256; path.push([x * unit, z * unit]); } return { time: splits.at(-1), splits, path, step }; }

/** Where somebody was after `t` seconds: [x, z, to x, to z, how fast]. Between two places the car goes round in a bend. */
export function whereabouts({ time, path, step }, t) {
  const n = path.length - 1, when = i => i >= n ? time : Math.min(i * step, time), T = clamp(t, 0, time), i = clamp(Math.floor(T / step), 0, n - 1), a = path[i], b = path[i + 1], t0 = when(i), h = Math.max(1e-3, when(i + 1) - t0), u = clamp((T - t0) / h, 0, 1);
  const lean = j => { const p = path[Math.max(0, j - 1)], q = path[Math.min(n, j + 1)], d = Math.max(1e-3, when(Math.min(n, j + 1)) - when(Math.max(0, j - 1))); return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; }, va = lean(i), vb = lean(i + 1), U = u * u, W = U * u;
  const at = k => (2 * W - 3 * U + 1) * a[k] + (W - 2 * U + u) * h * va[k] + (3 * U - 2 * W) * b[k] + (W - U) * h * vb[k], to = k => ((6 * U - 6 * u) * (a[k] - b[k])) / h + (3 * U - 4 * u + 1) * va[k] + (3 * U - 2 * u) * vb[k], x = to(0), z = to(1), v = Math.hypot(x, z); return v > 0.5 ? [at(0), at(1), x / v, z / v, v] : [at(0), at(1), 0, 0, 0]; }

/** Whether that was a trip along this way. `R`: see route.js. */
export function fair(run, R) {
  if (!run) return false; const { time, splits, path, step } = run, n = path.length - 1; if (splits.length !== R.stars.length || splits.some((v, i) => !(v > (splits[i - 1] ?? 0))) || Math.abs(n - 1 - Math.floor(time / step)) > 1) return false;
  if (gap(path[0], R.at(START)) > 24 || gap(path[n], R.at(R.long - GOAL)) > 26) return false; let far = 0, leaps = 0; for (let i = 1; i <= n; i++) { const d = gap(path[i], path[i - 1]), most = 74 * step + 1; if (d > most * 1.9) return false; if (d > most) leaps++; far += d; } if (leaps > 3 + n * 0.02 || far > time * 72) return false;
  return splits.slice(0, -1).every((t, i) => gap(whereabouts(run, t), [R.stars[i].x, R.stars[i].z]) < 26); }
