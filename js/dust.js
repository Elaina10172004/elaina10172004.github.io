// Pixel dust: puffs when she changes shape, a few stars behind her broom, sparks along a line that is being drawn.
export const STARDUST = ['#ffd257', '#fff6df', '#ffb7c9', '#b9b8ff', '#ffe9a8'];

export function createDust(canvas, cell = 3) {
  const g = canvas.getContext('2d'), list = []; let dirty = false;
  const pick = a => a[(Math.random() * a.length) | 0];
  return {
    get busy() { return dirty || list.length > 0; },
    resize(w, h) { canvas.width = Math.ceil(w / cell); canvas.height = Math.ceil(h / cell); canvas.style.width = canvas.width * cell + 'px'; canvas.style.height = canvas.height * cell + 'px'; dirty = true; },
    /** One grain; `size` 0 is a single pixel, 1 and 2 are small crosses. */
    add(x, y, { vx = 0, vy = 0, life = 0.9, size = 0, color = pick(STARDUST), fall = 60, drag = 2.2 } = {}) { if (list.length < 600) list.push({ x, y, vx, vy, life, age: 0, size, color, fall, drag }); },
    /** A ball of cloud thrown up: `r` in cells, lit from above, shrinking as it goes. */
    ball(x, y, { vx = 0, vy = 0, r = 5, life = 1, light = '#fff', shade = '#ccc', fall = 260, drag = 1.6 } = {}) { list.push({ x, y, vx, vy, life, age: 0, size: 0, color: light, shade, r, fall, drag }); },
    /** A burst that hides a change of shape. */
    puff(x, y, { n = 54, speed = 230, reach = 26, colors = STARDUST } = {}) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.25 + Math.random() ** 1.5), r = Math.random() * reach; this.add(x + Math.cos(a) * r, y + Math.sin(a) * r, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.45 + Math.random() * 0.75, size: Math.random() < 0.3 ? 2 : Math.random() < 0.5 ? 1 : 0, color: pick(colors), fall: 90, drag: 3.4 }); }
    },
    tick(dt) {
      if (!list.length && !dirty) return; g.clearRect(0, 0, canvas.width, canvas.height); dirty = list.length > 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; p.age += dt; if (p.age >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
        const k = Math.exp(-dt * p.drag); p.vx *= k; p.vy = p.vy * k + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const left = 1 - p.age / p.life, s = left < 0.3 ? 0 : left < 0.6 ? Math.min(1, p.size) : p.size, x = Math.floor(p.x / cell), y = Math.floor(p.y / cell);
        if (p.r) { const q = p.r * Math.min(1, left * 1.7); for (let j = -Math.ceil(q); j <= q; j++) { const h = Math.round(Math.sqrt(Math.max(0, q * q - j * j))), low = j > q * 0.15; if (!h) continue; g.fillStyle = p.color; g.fillRect(x - h, y + j, 2 * h, 1); if (low) { g.fillStyle = p.shade; if (j > q * 0.5) g.fillRect(x - h, y + j, 2 * h, 1); else for (let i = -h + ((y + j + x - h) & 1); i < h; i += 2) g.fillRect(x + i, y + j, 1, 1); } } continue; }
        g.fillStyle = p.color; if (s) { g.fillRect(x - s, y, 2 * s + 1, 1); g.fillRect(x, y - s, 1, 2 * s + 1); } else g.fillRect(x, y, 1, 1);
      }
    },
  };
}
