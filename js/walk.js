// The reader becomes the witch. A click on her, and the camera goes into her eyes: W A S D walk, the mouse looks round, a click or E touches
// what is before her, Shift hurries. Esc gives the mouse back, once more leads up to the island again. On a touch screen the left thumb
// walks, the right one looks, and a tap touches.
import { createSounds } from './sound.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), root = document.documentElement;
const KEYS = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'fast', ShiftRight: 'fast' }, HANDS = new Set(['KeyE', 'KeyF', 'Enter', 'NumpadEnter']), TURNERS = new Set(['Space', 'PageUp', 'PageDown', 'Home', 'End', 'Equal', 'Minus']);
const LIVELY = { cat: 1, owl: 1, piano: 1, harp: 1, cello: 1, music: 1, mirror: 1, easel: 1, water: 1, fish: 1, bell: 1, ball: 1, ice: 1, hen: 1, ring: 1, bees: 1, post: 1 };      // where something is to be seen as well
const STICK = 52, STAR = 'M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z';      // how far the left thumb goes for full speed, in pixels
const HAT = '<path d="M-11 5C-7.500 2.300 7.500 2.300 11 5 8.200 9 -8.200 9 -11 5Z"/><path d="M-6 4.600C-4.300-.4-3.600-4.600-1.500-8.800-.3-11 3.600-10.700 6-8.200 3.900-8.300 2.700-7.700 2.900-6.200 3.500-2.500 4.700 1 6 4.600 2.500 6.400-2.500 6.400-6 4.600Z"/><path class="band" d="M-5.400 2.300C-2 3.900 2 3.900 5.300 2.300L6 4.600C2.500 6.400-2.500 6.400-6 4.600Z"/>';

/** `area`: the element with the picture. `drive()`: the drive once it is there: `walker` (drive/walker.js), `witch` where she sits, `mark(p, among)` where that is on the picture, `complete` whether the whole island is there. */
export function createWalk(area, { still, drive, spark = () => {} }) {
  const keys = new Set(), sounds = createSounds(), idle = { x: 0, z: 0, fast: false };
  let on = false, free = false, locked = false, able = 'requestPointerLock' in Element.prototype, ever = false, freed = -1e9, by = 'mouse', held = null, thumb = null, mouse = null, spot = null, over = false, used = 0, gone = 0, last = null, shown = '', hinted = 0, came = 0;
  const walker = () => drive()?.walker ?? null;
  if (still) return { get on() { return false; }, get foot() { return null; }, get busy() { return false; }, tick() {} };

  const hat = document.createElement('button'); hat.type = 'button'; hat.className = 'sight witch'; hat.setAttribute('aria-label', '走进去 Walk in'); hat.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${HAT}</svg>`;
  const hud = document.createElement('div'); hud.className = 'afoot'; hud.innerHTML = `<i class="dot"><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${STAR}"/></svg><kbd>E</kbd></i><div class="caps" aria-hidden="true"><kbd data-key="w">W</kbd><kbd data-key="a">A</kbd><kbd data-key="s">S</kbd><kbd data-key="d">D</kbd></div><div class="stick" aria-hidden="true"><b></b></div><button type="button" class="out" aria-label="回到岛上 Back to the island"><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M-4.500-4.500L4.500 4.500M4.500-4.500L-4.500 4.500"/><path d="M-4.500-4.500L4.500 4.500M4.500-4.500L-4.500 4.500"/></svg></button>`;
  area.append(hat, hud); const [dot, caps, stick, out] = hud.children, knob = stick.firstChild;

  /* ---- in and out ---- */
  /** The mouse belongs to her. Right after Esc a browser says no for a moment; if it never says yes, one looks round with the button held down. */
  const failed = () => { if (!locked && !ever && performance.now() - freed > 2500) able = false; }, lock = () => { if (!able) return; try { area.requestPointerLock()?.catch?.(failed); } catch { able = false; } };
  function enter(touch = by === 'touch') { const w = walker(); if (on || !free || !w?.begin()) return; on = true; came = 0; keys.clear(); root.classList.add('afoot'); hud.dataset.by = touch ? 'touch' : 'mouse'; sounds.wake(); if (!touch) lock(); document.activeElement?.blur?.(); }
  function leave() { if (!on) return; walker()?.leave(); keys.clear(); thumb = held = null; if (document.pointerLockElement === area) document.exitPointerLock(); }
  function touch_(at = null) { const w = walker(); if (!w) return; sounds.wake(); w.point = at; if (w.use()) used++; }
  hat.addEventListener('click', e => { e.stopPropagation(); enter(); }); out.addEventListener('click', e => { e.stopPropagation(); leave(); });
  /** Is this place on the picture on her? */
  const hers = (x, y) => !!spot && Math.abs(x - spot.x) < Math.max(20, spot.r * 0.7) && y > spot.top - 14 && y < spot.y + Math.max(18, spot.r);
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === area; if (locked) ever = able = true; if (was && !locked) { keys.clear(); freed = performance.now(); } held = null; mouse = null; if (locked && !on) document.exitPointerLock(); });
  document.addEventListener('pointerlockerror', failed); addEventListener('pointerdown', e => { by = e.pointerType; }, { capture: true, passive: true });
  addEventListener('mousemove', e => { if (on && locked && Math.abs(e.movementX) + Math.abs(e.movementY) < 420) walker()?.turn(e.movementX * 0.0021, e.movementY * 0.0021); }, { passive: true });

  /* ---- hands. While she walks nothing else gets to hear of them: they would turn the island, or the page ---- */
  const mine = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('keydown', e => {
    if (!on || e.altKey || e.ctrlKey || e.metaKey) return; const k = KEYS[e.code];
    if (k) { keys.add(k); mine(e); } else if (HANDS.has(e.code)) { if (e.code.endsWith('Enter') && document.activeElement === out) return; mine(e); if (!e.repeat) touch_(locked ? null : mouse); } else if (e.code === 'Escape') { mine(e); leave(); } else if (TURNERS.has(e.code)) mine(e);
  }, { capture: true });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) keys.delete(k); }, { capture: true }); addEventListener('blur', () => { keys.clear(); held = thumb = null; });
  addEventListener('wheel', e => { if (on) mine(e); }, { capture: true, passive: false }); for (const n of ['gesturestart', 'gesturechange', 'contextmenu']) addEventListener(n, e => { if (on) mine(e); }, { capture: true, passive: false });
  const place = e => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
  area.addEventListener('pointerdown', e => {
    if (!on) return; if (e.target.closest?.('.out')) { e.stopPropagation(); return; } e.stopImmediatePropagation(); if (e.button) return; hud.dataset.by = by === 'touch' ? 'touch' : 'mouse';
    if (by === 'touch') { if (e.clientX < innerWidth * 0.45 && !thumb) { thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: e.timeStamp }; stick.style.left = `${e.clientX}px`; stick.style.top = `${e.clientY}px`; return; } }
    if (!locked) held = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp, touch: by === 'touch' };
  }, { capture: true });
  addEventListener('pointermove', e => {
    over = e.pointerType !== 'touch' && !on && hers(e.clientX, e.clientY); if (!on) return; if (e.pointerType !== 'touch') mouse = place(e);
    if (locked) return;
    if (thumb?.id === e.pointerId) { thumb.dx = e.clientX - thumb.x; thumb.dy = e.clientY - thumb.y; return; }
    if (held?.id === e.pointerId) { const x = e.clientX - held.x, y = e.clientY - held.y, k = held.touch ? 0.0062 : 0.0042; held.moved += Math.hypot(x, y); held.x = e.clientX; held.y = e.clientY; if (held.moved > 3) walker()?.turn(-x * k, -y * k); }
  }, { passive: true });
  const up = e => { const tap = q => e.type === 'pointerup' && q.at && e.timeStamp - q.at < 320; if (thumb?.id === e.pointerId) { if (tap(thumb) && Math.hypot(thumb.dx, thumb.dy) < 8) touch_(place(e)); thumb = null; knob.style.transform = ''; } else if (held?.id === e.pointerId) { if (held.touch && tap(held) && held.moved < 9) touch_(place(e)); held = held.touch ? null : { ...held, id: -1 }; } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  area.addEventListener('click', e => {
    if (!on) { if (free && !e.target.closest?.('a, button') && hers(e.clientX, e.clientY)) { e.stopImmediatePropagation(); enter(); } return; }
    if (e.target.closest?.('.out')) return; e.stopImmediatePropagation(); const dragged = held?.moved > 4; held = null; if (by === 'touch') return;
    if (locked) touch_(); else if (dragged) return; else if (able) lock(); else touch_(place(e));
  }, { capture: true });

  return {
    /** She is on foot, or on her way there or back. */ get on() { return on; }, get busy() { return on; },
    /** What the camera needs; see walker.js. */ get foot() { return walker()?.foot ?? null; },
    /** `may`: the island hangs there and nothing else goes on. */
    tick(dt, may) {
      const d = drive(), w = walker(); free = may && !!d?.complete && !!w; if (free && !w.ready) w.prepare(); if (!w) return;
      /* the hat above her */
      const her = free && !on ? d.witch : null, m = her && d.mark(her.at, 3.5), top = m && d.mark([her.at[0], her.at[1] + her.tall * 0.5, her.at[2]], 9); spot = m?.clear && top ? { x: m.x, y: m.y, top: top.y, r: Math.abs(m.y - top.y) } : null; const seen = !!spot && spot.x > 10 && spot.x < innerWidth - 10 && top.y > 40 && spot.y < innerHeight - 50; if (seen) hat.style.transform = `translate3d(${spot.x.toFixed(1)}px,${(top.y - 25).toFixed(1)}px,0)`; if (hat.classList.contains('on') !== seen) hat.classList.toggle('on', seen); if (hat.classList.contains('hot') !== (seen && over)) hat.classList.toggle('hot', seen && over); area.classList.toggle('point', !on && seen && over);
      if (!on) { if (w.state !== 'off') { if (!may) w.leave(); w.step(dt, idle, innerWidth / innerHeight); } return; }
      came += dt; const has = k => keys.has(k), spin = (has('right') ? 1 : 0) - (has('left') ? 1 : 0); if (spin) w.turn(spin * dt * 2.1, 0); let x = (has('d') ? 1 : 0) - (has('a') ? 1 : 0), z = (has('w') ? 1 : 0) - (has('s') ? 1 : 0), fast = has('fast');
      if (thumb) { const l = Math.hypot(thumb.dx, thumb.dy), k = Math.min(1, l / STICK) / (l || 1); x = thumb.dx * k; z = -thumb.dy * k; fast = l > STICK * 1.7; knob.style.transform = `translate(${(x * STICK * 0.7).toFixed(1)}px,${(-z * STICK * 0.7).toFixed(1)}px)`; }
      if (!locked) w.point = hud.dataset.by === 'mouse' && !held ? mouse : null; else w.point = null; w.step(dt, { x, z, fast }, innerWidth / innerHeight); if (x || z) gone += dt * Math.min(1, Math.hypot(x, z));
      for (const n of w.news) { sounds.play(n, w.foot); if (LIVELY[n.what]) { const m = d.mark(n.p, 99); if (m) spark(n.what, m.x, m.y); } } sounds.hear(w.foot);
      if (w.state === 'off') { on = false; sounds.hush(); root.classList.remove('afoot'); if (document.pointerLockElement === area) document.exitPointerLock(); }
      /* the few marks on the picture */
      const t = w.target, flying = w.foot.k < 0.97 || w.state === 'up'; if (t && t.g !== last) { last = t.g; hinted++; } else if (!t) last = null;
      const say = [flying ? '' : 'here', t ? 'hot' : '', !flying && locked ? 'aim' : '', !flying && hud.dataset.by === 'mouse' && gone < 1.6 ? 'keys' : '', t && used < 2 ? 'hint' : '', thumb ? 'thumb' : '', w.state === 'scope' ? 'scope' : '', locked ? '' : 'loose', held && !held.touch && held.id !== -1 ? 'grab' : ''].filter(Boolean).join(' '); if (say !== shown) { shown = say; hud.dataset.say = say; }
      for (const c of caps.children) { const k = has(c.dataset.key); if (c.classList.contains('down') !== k) c.classList.toggle('down', k); }
    },
  };
}
