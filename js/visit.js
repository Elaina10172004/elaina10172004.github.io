// A visit to the floating island. While it hangs there it is in the reader's hands: whoever holds it down turns it, all the way round and
// up and down; a line beside it brings one closer or farther away, two fingers do both. A click flies to a spot, small stars mark what is
// worth it. The wheel and a swipe still turn the page, and then the camera is back before the film goes on.
import { spring } from './pages.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), round = a => 360 * Math.round(a / 360);
const LEAN = 0.075, LEAST = 8, FAR = 0.6, REST = 0.2, MIDDLE = [0, 0.05], HEART = [0, 1, 0], HOLD = 230;      // how much closer it leans towards the pointer (all of this as logarithms); metres to be seen at the very closest; how much farther away one can go; where on the line the island is as the film leaves it; where a spot comes to lie; the middle of the junction; from when on a finger holds and does not tap

/* What there is to find: where, how many metres of it one wants to see across and upright, how far the island turns and tilts for that, where its star is if not in the middle of it. */
const SIGHTS = [
  { say: '钟楼 The clock tower', p: [16.3, 25.0, -20.6], size: [17, 17], az: 0, el: -16, star: [15.6, 21.3, -19.9] },
  { say: '屋顶花园 The roof garden', p: [-31.2, 16.6, -23.9], size: [20, 15], az: 0, el: 0 },
  { say: '魔女的厨房 The kitchen of a witch', p: [-40, -1.8, -24.5], size: [7.4, 5.2], az: -34, el: -30 },
  { say: '地铁 The underground', p: [-40, -1.8, 1.8], size: [8.8, 5.8], az: -34, el: -30 },
  { say: '冰淇淋 The ice-cream kiosk', p: [-23.5, 3.0, 35.5], size: [13, 12], az: -6, el: -14, star: [-23.5, 5.6, 35.5] },
  { say: '很久以前的骨头 Bones of long ago', p: [-30.8, -1.8, 40], size: [8.6, 6.4], az: 34, el: -30 },
  { say: '酒窖 The wine cellar', p: [24.6, -1.8, 40], size: [7.4, 5.2], az: 34, el: -30 },
  /* the other half, for whoever turns it round */
  { say: '后院 The yard', p: [35.6, 2.6, 27.2], size: [21, 14], az: 134, el: -10, star: [35.7, 2.6, 28.5], back: true },
  { say: '鼹鼠的家 Where the mole lives', p: [40, -2.0, 30.6], size: [7.4, 5.2], az: 146, el: -30, back: true },
  { say: '终点站 The end of the line', p: [41, -1.7, 1.7], size: [9.4, 6.2], az: 146, el: -28, back: true },
  { say: '地下的书房 A library underground', p: [40, -1.95, -25.9], size: [8.2, 5.2], az: 128, el: -30, back: true },
  { say: '龙的宝藏 What the dragon guards', p: [25.4, -1.9, -40], size: [7.8, 5.2], az: 236, el: -30, back: true },
  { say: '观景台 The landing stage', p: [-26.5, 1.2, -41.6], size: [10, 7.4], az: 218, el: -16, star: [-26.5, 0.9, -43.6], back: true },
  { say: '会发光的蘑菇 Mushrooms that glow', p: [-33.6, -2.0, -40], size: [8.4, 5.2], az: 218, el: -30, back: true },
  { say: '倒挂的水晶 Crystals underneath', p: [-3, -29, 2], size: [30, 19], az: 0, el: -46, star: [-3, -33.4, 2], among: 7, back: true },
];
const STAR = 'M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z';

/**
 * `area`: the element that is touched. `see`: the camera: `spot(x, y)`: what lies there, [x, y, z] on the island, or null; `mark(p, among)`: where p is on the picture, { x, y, clear }, clear also if something that stands no more than so many metres in front of it is in the way;
 * `deep`: how much larger things are after a click, as a logarithm; `reach(w, h)`: the same for somebody who wants to see that many metres; `tilt(p, el, from)`: how far down and up it may be tilted, in degrees, for somebody who looks at p from near by, has tilted it by el and comes from a place where all was well; `whole`: whether the back of the island is there already. `drop()`: this touch does not turn a page after all.
 */
export function createVisit(area, { still, see, drop }) {
  let open = false, near_ = 0, speed = 0, level = 0, near = null, drift = [0, 0, 0], aim = null, place = [0, 0], pace = [0, 0], from = [0, 0], hold = null, az = 0, whirl = 0, el = 0, tip = 0, pose = null, home = null, here = null, drag = null, pair = null, slid = false, timer = 0, moved = -1e9, at = -1e9, cursor = '', over = false, lit = null, look = { x: 0, y: 0, tx: 0, ty: 0 }, shut = 9, sound = 0;      // near_: how close the camera is, level: how close it should be, both as a logarithm; 0 is where the film has left it
  const touch = new Map(), view = { free: false, foot: null, k: 0, far: 0, p: null, q: place, az: 0, el: 0 }, half = (x, y) => [(x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2], most = () => see.reach(LEAST), least = -Math.log(1 + FAR), gain = () => clamp(240 / Math.min(innerWidth, innerHeight), 0.24, 0.55);

  /** Closer to `p`, which the picture shows at (x, y). */
  function enter(p, x, y, k = see.deep) {
    if (!p) return false; if (!near || near_ < 0.006) { near = [...p]; drift = [0, 0, 0]; } if (!(level > 0) && near_ < LEAN * 2) { place = half(x, y); pace = [0, 0]; }
    aim = p; level = clamp(k, 0.02, most()); hold = null; from = [look.tx, look.ty]; at = performance.now(); here = null; return true;
  }
  /** What to come closer to if nobody says: the middle of the junction, or from below the rock under it. */
  const middle = () => { const { x, y } = see.mark(HEART) ?? { x: innerWidth / 2, y: innerHeight / 2 }, p = see.spot(x, y); return [p?.[1] < -0.3 ? p : HEART, x, y]; }, bounds = () => { const b = see.tilt(level > 0 || near_ > 0.02 ? near : null, el, sound); sound = clamp(el, ...b); return b; }, give = v => 1.2 * (1 - Math.exp(-v / 9));
  /** The star next to (x, y), if there is one: they are small and move a little while the island leans. */
  const beside = (x, y) => { let best = null, near = 46; for (const s of SIGHTS) if (s.on && s.m) { const d = Math.hypot(s.m.x - x, s.m.y - y); if (d < near) { near = d; best = s; } } return best; };
  /** Back to the whole island, and to how it was turned before. */
  function leave() { level = 0; at = performance.now(); if (home) pose = { ...home }; here = home = null; }
  function show(s) { if (!open) return; const m = see.mark(s.p), was = home ?? { az, el }; enter(s.p, m?.x ?? innerWidth / 2, m?.y ?? innerHeight / 2, see.reach(...s.size)); here = s; home = was; pose = { az: s.az + round(az - s.az), el: s.el }; whirl = tip = 0; }
  /** As close as this, to what one is looking at already or to the middle. */
  function zoom(k) { k = clamp(k, least, most()); if (Math.abs(k) < 0.07) k = 0; if (k > 0 && !(level > 0)) enter(...middle(), k); else if (k <= 0) { leave(); level = k; } else { level = k; at = performance.now(); } }

  /* the line beside the island: a star slides on it */
  let line = null, knob = null, long = 1, upright = true, shown = -1; const share = k => (k < 0 ? REST * (1 - k / least) : REST + (1 - REST) * Math.min(1, k / most())), reverse = v => (v < REST ? least * (1 - v / REST) : (most() * (v - REST)) / (1 - REST)), step = d => zoom(reverse(clamp(share(level) + d, 0, 1)));
  const measure = () => { if (!line) return; const r = line.getBoundingClientRect(); upright = r.height > r.width; long = upright ? r.height : r.width; line.setAttribute('aria-orientation', upright ? 'vertical' : 'horizontal'); shown = -1; };

  if (!still) {
    for (const s of SIGHTS) { const b = s.b = document.createElement('button'); b.type = 'button'; b.className = 'sight'; b.setAttribute('aria-label', s.say); b.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${STAR}"/></svg>`; b.addEventListener('click', e => { if (performance.now() - moved > 250) show((e.detail && beside(e.clientX, e.clientY)) || s); }); area.append(b); }      // where two of them touch, the one that is pointed at
    const bar = view.bar = document.createElement('div'); bar.className = 'zoom'; bar.innerHTML = `<button type="button" aria-label="放大 Closer"><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M-5 0H5M0-5V5"/><path d="M-5 0H5M0-5V5"/></svg></button><div role="slider" tabindex="0" aria-label="放大缩小 Zoom" aria-valuemin="0" aria-valuemax="100"><i></i><b><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${STAR}"/></svg></b></div><button type="button" aria-label="缩小 Farther"><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M-5 0H5"/><path d="M-5 0H5"/></svg></button>`;
    line = bar.children[1]; knob = line.querySelector('b'); area.append(bar); addEventListener('resize', measure); bar.children[0].addEventListener('click', () => step(0.2)); bar.children[2].addEventListener('click', () => step(-0.2));
    const slide = e => { const r = line.getBoundingClientRect(); zoom(reverse(clamp(upright ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width, 0, 1))); };
    line.addEventListener('pointerdown', e => { if (!open || e.button) return; slid = true; line.setPointerCapture(e.pointerId); slide(e); }); line.addEventListener('pointermove', e => { if (slid) slide(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) line.addEventListener(n, () => { slid = false; });
    line.addEventListener('keydown', e => { const d = { ArrowUp: 0.08, ArrowRight: 0.08, ArrowDown: -0.08, ArrowLeft: -0.08, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); step(d); } });

    /* held down it turns with the hand */
    const begin = (x, y, id) => { Object.assign(drag, { on: true, x, y, az, el, lastX: x, lastY: y }); pose = home = null; whirl = tip = 0; drop(); if (!drag.touch) area.setPointerCapture?.(id); };
    area.addEventListener('pointerdown', e => {
      if (!open || e.button || e.target.closest?.('.zoom')) return; clearTimeout(timer); if (e.pointerType === 'touch') { touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touch.size === 2) { pinch(); return; } if (touch.size > 2) return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType === 'touch', since: e.timeStamp, time: e.timeStamp }; whirl = tip = 0; if (drag.touch) timer = setTimeout(() => { if (drag && !drag.on) { const f = touch.get(drag.id) ?? drag; begin(f.x, f.y, drag.id); } }, HOLD);      // a finger that rests holds the island, whichever way it goes from there
    });
    addEventListener('pointermove', e => {
      over = e.pointerType !== 'touch' && e.target instanceof Element && area.contains(e.target) && !e.target.closest('.zoom');
      const f = touch.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; if (pair) { spread(); return; } }
      if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) { if (drag.touch && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; clearTimeout(timer); return; } if (drag.touch ? Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.1 : Math.hypot(dx, dy) < 3) return; clearTimeout(timer); begin(e.clientX, e.clientY, e.pointerId); return; }
      const g = gain(), [lo, hi] = bounds(), to = drag.el + dy * g * 0.8; az = drag.az - dx * g; el = to < lo ? lo - give(lo - to) : to > hi ? hi + give(to - hi) : to;
      const dt = (e.timeStamp - drag.time) / 1000; if (dt > 0.004) { whirl += ((-(e.clientX - drag.lastX) * g) / dt - whirl) * 0.5; tip += (((e.clientY - drag.lastY) * g * 0.8) / dt - tip) * 0.5; drag.lastX = e.clientX; drag.lastY = e.clientY; drag.time = e.timeStamp; }
    }, { passive: true });
    const end = e => {
      clearTimeout(timer); touch.delete(e.pointerId); if (pair) { if (touch.size < 2) { pair = null; moved = performance.now(); from = [look.tx, look.ty]; hold = place.slice(); zoom(near_); } return; }
      if (drag?.id !== e.pointerId) return; if (drag.on) { moved = performance.now(); if (e.timeStamp - drag.time > 80) whirl = tip = 0; from = [look.tx, look.ty]; hold = place.slice(); } else { whirl = tip = 0; if (e.timeStamp - drag.since > 320) moved = performance.now(); } drag = null;      // held but not moved: not a click either
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    area.addEventListener('click', e => {
      const now = performance.now(), { clientX: x, clientY: y } = e; if (!open || e.target.closest('a, button, .zoom') || now - moved < 250) return; const star = beside(x, y); if (star) { show(star); return; } if (now - at < 350) return;
      const p = see.spot(x, y); if (!(level > 0)) { if (p) enter(p, x, y); } else if (p && far(p, aim) > 6 * Math.exp(see.deep - level)) { enter(p, x, y, Math.max(level, see.deep * 0.8)); } else leave();      // elsewhere: over there; the same spot again, or the sky: back
    });
    /* two fingers on a trackpad come as a wheel with ctrl held down, in Safari as gestures */
    area.addEventListener('wheel', e => { if (!open || !e.ctrlKey) return; e.preventDefault(); grow(clamp(-e.deltaY * (e.deltaMode ? 0.3 : 0.011), -0.5, 0.5), e.clientX, e.clientY); }, { passive: false });
    let scale = 1; area.addEventListener('gesturestart', e => { if (!open || touch.size) return; e.preventDefault(); scale = 1; }); area.addEventListener('gesturechange', e => { if (!open || touch.size) return; e.preventDefault(); grow(Math.log(e.scale / scale), e.clientX, e.clientY); scale = e.scale; });
    addEventListener('keydown', e => {
      if (!open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; const k = e.key;
      if (k === 'Escape') { if (!level && Math.abs(az - round(az)) + Math.abs(el) < 0.5) return; if (!here) pose = { az: round(az), el: 0 }; leave(); } else if (k === '+' || k === '=') step(0.2); else if (k === '-' || k === '_') step(-0.2); else if (k === 'ArrowLeft' || k === 'ArrowRight') { whirl = 0; pose = { az: (pose?.az ?? az) + (k === 'ArrowLeft' ? -30 : 30), el: pose?.el ?? el }; } else return; e.preventDefault();
    });
  }

  /** Closer to, or away from, the spot under (x, y), which stays where it is. */
  function grow(by, x, y) {
    if (!(level > 0)) { if (by <= 0 || level < 0) { level = clamp(level + by, least, 0); at = performance.now(); return; } if (!enter(see.spot(x, y), x, y)) return; level = Math.max(0.02, near_); hold = half(x, y); }
    const m = half(x, y), was = level; level = clamp(level + by, 0, most()); hold = [0, 1].map(i => clamp(m[i] + ((hold ?? place)[i] - m[i]) * Math.exp(level - was), -1.3, 1.3)); from = [look.tx, look.ty]; if (level < 0.12 && by < 0) leave(); at = performance.now();
  }
  function pinch() { const [a, b] = [...touch.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, first = near_ < LEAN * 1.5, p = first ? see.spot(x, y) ?? middle()[0] : near; drag = null; drop(); near = [...p]; aim = p; drift = [0, 0, 0]; pose = null; if (first) place = half(x, y); pair = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: near_, mid: half(x, y), place: place.slice() }; }
  function spread() { const [a, b] = [...touch.values()]; if (!b) return; near_ = level = clamp(pair.k + Math.log(Math.hypot(a.x - b.x, a.y - b.y) / pair.d), least, most()); speed = 0; pace = [0, 0]; const m = half((a.x + b.x) / 2, (a.y + b.y) / 2), k = Math.exp(near_ - pair.k); place = m.map((v, i) => clamp(v + (pair.place[i] - pair.mid[i]) * k, -1.6, 1.6)); }

  return {
    /** What the camera of the drive needs: how close (0 none, 1 after a click), to which spot, where on the picture that is, how much farther away, and how far the island is turned and tilted. */
    view, /** Fingers or the mouse are busy with the island. */ get busy() { return !!pair || !!drag?.on || slid; },
    /** `free`: the island hangs there and nothing else goes on; `mouse`: the pointer, or null; `eyes`: the same, −0.5 … 0.5, `x` and `y` on their smooth way to `tx` and `ty`. */
    tick(dt, free, mouse, eyes) {
      if (still || (!free && shut > 2)) return; look = eyes; if (open && !free) { clearTimeout(timer); drag = pair = hold = here = home = null; slid = false; az -= round(az); pose = { az: 0, el: 0 }; touch.clear(); level = 0; } if (free && !open) measure(); open = free; shut = open ? 0 : shut + dt;
      const idle = open && !level && !pair && !drag?.on && !slid, under = idle && mouse ? see.spot(mouse.x, mouse.y) : null; if (under && near_ < LEAN * 1.8) { aim = under; if (!near || near_ < 0.006) { near = [...under]; drift = [0, 0, 0]; } }
      let way = 0; if (near && aim) { const w = level > 0 ? 4.4 : 8; for (const i of [0, 1, 2]) [near[i], drift[i]] = spring(near[i], drift[i], aim[i], w, dt); way = far(near, aim); }
      if (!pair) {
        const to = level > 0 ? level - Math.min(level * 0.6, way / 36) : level || (under ? LEAN : idle ? 0 : near_ > LEAN * 1.5 ? 0 : Math.max(0, near_)); [near_, speed] = spring(near_, speed, to, slid ? 13 : open ? 4.8 : 7, dt); if (!to && Math.abs(near_) < 1e-4) near_ = speed = 0;      // from one spot to the next in an arc: a little back, across, and closer again
        if (drag?.on) pace = [0, 0]; else if (level > 0) { const base = hold ?? MIDDLE, to = [0, 1].map(i => clamp(base[i] - ([look.x, look.y][i] - from[i]) * (slid ? 0 : 1.5), -1.3, 1.3)); for (const i of [0, 1]) [place[i], pace[i]] = spring(place[i], pace[i], to[i], 5.4, dt); }
      }
      if (pose && level > 0 && !here) pose.el = clamp(pose.el, ...bounds()); if (pose) { const w = open ? 4.6 : Math.abs(az) > 60 ? 4.8 : 7; [az, whirl] = spring(az, whirl, pose.az, w, dt); [el, tip] = spring(el, tip, pose.el, w, dt); if (Math.abs(az - pose.az) + Math.abs(el - pose.el) < 0.004) { [az, el] = [pose.az, pose.el]; whirl = tip = 0; pose = null; } }
      else if (!drag?.on) { const [lo, hi] = bounds(), calm = Math.exp(-dt * 3.2); az += whirl * dt; el += tip * dt; whirl *= calm; tip *= calm; if (el < lo || el > hi) { if (Math.abs(el - clamp(el, lo, hi)) > 2) { el = clamp(el, lo - 2, hi + 2); tip = 0; } [el, tip] = spring(el, tip, clamp(el, lo, hi), 9, dt); } }
      Object.assign(view, { free: open, k: Math.max(0, near_) / see.deep, far: near_ < 0 ? Math.exp(-near_) - 1 : 0, p: near, q: place, az, el });
      for (const s of SIGHTS) { const m = s.m = see.mark(s.star ?? s.p, s.among), on = open && !see.fires && s !== here && !!m?.clear && (!s.back || see.whole) && m.x > 14 && m.y > 14 && m.x < innerWidth - 14 && m.y < innerHeight - 60; if (m) s.b.style.transform = `translate3d(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px,0)`; if (s.on !== on) { s.on = on; s.b.classList.toggle('on', on); } }
      const hot = open && over && mouse && !drag?.on && !slid ? beside(mouse.x, mouse.y) : null; if (hot !== lit) { lit?.b.classList.remove('hot'); hot?.b.classList.add('hot'); lit = hot; }      // the star a click would go to
      if (view.bar.classList.contains('on') !== open) view.bar.classList.toggle('on', open); const v = share(slid ? level : level || pair ? near_ : 0); if (Math.abs(v - shown) > 4e-4) { shown = v; knob.style.transform = upright ? `translate3d(0,${(-v * long).toFixed(2)}px,0)` : `translate3d(${(v * long).toFixed(2)}px,0,0)`; line.setAttribute('aria-valuenow', Math.round(v * 100)); }
      const now = !open ? '' : drag?.on ? 'held' : 'open'; if (now !== cursor) { cursor = now; if (now) area.dataset.visit = now; else delete area.dataset.visit; }
    },
  };
}
