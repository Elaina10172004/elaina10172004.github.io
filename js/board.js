// The board with the times of the first trip. It hangs there while she waits before the gate, and again when she is home; as soon as she drives off it is gone. Her own line has a small button
// as long as nobody else can see her time: it opens a page at GitHub where everything is filled in already. When she comes back from there her name is on the board.
import { CLOCK } from './race/score.js';
import { HAT } from './walk.js';

const root = document.documentElement, SVG = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${HAT}</svg>`, el = (name, cls, text) => { const e = document.createElement(name); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
/** The face of somebody, round and small; the hat for whoever has none. */
export function face(url) { const e = el('span', 'face'); e.innerHTML = SVG; if (url) { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.addEventListener('load', () => e.replaceChildren(i), { once: true }); i.src = `${url}${url.includes('?') ? '&' : '?'}s=72`; } return e; }

/** `after`: the element behind which it is put; `ranks`: see race/ranks.js. */
export function createBoard(after, ranks) {
  const box = el('div', 'board'), rows = el('ol'); box.append(rows); after.after(box); let on = false, drawn = '', stay = 0, still = 0, over = false, gone = false, wait = [], n = 7;
  box.addEventListener('pointerenter', e => { over = e.pointerType === 'mouse'; }); box.addEventListener('pointerleave', () => { over = false; });
  function draw() {
    const zh = root.dataset.lang !== 'en', key = [ranks.told, n, zh].join(); if (key === drawn) return; drawn = key; rows.replaceChildren(...ranks.table(n).map(q => {
      const li = el('li', q.me ? 'me' : ''); li.append(el('i', '', String(q.no)), face(q.face), el('b', '', q.who ?? (zh ? '你' : 'You'))); if (q.me && !ranks.known) { const a = el('a', '', zh ? '上榜' : 'Post'); a.href = ranks.link(zh); a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', () => { gone = true; stay = Math.max(stay, 12); a.blur(); }); li.append(a); } li.append(el('time', '', CLOCK(q.time, 2))); return li; })); }
  /* back from there: it may take a moment until the new line can be read */
  const back = () => { if (document.hidden || !gone) return; gone = false; wait = [0.4, 4, 12, 30, 65]; stay = Math.max(stay, 14); }; document.addEventListener('visibilitychange', back); addEventListener('focus', back);

  return {
    /** Whether something of it lies under the pointer, and the button, if there is one. */ get link() { return on ? rows.querySelector('a') : null; }, get on() { return on; }, el: box,
    /** She is home: it stays for a while. */ show(s = 16) { stay = s; }, hide() { stay = still = 0; wait = []; },
    /** `waits`: she stands before the gate. `room`: how many lines there is room for. */
    tick(dt, waits, room) {
      n = room; still = waits ? still + dt : 0; if (stay > 0 && !over) stay -= dt; if (wait.length) { wait = wait.map(t => t - dt); if (wait[0] <= 0) { wait.shift(); if (ranks.known) wait = []; else ranks.load(true); } }
      const want = (still > 0.5 || stay > 0) && (ranks.own || ranks.list.length > 0); if (want) draw(); if (want !== on) { on = want; box.classList.toggle('on', on); } },
  };
}
