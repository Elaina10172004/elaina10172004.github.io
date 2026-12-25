// Pages. A push of the wheel, a swipe or a key turns exactly one. The new page then plays its own film to the end and stays there,
// alive, until the reader turns the next one: nothing in here ever turns a page by itself.
//
// `place` is where the reader is, in pages: 2 is page 2 with its film over, 2.4 is page 3 with four tenths of its film shown.
// Whatever moves it, a film that plays, a page that is turned back, a hand on the bar, its speed never jumps.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), EPS = 1e-4;
/** A spring that never swings past its goal, solved exactly, so that it feels the same at 60 and at 120 pictures a second. */
export const spring = (x, v, goal, w, dt) => { const d = x - goal, j = v + w * d, e = Math.exp(-w * dt); return [goal + (d + j * dt) * e, (v - w * j * dt) * e]; };

/**
 * Tells a new push of the wheel from the long tail of the last one. A trackpad goes on sending for more than a second after the
 * fingers have left it, weaker and weaker; a new push comes after a pause, the other way, or clearly stronger than that tail.
 * A pause inside the tail, when the computer was busy, does not count: what comes after it is as weak as what came before.
 */
export function createFeel() {
  let last = -1e9, s = 0, peak = 0, valley = 0, way = 0, sum = 0, used = false, turned = -1e9;
  return (d, now) => {
    const a = Math.abs(d), dir = Math.sign(d), tail = now - turned < 2600 && now - last < 700 && s < peak * 0.35 && a <= s * 1.15 + 0.5, cut = dir !== way || (now - last > 170 && !tail); last = now; s = cut ? a : s + (a - s) * 0.45;
    if (cut || (now - turned > 240 && valley < peak * 0.55 && s > valley * 1.7 + 7) || (now - turned > 950 && s > peak * 0.6)) { used = false; sum = 0; peak = valley = s; }
    way = dir; if (s > peak) peak = valley = s; else valley = Math.min(valley, s); sum += d;
    if (used || Math.abs(sum) < 4 || now - turned < 420) return false; used = true; turned = now; return true;
  };
}

/**
 * `films`: seconds of film of every page on the stage; the first has none. `below`: elements further down the document, a page each.
 * `marks`: places in the middle of a page, or at its end, in pages, where a push stops on its way to the next one.
 * `ready(i)`: whether the film of page i can run yet; `busy(e)`: this touch is meant for something else; `cut(f)`: run f, which jumps to another place, and hide the jump.
 */
export function createPages({ stage, films, marks = [], below, still = false, ready = () => true, busy = () => false, cut = f => f() }) {
  const F = films.length, N = F + below.length, start = films.map((_, i) => films.slice(0, i).reduce((a, b) => a + b, 0));
  let H = 1, tops = [], fits = true, y = scrollY;
  let q = 0, v = 0, u = 0, on = false, goal = null, push = 0, paused = false, wish = false, later = -1, drag = false, slide = null, calm = 9, touching = false, under = false;
  const film = p => { const i = clamp(Math.ceil(p - 1e-9), 0, F - 1); return i ? start[i] + films[i] * (p - i + 1) : 0; }, long = () => films[clamp(Math.floor(q + EPS) + 1, 1, F - 1)];

  function measure() { const j = y > 1 && !slide ? low() : -1, off = j < 0 ? 0 : y - tops[j], was = H; H = stage.offsetHeight; const most = Math.max(H, document.documentElement.scrollHeight - innerHeight); tops = below.map(e => Math.min(Math.round(e.getBoundingClientRect().top + scrollY), most)); fits = below.every(e => e.offsetHeight <= H * 1.06);
    if (j >= 0 && Math.abs(H - was) > 60) { y = tops[j] + (fits || Math.abs(off) < 4 ? 0 : Math.min(off, Math.max(0, (tops[j + 1] ?? most) - tops[j]))); scrollTo({ top: y, behavior: 'instant' }); } }      // a phone has been turned: the same page stays in the window
  /** Which of the pages further down fills most of the window; −1 on the stage. */
  const low = (at = y) => { let j = -1; tops.forEach((t, k) => { if (at >= t - H * 0.35) j = k; }); return j; };
  /** Browsers round the place they scroll to, so a glide keeps its own, exact one: otherwise it would never quite arrive. */
  function glide(to) { slide = { to, y: slide?.y ?? y, v: slide?.v ?? 0 }; calm = 0; }

  /** One page on (1) or back (−1), from wherever we are; `power` is how hard it was pushed. */
  function turn(dir, power = 0) {
    calm = 0; wish = false; later = -1; if (still) { jump(clamp(Math.round(api.place) + dir, 0, N - 1)); return; }
    if (y > 1 || slide) {                                                                       // further down: the document itself moves
      const j = slide ? (slide.to ? tops.indexOf(slide.to) : -1) : low(), k = clamp(j + dir, -1, below.length - 1); if (k !== j || slide) glide(k < 0 ? 0 : tops[k]); return; }
    if (dir > 0) {
      paused = false;
      if (goal !== null && goal < q) { u = v * long(); goal = null; on = true; push = power; return; }       // it was on its way back: go on from here
      if (goal !== null && goal === Math.round(goal) && goal < F - 1) { const i = goal + 1; if (ready(i)) goal += 0.6 / films[i]; else wish = true; on = true; push = Math.max(push, power); return; }      // on its way to the end of a page: the next one begins
      const at = goal !== null ? Math.floor(goal + EPS) + 1 : on ? Math.ceil(q - EPS) : -1;                  // the page whose film is still running
      if (at >= F - 1 || (at < 0 && Math.round(q) === F - 1)) { glide(tops[0]); return; }
      if (at < 0) { const i = Math.round(q) + 1; if (!ready(i)) { wish = true; return; } on = true; push = power; return; }
      if (goal === null && !ready(at)) return;                                                             // it is still waiting for its picture, and then begins by itself
      const mark = marks.find(m => m > (goal ?? q) + EPS && m <= at); if (goal === null) v = u / long(); goal = mark ?? (ready(at + 1) ? at + 0.6 / films[at + 1] : at); wish = !mark && !ready(at + 1); on = true; push = Math.max(push, power);
    } else {
      const to = goal !== null && goal < q ? Math.round(goal) - 1 : Math.ceil(q - EPS) - 1; if (to < 0) return; if (goal === null) v = u / long(); goal = to; on = false; u = 0; push = 0;
    }
  }
  /** Straight to a page. With `play` its film begins, otherwise it is over. */
  function jump(i, play = false) {
    i = clamp(i, 0, N - 1); goal = slide = null; v = u = push = 0; wish = false; later = -1; calm = 0; q = Math.min(i, F - 1); on = false; if (play && i > 0 && i < F && !still) { q = i - 1 + 2 * EPS; on = true; paused = false; }
    const to = i < F ? 0 : tops[i - F]; if (Math.abs(scrollY - to) > 0.5) scrollTo({ top: to, behavior: 'instant' }); y = scrollY;
  }

  /* ---- the reader's hands ---- */
  const feel = createFeel(); let finger = null; const lift = () => { finger = null; };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; const d = e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? H : 1); if (!d) return;
    const dir = Math.sign(d), fresh = feel(d, e.timeStamp); if (y > 1 && !slide && !fits && !(dir < 0 && y <= tops[0] + 2)) return;      // what does not fit into the window scrolls as usual
    e.preventDefault(); if (fresh) turn(dir, Math.min(1.2, Math.abs(d) / 160)); else if (dir > 0 && (on || goal !== null)) push = Math.min(2.4, push + Math.abs(d) / 620);
  }, { passive: false });
  stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !e.isPrimary) finger = null; else if (e.pointerType === 'touch' && !busy(e)) finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientY, used: false }; });
  addEventListener('pointermove', e => { if (finger?.id !== e.pointerId) return; const dy = finger.y - e.clientY, step = finger.at - e.clientY; finger.at = e.clientY; if (finger.used) { if (step > 0 && on) push = Math.min(2.4, push + step / 260); return; } if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(finger.x - e.clientX) * 1.2) { finger.used = true; turn(Math.sign(dy), 0.5); } }, { passive: true });
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('touchstart', e => { touching = true; if (!stage.contains(e.target)) slide = null; }, { passive: true }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { touching = false; }, { passive: true });      // a finger on the list takes over
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; const el = document.activeElement; if (el && el !== document.body && el.closest('input, textarea, select, [contenteditable]')) return;
    const dir = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0, end = e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : -1;
    if (end >= 0) { e.preventDefault(); cut(() => jump(end)); return; } if (!dir || (e.key === ' ' && el?.closest('button, a, summary'))) return; if (y > 1 && !fits && !(dir < 0 && y <= tops[0] + 2)) return; e.preventDefault(); if (!e.repeat) turn(dir, 0.3);
  });

  const api = {
    /** Seconds of film from the very beginning to here. */
    get time() { return film(q); }, start: i => start[i], film,
    /** Where the reader is, in pages. */
    get place() { if (y <= 0.5) return q; let a = 0, k = 0; while (k < tops.length - 1 && y > tops[k]) a = tops[k++]; return Math.min(N - 1, F - 1 + k + (y - a) / Math.max(1, tops[k] - a)); }, get count() { return N; },
    /** Where the way leads just now: the page that is on, or about to be. */
    get page() { return slide ? (slide.to ? F + tops.indexOf(slide.to) : F - 1) : y > 1 ? F + Math.max(0, low()) : goal !== null ? Math.ceil(goal - EPS) : Math.ceil(q - EPS); },
    /** The film of this page is over and nothing moves until the reader does something. */
    get resting() { return !on && goal === null && !slide; }, get last() { return y > 1 && low() === below.length - 1; },
    /** Seconds since the reader last did something. */
    get calm() { return calm; }, get length() { return film(F - 1); },
    get paused() { return paused; }, set paused(p) { paused = p; },
    /** A hand is on the bar. When it lets go the picture may still be on its way: it goes on to where the hand was, and plays from there. */
    set held(h) { drag = h; if (h || y > 1) return; const to = goal ?? q; on = to % 1 > EPS && to % 1 < 1 - EPS; u = 0; if (goal === null) { v = 0; if (!on) q = Math.round(q); } else if (!on) goal = Math.round(goal); },
    turn, jump, measure, /** The finger that is down has something else to do. */ drop: lift,
    /** The page somebody has jumped to while its picture was still being built, or −1: the jump comes as soon as it is there. */
    get awaited() { return later; }, /** Somebody has pushed, and the next page is not ready yet. */ get wishing() { return wish; }, /** The film of a page has been begun, but its picture is not there yet. */ get halted() { return on && goal === null && !ready(Math.floor(q + EPS) + 1); },
    /** To page `i`: the next one is turned to, any other is cut to, and plays from its beginning. */
    go(i) {
      const at = Math.ceil(q - EPS), here = y <= 1 && !slide; later = -1;
      if (i >= F) { if (!here || (at === F - 1 && api.resting)) glide(tops[i - F]); else cut(() => jump(i)); } else if (here && i === at + 1 && api.resting) turn(1, 0.3); else if (here && i === at - 1) turn(-1); else if (i && !still && !ready(i)) { later = i; calm = 0; } else cut(() => jump(i, true));
    },
    /** Hold the bar at `p`, in pages. */
    seek(p) { calm = 0; wish = false; later = -1; slide = null; if (p > F - 1) { const k = Math.min(below.length - 1, Math.floor(p - F + 1)), a = k ? tops[k - 1] : 0; goal = null; q = F - 1; on = false; scrollTo({ top: a + (tops[k] - a) * (p - F + 1 - k), behavior: 'instant' }); return; } if (scrollY > 0.5) scrollTo({ top: 0, behavior: 'instant' }); if (goal === null) v = 0; goal = p; on = false; if (still) { q = Math.round(p); goal = null; } },
    /** Call once per picture. */
    tick(dt) {
      calm += dt; push *= Math.exp(-dt * 3.2); const was = y; y = scrollY; if (still) return; if (Math.abs(y - was) > 0.5 && !slide) calm = 0; if (later > 0 && ready(later)) { const i = later; later = -1; cut(() => jump(i, true)); }
      if (y <= 1) under = false; else if (y >= tops[0] - 2) under = true;
      if (slide) { [slide.y, slide.v] = spring(slide.y, slide.v, slide.to, 8.5, dt); const there = Math.abs(slide.y - slide.to) < 0.5 && Math.abs(slide.v) < 15; y = there ? slide.to : slide.y; scrollTo({ top: y, behavior: 'instant' }); if (there) slide = null; }
      else if (y > 1 && y < tops[0] - 2 && calm > 0.14 && !touching) glide(y > tops[0] * (under ? 0.88 : 0.12) ? tops[0] : 0);              // never left standing between two pages: a short way is enough to go on, or back
      if (y > 1 && !slide) { if (goal !== null || on) { q = F - 1; goal = null; on = false; u = v = 0; } return; }
      if (goal !== null) {
        const before = v; [q, v] = spring(q, v, goal, drag ? 13 : goal < q ? 5.2 : 6.2, dt); const l = long(); if (drag) return;
        if (goal < q) { if ((q - goal) * l < 0.02) { q = goal; v = 0; goal = null; } } else if (goal - q < EPS || (v < before && v * l <= 1 + push && q >= Math.floor(goal + EPS))) { u = v * l; if (goal === Math.round(goal)) { q = goal; u = 0; on = false; } goal = null; }
        return;
      }
      if (!on && wish && ready(Math.round(q) + 1)) { wish = false; on = true; }
      if (!on) return; const i = Math.floor(q + EPS) + 1, l = films[i]; if (!ready(i)) { u = 0; return; } const want = paused ? 0 : Math.min(1 + push, Math.max(0.25, (i - q) * l * 5)); u += (want - u) * (1 - Math.exp(-dt * (want > u ? 7 : 10))); if (!want && u < 0.004) u = 0; q = Math.max(i - 1, q + (u * dt) / l); if (q >= i - EPS) { q = i; u = 0; on = false; }
    },
  };
  return api;
}
