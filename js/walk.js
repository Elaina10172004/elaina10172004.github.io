// The reader becomes the witch. A click on her, and the camera goes into her eyes. She sits behind the wheel: W A S D drive, E gets out, and in again. On
// foot the hands do what they know from Minecraft: the mouse is held in the middle of the picture and looks round, W A S D walk, W twice or Shift hurries,
// the space bar jumps, a click or E touches what is before her. On the
// broom, once it has been found, space goes up and Shift down, and space twice gets on and off. Esc gives the mouse back, once more leads up to the
// island again. On a touch screen the left thumb walks, any other finger looks round and a tap touches; there are buttons for up and down.
import { createSounds } from './sound.js';
import { FRAME } from './wide.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), root = document.documentElement;
const KEYS = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'fast', ShiftRight: 'fast', Space: 'up' }, HANDS = new Set(['KeyE', 'KeyF', 'Enter', 'NumpadEnter']), TURNERS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'Equal', 'Minus', 'Tab']);
const MIST = [[[255, 243, 234], [104, 104, 178]], [[255, 220, 210], [80, 78, 152]], [[217, 179, 220], [46, 44, 104]]];      // the inside of a cloud, from the middle of the picture to its edge: by day, by night
const LIVELY = { cat: 1, owl: 1, piano: 1, harp: 1, cello: 1, music: 1, mirror: 1, easel: 1, water: 1, fish: 1, bell: 1, ball: 1, ice: 1, hen: 1, ring: 1, bees: 1, post: 1 };      // where something is to be seen as well
const MOUSE = 0.0025, FINGER = 0.0062, TWICE = 300;                // radians a pixel; milliseconds between two strokes that belong together
const STICK = 52; export const STAR = 'M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z';      // how far the left thumb goes for full speed, in pixels
const BROOM = '<path d="M9-9L-1.500 1.500"/><path d="M-1-1.500L1.500 1C1.500 4.500-1 8-7.500 9.500-9.300 9.900-9.900 9.300-9.500 7.500-8 1-4.500-1.500-1-1.500Z"/>', ARROW = '<path d="M-6 3L0-3 6 3"/>', STEPS = '<path d="M0-9H-9V9H0M-4 0H9M4.500-4.500L9 0 4.500 4.500"/>';      // out through a door
export const HAT = '<path d="M-11 5C-7.500 2.300 7.500 2.300 11 5 8.200 9 -8.200 9 -11 5Z"/><path d="M-6 4.600C-4.300-.4-3.600-4.600-1.500-8.800-.3-11 3.600-10.700 6-8.200 3.900-8.300 2.700-7.700 2.900-6.200 3.500-2.500 4.700 1 6 4.600 2.500 6.400-2.500 6.400-6 4.600Z"/><path class="band" d="M-5.400 2.300C-2 3.900 2 3.900 5.300 2.300L6 4.600C2.500 6.400-2.500 6.400-6 4.600Z"/>';
/** Her hat on a small sign that stands on a point like a pin: here a click leads to her. */
const PLATE = 'M0-.600L-6.800-11.600A21 21 0 1 1 6.800-11.600Z'; export const PIN = `<span><i></i><svg viewBox="-30 -60 60 64" aria-hidden="true"><path class="edge" d="${PLATE}"/><path class="plate" d="${PLATE}"/><path class="shine" d="M-14.500-38.500A16 16 0 0 1 3-47"/><g transform="translate(0 -31.200) scale(1.32)">${HAT}</g></svg></span>`;

/** `area`: the element with the picture. `drive()`: the drive once it is there: `walker` (drive/walker.js), `witch` where she sits, `mark(p, among)` where that is on the picture, `complete` whether the whole island is there. `wide`: how the picture lies in the window (js/wide.js). */
export function createWalk(area, { still, drive, wide, spark = () => {} }) {
  const keys = new Set(), sounds = createSounds(), idle = { x: 0, z: 0, fast: false }, fingers = new Map();
  let on = false, free = false, locked = false, grip = false, asked = 0, freed = -1e9, by = 'mouse', mouse = null, edge = null, spot = null, over = false, used = 0, gone = 0, hops = 0, last = null, shown = '', came = 0, flown = 0, tapped = false, hasty = false, twice = { up: -1e9, w: -1e9 }, mist = 0, gloom = 0, wings = false, again = 0, sat = false, outs = 0, pointed = false;
  const walker = () => drive()?.walker ?? null;
  if (still) return { get on() { return false; }, get foot() { return null; }, get busy() { return false; }, tick() {}, place() {} };

  const icon = (d, c = '') => `<svg viewBox="-12 -12 24 24" aria-hidden="true"${c}>${d}${d}</svg>`, pad = (what, d, name) => `<button type="button" class="pad" data-pad="${what}" aria-label="${name}">${icon(d)}</button>`;
  const hat = document.createElement('button'); hat.type = 'button'; hat.className = 'sight witch'; hat.setAttribute('aria-label', '走进去 Walk in'); hat.innerHTML = PIN;
  const hud = document.createElement('div'); hud.className = 'afoot'; hud.innerHTML = `<b class="veil"></b><i class="aim"><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${STAR}"/></svg><kbd>E</kbd></i><div class="caps" aria-hidden="true"><kbd data-key="w">W</kbd><kbd data-key="a">A</kbd><kbd data-key="s">S</kbd><kbd data-key="d">D</kbd><kbd data-key="up">Space</kbd><kbd data-key="fast">Shift</kbd><kbd data-key="hand">E<svg viewBox="-12 -12 24 24">${STEPS}</svg></kbd></div><kbd class="esc" aria-hidden="true">Esc</kbd><div class="stick" aria-hidden="true"><b></b></div>${pad('ride', BROOM, '扫帚 Broom')}${pad('up', ARROW, '跳 Jump')}${pad('down', ARROW, '下降 Down')}<button class="frame">${FRAME}</button><button type="button" class="out" aria-label="回到岛上 Back to the island">${icon('<path d="M-6.500-6.500L6.500 6.500M6.500-6.500L-6.500 6.500"/>')}</button>`;
  area.append(hat, hud); const [veil, , caps, , stick] = hud.children, out = hud.lastElementChild, frame = wide.wire(out.previousElementSibling), knob = stick.firstChild;

  /* ---- in and out ---- */
  /** The mouse belongs to her and stays in the middle. Where a browser does not allow that, or not at once after Esc, it is only hidden, and looks round all the same; we ask once more after a moment (Chrome says no for 1.3 seconds after Esc), and again with every click. */
  const ask = (second = false) => { if (locked || !area.requestPointerLock) return; again = second ? 0 : performance.now() + 1400; try { area.requestPointerLock()?.catch?.(() => {}); } catch { /* then without */ } };
  const take = () => { grip = true; asked = performance.now(); edge = null; ask(); }, let_ = () => { grip = false; freed = performance.now(); mouse = edge = null; };
  function enter(touch = by !== 'mouse') { const w = walker(); if (on || !free || !w?.begin()) return; on = true; came = flown = 0; keys.clear(); fingers.clear(); tapped = hasty = false; root.classList.add('afoot'); hud.dataset.by = touch ? 'touch' : 'mouse'; sounds.wake(); if (touch) wide.walk(true); else take(); document.activeElement?.blur?.(); }
  function leave() { if (!on) return; walker()?.leave(); wide.walk(false); keys.clear(); fingers.clear(); let_(); if (document.pointerLockElement === area) document.exitPointerLock(); }
  function touch_(at = null, near = false) { const w = walker(); if (!w) return; sounds.wake(); w.point = at; if (w.use(near)) used++; }
  hat.addEventListener('click', e => { e.stopPropagation(); enter(); }); out.addEventListener('click', e => { e.stopPropagation(); leave(); });
  /** Is this place on the picture on her? */
  const hers = (x, y) => !!spot && Math.abs(x - spot.x) < Math.max(20, spot.r * 0.7) && y > spot.top - 14 && y < spot.y + Math.max(18, spot.r);
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === area; if (was && !locked) { keys.clear(); let_(); } if (locked && !on) document.exitPointerLock(); });
  document.addEventListener('pointerlockerror', () => {}); addEventListener('pointerdown', e => { by = e.pointerType; }, { capture: true, passive: true });
  addEventListener('mousemove', e => { if (on && locked && Math.abs(e.movementX) + Math.abs(e.movementY) < 420) walker()?.turn(e.movementX * MOUSE, e.movementY * MOUSE); }, { passive: true });

  /* ---- hands. While she walks nothing else gets to hear of them: they would turn the island, or the page ---- */
  const mine = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  /** A key or a button goes down. Space twice: onto the broom, or off it. */
  function press(k) { const now = performance.now(); keys.add(k); if (k === 'up') { tapped = true; hops++; if (now - twice.up < TWICE && walker()?.broom) { twice.up = -1e9; tapped = false; walker().mount(); } else twice.up = now; } if (k === 'w') { if (now - twice.w < TWICE) hasty = true; twice.w = now; } }
  const lift = k => { keys.delete(k); if (k === 'w') hasty = false; };
  addEventListener('keydown', e => {
    if (!on || e.altKey || e.ctrlKey || e.metaKey) return; const k = KEYS[e.code], button = e.code === 'Enter' && document.activeElement === out;
    if (button) return; if (k) { mine(e); if (!e.repeat) press(k); } else if (HANDS.has(e.code)) { mine(e); if (!e.repeat) touch_(null, true); } else if (e.code === 'Escape') { mine(e); if (locked) return; if (grip) let_(); else if (performance.now() - freed > 250) leave(); } else if (TURNERS.has(e.code)) { mine(e); if (e.code === 'Tab' && !locked) out.focus({ preventScroll: true }); }
  }, { capture: true });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) lift(k); }, { capture: true }); addEventListener('blur', () => { keys.clear(); fingers.clear(); hasty = false; if (grip && !locked) let_(); });
  addEventListener('wheel', e => { if (on) mine(e); }, { capture: true, passive: false }); for (const n of ['gesturestart', 'gesturechange', 'contextmenu']) addEventListener(n, e => { if (on) mine(e); }, { capture: true, passive: false });
  const place = q => [(q.x / wide.w) * 2 - 1, 1 - (q.y / wide.h) * 2], thumb = () => { for (const f of fingers.values()) if (f.role === 'stick') return f; return null; };
  area.addEventListener('pointerdown', e => {
    if (!on) return; const b = e.target.closest?.('.out, .pad, .frame'); if (b === out || b === frame) { e.stopPropagation(); return; } e.stopImmediatePropagation(); const touch = e.pointerType !== 'mouse'; hud.dataset.by = touch ? 'touch' : 'mouse';
    if (!touch) { if (grip && (e.button === 0 || e.button === 2)) { try { area.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } touch_(); } return; }
    const q = wide.at(e), what = b?.dataset.pad, role = what ? 'pad' : q.x < wide.w * 0.45 && !thumb() ? 'stick' : 'look'; fingers.set(e.pointerId, { role, what, x: q.x, y: q.y, x0: q.x, y0: q.y, moved: 0, at: e.timeStamp }); sounds.wake();
    if (what === 'ride') { walker()?.mount(); } else if (what) press(what); else if (role === 'stick') { stick.style.left = `${q.x}px`; stick.style.top = `${q.y}px`; }
  }, { capture: true });
  addEventListener('pointermove', e => {
    over = e.pointerType !== 'touch' && !on && hers(e.clientX, e.clientY); if (!on) return;
    if (e.pointerType === 'mouse') { if (locked || !grip) return; const x = e.clientX, y = e.clientY; if (mouse) { const dx = x - mouse.x, dy = y - mouse.y; if (Math.abs(dx) + Math.abs(dy) < 420) walker()?.turn(dx * MOUSE, dy * MOUSE); } mouse = { x, y }; edge = null; return; }
    const f = fingers.get(e.pointerId); if (!f) return; const q = wide.at(e), dx = q.x - f.x, dy = q.y - f.y; f.moved += Math.hypot(dx, dy); f.x = q.x; f.y = q.y; if (f.role !== 'stick' && f.moved > 3) walker()?.turn(dx * FINGER, dy * FINGER);
  }, { passive: true });
  /* the hidden mouse has left the window: the view goes on turning a little while */
  root.addEventListener('mouseleave', e => { if (!on || !grip || locked) return; edge = { x: e.clientX <= 1 ? -1 : e.clientX >= innerWidth - 2 ? 1 : 0, y: e.clientY <= 1 ? -1 : e.clientY >= innerHeight - 2 ? 1 : 0, t: 0 }; mouse = null; });
  const up = e => {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (f.what && f.what !== 'ride') lift(f.what); if (f.role === 'stick') knob.style.transform = stick.style.left = stick.style.top = '';
    if (!f.what && e.type === 'pointerup' && e.timeStamp - f.at < 320 && f.moved < 9) touch_(place(wide.at(e)));
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  area.addEventListener('click', e => {
    if (!on) { if (free && !e.target.closest?.('a, button') && hers(e.clientX, e.clientY)) { e.stopImmediatePropagation(); enter(); } return; }
    if (e.target.closest?.('.out, .frame')) return; e.stopImmediatePropagation(); if (by !== 'mouse') return; if (!grip) take(); else ask();
  }, { capture: true });
  /** Close to the edge of the window the hidden mouse has nowhere left to go: there the view turns by itself, the faster the closer. */
  function lead(dt, w) {
    if (locked || !grip || performance.now() - asked < 350) return; const near = (v, size, zone) => (v < zone ? v / zone - 1 : v > size - zone ? 1 - (size - v) / zone : 0), soft = v => v * Math.abs(v);
    if (mouse) { const x = near(mouse.x, innerWidth - 1, Math.min(76, innerWidth * 0.08)), y = near(mouse.y, innerHeight - 1, Math.min(52, innerHeight * 0.07)); if (x || y) w.turn(soft(x) * 2.6 * dt, soft(y) * 1.5 * dt); }
    else if (edge) { edge.t += dt; const k = Math.max(0, 1 - edge.t / 0.9); w.turn(edge.x * 2.6 * k * dt, edge.y * 1.5 * k * dt); }
  }

  return {
    /** She is on foot, or on her way there or back. */ get on() { return on; }, get busy() { return on; },
    /** What the camera needs; see walker.js. */ get foot() { return walker()?.foot ?? null; },
    /** The sign above her, once this picture has been drawn: so it stands still on it while the island turns. */
    place() {
      const d = drive(), her = free && !on ? d.witch : null, m = her && d.mark(her.at, 3.5), top = m && d.mark([her.at[0], her.at[1] + her.tall * 0.5, her.at[2]], 9); spot = m?.clear && top ? { x: m.x, y: m.y, top: top.y, r: Math.abs(m.y - top.y) } : null; const seen = !!spot && spot.x > 10 && spot.x < innerWidth - 10 && top.y > 66 && spot.y < innerHeight - 50; if (seen) hat.style.transform = `translate3d(${spot.x.toFixed(1)}px,${(top.y - 1).toFixed(1)}px,0)`; if (hat.classList.contains('on') !== seen) hat.classList.toggle('on', seen); if (hat.classList.contains('hot') !== (seen && over)) hat.classList.toggle('hot', seen && over); if (pointed !== (seen && over)) { pointed = seen && over; area.classList.toggle('point', pointed); }
    },
    /** `may`: the island hangs there and nothing else goes on; `here`: it is the page one is on. */
    tick(dt, may, here = true) {
      const d = drive(), w = walker(); free = may && !!d?.complete && !!w; if (free && !w.ready) w.prepare(); if (!w) return;
      if (!on) { if (w.state !== 'off') { if (!may) w.leave(); w.step(dt, idle, wide.w / wide.h); } return; }
      if (!here) leave(); came += dt; if (again && (locked || !grip)) again = 0; else if (again && performance.now() > again) ask(true); lead(dt, w); const has = k => keys.has(k), finger = thumb(), flying = w.flying; if (flying !== wings) { wings = flying; if (flying) keys.delete('fast'); /* whoever came running is not to sink at once: in the air the same key means down */ } const seated = w.seated, spin = (has('right') ? 1 : 0) - (has('left') ? 1 : 0); if (spin && !seated) w.turn(spin * dt * 2.1, 0); let x = clamp((has('d') ? 1 : 0) - (has('a') ? 1 : 0) + (seated ? spin : 0), -1, 1), z = (has('w') ? 1 : 0) - (has('s') ? 1 : 0), fast = hasty || (!flying && has('fast'));
      if (finger) { const dx = finger.x - finger.x0, dy = finger.y - finger.y0, l = Math.hypot(dx, dy), k = Math.min(1, l / STICK) / (l || 1); x = dx * k; z = -dy * k; fast = l > STICK * 1.7; if (seated) z = z < -0.45 ? z : Math.min(1, Math.max(z, 0) * 1.3 + 0.5 * Math.abs(x)); knob.style.transform = `translate(${(dx * k * STICK * 0.7).toFixed(1)}px,${(dy * k * STICK * 0.7).toFixed(1)}px)`; }
      const y = (has('up') ? 1 : 0) - (has('down') || (flying && has('fast')) ? 1 : 0); w.point = null; w.step(dt, { x, z, y, up: !flying && (tapped || has('up')), fast }, wide.w / wide.h); tapped = false; if (flying) flown += dt; if (x || z) gone += dt * Math.min(1, Math.hypot(x, z));
      for (const n of w.news) { sounds.play(n, w.foot); if (LIVELY[n.what]) { const m = d.mark(n.p, 99); if (m) spark(n.what, m.x, m.y); } } sounds.hear(w.foot); sounds.motor(w.wheel, z);
      if (w.state === 'off') { on = false; let_(); wide.walk(false); sounds.hush(); root.classList.remove('afoot'); if (document.pointerLockElement === area) document.exitPointerLock(); }
      if (sat !== w.seated) { if (sat) outs++; sat = w.seated; }
      /* the few marks on the picture */
      const t = w.target, away = w.foot.k < 0.97 || w.state === 'up', touch = hud.dataset.by === 'touch'; if (t && t.g !== last) last = t.g; else if (!t) last = null; const cloud = Math.max(w.foot.veil, wide.haze); if (mist !== cloud) { mist = cloud; veil.style.opacity = mist.toFixed(3); } if (mist > 0 && Math.abs(gloom - w.foot.dim) > 0.04) { gloom = w.foot.dim; veil.style.background = gloom > 0.04 ? `radial-gradient(120% 90% at 50% 45%, ${MIST.map(([day, night], i) => `rgb(${day.map((v, e) => Math.round(v + (night[e] - v) * gloom))}) ${i * 45}%`).slice(0, 3).join(', ')})` : ''; }      /* by night the mist in a cloud is a deep blue */
      const say = [away ? '' : 'here', t ? 'hot' : '', !away && !touch ? 'cross' : '', !away && !touch && !flying && gone < 1.6 ? 'keys' : '', !away && !touch && !flying && gone < 14 && hops < 1 && !seated ? 'jump' : '', !away && !touch && seated && outs < 2 ? 'seat' : '', flying && !touch && flown < 7 ? 'wings' : '', t && used < 2 ? 'hint' : '', finger ? 'thumb' : '', w.state === 'scope' ? 'scope' : '', grip ? 'grip' : 'loose', grip && !away && came < 9 ? 'way' : '', flying ? 'fly' : '', w.broom ? 'broom' : '', wide.use ? 'wide' : ''].filter(Boolean).join(' '); if (say !== shown) { shown = say; hud.dataset.say = say; }
      for (const c of caps.children) { const k = has(c.dataset.key); if (c.classList.contains('down') !== k) c.classList.toggle('down', k); }
    },
  };
}
