// The one bar at the bottom. Every page is a star on it. While a page plays its film the head runs from the star before to its own,
// whoever set it going, and there it stays until the page is turned.
const unit = t => Math.min(1, Math.max(0, t));

export function createBar(box, pages) {
  const line = box.querySelector('.line'), stars = [...box.querySelectorAll('a')], play = box.querySelector('button'), run = box.querySelector('.run'), head = box.querySelector('.head'), last = stars.length - 1;
  let wide = 1, here = -1, shown = -1, state = '', cue = -1, drag = false, awake = 0;
  play.addEventListener('click', () => { if (pages.last) pages.go(0); else if (pages.resting) pages.turn(1, 0.3); else pages.paused = !pages.paused; });
  const seek = e => { const r = line.getBoundingClientRect(); pages.seek(unit((e.clientX - r.left) / r.width) * last); };
  line.addEventListener('pointerdown', e => { if (e.button || e.target.closest('a')) return; drag = true; pages.held = true; line.setPointerCapture(e.pointerId); seek(e); });
  line.addEventListener('pointermove', e => { if (drag) seek(e); });
  for (const n of ['pointerup', 'pointercancel']) line.addEventListener(n, () => { if (drag) { drag = false; pages.held = false; } });
  box.addEventListener('pointerenter', () => { awake = 1.5; });
  stars.forEach((s, i) => { s.style.left = `${((i / last) * 100).toFixed(3)}%`; });

  return {
    /** Nudge the names into view for a few seconds. */
    wake(s = 3) { awake = Math.max(awake, s); },
    measure() { wide = line.clientWidth; shown = -1; },
    /** `wait`: nothing should beckon yet. */
    tick(dt, wait = false) {
      awake -= dt; const p = pages.place / last, i = pages.page;
      if (Math.abs(p - shown) > 1e-5) { shown = p; run.style.transform = `scaleX(${p.toFixed(5)})`; head.style.transform = `translate3d(${(p * wide).toFixed(2)}px,0,0)`; }
      if (i !== here) { here = i; stars.forEach((s, k) => { s.classList.toggle('past', k < i); if (k === i) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); }); }
      const next = pages.awaited > 0 ? pages.awaited : !wait && pages.resting && !pages.last && pages.calm > (i ? 2.6 : 0.8) ? i + 1 : -1; if (next !== cue) { stars[cue]?.classList.remove('next'); cue = next; stars[cue]?.classList.add('next'); }      // the page is over: the next star beckons
      const sign = pages.last ? 'again' : pages.paused || pages.resting ? 'play' : 'pause', now = `${sign} ${awake > 0}`; if (now !== state) { state = now; play.dataset.sign = sign; play.setAttribute('aria-label', { again: '从头再看 From the start', play: '继续 Go on', pause: '暂停 Pause' }[sign]); box.classList.toggle('awake', awake > 0); }
    },
  };
}
