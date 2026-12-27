// The reader takes the wheel. On the map of the city a hat floats over the small yellow car, as it does over the witch on the island; a click, and the city
// rushes up. W S A D or the arrows drive, the space bar lets the car drift, Shift lets it fly along on stardust, a drag looks round, Esc leads back up to the map.
// On a touch screen the left thumb steers, pulled back it brakes, and there are buttons for the other two. A gamepad does as well. The first trip, back to the junction,
// goes against the clock; R begins it once more.
import { createSounds } from './sound.js';
import { FRAME } from './wide.js';
import { PIN, STAR } from './walk.js';
import { CLOCK } from './race/score.js';
import { createRanks } from './race/ranks.js';
import { createChart } from './race/chart.js';
import { createBoard, face as portrait } from './board.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), root = document.documentElement, STICK = 50, TOP = 250;      // how far the thumb goes for the whole lock, in pixels; km/h at the end of the dial
const NOTES = { land: 'down', hop: 'lift', hit: 'thud', crash: 'crash', knock: 'clatter', timber: 'timber', fell: 'fell', clang: 'clang', rustle: 'rustle', honk: 'honk', star: 'star', wake: 'tick', go: 'start', goal: 'goal', leap: 'leap', thump: 'thump', burst: 'burst', swell: 'swell', cry: 'cry', shimmer: 'shimmer' };      // what is heard when something happens
const KEYS = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', Space: 'slide', ShiftLeft: 'fast', ShiftRight: 'fast' }, OTHERS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'Equal', 'Minus', 'Enter', 'Tab']);
const AGAIN = '<path d="M7.600-3.900A8.500 8.500 0 1 0 8.300 1.900"/><path d="M8.600-9.200L8.200-3.500 2.600-4.200"/>';
const SLIDE = '<path d="M-8 7C-8-1-3-5 6-5"/><path d="M1-10L6.500-5 1.500 0"/>', DOWN = '<path d="M-6-3L0 3 6-3"/>', ARC = (r, a, b) => { const p = q => `${(r * Math.sin(q)).toFixed(2)} ${(-r * Math.cos(q)).toFixed(2)}`; return `M${p(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}`; }, FROM = -2.2, TO = 2.2;

/** `area`: the element with the picture. `drive()`: the drive once it is there; its `toy` is where the car is on the map, `race()` begins, `run` is the race. */
export function createRace(area, { still, drive, wide }) {
  if (still) return { get on() { return false; }, tick() {}, place() {} };
  const keys = new Set(), fingers = new Map(), sounds = createSounds(); let on = false, free = false, by = 'mouse', over = false, spot = null, drag = null, shown = '', came = 0, driven = 0, steered = 0, used = { slide: 0, fast: 0 }, idle = 0, speed = -1, fuel = -1, count = 0, swoop = false, pointed = false, ticked = '', apart = 0, held = 0, mark = null;
  const icon = d => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${d}${d}</svg>`, button = (what, d, name) => `<button type="button" class="pad" data-pad="${what}" aria-label="${name}">${icon(d)}</button>`, star = `<path d="${STAR}"/>`;
  const hat = document.createElement('button'); hat.type = 'button'; hat.className = 'sight witch'; hat.setAttribute('aria-label', '开车 Drive'); hat.innerHTML = PIN;
  const ticks = Array.from({ length: 11 }, (_, i) => { const a = FROM + (TO - FROM) * i / 10, s = Math.sin(a), c = -Math.cos(a), r = i % 5 ? 40.5 : 38; return `M${(s * r).toFixed(1)} ${(c * r).toFixed(1)}L${(s * 44).toFixed(1)} ${(c * 44).toFixed(1)}`; }).join('');
  const hud = document.createElement('div'); hud.className = 'afoot race'; hud.innerHTML = `<b class="veil"></b><div class="dial" aria-hidden="true"><svg viewBox="-60 -60 120 120"><circle r="49"/><path class="ticks" d="${ticks}"/><path class="rail" d="${ARC(54, FROM, TO)}"/><path class="fuel" d="${ARC(54, FROM, TO)}" pathLength="100"/><path class="hand" d="M-1.700 6L0-37 1.700 6Z"/><circle class="hub" r="4"/></svg><b>0</b></div><div class="tally" aria-hidden="true"><svg viewBox="-12 -12 24 24">${star}</svg><b>0</b></div><div class="watch" aria-hidden="true"><b>0:00.0</b><i></i><p>${`<svg viewBox="-12 -12 24 24">${star}</svg>`.repeat(8)}</p></div>
<div class="caps" aria-hidden="true"><kbd data-key="w">W</kbd><kbd data-key="a">A</kbd><kbd data-key="s">S</kbd><kbd data-key="d">D</kbd><kbd data-key="slide">Space${icon(SLIDE)}</kbd><kbd data-key="fast">Shift${icon(star)}</kbd></div><kbd class="esc" aria-hidden="true">Esc</kbd><div class="stick" aria-hidden="true"><b></b></div>${button('slide', SLIDE, '漂移 Drift')}${button('fast', star, '加速 Boost')}<button type="button" class="again" aria-label="重来 Again">${icon(AGAIN)}</button><button class="frame">${FRAME}</button><button type="button" class="out" aria-label="回到地图 Back to the map">${icon('<path d="M-6.500-6.500L6.500 6.500M6.500-6.500L-6.500 6.500"/>')}</button>`;
  area.append(hat, hud); const [veil, dial, tally, watch, caps, , stick] = hud.children, [face, gap, row] = watch.children, once = hud.querySelector('.again'), out = hud.lastElementChild, frame = wide.wire(out.previousElementSibling), knob = stick.firstChild, [rail, hand] = [dial.querySelector('.fuel'), dial.querySelector('.hand')], number = dial.lastChild, sum = tally.lastChild, ranks = createRanks(() => drive()?.run?.tour.route), board = createBoard(watch, ranks), rival = document.createElement('div'); rival.className = 'rival'; watch.after(rival); const chart = createChart(); dial.after(chart.canvas); let room = '';

  /* ---- in and out ---- */
  function enter(touch = by !== 'mouse') { const d = drive(); if (on || !free || !d?.race()) return; on = true; came = driven = steered = idle = 0; count = 0; sum.textContent = '0'; reset(); keys.clear(); fingers.clear(); drag = null; root.classList.add('racing'); hud.dataset.by = touch ? 'touch' : 'mouse'; swoop = true; chart.reset(); sounds.wake(); if (touch) wide.walk(true); document.activeElement?.blur?.(); ranks.load(); }
  function leave() { if (!on || drive()?.run?.state === 'rise') return; sounds.play({ what: 'soar' }, null); drive()?.run?.leave(); keys.clear(); fingers.clear(); wide.walk(false); }
  hat.addEventListener('click', e => { e.stopPropagation(); enter(); }); out.addEventListener('click', e => { e.stopPropagation(); leave(); });
  /** Once more from the gate. */
  function again() { if (on && drive()?.run?.again()) { reset(); count = 0; sum.textContent = '0'; sounds.play({ what: 'lift' }, null); } }
  function reset() { mark = null; drive()?.run?.follow(null); board.hide(); apart = held = 0; gap.className = gap.textContent = ''; for (const s of row.children) s.classList.remove('got'); }
  once.addEventListener('click', e => { e.stopPropagation(); once.blur(); again(); });
  /** Is this place on the picture on the car? */
  const hers = (x, y) => !!spot && Math.abs(x - spot.x) < Math.max(24, spot.wide * 0.8) && y > spot.top - 20 && y < spot.y + 16;

  /* ---- hands: while she drives nothing else gets to hear of them ---- */
  const mine = e => { e.preventDefault(); e.stopImmediatePropagation(); }, lift = k => { keys.delete(k); };
  addEventListener('pointerdown', e => { by = e.pointerType; }, { capture: true, passive: true });
  addEventListener('keydown', e => { if (!on || e.altKey || e.ctrlKey || e.metaKey) return; if (/Enter/.test(e.code) && hud.contains(document.activeElement)) return; const k = KEYS[e.code]; if (k) { mine(e); if (!e.repeat) { if (board.link === document.activeElement) board.link.blur(); keys.add(k); if (k in used) used[k]++; hud.dataset.by = 'mouse'; } } else if (e.code === 'KeyR') { mine(e); if (!e.repeat) again(); } else if (e.code === 'Escape') { mine(e); leave(); } else if (OTHERS.has(e.code)) { mine(e); if (e.code === 'Tab') { idle = 0; requestAnimationFrame(() => { if (on) (board.link && document.activeElement !== board.link ? board.link : out).focus({ preventScroll: true }); }); } } }, { capture: true });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) lift(k); }, { capture: true }); addEventListener('blur', () => { keys.clear(); fingers.clear(); drag = null; });
  addEventListener('wheel', e => { if (on) mine(e); }, { capture: true, passive: false }); for (const n of ['gesturestart', 'gesturechange', 'contextmenu']) addEventListener(n, e => { if (on) mine(e); }, { capture: true, passive: false });
  const thumb = () => { for (const f of fingers.values()) if (f.role === 'stick') return f; return null; };
  area.addEventListener('pointerdown', e => {
    if (!on) return; const b = e.target.closest?.('.out, .pad, .frame, .again, .board a'); if (b === out || b === frame || b === once || b?.localName === 'a') { e.stopPropagation(); return; } e.stopImmediatePropagation(); const touch = e.pointerType !== 'mouse'; hud.dataset.by = touch ? 'touch' : 'mouse'; idle = 0;
    if (!touch) { drag = { x: e.clientX, y: e.clientY }; try { area.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } return; }
    const q = wide.at(e), what = b?.dataset.pad, role = what ? 'pad' : q.x < wide.w * 0.5 && !thumb() ? 'stick' : 'look'; fingers.set(e.pointerId, { role, what, x: q.x, y: q.y, x0: q.x, y0: q.y }); sounds.wake(); if (what) { keys.add(what); used[what]++; } else if (role === 'stick') { stick.style.left = `${q.x}px`; stick.style.top = `${q.y}px`; }
  }, { capture: true });
  addEventListener('pointermove', e => {
    over = e.pointerType !== 'touch' && !on && hers(e.clientX, e.clientY); if (!on) return; if (e.pointerType === 'mouse') { idle = 0; if (drag) { drive()?.run?.turn((e.clientX - drag.x) * 0.0042, (e.clientY - drag.y) * 0.0034); drag = { x: e.clientX, y: e.clientY }; } return; }
    const f = fingers.get(e.pointerId); if (!f) return; const q = wide.at(e); if (f.role === 'look') drive()?.run?.turn((q.x - f.x) * 0.006, (q.y - f.y) * 0.005); f.x = q.x; f.y = q.y; }, { passive: true });
  const up = e => { if (e.pointerType === 'mouse') drag = null; const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (f.what) lift(f.what); if (f.role === 'stick') knob.style.transform = stick.style.left = stick.style.top = ''; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  area.addEventListener('click', e => { if (!on) { if (free && !e.target.closest?.('a, button') && hers(e.clientX, e.clientY)) { e.stopImmediatePropagation(); enter(); } return; } if (!e.target.closest?.('.out, .frame, .again, .board a')) e.stopImmediatePropagation(); }, { capture: true });

  /** The clock begins: whoever is next before her drives along, or she herself as she was on her best trip. */
  function chase_() { const q = ranks.rival(); mark = q?.run ?? null; drive()?.run?.follow(mark, q === ranks.own); if (q) rival.replaceChildren(portrait(q === ranks.own ? null : q.face)); }
  /** Against the ghost: how much sooner or later she is here. */
  function compare(t, i) { const was = mark?.splits?.[i]; if (!was) return; const d = t - was; gap.textContent = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`; gap.className = d < 0 ? 'on fast' : 'on'; apart = 2.6; }
  function finish(n) { for (const s of row.children) s.classList.add('got'); compare(n.time, 7); held = 7; ranks.home(n); board.show(); }

  return {
    get on() { return on; },
    /** The sign over the car, once this picture has been drawn; close to the upper edge it hangs under the car instead. */
    place() { const toy = free ? drive()?.toy : null, seen = !!toy && toy.x > 12 && toy.x < innerWidth - 12 && toy.y > 16, under = seen && toy.top < 70; spot = toy; if (seen) hat.style.transform = `translate3d(${toy.x.toFixed(1)}px,${(under ? toy.y + 11 : toy.top - 1).toFixed(1)}px,0)`; if (hat.classList.contains('under') !== under) hat.classList.toggle('under', under); if (hat.classList.contains('on') !== seen) hat.classList.toggle('on', seen); if (hat.classList.contains('hot') !== (seen && over)) hat.classList.toggle('hot', seen && over); if (pointed !== (seen && over)) { pointed = seen && over; area.classList.toggle('point', pointed); } },
    /** `may`: the map lies there and nothing else goes on; `here`: it is the page one is on. */
    tick(dt, may, here_ = true) {
      const d = drive(), run = d?.run ?? null; free = may && !!run && !on;
      if (!on) return; if (!here_) run.quit(); came += dt; idle += dt; const { car, hands, state } = run, has = k => keys.has(k), finger = thumb(); let steer = (has('a') ? 1 : 0) - (has('d') ? 1 : 0), gas = (has('w') ? 1 : 0) - (has('s') ? 1 : 0), slide = has('slide'), fast = has('fast');
      if (finger) { const dx = clamp((finger.x - finger.x0) / STICK, -1, 1), dy = clamp((finger.y - finger.y0) / STICK, -1, 1); steer = -Math.sign(dx) * Math.abs(dx) ** 1.35; gas = dy > 0.62 ? -1 : 1; knob.style.transform = `translate(${(dx * STICK * 0.72).toFixed(1)}px,${(dy * STICK * 0.72).toFixed(1)}px)`; } else if (fingers.size && (slide || fast)) gas = 1;
      { const g = navigator.getGamepads?.(), p = g && [...g].find(q => q?.connected && q.axes.length > 1); if (p) { const x = p.axes[0], b = i => p.buttons[i]?.value ?? 0; if (Math.abs(x) > 0.12) { steer = -Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.3; } if (b(7) > 0.05 || b(6) > 0.05) gas = b(7) - b(6); if (b(0) > 0.5 || b(4) > 0.5) slide = true; if (b(1) > 0.5 || b(2) > 0.5 || b(5) > 0.5) fast = true; if (b(9) > 0.5 || b(8) > 0.5) leave(); if (Math.abs(p.axes[2] ?? 0) > 0.15) run.turn(p.axes[2] * dt * 2.4, 0); } }
      Object.assign(hands, { gas, steer, slide, boost: fast }); if (state === 'drive') { if (gas > 0) driven += dt; if (steer) steered += dt; }
      if (state === 'off') { on = false; board.hide(); board.tick(0, false, 1); rival.classList.remove('on'); root.classList.remove('racing'); sounds.hush(); wide.walk(false); shown = ''; hud.dataset.say = ''; return; }
      if (swoop && sounds.live) { swoop = false; if (run.e < 0.3) sounds.play({ what: 'swoop' }, null); } sounds.motor(state === 'rise' && run.e < 0.6 || state === 'dive' && run.e < 0.7 ? null : car, state === 'rise' ? 0 : gas); for (const n of run.news) { if (n.what === 'star') { count = n.n; sum.textContent = String(count); tally.classList.remove('pop'); void tally.offsetWidth; tally.classList.add('pop'); } if (n.what === 'split') { row.children[n.no]?.classList.add('got'); compare(n.at, n.no); } if (n.what === 'go') chase_(); if (n.what === 'goal') finish(n); const note = NOTES[n.what]; if (note) sounds.play({ what: note, n: n.n, sort: n.sort, p: n.at, big: n.big, far: n.far, side: n.side, hard: n.what === 'rustle' ? n.hard : Math.min(1, (n.hard ?? 0) / (n.what === 'fell' ? 9 : 20)) }, n.at ? { eye: run.chase.eye, yaw: run.chase.yaw + run.chase.look[0] } : null); }
      /* the dial and the few marks */
      const v = Math.round(Math.abs(car.speed) * 3.6), f = Math.round(car.fuel * 100); if (v !== speed) { speed = v; number.textContent = String(v); hand.style.rotate = `${((FROM + (TO - FROM) * Math.min(1, v / TOP)) * 57.296).toFixed(1)}deg`; } if (f !== fuel) { fuel = f; rail.style.strokeDasharray = `${f} 200`; } if (dial.classList.contains('hot') !== car.boost > 0.2) dial.classList.toggle('hot', car.boost > 0.2);
      const T = run.tour, clock = T.on || held > 0; held -= dt; if (clock) { const now = CLOCK(T.done ?? T.clock, T.done === null ? 1 : 2); if (now !== ticked) face.textContent = ticked = now; } if (apart > 0 && (apart -= dt) <= 0) gap.className = ''; board.tick(dt, state === 'drive' && T.on && T.no < 0 && Math.abs(car.speed) < 5 && !run.curtain, wide.h < 520 ? 4 : 7);
      { const g = run.ghost, seen = !!g && g[2] > 9 && g[2] < 420 && g[0] > -40 && g[0] < wide.w + 40; if (seen) { const k = clamp(24 / g[2], 0.42, 1); rival.style.transform = `translate3d(${g[0].toFixed(1)}px,${g[1].toFixed(1)}px,0) scale(${k.toFixed(3)})`; } if (rival.classList.contains('on') !== seen) rival.classList.toggle('on', seen); }
      const haze = Math.max(wide.haze, run.curtain).toFixed(3); if (veil.style.opacity !== haze) veil.style.opacity = haze; const touch = hud.dataset.by === 'touch', here = state === 'drive' || run.e > 0.9 && state === 'dive', say = [here ? 'here' : '', here && !touch && (driven < 1.6 || steered < 0.35) && came < 24 ? 'keys' : '', here && !touch && driven >= 1.6 && !used.slide && came < 40 ? 'slide' : '', here && !touch && driven >= 1.6 && !used.fast && came < 40 ? 'fast' : '', here && came < 12 && !touch ? 'way' : '', here && !touch && idle < 2 ? 'loose' : '', finger ? 'thumb' : '', count && !clock ? 'stars' : '', clock ? 'clock' : '', wide.use ? 'wide' : '', !touch && idle > 2 ? 'grip' : ''].filter(Boolean).join(' '); if (say !== shown) { shown = say; hud.dataset.say = say; }
      if (here) { const now = `${wide.w} ${wide.h} ${touch}`; if (now !== room) { room = now; chart.fit(); } chart.draw(run, dt, clock); }
      for (const c of caps.children) { const k = has(c.dataset.key); if (c.classList.contains('down') !== k) c.classList.toggle('down', k); }
    },
  };
}
