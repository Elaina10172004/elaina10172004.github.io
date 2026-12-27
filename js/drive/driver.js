// The paper, clothes and arms move at different times on the way to the wheel.
// Both poses and the influence of the wheel are baked into the passenger mesh.
import { trace } from './dolls.js';

export const MOVE = [0.95, -0.41, -0.30], WHEEL = { at: [0.285, 0.845, -0.300], axis: [-0.869, 0.494, 0], r: 0.168 };
const AT = WHEEL.at.map((v, i) => v - MOVE[i]), [AX, AY] = WHEEL.axis;
const unit = v => Math.min(1, Math.max(0, v));
const over = (a, b, v) => { const u = unit((v - a) / (b - a)); return u * u * (3 - 2 * u); };
export const wheelAngle = a => Math.tanh(a / 1.05) * 1.05;

export function createDriver(body) {
  const { n, wire, rig, pos: rest, dir: normals } = body;
  const { target, normal, grip, arm, phase } = rig;
  const pos = rest.slice(), dir = normals.slice(), lin = body.lin.slice();
  const turning = [], arms = [];
  for (let i = 0; i < n; i++) {
    if (grip[i]) turning.push(i);
    if (arm[i]) arms.push(i);
  }

  // Rotate positions around the column and normals around the same axis.
  function turn(out, o, x, y, z, k, c, s) {
    const d = (AX * x + AY * y) * (1 - c);
    out[o] += (x * (c - 1) + AY * z * s + AX * d) * k;
    out[o + 1] += (y * (c - 1) - AX * z * s + AY * d) * k;
    out[o + 2] += (z * (c - 1) + (AX * y - AY * x) * s) * k;
  }
  function write(u, angle, subset, positions, dirs, firstPerson = false) {
    // 0 stationary, 1 map, 2 legs, 3 cloth, 4 right arm, 5 left arm, 6 long hair.
    // Keep the roots in sync with the head while the ends clear the seat.
    const h = unit((u - .60) / .40), hair = h * h * h * (h * (6 * h - 15) + 10), ends = over(.36, .68, u);
    // Ease the pinch off the brim before the head turns, then lower the arm.
    const release = over(.49, .68, u) * (1 - over(.77, .97, u));
    // Approach the wheel with open fingers. The paper hand comes in from the side.
    const palm = rig.palm, reach = palm && u > .6 && u < 1;
    const left = over(.80, .925, u), right = over(.64, .765, u);
    const uncurled = [right * (1 - over(.87, .95, u)), left * (1 - over(.945, 1, u))];
    const outside = .055 * over(.62, .74, u) * (1 - over(.80, .88, u));
    const dip = reach && u >= .78 ? MOVE[1] - leap(u)[1] : 0;
    // She draws up her feet over the back of the front seat, and stretches her
    // legs only once she sits: nothing goes through the windscreen or the bonnet.
    const legs = .52 * over(.20, .45, u) * (1 - over(.46, .66, u)) + over(.67, .97, u);
    const tuck = .34 * over(.17, .30, u) * (1 - over(.36, .58, u));
    const step = [0, over(0, .30, u), legs, over(.30, .80, u), over(.58, .88, u), over(.70, 1, u)];
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let j = 0, count = subset ? subset.length : n; j < count; j++) {
      const i = subset ? subset[j] : j, p = i * 3, d = i * 4;
      const k = phase[i] === 6 ? hair + (ends - hair) * over(1.65, 1.36, rest[p + 1]) : step[phase[i]];
      const o = firstPerson ? j * 3 : p, q = firstPerson ? j * 4 : d;
      for (let h = 0; h < 3; h++) {
        positions[o + h] = rest[p + h] + (target[p + h] - rest[p + h]) * k;
        dirs[q + h] = Math.round(normals[d + h] + (normal[p + h] - normals[d + h]) * k);
      }
      if (tuck && phase[i] === 2) {
        const low = tuck * unit((1.15 - rest[p + 1]) / .5);
        positions[o] -= .30 * low; positions[o + 1] += low;
      }
      // Keep the raised arm at full length as it swings down from the hat.
      if (phase[i] === 5 && k > 0 && k < 1) {
        const x = -.983 + .082 * k, y = 1.372 - .063 * k, z = -.267 + .043 * k;
        const dx = positions[o] - x, dy = positions[o + 1] - y, dz = positions[o + 2] - z;
        const a = Math.hypot(rest[p] + .983, rest[p + 1] - 1.372, rest[p + 2] + .267);
        const b = Math.hypot(target[p] + .901, target[p + 1] - 1.309, target[p + 2] + .224);
        const length = (a + (b - a) * k) / (Math.hypot(dx, dy, dz) || 1);
        positions[o] = x + dx * length; positions[o + 1] = y + dy * length; positions[o + 2] = z + dz * length;
      }
      if (phase[i] === 5 && release) {
        const lift = release * over(1.36, 1.54, rest[p + 1]);
        positions[o] += .026 * lift;
        positions[o + 2] -= .054 * lift;
      }
      if (reach && phase[i] === 4) positions[o + 2] += outside * Math.min(grip[i] / 72, 1);
      if (reach && i >= palm.first && (i - palm.first) * 3 < palm.delta.length) {
        const side = phase[i] === 5 ? 1 : 0, weight = arm[i] / 255;
        // The signed offsets in the asset are in quarter millimetres.
        const at = (i - palm.first) * 3, kOpen = uncurled[side] * .00025;
        for (let h = 0; h < 3; h++) positions[o + h] += palm.delta[at + h] * kOpen;
        positions[o + 1] += dip * (side ? left : right) * weight;
      }
      if (firstPerson) {
        const back = 1 - over(.05, .85, arm[i] / 255);
        positions[o] -= .30 * back; positions[o + 1] -= .25 * back; positions[o + 2] += .09 * back * Math.sign(positions[o + 2]);
      }
      if (angle && grip[i]) {
        const strength = grip[i] * .01 * k;
        turn(positions, o, positions[o] - AT[0], positions[o + 1] - AT[1], positions[o + 2] - AT[2], strength, c, s);
        turn(dirs, q, dirs[q], dirs[q + 1], dirs[q + 2], strength, c, s);
      }
      if (firstPerson) for (let h = 0; h < 3; h++) positions[o + h] += MOVE[h];
    }
  }

  let was = 0, held = 0;
  return {
    pos, dir, lin,
    pose(u, angle = 0) {
      const a = u > .6 ? wheelAngle(angle) : 0, changed = Math.abs(u - was) >= 1e-4;
      if (!changed && Math.abs(a - held) < .002) return false;
      write(u, a, changed ? null : turning, pos, dir);
      trace(lin, wire, pos);
      was = u; held = a; return true;
    },
    // The race shader uses 100..200 for the influence of the wheel.
    seated() {
      const p = target.slice(), d = normals.slice(), look = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let h = 0; h < 3; h++) { p[i * 3 + h] += MOVE[h]; d[i * 4 + h] = normal[i * 3 + h]; }
        look[i * 4] = 11; look[i * 4 + 2] = 255;
        if (grip[i]) look[i * 4 + 3] = 100 + grip[i];
      }
      return { ...body, pos: p, dir: d, look };
    },
    // Only the sleeves and hands are visible from the driver's seat.
    sleeves() {
      const count = arms.length, remap = new Int32Array(n).fill(-1), indices = [];
      const select = (data, size) => {
        const copy = new data.constructor(count * size);
        arms.forEach((i, j) => { for (let h = 0; h < size; h++) copy[j * size + h] = data[i * size + h]; });
        return copy;
      };
      arms.forEach((i, j) => { remap[i] = j; });
      for (let i = 0; i < body.t; i += 3) {
        const a = remap[body.idx[i]], b = remap[body.idx[i + 1]], c = remap[body.idx[i + 2]];
        if (a >= 0 && b >= 0 && c >= 0) indices.push(a, b, c);
      }
      const mesh = {
        pos: new Float32Array(count * 3), dir: select(normals, 4), col: select(body.col, 4), uv: select(body.uv, 2),
        idx: new Uint32Array(indices), lin: new Float32Array(7), n: count, t: indices.length, edges: 0
      };
      let last = null;
      const reach = angle => {
        const a = wheelAngle(angle);
        if (last !== null && Math.abs(a - last) < .002) return false;
        write(1, a, arms, mesh.pos, mesh.dir, true); last = a; return true;
      };
      reach(0);
      return { mesh, reach };
    },
  };
}
/** Any piece of hers, moved to the place where she drives. */
export const forward = m => { const pos = m.pos.slice(); for (let i = 0; i < pos.length; i++) pos[i] += MOVE[i % 3]; const lin = m.lin.slice(); for (let i = 0; i < lin.length; i += 7) for (let j = 0; j < 6; j++) lin[i + j] += MOVE[j % 3]; return { ...m, pos, lin }; };
/** Her leap: where she is on the way from the back to the wheel, `u` 0 … 1. */
export const leap = u => { const q = unit((u - 0.22) / 0.56), s = q * q * (3 - 2 * q) * 0.6 + q * 0.4, dip = u > 0.78 ? Math.sin(Math.PI * unit((u - 0.78) / 0.22)) * 0.022 : u < 0.22 ? Math.sin(Math.PI * unit(u / 0.22)) * 0.03 : 0; return [MOVE[0] * s, MOVE[1] * s + 0.50 * 4 * q * (1 - q) * 0.96 - dip, MOVE[2] * s]; };
