// A visit to the floating island. While it hangs there the reader's own hands move the camera: it leans towards whatever the pointer
// is on, a click flies to that spot and another one back, a drag turns the island, two fingers do both. Small stars mark what is worth
// a closer look. The wheel and a swipe still turn the page, and then the camera is back before the film goes on.
import { spring } from './pages.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const LEAN = 0.06, LEAST = 8, TURN = 62, LOWER = -15, UPPER = 24, MIDDLE = [0, 0.05];      // how much closer it leans, 1 being where a click leads; metres to be seen at the very closest; how far the island turns and tilts by hand, in degrees: its back is not made for being looked at

/* What there is to find: where, how many metres of it one wants to see across and upright, how far the island turns and tilts for that, where its star is if not in the middle of it. */
const SIGHTS = [
  { say: '钟楼 The clock tower', p: [16.3, 25.0, -20.6], size: [17, 17], az: 0, el: -16, star: [15.6, 21.3, -19.9] },
  { say: '屋顶花园 The roof garden', p: [-31.2, 16.6, -23.9], size: [20, 15], az: 0, el: 0 },
  { say: '魔女的厨房 The kitchen of a witch', p: [-40, -1.8, -24.5], size: [7.4, 5.2], az: -34, el: -30 },
  { say: '地铁 The underground', p: [-40, -1.8, 1.8], size: [8.8, 5.8], az: -34, el: -30 },
  { say: '冰淇淋 The ice-cream kiosk', p: [-23.5, 3.0, 35.5], size: [13, 12], az: -6, el: -14, star: [-23.5, 5.6, 35.5] },
  { say: '很久以前的骨头 Bones of long ago', p: [-30.8, -1.8, 40], size: [8.6, 6.4], az: 34, el: -30 },
  { say: '酒窖 The wine cellar', p: [24.6, -1.8, 40], size: [7.4, 5.2], az: 34, el: -30 },
];

/**
 * `area`: the element that is touched. `see`: the camera: `spot(x, y)`: what lies there, [x, y, z] on the island, or null; `mark(p)`: where p is on the picture, { x, y, clear };
 * `deep`: how much larger things are after a click, as a logarithm; `close(w, h)`: how close one has to be to see that many metres. `drop()`: this touch does not turn a page after all.
 */
export function createVisit(area, { still, see, drop }) {
  let open = false, close = 0, speed = 0, want = 0, near = null, drift = [0, 0, 0], aim = null, place = [0, 0], pace = [0, 0], from = [0, 0], hold = null, az = 0, whirl = 0, el = 0, tip = 0, pose = null, here = null, drag = null, pair = null, moved = -1e9, at = -1e9, cursor = '', look = { x: 0, y: 0, tx: 0, ty: 0 }, shut = 9;
  const touch = new Map(), view = { k: 0, p: null, q: place, az: 0, el: 0 }, half = (x, y) => [(x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2], inside = () => want > LEAN;

  /** Closer to `p`, which the picture shows at (x, y). */
  function enter(p, x, y, k = 1) {
    if (!p) return false; if (!near || close < 0.004) { near = [...p]; drift = [0, 0, 0]; } if (!inside() && close < LEAN * 2) { place = half(x, y); pace = [0, 0]; }
    aim = p; want = k; hold = null; from = [look.tx, look.ty]; at = performance.now(); if (here) pose = null; here = null; return true;
  }
  /** The star next to (x, y), if there is one: they are small and move a little while the island leans. */
  const beside = (x, y) => { let best = null, least = 46; for (const s of SIGHTS) if (s.on && s.m) { const d = Math.hypot(s.m.x - x, s.m.y - y); if (d < least) { least = d; best = s; } } return best; };
  function leave() { want = 0; at = performance.now(); if (here) pose = { az: 0, el: 0 }; here = null; }
  function show(s) { if (!open) return; const m = see.mark(s.p); enter(s.p, m?.x ?? innerWidth / 2, m?.y ?? innerHeight / 2, see.close(...s.size)); here = s; pose = { az: s.az, el: s.el }; whirl = tip = 0; }

  if (!still) {
    for (const s of SIGHTS) { const b = s.b = document.createElement('button'); b.type = 'button'; b.className = 'sight'; b.setAttribute('aria-label', s.say); b.innerHTML = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z"/></svg>'; b.addEventListener('click', () => { if (performance.now() - moved > 250) show(s); }); area.append(b); }
    area.addEventListener('pointerdown', e => {
      if (!open || e.button) return; if (e.pointerType === 'touch') { touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touch.size === 2) { pinch(); return; } if (touch.size > 2) return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, az, el, on: false, touch: e.pointerType === 'touch', last: e.clientX, time: e.timeStamp }; whirl = 0;
    });
    addEventListener('pointermove', e => {
      const f = touch.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; if (pair) { spread(); return; } }
      if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) { if (drag.touch && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } if (drag.touch ? Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.1 : Math.hypot(dx, dy) < 6) return; Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, az, el }); pose = null; drop(); if (!drag.touch) area.setPointerCapture?.(e.pointerId); return; }
      const gain = 150 / Math.max(520, innerWidth), lowest = Math.min(LOWER, drag.el), side = Math.max(TURN, Math.abs(drag.az)); az = drag.az - dx * gain; if (Math.abs(az) > side) az = Math.sign(az) * (side + (Math.abs(az) - side) * 0.25); if (!drag.touch) el = clamp(drag.el + dy * gain, lowest, UPPER);
      const dt = (e.timeStamp - drag.time) / 1000; if (dt > 0.004) { whirl += ((-(e.clientX - drag.last) * gain) / dt - whirl) * 0.5; drag.last = e.clientX; drag.time = e.timeStamp; }
    }, { passive: true });
    const end = e => {
      touch.delete(e.pointerId); if (pair) { if (touch.size < 2) { pair = null; moved = performance.now(); from = [look.tx, look.ty]; hold = place.slice(); if (close > 0.3) want = clamp(close, 0.45, see.close(LEAST)); else leave(); } return; }
      if (drag?.id !== e.pointerId) return; if (drag.on) { moved = performance.now(); if (e.timeStamp - drag.time > 90) whirl = 0; from = [look.tx, look.ty]; hold = place.slice(); } else whirl = 0; drag = null;
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    area.addEventListener('click', e => { const now = performance.now(); if (!open || e.target.closest('a, button') || now - moved < 250) return; const star = beside(e.clientX, e.clientY); if (star) { show(star); return; } if (now - at < 350) return; if (inside()) leave(); else enter(see.spot(e.clientX, e.clientY), e.clientX, e.clientY); });
    /* two fingers on a trackpad come as a wheel with ctrl held down, in Safari as gestures */
    area.addEventListener('wheel', e => { if (!open || !e.ctrlKey) return; e.preventDefault(); grow(clamp(-e.deltaY * (e.deltaMode ? 0.3 : 0.011), -0.5, 0.5), e.clientX, e.clientY); }, { passive: false });
    let scale = 1; area.addEventListener('gesturestart', e => { if (!open || touch.size) return; e.preventDefault(); scale = 1; }); area.addEventListener('gesturechange', e => { if (!open || touch.size) return; e.preventDefault(); grow(Math.log(e.scale / scale), e.clientX, e.clientY); scale = e.scale; });
    addEventListener('keydown', e => {
      if (!open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; const k = e.key;
      if (k === 'Escape' || k === '-') { if (inside()) leave(); else return; } else if (k === '+' || k === '=') { if (!inside()) { const x = innerWidth / 2, y = innerHeight * 0.55; enter(see.spot(x, y), x, y); } } else if (k === 'ArrowLeft' || k === 'ArrowRight') { whirl = 0; pose = { az: clamp((pose?.az ?? az) + (k === 'ArrowLeft' ? -20 : 20), -TURN, TURN), el: pose?.el ?? el }; } else return; e.preventDefault();
    });
  }

  /** Closer to, or away from, the spot under (x, y), which stays where it is. */
  function grow(by, x, y) {
    const m = half(x, y), most = see.close(LEAST); if (!inside()) { if (by <= 0 || !enter(see.spot(x, y), x, y)) return; want = close; hold = m; } const was = want; want = clamp(want + by / see.deep, 0, most);
    hold = [0, 1].map(i => clamp(m[i] + ((hold ?? place)[i] - m[i]) * Math.exp((want - was) * see.deep), -1.3, 1.3)); from = [look.tx, look.ty]; if (want < 0.14 && by < 0) leave(); at = performance.now();
  }
  function pinch() { const [a, b] = [...touch.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, first = close < LEAN * 1.5, p = first ? see.spot(x, y) : near; drag = null; drop(); if (!p) return; near = [...p]; aim = p; drift = [0, 0, 0]; pose = null; if (first) place = half(x, y); pair = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, close, mid: half(x, y), place: place.slice() }; }
  function spread() { const [a, b] = [...touch.values()]; if (!b) return; close = clamp(pair.close + Math.log(Math.hypot(a.x - b.x, a.y - b.y) / pair.d) / see.deep, 0, see.close(LEAST)); speed = 0; pace = [0, 0]; const m = half((a.x + b.x) / 2, (a.y + b.y) / 2), k = Math.exp((close - pair.close) * see.deep); place = m.map((v, i) => clamp(v + (pair.place[i] - pair.mid[i]) * k, -1.6, 1.6)); }

  return {
    /** What the camera of the drive needs: how close (0 none, 1 after a click), to which spot, where on the picture that is, and how far the island is turned and tilted. */
    view, /** Fingers or the mouse are busy with the island. */ get busy() { return !!pair || !!drag?.on; },
    /** `free`: the island hangs there and nothing else goes on; `mouse`: the pointer, or null; `eyes`: the same, −0.5 … 0.5, `x` and `y` on their smooth way to `tx` and `ty`. */
    tick(dt, free, mouse, eyes) {
      if (still || (!free && shut > 2)) return; look = eyes; if (open && !free) { drag = pair = hold = here = null; pose = { az: 0, el: 0 }; touch.clear(); want = 0; } open = free; shut = open ? 0 : shut + dt;
      const idle = open && !inside() && !pair && !drag?.on, under = idle && mouse ? see.spot(mouse.x, mouse.y) : null; if (idle) { want = under ? LEAN : 0; if (under && close < LEAN * 1.8) { aim = under; if (!near || close < 0.004) { near = [...under]; drift = [0, 0, 0]; } } }
      let way = 0; if (near && aim) { const w = inside() ? 4.4 : 8; for (const i of [0, 1, 2]) [near[i], drift[i]] = spring(near[i], drift[i], aim[i], w, dt); way = far(near, aim); }
      if (!pair) {
        [close, speed] = spring(close, speed, inside() ? want - Math.min(want * 0.6, way / 45) : want, open ? 4.8 : 7, dt); if (want === 0 && close < 1e-4) close = speed = 0;      // from one spot to the next in an arc: a little back, across, and closer again
        if (drag?.on) pace = [0, 0]; else if (inside()) { const base = hold ?? MIDDLE, to = [0, 1].map(i => clamp(base[i] - ([look.x, look.y][i] - from[i]) * 1.5, -1.3, 1.3)); for (const i of [0, 1]) [place[i], pace[i]] = spring(place[i], pace[i], to[i], 5.4, dt); }
      }
      if (pose) { const w = open ? 4.6 : 7; [az, whirl] = spring(az, whirl, pose.az, w, dt); [el, tip] = spring(el, tip, pose.el, w, dt); if (Math.abs(az - pose.az) + Math.abs(el - pose.el) < 0.004) { [az, el] = [pose.az, pose.el]; whirl = tip = 0; pose = null; } } else if (!drag?.on && !here) { if (Math.abs(az) > TURN) [az, whirl] = spring(az, whirl, Math.sign(az) * TURN, 8, dt); else { az += whirl * dt; whirl *= Math.exp(-dt * 3.4); } }
      Object.assign(view, { k: close, p: near, q: place, az, el });
      for (const s of SIGHTS) { const m = s.m = see.mark(s.star ?? s.p), on = open && s !== here && !!m?.clear && m.x > 14 && m.y > 14 && m.x < innerWidth - 14 && m.y < innerHeight - 60; if (m) s.b.style.transform = `translate3d(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px,0)`; if (s.on !== on) { s.on = on; s.b.classList.toggle('on', on); } }
      const now = !open ? '' : drag?.on ? 'held' : inside() ? 'inside' : under ? 'over' : 'open'; if (now !== cursor) { cursor = now; if (now) area.dataset.visit = now; else delete area.dataset.visit; }
    },
  };
}
