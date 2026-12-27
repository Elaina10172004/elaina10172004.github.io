// The small map in the upper left corner: a round piece cut out of the big one she has come down from. Wherever she goes is up. There are the streets, the river running under its
// bridges, the golden line and the star at its end, and whoever else is on the road; the rim fills with gold as the star comes nearer, on the first trip as home does.
import { WIDE } from './rules.js';
import { fromRF } from '../drive/city.js';
import { STAR } from '../walk.js';

const TAU = Math.PI * 2, CELL = 256, FROM = -2.2, TO = 2.2, FACE = 0.83, RIM = 0.925, BACK = 0.36, NEAR = 0.44, FAR = 0.27, FULL = 84;      // the rim runs like the one of the dial; its parts and where she is, for a radius of 1; how many pixels a metre has while she stands and while she flies along, on a map of the full size
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
const GROUND = '#1b1650', LAWN = '#1f4a5c', WATER = '#3563d8', QUAY = '#8fa6ff', ROADS = ['#463f97', '#5a52ae', '#8b81da', '#c2b8ff'], GOLD = '#ffd257', INK = '#3b2468', CREAM = '#fff6e2';
const star = new Path2D(STAR), body = new Path2D('M-2.600-8.200C-4.400-8.200-4.900-6.800-4.900-5V5C-4.900 7.100-4.100 8.200-2.400 8.200H2.400C4.100 8.200 4.900 7.100 4.900 5V-5C4.900-6.800 4.400-8.200 2.600-8.200Z'), pane = new Path2D('M-3.700-1.300C-1.900-3.300 1.900-3.300 3.700-1.300L3.200-.1C1.500-1.100-1.500-1.100-3.200-.1Z'), cabin = new Path2D('M-3.300-.2C-1.500-1.200 1.500-1.200 3.300-.2V4.800C3.300 5.900 2.800 6.300 2 6.300H-2C-2.800 6.300-3.300 5.900-3.300 4.800Z'), roof = new Path2D('M0-9L8.500-1.500H6.200V7.500H-6.200V-1.500H-8.500Z');

export function createChart() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.className = 'compass'; canvas.setAttribute('aria-hidden', 'true');
  let net = null, cells = null, lawns = null, size = 0, dpr = 0, zoom = NEAR, time = 0, goal = null, whole = 1, full = 0, turn = 0;

  /** Every street once, in the cell where its middle lies; the big parks as they were laid out. */
  function survey(n) {
    net = n; cells = new Map(); const { xy, ends, kind, m } = n;
    for (let e = 0; e < m; e++) { const a = ends[e * 2] * 2, b = ends[e * 2 + 1] * 2, k = key((xy[a] + xy[b]) / 2, (xy[a + 1] + xy[b + 1]) / 2); let c = cells.get(k); if (!c) cells.set(k, c = [null, null, null, null]); const p = c[kind[e]] ??= new Path2D(); p.moveTo(xy[a], xy[a + 1]); p.lineTo(xy[b], xy[b + 1]); }
    lawns = (n.parks ?? []).map(([r, f, w, h, q]) => { const p = new Path2D(), [X, Z] = fromRF(r, f); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, d = 1 + 0.07 * Math.sin(3 * a + r), u = Math.cos(a) * w * d, v = Math.sin(a) * h * d, at = fromRF(r + u * Math.cos(q) - v * Math.sin(q), f + u * Math.sin(q) + v * Math.cos(q)); i ? p.lineTo(...at) : p.moveTo(...at); } p.closePath(); return { p, x: X, z: Z, r: Math.max(w, h) * 1.1 }; }); }
  /** The river as far as it can be seen: its two banks, and lines that drift down with it. */
  function river(x, z, reach) {
    const { p, half } = net.river, n = p.length, side = (i, w) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[i][0] - (b[1] - a[1]) / l * half[i] * w, p[i][1] + (b[0] - a[0]) / l * half[i] * w]; }, near = i => Math.hypot(p[i][0] - x, p[i][1] - z) < reach + half[i] + 60;
    for (let i = 0; i < n; i++) { if (!near(i)) continue; let j = i; while (j + 1 < n && near(j + 1)) j++; if (j > i) { g.beginPath(); for (let k = i; k <= j; k++) g.lineTo(...side(k, 1)); for (let k = j; k >= i; k--) g.lineTo(...side(k, -1)); g.closePath(); g.fillStyle = WATER; g.fill(); g.lineWidth = 7; g.strokeStyle = QUAY; g.stroke();
      g.lineWidth = 6; g.strokeStyle = 'rgba(196,214,255,.55)'; for (const [w, a, b, v] of [[-0.62, 34, 78, 21], [-0.18, 58, 96, 30], [0.24, 40, 70, 26], [0.66, 52, 104, 19]]) { g.setLineDash([a, b]); g.lineDashOffset = -time * v - i * 24; g.beginPath(); for (let k = i; k <= j; k++) g.lineTo(...side(k, w)); g.stroke(); } g.setLineDash([]); } i = j; } }
  /** A sign that stays upright, `r` pixels for its ten units. */
  const sign = (p, x, y, r, fill, line = INK) => { g.save(); g.translate(x, y); g.scale(r / 10, r / 10); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = line; g.stroke(p); g.fillStyle = fill; g.fill(p); g.restore(); };
  /** Where the time begins: squares across her street from one post to the other. */
  const gate = (x, y, a, r) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(r / 10, r / 10); g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-4, -13.500, 8, 27); g.fillRect(-4, -13.500, 8, 27); g.fillStyle = CREAM; for (let i = 0; i < 6; i++) g.fillRect(i % 2 ? 0 : -4, -13.500 + i * 4.500, 4, 4.500); g.lineWidth = 2.6; for (const v of [-15, 15]) { g.beginPath(); g.arc(0, v, 3.6, 0, TAU); g.stroke(); g.fillStyle = GOLD; g.fill(); } g.restore(); };
  const arc = (r, a, b, w, c) => { g.beginPath(); g.arc(0, 0, r, a - Math.PI / 2, b - Math.PI / 2); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };

  return {
    canvas, /** The page has another size, or another hand holds it. */ fit() { size = 0; }, /** She has just come down. */ reset() { goal = null; full = 0; turn = NaN; },
    /** `trip`: the first trip is on, or its time is still being shown. */
    draw(run, dt, trip) {
      if (net !== run.net) survey(run.net); if (!size || dpr !== (devicePixelRatio || 1)) { size = canvas.clientWidth; dpr = devicePixelRatio || 1; const n = Math.round(size * Math.min(3, Math.max(1.5, dpr))); if (!size) return; if (canvas.width !== n) canvas.width = canvas.height = n; }
      const { car, chase, tour, way } = run, R = size / 2, scale = canvas.width / size, face = R * FACE, u = face / (FULL * FACE), v = Math.hypot(car.vx, car.vz); time += dt; zoom += (mix(NEAR, FAR, clamp(v / 46, 0, 1)) - zoom) * (1 - Math.exp(-dt * 1.6)); turn = chase.yaw - Math.PI / 2;
      const k = zoom * u, hy = face * BACK, reach = (face * (1 + BACK)) / k, C = Math.cos(turn), S = Math.sin(turn), /* from the city to the paper, her place at (0, hy) */ at = (x, z) => { const dx = (x - car.x) * k, dz = (z - car.z) * k; return [dx * C - dz * S, dx * S + dz * C + hy]; }, city = () => g.setTransform(C * k * scale, S * k * scale, -S * k * scale, C * k * scale, (R - (car.x * C - car.z * S) * k) * scale, (R + hy - (car.x * S + car.z * C) * k) * scale), page = () => g.setTransform(scale, 0, 0, scale, R * scale, R * scale);
      page(); g.clearRect(-R, -R, size, size); g.lineCap = g.lineJoin = 'round'; g.save(); g.beginPath(); g.arc(0, 0, face, 0, TAU); g.clip(); g.globalAlpha = 0.9; g.fillStyle = GROUND; g.fillRect(-R, -R, size, size); g.globalAlpha = 1;
      city(); g.fillStyle = LAWN; for (const l of lawns) if (Math.hypot(l.x - car.x, l.z - car.z) < l.r + reach) g.fill(l.p); river(car.x, car.z, reach);
      { const list = []; for (let X = Math.floor((car.x - reach) / CELL - 0.3); X <= (car.x + reach) / CELL + 0.3; X++) for (let Z = Math.floor((car.z - reach) / CELL - 0.3); Z <= (car.z + reach) / CELL + 0.3; Z++) { const c = cells.get(X * 4096 + Z); if (c) list.push(c); } g.lineCap = 'butt'; for (let i = 0; i < 4; i++) { g.lineWidth = Math.max(WIDE[i] * 2, 1.7 / k); g.strokeStyle = ROADS[i]; g.lineCap = i < 3 ? 'round' : 'butt'; for (const c of list) if (c[i]) g.stroke(c[i]); } g.lineCap = 'round'; }
      /* the way that is still before her */
      let rest = 0; if (way) { const { line } = way, first = Math.max(0, run.along); let s = 0, on = false; g.beginPath(); for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az); if (s + l > first) { if (!on) { on = true; const t = clamp((first - s) / l, 0, 1); g.moveTo(car.x, car.z); g.lineTo(mix(ax, bx, Math.min(1, t + 6 / l)), mix(az, bz, Math.min(1, t + 6 / l))); } g.lineTo(bx, bz); } s += l; } rest = Math.max(0, s - first); g.lineWidth = 9 * u / k; g.strokeStyle = 'rgba(255,190,80,.30)'; g.stroke(); g.lineWidth = 4.2 * u / k; g.strokeStyle = GOLD; g.stroke(); }
      page();
      /* whoever else is there */
      for (const q of run.traffic.cars) { const [x, y] = at(q.x, q.z); if (x * x + y * y > (face + 5) ** 2) continue; g.save(); g.translate(x, y); g.rotate(turn - q.yaw + Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 1.9 * u, (q.long > 3 ? 4.2 : 3) * u, 0, 0, TAU); g.lineWidth = 1.7 * u; g.strokeStyle = GROUND; g.stroke(); g.fillStyle = '#ffd9e6'; g.fill(); g.restore(); }
      { const [x, y] = at(0, 0); if (Math.hypot(x, y) < face + 12) sign(roof, x, y, 7.5 * u, CREAM); }
      const other = run.shade; if (other) { const [x, y] = at(other.x, other.z); if (x * x + y * y < (face + 8) ** 2) { g.globalAlpha = 0.95; g.beginPath(); g.arc(x, y, 5 * u, 0, TAU); g.lineWidth = 2.6 * u; g.strokeStyle = CREAM; g.stroke(); g.fillStyle = other.hue; g.fill(); g.globalAlpha = 1; } }
      /* the gate, or the star; one that lies beyond the rim waits there, in its direction */
      if (run.goal) { let [x, y] = at(run.goal.x, run.goal.z); const d = Math.hypot(x, y), m = face - 9 * u, far = d > m, t = (time * 0.7) % 1; if (far) { x *= m / d; y *= m / d; } else { g.beginPath(); g.arc(x, y, (5 + 15 * t) * u, 0, TAU); g.lineWidth = 2 * u; g.strokeStyle = `rgba(255,214,110,${(0.9 * (1 - t)).toFixed(3)})`; g.stroke(); } if (run.goal.gate) { const [, , ux, uz] = tour.route.at(tour.gate); gate(x, y, Math.atan2(ux * S + uz * C, ux * C - uz * S), (far ? 8 : 10) * u); } else sign(star, x, y, (far ? 8.5 : 10.5 + 0.8 * Math.sin(time * 3)) * u, GOLD); }
      /* she herself, with her lamps on */
      { g.save(); g.translate(0, hy); g.rotate(turn - car.yaw + Math.PI / 2); g.scale(u, u); const f = g.createRadialGradient(0, -6, 2, 0, -6, 44); f.addColorStop(0, 'rgba(255,240,190,.62)'); f.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(0, -4); g.arc(0, -6, 44, -Math.PI / 2 - 0.44, -Math.PI / 2 + 0.44); g.closePath(); g.fill(); g.scale(1.12, 1.12); g.lineWidth = 3.8; g.strokeStyle = CREAM; g.stroke(body); g.lineWidth = 1.3; g.strokeStyle = INK; g.stroke(body); g.fillStyle = '#ffc93c'; g.fill(body); g.fillStyle = '#fff0cf'; g.fill(cabin); g.fillStyle = '#7fa6ff'; g.fill(pane); g.fillStyle = INK; g.beginPath(); g.ellipse(-0.6, 2.7, 2.9, 2.6, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-1.6, 1.9); g.lineTo(0.7, 2.1); g.lineTo(1.5, 5); g.closePath(); g.fillStyle = '#7a62c8'; g.fill(); g.restore(); }
      g.restore(); page(); g.beginPath(); g.arc(0, 0, face, 0, TAU); g.lineWidth = 1.5; g.strokeStyle = CREAM; g.stroke();
      /* the rim */
      const { long, stars } = tour.route, r = R * RIM, to = s => FROM + (TO - FROM) * clamp(s, 0, 1); if (!trip && run.goal !== goal && rest) { goal = run.goal; whole = Math.max(rest, 60); } const share = tour.on ? tour.s / long : trip ? 1 : rest ? clamp(1 - rest / whole, 0, 1) : 0; full += (share - full) * (1 - Math.exp(-dt * (share < full - 0.2 ? 5 : 9)));
      arc(r, FROM, TO, 5.2 * u, 'rgba(38,24,84,.62)'); if (full > 0.002) arc(r, FROM, to(full), 3 * u, GOLD); if (trip) { for (const q of stars) { const a = to(q.s / long), got = tour.s > q.s - 4; g.beginPath(); g.arc(Math.sin(a) * r, -Math.cos(a) * r, (got ? 2.5 : 2.1) * u, 0, TAU); g.fillStyle = got ? '#fff3c4' : 'rgba(255,246,226,.85)'; g.fill(); } if (other) { const a = to(other.s / long); g.beginPath(); g.arc(Math.sin(a) * r, -Math.cos(a) * r, 3.9 * u, 0, TAU); g.lineWidth = 1.8 * u; g.strokeStyle = CREAM; g.stroke(); g.fillStyle = other.hue; g.fill(); } }
    },
  };
}
