// The whole screen for the picture, and the phone on its side. Where a page may ask for both, a small frame at the end of the bar does it, and a phone does it
// by itself when its reader goes for a walk. An iPhone keeps its screen to itself: there the walk alone is turned, as a picture, and the reader turns the phone.
// While the window changes its shape a cloud passes before the eyes (`haze`, which js/walk.js puts over the picture).
const root = document.documentElement, wait = ms => new Promise(r => setTimeout(r, ms)), within = (p, ms) => Promise.race([p, wait(ms)]);
const CORNERS = { more: 'M2 6V2H6M10 2H14V6M14 10V14H10M6 14H2V10', less: 'M5 1.5V5H1.5M14.5 5H11V1.5M11 14.5V11H14.5M1.5 11H5V14.5' };

/** The frame, once as an outline and once on top of it; js/walk.js has one of its own. */
export const FRAME = `<svg viewBox="0 0 16 16" aria-hidden="true">${Object.entries(CORNERS).map(([n, d]) => `<g class="${n}"><path d="${d}"/><path d="${d}"/></g>`).join('')}</svg>`;

/** `bar`: the bar at the bottom. `refit(lying)`: the picture of the walk has got another shape. */
export function createWide({ bar, still, refit = () => {} }) {
  const fill = root.requestFullscreen ?? root.webkitRequestFullscreen, back = document.exitFullscreen ?? document.webkitExitFullscreen, touch = !still && matchMedia('(pointer: coarse)').matches;
  const alone = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;      // opened from the home screen: it has the whole screen already
  const can = touch && !!fill && !!back && !alone && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false, phone = touch && Math.min(screen.width, screen.height) < 600;
  let walking = false, wish = phone, mine = false, asking = false, lying = false, haze = 0, w = 0, h = 0, shown = null;      // wish: the walk is to lie on its side; mine: the walk has asked for the screen, and gives it back
  const full = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement), on = () => full() || lying, buttons = [];

  /** Everything here only works right after a tap. No answer, or a no, is an answer too: then the walk is turned as a picture. */
  async function open() {
    asking = true; try { await within(fill.call(root, { navigationUI: 'hide' }), 1200); } catch { /* not in here */ }
    if (phone && full()) try { await within(screen.orientation.lock('landscape'), 900); } catch { /* the phone decides for itself */ }
    await wait(90); asking = false;
  }
  async function close() { if (!full()) return; asking = true; try { screen.orientation?.unlock?.(); } catch { /* it never was */ } try { await within(back.call(document), 900); } catch { /* it has closed already */ } await wait(90); asking = false; }
  function toggle() { if (on()) { wish = mine = false; close(); } else { wish = phone; if (can) open(); } }
  function closed() { if (!full() && !asking) { mine = false; if (walking) wish = false; } show(); }      // the reader has left it with the phone's own gesture
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, closed);

  const show = () => { const now = on(); if (now === shown) return; shown = now; for (const b of buttons) { b.dataset.full = now ? 'less' : 'more'; b.setAttribute('aria-pressed', now); } };
  /** Makes a button of `b`. */
  function wire(b) { b.type = 'button'; b.setAttribute('aria-label', '横屏全屏 Full screen'); b.addEventListener('click', e => { e.stopPropagation(); toggle(); }); buttons.push(b); shown = null; show(); return b; }
  if (can) { const b = wire(document.createElement('button')); b.className = 'frame'; b.innerHTML = FRAME; bar.append(b); }

  return {
    wire, /** Whether a button would do anything during the walk. */ get use() { return can || (phone && (lying || innerHeight > innerWidth)); },
    /** The picture of the walk lies in an upright window. */ get lying() { return lying; }, /** How much of it a cloud covers, 0 to 1. */ get haze() { return haze; },
    /** The size of that picture, and where on it something of the window is. */
    get w() { return lying ? h : innerWidth; }, get h() { return lying ? w : innerHeight; }, at: e => (lying ? { x: e.clientY, y: w - e.clientX } : { x: e.clientX, y: e.clientY }),
    /** The reader sets out, or comes back. Has to be called by the tap itself. */
    walk(begins) { if (begins === walking) return; walking = begins; if (begins && phone && wish && can && !full()) { mine = true; open(); } else if (!begins && mine) { mine = false; close(); } },
    tick(dt) {
      const W = innerWidth, H = innerHeight, to = walking && wish && phone && !asking && H > W, turn = to !== lying || (lying && (W !== w || H !== h)); haze = asking || turn ? Math.min(1, haze + dt / 0.16) : Math.max(0, haze - dt / 0.5);
      if (turn && haze >= 1) { lying = to; w = W; h = H; root.style.setProperty('--lw', `${W}px`); root.style.setProperty('--lh', `${H}px`); root.classList.toggle('lying', lying); refit(lying); } show();
    },
  };
}
