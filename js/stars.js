// The night page: which is the shortest loop through all these stars? One figure after the other joins itself, unless the reader does it by hand.
import { FIGURES } from './figures.js';
import { shortestTour } from './tour.js';
import { bayer } from './palette.js';

const PALE = '#cfd2ff', WHITE = '#fffaf0', GOLD = '#ffd257', ROSE = '#ff9dbd', DIM = '#8f95e0';
const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export const both = (el, zh, en) => el.replaceChildren(...[['zh', zh], ['en', en]].map(([lang, t]) => Object.assign(document.createElement('span'), { lang, textContent: t })));

export function createStars({ canvas, field, title, say, picks, solve, dust, onLit, still = false, cell = 3 }) {
  const g = canvas.getContext('2d'), found = new Set(), best = FIGURES.map(f => shortestTour(f.p.map(([x, y]) => ({ x, y }))));
  let W = 0, box = { x: 0, y: 0, s: 1 }, at = -1, pts = [], fill = [], order = [], phase = 'off', since = 0, clock = 0, run = 0, passed = 0, shown = false, mouse = null, drag = false, near = -1, dots = [], own = false, path = [], quiet = 0, struck = [], prompt = false, stay = 4;      // quiet: seconds since a hand was here; struck: when the line came to each star; prompt: the page has just been opened, and its first figure joins itself at once; stay: how long a figure is there before the next one comes

  /* ---- where things are, in cells ---- */
  const place = ([x, y]) => [Math.round((box.x + x * box.s) / cell), Math.round((box.y + y * box.s) / cell)];
  const px = i => ({ x: (pts[i][0] + 0.5) * cell, y: (pts[i][1] + 0.5) * cell });
  function lay() {
    if (at < 0 || !W) return; const f = FIGURES[at], xs = f.p.map(p => p[0]), ys = f.p.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    box.s = Math.min(room.w / Math.max(r - l, 120), room.h / Math.max(b - t, 84)); box.x = room.x + room.w / 2 - ((l + r) / 2) * box.s; box.y = room.y + room.h / 2 - ((t + b) / 2) * box.s; pts = f.p.map(place);
    fill = []; const P = pts, low = Math.max(...P.map(p => p[1])); for (let y = Math.min(...P.map(p => p[1])); y <= low; y++) { const cut = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y) cut.push(((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]); cut.sort((p, q) => p - q); for (let i = 1; i < cut.length; i += 2) for (let x = Math.ceil(cut[i - 1]); x < cut[i]; x++) fill.push(x, y, bayer(x, y)); }
    dots.forEach((d, i) => { const p = px(i); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; });
    title.style.left = box.x + ((l + r) / 2) * box.s + 'px'; title.style.top = box.y + b * box.s + 'px';
  }
  let room = { x: 0, y: 0, w: 1, h: 1 };

  /* ---- pixels ---- */
  function line(a, b, c, { gap = 4, dash = 0, part = 1 } = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy)), l = Math.hypot(dx, dy) || 1, cut = (gap / l) * n; g.fillStyle = c;
    for (let i = Math.ceil(cut); i <= (n - (part < 1 ? 0 : cut)) * part; i++) if (!dash || (i - Math.floor(clock * 9) + 4000) % (dash * 2) < dash) g.fillRect(Math.round(a[0] + (dx * i) / n), Math.round(a[1] + (dy * i) / n), 1, 1);
  }
  function star([x, y], r, c) { g.fillStyle = c; g.fillRect(x - r, y, 2 * r + 1, 1); g.fillRect(x, y - r, 1, 2 * r + 1); if (r > 1) g.fillRect(x - 1, y - 1, 3, 3); if (r > 4) { g.fillRect(x - 2, y - 1, 5, 3); g.fillRect(x - 1, y - 2, 3, 5); } }

  /* Between the map and the stars the film decides: `from`, places in the city, `k` how far they have risen, 0 … 1. It can run both ways at any moment, so nothing here depends on what was before. */
  let come = null;
  const unit = t => Math.min(1, Math.max(0, t)), risen = i => { const u = unit(come.k * 1.5 - (i / Math.max(come.from.length, pts.length)) * 0.5); return u * u * (3 - 2 * u); };
  /** Star i of the figure, or another stop of the map that only flies by, on its way. */
  function flown(i) { const { from } = come, p = from.length ? from[i % from.length] : null, q = pts[i] ?? [Math.round(p.x / cell + Math.sin(i * 9.7) * 46), -9 - (i % 5) * 7], x = p ? p.x / cell : q[0], y = p ? p.y / cell : canvas.height + 9, e = risen(i); return [Math.round(x + (q[0] - x) * e + Math.sin(e * Math.PI) * (i % 2 ? 1 : -1) * 16), Math.round(y + (q[1] - y) * e)]; }
  function draw() {
    g.clearRect(0, 0, canvas.width, canvas.height); if (at < 0 || (come && come.k <= 0)) return;
    const f = FIGURES[at], n = pts.length, lit = phase === 'lit', here = come ? unit((come.k - 0.74) / 0.26) : 1, k = lit ? (still ? 1 : ease(since / 0.5)) * here : 0, P = come ? pts.map((_, i) => flown(i)) : pts;      // here: how much of the lines there is; they go before the stars come down
    if (come) for (let i = n; i < come.from.length; i++) { const e = risen(i); if (e > 0 && e < 1) star(flown(i), 2, e < 0.5 ? GOLD : PALE); }
    if (lit) {                                                    // the figure itself, sprinkled in; a brighter band runs through it once
      const x0 = Math.min(...pts.map(p => p[0])), band = x0 + (since / 1.1) * (canvas.width * 0.7); g.fillStyle = 'rgba(255,214,130,.62)';
      for (let i = 0; i < fill.length; i += 3) { const glow = Math.max(0, 1 - Math.abs(fill[i] + fill[i + 1] * 0.5 - band) / 16); if (fill[i + 2] < 0.17 * k + glow * 0.55) g.fillRect(fill[i], fill[i + 1], 1, 1); }
      const a = (still ? 1 : ease((since - 0.15) / 0.8)) * here; if (a > 0) for (const q of f.art) for (let i = 1; i < q.length; i++) line(place(q[i - 1]), place(q[i]), PALE, { gap: 0, part: a });
    }
    const edges = lit || phase === 'join' ? path : order, tint = lit ? GOLD : phase === 'miss' ? ROSE : phase === 'join' ? GOLD : PALE;
    if (here > 0) { for (let i = 1; i < edges.length; i++) line(P[edges[i - 1]], P[edges[i]], tint, { part: here }); if (lit || phase === 'miss') line(P[edges[edges.length - 1]], P[edges[0]], tint, { part: here }); }
    if (phase === 'join' && !come) line(pts[path[path.length - 1]], head(), GOLD, { part: 0.999 });
    if (phase === 'play' && order.length && mouse && !come) { const last = pts[order[order.length - 1]], to = near >= 0 && !order.includes(near) ? pts[near] : [Math.round(mouse.x / cell), Math.round(mouse.y / cell)]; line(last, to, DIM, { dash: 2, gap: 3 }); }
    for (let i = 0; i < n; i++) {
      const wink = !still && Math.sin(clock * 2.1 + i * 2.4) > 0.55 ? 1 : 0; if (come) { const e = risen(i); if (e > 0) star(P[i], e > 0.9 ? 3 + wink : e > 0.12 ? 3 : 2, e < 0.5 || (here > 0.5 && (lit || phase === 'join')) ? GOLD : WHITE); continue; }
      const born = still ? 1 : phase === 'pop' ? (since - 0.1 - i * 0.055) / 0.22 : 1; if (born <= 0) continue; const been = edges.includes(i), start = edges[0] === i && phase === 'play', hit = phase === 'join' && been && clock - struck[i] < 0.16;
      star(pts[i], born < 1 ? 5 : (near === i && phase === 'play') || start || hit ? 4 + wink : lit ? 3 + wink : been && phase === 'play' ? 2 : 3 + wink, lit || start || (been && phase === 'join') ? GOLD : WHITE);
    }
  }
  /** The end of the line on its way round. */
  function head() { const o = best[at].order, a = pts[o[passed]], b = pts[o[(passed + 1) % o.length]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(1, run / d); return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k)]; }

  /* ---- the small star chart that keeps what has been found ---- */
  const thumbs = FIGURES.map((f, k) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; c.width = 30; c.height = 21; b.append(c); b.addEventListener('click', () => pick(k)); picks.append(b); return { b, c }; });
  function chart() { thumbs.forEach(({ b, c }, k) => {
    const f = FIGURES[k], t = c.getContext('2d'), s = 0.17, w = ([x, y]) => [Math.round(2 + x * s), Math.round(2 + y * s)], done = found.has(k); t.clearRect(0, 0, 30, 21); b.setAttribute('aria-current', k === at); b.setAttribute('aria-label', done ? `${f.zh} ${f.en}` : `第 ${k + 1} 个星座 Constellation ${k + 1}`);
    if (done) { t.fillStyle = GOLD; f.p.forEach((p, i) => { const a = w(p), e = w(f.p[(i + 1) % f.p.length]), n = Math.max(Math.abs(e[0] - a[0]), Math.abs(e[1] - a[1]), 1); for (let j = 0; j <= n; j++) t.fillRect(Math.round(a[0] + ((e[0] - a[0]) * j) / n), Math.round(a[1] + ((e[1] - a[1]) * j) / n), 1, 1); }); } else { t.fillStyle = PALE; f.p.forEach(p => { const a = w(p); t.fillRect(a[0], a[1], 1, 1); }); }
  }); }

  /* ---- turns ---- */
  /** The figure that comes next: one that has not been seen yet, if there is any. */
  const next = () => { const n = FIGURES.length; for (let i = 1; i <= n; i++) if (!found.has((at + i) % n)) return (at + i) % n; return (at + 1) % n; };
  function pick(k, there = false) {
    at = k; order = []; path = []; near = -1; own = false; since = quiet = 0; phase = still || there ? 'play' : 'pop'; title.classList.remove('on'); say.replaceChildren(); field.replaceChildren();
    dots = FIGURES[k].p.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dot'; b.setAttribute('aria-label', `星 ${i + 1} Star ${i + 1}`); b.addEventListener('click', e => { if (e.detail === 0) visit(i); }); field.append(b); return b; });
    lay(); chart(); solve.disabled = !still;
    if (!still) pts.forEach((_, i) => { const p = px(i); dust.add(p.x, p.y, { life: 0.5 + i * 0.05, size: 1, fall: 0 }); });
  }
  function join() { phase = 'join'; since = 0; run = 0; passed = 0; path = [best[at].order[0]]; struck = []; struck[path[0]] = clock; order = []; own = false; say.replaceChildren(); solve.disabled = true; }
  function light() {
    phase = 'lit'; since = 0; stay = prompt ? 7 : 4; prompt = false; path = own ? order.slice() : best[at].order.slice(); found.add(at); chart(); solve.disabled = true; const f = FIGURES[at]; both(title, f.zh, f.en); title.classList.add('on');
    if (own) both(say, '就是最短的一圈。', 'That is the shortest loop.'); else say.replaceChildren();
    if (still) return; for (let i = 0; i < pts.length; i++) { const p = px(i); dust.puff(p.x, p.y, { n: 9, speed: 120, reach: 4 }); } const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); onLit?.(m[0] * cell, m[1] * cell);
  }
  function visit(i) {
    quiet = 0; if (phase === 'miss') { order = []; phase = 'play'; } if (phase !== 'play') return; if (!order.length) say.replaceChildren();
    if (order.length > 1 && i === order[order.length - 1]) { order.pop(); return; } if (order.includes(i)) return;
    order.push(i); solve.disabled = false; const p = px(i); if (!still) dust.puff(p.x, p.y, { n: 7, speed: 90, reach: 3 }); if (order.length < pts.length) return;
    const P = FIGURES[at].p, l = order.reduce((s, v, k) => { const w = order[(k + 1) % order.length]; return s + Math.hypot(P[v][0] - P[w][0], P[v][1] - P[w][1]); }, 0), more = l / best[at].length - 1; own = true;
    if (more < 1e-6) light(); else { phase = 'miss'; since = 0; const n = Math.max(1, Math.round(more * 100)); both(say, `比最短的多绕了 ${n}%。`, `${n}% longer than the shortest.`); }
  }
  const locate = e => { quiet = 0; const r = field.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; let d = drag ? 30 : 44; near = -1; pts.forEach((_, i) => { const p = px(i), l = Math.hypot(p.x - mouse.x, p.y - mouse.y); if (l < d) { d = l; near = i; } }); };
  field.addEventListener('pointerdown', e => { locate(e); if (near >= 0) { drag = true; visit(near); } });
  field.addEventListener('pointermove', e => { locate(e); if (drag && near >= 0 && near !== order[order.length - 1]) visit(near); });
  addEventListener('pointerup', () => { drag = false; }); addEventListener('pointercancel', () => { drag = false; }); field.addEventListener('pointerleave', () => { mouse = null; near = -1; });
  solve.disabled = !still;      // it is there for those who join the stars themselves
  solve.addEventListener('click', () => { own = false; if (still) { order = []; light(); } else join(); });

  return {
    names: FIGURES.map(f => f.zh).join(''), get phase() { return phase; }, get found() { return found.size; }, /** Since the page was opened a figure has been joined. */ get done() { return shown && !prompt; }, /** Somebody is drawing a line with a finger. */ get busy() { return drag; }, pick, visit, best,
    /** `area`: where the figure may go, in pixels of the section. */
    resize(w, h, area) { W = w; room = area; canvas.width = Math.ceil(w / cell); canvas.height = Math.ceil(h / cell); canvas.style.width = canvas.width * cell + 'px'; canvas.style.height = canvas.height * cell + 'px'; lay(); if (still) draw(); },
    /** The map's stops fly up to be stars, or the stars come down to be stops again: `from` in pixels, `k` how far they are, 0 … 1. */
    rise(from, k) { if (phase === 'off') { at = next(); phase = 'play'; lay(); chart(); } come = { from, k }; title.classList.toggle('on', phase === 'lit' && k > 0.9); draw(); },
    /** The page has been opened, or the film has come back to it before it was left. */
    enter() { const there = !!come; come = null; if (shown) { title.classList.toggle('on', phase === 'lit'); return; } shown = true; prompt = !still; if (still) { pick(0); light(); } else if (there) pick(at, true); else pick(next()); },
    /** The page is not there any more: the next time it begins with another figure. */
    leave() { if (phase === 'off') return; phase = 'off'; come = mouse = null; shown = drag = prompt = false; order = []; path = []; near = -1; dots = []; field.replaceChildren(); say.replaceChildren(); title.classList.remove('on'); g.clearRect(0, 0, canvas.width, canvas.height); },
    tick(dt) {
      if (at < 0 || come) return; clock += dt; since += dt; quiet += dt; const n = pts.length;
      if (phase === 'pop' && since > 0.35 + n * 0.055) { phase = 'play'; since = 0; } if (phase === 'play' && !still && !order.length && (prompt ? !drag : since > 0.9 && quiet > (mouse ? 7 : 0.9))) join();      // nobody joins them by hand: they do it themselves
      if (phase === 'join') {
        const o = best[at].order; let go = dt * (best[at].length * box.s / cell) / (prompt ? 0.7 : 1.1);
        while (go > 0 && passed < o.length) { const a = pts[o[passed]], b = pts[o[(passed + 1) % o.length]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (run + go < d) { run += go; go = 0; } else { go -= d - run; run = 0; passed++; if (passed < o.length) { path.push(o[passed]); struck[o[passed]] = clock; } } }
        if (passed >= o.length) light();
      }
      if (phase === 'miss' && since > 2.6) { order = []; phase = 'play'; }
      if (phase === 'lit' && !still && since > stay && quiet > 1.2) pick(next());
      draw();
    },
  };
}
