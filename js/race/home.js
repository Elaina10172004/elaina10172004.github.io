// The junction of the page before, as a part of the big city: it is no island any more. Its four streets are wider than the avenues they come out of, so they run
// together on the way; here is where the kerbs go, for the masons, for the wheels and for everybody who drives there.
import { HALF, EAST, WEST, BEND, MID, LANE } from '../drive/plan.js';
import { WIDE } from './rules.js';

export { HALF, BEND };
/** Over so many metres outside of it the street finds its usual width; how far the fronts of houses stand behind the kerb there, at least. */
export const TAPER = 26, FRONT = 3.95;
const FULL = WIDE[2], soft = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
/** From the middle of the street to its kerb, `d` metres from the middle of the crossing: where the others come towards it, and where they leave. */
export const side = (d, coming) => { const w = coming ? EAST : WEST; return w + (FULL - w) * soft((d - HALF) / TAPER); };
/** On which side of the street along z (`false`: along x) that corner lies, given by the signs of x and z. */
export const coming = (sx, sz, alongZ) => (sx * sz > 0) === alongZ;
/** How far a place lies behind the kerb, over 0 on the pavement; good up to the next crossings. */
export function behind(x, z) {
  const sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1, X = Math.abs(x), Z = Math.abs(z), a = X - side(Z, coming(sx, sz, true)), b = Z - side(X, coming(sx, sz, false));
  return a < BEND && b < BEND ? BEND - Math.hypot(BEND - a, BEND - b) : Math.min(a, b);
}
/** The kerb round one corner, from the street along z to the one along x, `far` metres from the middle at both ends: [x, z] every `step` metres or so. `by`: that much behind it. */
export function kerb(sx, sz, far = HALF, step = 2, by = 0) {
  const A = coming(sx, sz, true), B = coming(sx, sz, false), a0 = side(0, A), b0 = side(0, B), p = [], n = Math.max(1, Math.round((far - b0 - BEND) / step)), m = Math.max(3, Math.round(BEND * Math.PI / 2 / step)), l = Math.max(1, Math.round((far - a0 - BEND) / step));
  for (let i = 0; i <= n; i++) { const d = far + (b0 + BEND - far) * i / n; p.push([side(d, A) + by, d]); } for (let i = 1; i < m; i++) { const t = i / m * Math.PI / 2; p.push([a0 + BEND - Math.cos(t) * (BEND - by), b0 + BEND - Math.sin(t) * (BEND - by)]); } for (let i = 0; i <= l; i++) { const d = a0 + BEND + (far - a0 - BEND) * i / l; p.push([d, side(d, B) + by]); }
  return p.map(([x, z]) => [x * sx, z * sz]);
}
/** Where the lanes of the others lie at its lines: the first and the second beside the middle. */
export const lanes = [MID + LANE * 0.5, MID + LANE * 1.5];
/** The rails in the middle of its streets: from here to there, as far from the middle of the crossing. */
export const RAIL = [24.1, 40.1];
