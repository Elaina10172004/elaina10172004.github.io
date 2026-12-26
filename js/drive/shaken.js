// A tree on the island that has been run into: its crown swings to and fro, leaves come loose, sail down, lie about for a while and are gone.
import { STEMS } from './town.js';
import { LEAVES } from './green.js';

const HUES = Object.fromEntries(Object.entries(LEAVES).map(([k, l]) => [k, l.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255))])), MOST = 120, REST = 7;      // how many leaves there are at most, and how long they lie

/** `floor(x, z, y)`: how high the ground is. */
export function createShaken(floor) {
  const leaves = [], swing = [0, 0, 0, 0]; let last = null, turn = 0; const roll = () => (Math.abs(Math.sin(++turn * 78.233)) * 43758.5453) % 1;
  return {
    leaves, /** What the leaves have to know: where the tree stands, and how far its crown is just now. */ swing,
    /** The car has run into something, from x, z in the direction nx, nz, so many metres a second fast. Gives how much a tree shakes that stood there, 0 … 1; 0: it was none. */
    struck(x, z, nx, nz, hard) {
      let tree = null, least = 3.1; for (const s of STEMS) { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz); if (d < least && (dx * nx + dz * nz) / (d || 1) > 0.35) { least = d; tree = s; } } if (!tree) return 0; const much = Math.min(1, hard / 10);
      if (last?.tree !== tree || last.much * Math.exp(-last.t * 1.9) < much) last = { tree, much, t: 0, nx, nz }; const hues = HUES[tree.kind] ?? HUES.green; for (let i = 0; i < 5 + 34 * much && leaves.length < MOST; i++) { const a = roll() * 6.283, r = 1.9 * Math.sqrt(roll()) * tree.s; leaves.push({ x: tree.x + Math.cos(a) * r, y: (2.6 + 2.6 * roll()) * tree.s, z: tree.z + Math.sin(a) * r, vx: nx * much * 1.4 + (roll() - 0.5) * 1.8, vy: roll() * 0.8, vz: nz * much * 1.4 + (roll() - 0.5) * 1.8, a: roll() * 6, b: roll() * 6, w: 1.5 + 3 * roll(), size: 0.055 + 0.045 * roll(), hue: hues[Math.floor(roll() * hues.length)], fall: 0.9 + 0.7 * roll(), t: 0, lies: 0 }); }
      return much; },
    step(dt) {
      if (last) { last.t += dt; const a = 0.46 * last.much * Math.exp(-last.t * 1.9), k = Math.sin(last.t * 9.2) * a; if (a < 0.004) { last = null; swing.fill(0); } else { swing[0] = last.tree.x; swing[1] = last.tree.z; swing[2] = last.nx * k + 1e-5; swing[3] = last.nz * k; } }
      for (let i = leaves.length - 1; i >= 0; i--) { const l = leaves[i]; l.t += dt; if (l.lies) { l.lies += dt; if (l.lies > REST) leaves.splice(i, 1); continue; } const k = 1 - Math.exp(-dt * 2.4); l.vy += (-l.fall - l.vy) * k; l.vx -= l.vx * k; l.vz -= l.vz * k; const s = Math.sin(l.t * l.w + l.a) * 0.7; l.x += (l.vx + s) * dt; l.z += (l.vz + Math.cos(l.t * l.w * 0.8 + l.b) * 0.6) * dt; l.y += l.vy * dt; const g = floor(l.x, l.z, 0.1) + 0.02; if (l.y < g) { l.y = g; l.lies = 1e-3; } } },
    clear() { leaves.length = 0; last = null; swing.fill(0); },
  };
}
export { REST };
