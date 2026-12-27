// Ties everything together: which page is open, what is on the stage at any moment, whose sky it is, the time of day, and what the broom is doing.
import { createClock } from './clock.js';
import { createSky } from './sky.js';
import { createCast } from './cast.js';
import { createFlight, LEAP } from './flight.js';
import { createPortrait } from './portrait.js';
import { createPages } from './pages.js';
import { createBar } from './bar.js';
import { createStars } from './stars.js';
import { createVisit } from './visit.js';
import { createWalk } from './walk.js';
import { createRace } from './race.js';
import { createWide } from './wide.js';
import { createDust } from './dust.js';
import { AT, CUES, FILMS, GREEN, reel, when, looks } from './cues.js';
import { watchPulls } from './prs.js';
import { tone } from './palette.js';
import { frame as breath, bring, SHEET, MODEL } from './gl.js';

const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const unit = t => Math.min(1, Math.max(0, t)), mix = (a, b, t) => a + (b - a) * t, soft = t => { t = unit(t); return t * t * (3 - 2 * t); }, span = (a, b, t) => soft((t - a) / (b - a));
const keep = (box, key, value) => { try { if (value === undefined) return window[box].getItem(key); window[box].setItem(key, value); } catch { /* private mode */ } return null; };

const stage = $('#stage'), heroEl = $('#top'), about = $('#about'), paper = $('#portrait'), road = $('#drive'), lot = $('#junction'), night = $('#stars'), made = $('#made'), foot = $('#contact'), nightFoot = $('#stars .foot'), heroFoot = $('.hero .foot'), heading = $('#about h2'), headline = document.createRange(), closing = $('.close'), knobs = $('.knobs'), ruler = document.createRange(), ends = e => Math.max(...[...e.children].map(c => { ruler.selectNodeContents(c); return ruler.getBoundingClientRect().right; })), barEl = $('#tape'), next = $('#next');
const cell = Math.min(innerWidth, innerHeight) < 600 ? 2.5 : 3;
const time = createClock({ root, dial: $('#dial'), hold: $('#hold'), readout: $('#hour'), bar: $('meta[name="theme-color"]') });
const sky = root.classList.contains('flat') ? null : createSky($('#sky'), { pixel: cell }), rich = !!sky; if (!rich) root.classList.add('flat');      // without WebGL the scenes stand below each other as pictures
if (rich && !still) { paper.getContext('webgl2', SHEET); const g = lot.getContext('webgl2', MODEL); if (g) for (const n of ['KHR_parallel_shader_compile', 'EXT_color_buffer_float', 'EXT_texture_filter_anisotropic']) g.getExtension(n); }      // asked for later, they would hold the first page up
const dust = createDust($('#dust'), cell); let flight = null;

/* ---- the pages ---- */
const NAMES = ['top', 'about', 'drive', 'plan', 'map', 'stars', 'made', 'contact']; if (!still) { NAMES.splice(4, 1); $('#tape a[href="#map"]').remove(); }      // the junction and the city are one page; without motion they are two pictures
const pageOf = id => NAMES.indexOf(id === 'map' && !still ? 'plan' : id);
let drive = null, asked = false, cutting = 0, asking = 0, enough = false;      // asking: since when somebody has been waiting for the drive although it is there; enough: waited for long enough, it begins as it is
const plain = () => road.classList.contains('plain'), ready = i => (i < 2 ? !!flight || root.classList.contains('no-cast') : i >= pageOf('stars') || (!!drive?.baked && (drive.rehearsed || enough)) || plain());      // rather a moment's rest before the film than a halt in the middle of it
/** Go somewhere else behind a curtain of paper. */
const cut = f => { if (still) { f(); return; } clearTimeout(cutting); root.classList.add('cut'); cutting = setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('cut'))); }, 200); };
const films = FILMS(still), pages = createPages({ stage, films, marks: still ? [] : [1, 2 + GREEN / films[3]], below: [made, foot], still, ready, busy: e => stars.busy || guest.busy || walk.on || race.on || !!e.target.closest?.('#dial, .zoom'), cut }), bar = createBar(barEl, pages);
const guest = createVisit(road, { still: still || !rich, see: { spot: (x, y) => drive?.spot(x, y) ?? null, mark: (p, among) => drive?.mark(p, among) ?? null, reach: (w, h) => drive?.reach(w, h) ?? 1.25, get deep() { return drive?.deep ?? 1.25; }, tilt: (p, el, from) => drive?.tilt(p, el, from) ?? [-30, 48], get whole() { return !!drive?.complete; }, get fires() { return !!drive?.fires; } }, drop: pages.drop });      // the reader's hands on the floating island
const wide = createWide({ bar: barEl, still: still || !rich, refit: lies => { dust.resize(...(lies ? [wide.w, wide.h] : [width, height])); fitDrive(); } }), walk = createWalk(road, { still: still || !rich, drive: () => drive, wide, spark }), race = createRace(road, { still: still || !rich, drive: () => drive, wide });      // and the reader in the witch's shoes, or behind her wheel, on a phone across the whole screen
const DRAWN = [[0, 0], [1.1, 0.2], [3.1, 0.546], [5, 1]], INKS = [[0.42, 0.38, 0.62], [0.17, 0.16, 0.40]], PAINTS = [[0.95, 0.66, 0.74], [0.81, 0.78, 0.93], [1, 0.85, 0.54], [0.61, 0.70, 1], [0.98, 0.86, 0.80]];
/* The picture is finished, and the broom goes to its place at once. A little later, and now and then after that, it gets up and wipes across the picture: the drawing underneath shows until the paint
   has flowed together again. `home`: seconds to its place, `first`, `every`, `lasts`: seconds between and of its outings, `ways`: places on the picture, 0 to 1. */
const OUT = { home: 0.9, first: 1.5, every: 12.5, lasts: 3.1, ways: [[[0.08, 0.74], [0.19, 0.42], [0.40, 0.21], [0.68, 0.22], [0.80, 0.42], [0.62, 0.55], [0.36, 0.53], [0.36, 0.76], [0.08, 0.92]], [[0.06, 0.62], [0.34, 0.50], [0.68, 0.38], [0.86, 0.60], [0.62, 0.70], [0.30, 0.88]], [[0.10, 0.52], [0.28, 0.20], [0.54, 0.09], [0.78, 0.20], [0.62, 0.40], [0.40, 0.46], [0.16, 0.74]]] };
/** A smooth way through the places `p`, u from 0 to 1, at an even speed. */
function along(p, u) {
  const n = p.length - 1, far = [0]; for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const d = unit(u) * far[n]; let i = 0; while (i < n - 1 && far[i + 1] < d) i++;
  const f = unit((d - far[i]) / Math.max(1e-6, far[i + 1] - far[i])), at = k => p[Math.min(n, Math.max(0, k))], q = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0, 1].map(c => { const [a, b, x, e] = q.map(v => v[c]); return 0.5 * (2 * b + (x - a) * f + (2 * a - 5 * b + 4 * x - e) * f * f + (3 * b - a - 3 * x + e) * f ** 3); });
}
/** Which outing the broom is on just now, and how much of it has passed, or null. */
const outing = () => { const q = roam - OUT.first; return q < 0 || q % OUT.every > OUT.lasts ? null : { k: Math.floor(q / OUT.every), u: (q % OUT.every) / OUT.lasts }; };

/* ---- state ---- */
let clock = 0, portrait = null, spots = {}, lift = null, skyAt = -1, skyKey = '', roadTime = 52, shot = null, filmAt = -1, stale = true, told = '', scene = '', hourOf = 0, stops = null, shown = null, width = 0, height = 0, moving = 0, before = -1, passed = 0, pace = 16, kept = -1, more = false;
let look = { x: 0, y: 0, tx: 0, ty: 0 }, mouse = null, led = 0, hold = null, ring = null, freeze = 0, after = 0, roam = 0, dab = null;      // after: seconds since the picture was finished; roam: those the broom has had for itself; dab: a finger on the picture
const wakes = new Float32Array(24);

const stars = createStars({ canvas: $('#figure'), field: $('#field'), title: $('#title'), say: $('#verdict'), picks: $('#picks'), solve: $('#answer'), dust, still: still || !rich, cell, onLit: (x, y) => { ring = { x, y, t: 0 }; freeze = 1.1; } });
watchPulls($('#prs'), 'Elaina10172004');

/* ---- type: ask Google only for the Han characters the headings use ---- */
{
  const han = [...new Set([...$$('.serif [lang="zh"], h1').map(e => e.textContent), stars.names].join(''))].filter(c => /[^\x00-\xff]/.test(c)).sort().join('');
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@900&display=swap&text=' + encodeURIComponent(han) }));
}

/* ---- layout, measured only when it changes ---- */
headline.selectNodeContents(heading);
function survey() {
  const H = stage.clientHeight, W = innerWidth, top = e => e.getBoundingClientRect().top + scrollY; if (rich) { pages.measure(); bar.measure(); } if (met) { met = ''; paper.style.translate = paper.style.scale = paper.style.rotate = ''; } const box = paper.getBoundingClientRect(), base = stage.getBoundingClientRect();
  const fc = getComputedStyle(heroFoot), hidden = parseFloat(fc.bottom) || 0, up = H > W && W <= 900, seen = H - hidden;                       // `hidden`: what a phone's toolbar may cover at the bottom
  root.classList.toggle('short', up && W <= 640 && seen < 720); root.classList.toggle('tiny', up && W <= 640 && seen < 600);
  if (up) { const art = `${Math.round(Math.max(130, Math.min(W, H * 0.5, seen - barEl.offsetHeight - 66 - about.querySelector('.words').offsetHeight)))}px`; if (about.style.getPropertyValue('--art') !== art) { about.style.setProperty('--art', art); portrait?.resize(); } } else about.style.removeProperty('--art');
  const hb = heading.getBoundingClientRect(), kb = knobs.getBoundingClientRect(); spots = { H, W, line: [hb.left - 10, hb.top - base.top + hb.height * 0.62, headline.getBoundingClientRect().width * 0.9],
    seen, lip: (heroFoot.offsetHeight + hidden) / H, rim: (nightFoot.offsetHeight + hidden) / H, low: seen - heroFoot.offsetHeight, side: parseFloat(fc.paddingLeft), made: top(made), foot: top(foot), footH: foot.offsetHeight, fine: foot.offsetHeight - foot.querySelector('.fine').offsetTop, words: { top: closing.offsetTop, bottom: closing.offsetTop + closing.offsetHeight, right: ends(closing) }, said: ends(heroFoot.querySelector('.who')), knobs: { left: kb.left, bottom: kb.bottom - base.top }, crest: parseFloat(getComputedStyle(knobs).paddingTop) || 0, art: { x: box.left - base.left, y: box.top - base.top, w: box.width }, nook: rich ? nook(parseFloat(fc.paddingLeft), seen - barEl.offsetHeight) : null }; flight?.resize(W, H, spots.low, spots.side, spots.said, spots.crest);
}
function resize() {
  const w = innerWidth, h = stage.clientHeight; if (w !== width || h !== height) { width = w; height = h; sky?.resize(w, h); dust.resize(w, h); portrait?.resize(); survey(); fitStars(); fitDrive(); skyAt = -1; stale = true; stops = null; }
  else survey();
}
/** Room for the broom under the words of the second page: it lies there on the air, its handle a little higher than its bristles. None if the window is too small. */
function nook(side, low) {
  const end = about.querySelector('.words').lastElementChild.getBoundingClientRect(), W = innerWidth, top = end.bottom - stage.getBoundingClientRect().top, tilt = 0.12, wide = 0.173;
  for (let l = Math.min(end.width * 0.86, 460); l >= 130; l *= 0.93) { const need = l * (wide + tilt) + 26, room = low - (side + l > W / 2 - 34 ? (lying.matches ? 0 : 44) : 2) - top; if (room >= need) return { x: end.left + 2, y: top + 14 + Math.min(44, (room - need) * 0.5) + l * (tilt + wide * 0.36), s: l / 2152, a: -tilt }; }
  return null;
}
function fitStars() {
  const w = night.clientWidth, h = night.clientHeight, tall = h > w, top = tall ? h * 0.07 : h * 0.08, floor = Math.min(tall ? h * 0.47 : h * 0.585, (spots.seen ?? h) - nightFoot.offsetHeight - 20) - 34, wide = Math.min(w * (tall ? 0.84 : 0.7), 1100);
  stars.resize(w, h, { x: (w - wide) / 2, y: top, w: wide, h: Math.max(90, floor - top) });
}
const lying = matchMedia('(max-height: 620px) and (orientation: landscape)');      // the sign stands beside the bar, not above it
function fitDrive() {
  if (!drive) return; stale = true; const w = lot.clientWidth, h = lot.clientHeight; if (wide.lying) { drive.resize(w, h, { share: 1, reach: 0, right: 0, words: [0, 0], floor: 0.05, foot: 0.1 }); return; } const tall = h > w && innerWidth <= 900, beats = road.querySelector('.beats'), need = Math.max(...$$('#drive .beat').map(e => e.offsetHeight)), low = barEl.offsetHeight + (tall ? 42 : 0) + h - (spots.seen ?? h);
  const share = tall ? Math.min(0.69, Math.max(0.28, 1 - (need + low + 18) / h)) : 1; road.style.setProperty('--share', (share + 0.015).toFixed(4));
  const last = beats.lastElementChild, top = beats.getBoundingClientRect().top, end = Math.max(...[...last.children].map(e => e.getBoundingClientRect().bottom)) - top;      // how far down the words over the city reach: it is darker behind them
  const range = document.createRange(), reach = tall ? 0 : Math.max(...[...beats.firstElementChild.children].map(e => { range.selectNodeContents(e); return range.getBoundingClientRect().right; })) / w;
  drive.resize(w, h, { share, reach, right: tall ? 0 : (beats.offsetLeft + beats.offsetWidth) / w + 0.055, words: [(beats.offsetLeft + last.offsetWidth) / w, (beats.offsetTop + end) / h], floor: (tall ? low : barEl.offsetHeight * 0.73 + 13) / h, foot: (barEl.offsetHeight + (lying.matches ? 4 : 46)) / h });
}
/* the drive is fetched and built on the side as soon as the name is written, or when somebody turns the first page */
let mapped = null; const atMap = new Promise(r => { mapped = r; });      // the map has come to rest for the first time
function callDrive() {
  if (asked || !rich) return; asked = true;
  bring(() => import('./drive/index.js')).then(m => m.createDrive(lot, { still })).then(async d => { if (!d) throw 0; drive = d; fitDrive(); if (still) return; while (!d.baked) await breath(); await d.rehearse(() => !road.classList.contains('on'), lull); enlist(d); }).catch(e => { road.classList.add('plain'); if (e?.lost) window.again?.(); });
}

/** The race comes last, and a second time when somebody has reached the map; if it does not come, everything else goes on without it. */
async function enlist(d) { const sigh = e => { console.warn(e); }, first = () => d.hire(() => !road.classList.contains('on'), lull); await first().catch(first).catch(sigh); await atMap; await d.hire(undefined, { stand: async () => { while (road.classList.contains('on') && !d.parked) await breath(); } }).catch(sigh); }

/* ---- language ---- */
function setLanguage(lang) {
  root.dataset.lang = lang; root.lang = lang === 'en' ? 'en' : 'zh-CN'; document.title = lang === 'en' ? 'Shaofeng Qin' : '秦绍峰 Shaofeng Qin'; if (flight) flight.lang = lang; stale = true;
  requestAnimationFrame(() => { survey(); fitStars(); fitDrive(); });
}
$('#tongue').addEventListener('click', () => { const lang = root.dataset.lang === 'en' ? 'zh' : 'en'; setLanguage(lang); keep('localStorage', 'lang', lang); });

/* ---- a lull ----
   The first time the card draws with one of the large programs of the drive it is busy for a tenth of a second. So the wind drops on the first page: everything
   slows down, stands still while that is done, and goes on again. Whoever touches the page comes first. */
let wind = 1, hushed = false, touched = -1e9;
for (const n of ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'touchmove', 'keydown']) addEventListener(n, () => { touched = performance.now(); hushed = false; }, { passive: true, capture: true });
/** Somebody has turned the page, or has come straight to it, and it cannot begin yet. */
const waiting = () => pages.wishing || pages.awaited > 1 || pages.halted;
const lull = {
  /** Resolves as soon as no film runs. */
  async rest() { while (!resting()) await breath(); },
  /** Resolves once everything stands still; if a hand never keeps still, after some seconds in any case. */
  async fall() { for (let idle = 0, t = performance.now(); !(hushed && wind === 0) && !lull.hurry() && idle < 9000 && !road.classList.contains('on');) { await breath(); const now = performance.now(); if (!resting()) { hushed = false; idle = 0; } else { idle += now - t; if (now - touched > (scene === 'about' ? 280 : 700) && !portrait?.stirs) hushed = true; } t = now; } },
  rise() { hushed = false; },
  /** Somebody has turned the page already and waits for the next one. */
  hurry: () => waiting() && !!drive?.baked,
};
/** The first or the second page is on, and what it had to show is over. The drive itself does not wait for anything. */
const resting = () => road.classList.contains('on') || ((scene === 'top' ? !flight?.writing : scene === 'about' && after > OUT.home && !outing()) && pages.resting && scrollY < 1);
/** How fast time passes just now, 0 to 1. */
const breeze = dt => { wind = unit(wind + (hushed ? -dt / 0.45 : dt / (performance.now() - touched < 600 ? 0.12 : 0.55))); return soft(wind); };

/* ---- links inside the page ---- */
function visit(id) {
  if (!rich) { const e = document.getElementById(id === 'plan' || id === 'map' ? 'drive' : id); if (e) e.scrollIntoView({ behavior: still ? 'instant' : 'smooth' }); return !!e; }
  const i = pageOf(id); if (i < 0) return false; pages.go(i); if (pages.awaited > 1) callDrive(); return true;
}
addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return; const id = a.hash.slice(1); if (!visit(id)) return; e.preventDefault(); history.replaceState(null, '', id === 'top' ? location.pathname + location.search : a.hash);
  const to = document.getElementById(id === 'plan' || id === 'map' ? 'drive' : id); if (to && !a.closest('#tape')) { to.tabIndex = -1; requestAnimationFrame(() => to.focus({ preventScroll: true })); }
});

/* ---- the pointer leads her; holding the sky down makes the day run ---- */
addEventListener('pointermove', e => {
  if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12 && e.pointerType === 'touch') hold = null;
  if (e.pointerType === 'touch') return; const far = !mouse || Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) > 1.5; mouse = { x: e.clientX, y: e.clientY }; if (e.target.closest?.('#tape, .knobs, .who, .close, .fine')) led = 0; else if (far) led = 2.6;
  look.tx = e.clientX / innerWidth - 0.5; look.ty = 0.5 - e.clientY / innerHeight;
}, { passive: true });
root.addEventListener('pointerleave', () => { mouse = null; led = 0; });
for (const el of [heroEl, foot]) {
  el.addEventListener('pointerdown', e => { if (e.button || !rich || e.target.closest('a, button, input, .foot, .close, .fine, .knobs')) return; hold = { x: e.clientX, y: e.clientY, t: 0, touch: e.pointerType === 'touch' }; if (hold.touch) { mouse = { x: e.clientX, y: e.clientY }; led = 4.5; } });
  el.addEventListener('contextmenu', e => { if (hold?.touch) e.preventDefault(); });
}
/* a finger on the finished picture wipes the paint aside, as the pointer does */
stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && e.isPrimary && after > 0) dab = { x: e.clientX, y: e.clientY, id: e.pointerId, left: 1.3 }; });
addEventListener('pointermove', e => { if (dab && dab.id === e.pointerId) { dab.x = e.clientX; dab.y = e.clientY; } }, { passive: true });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (dab?.id === e.pointerId) dab.id = null; });
next.addEventListener('click', () => { if (more) scrollBy({ top: innerHeight * 0.75, behavior: still ? 'instant' : 'smooth' }); else pages.turn(1, 0.3); });
const release = () => { if (hold && hold.t > 0.32 && !still) { ring = { x: hold.x, y: hold.y, t: 0 }; dust.puff(hold.x, hold.y, { n: 70, speed: 360 }); } hold = null; };
addEventListener('pointerup', release); addEventListener('pointercancel', () => { hold = null; }); addEventListener('blur', () => { hold = null; });

/** Something she has touched answers. */
function spark(what, x, y) {
  if (what === 'water') { for (let i = 0; i < 40; i++) dust.add(x + (Math.random() - 0.5) * 14, y - 26, { vx: (Math.random() - 0.5) * 46, vy: 30 + Math.random() * 60, life: 0.35 + Math.random() * 0.8, size: Math.random() < 0.3 ? 1 : 0, color: ['#e8f6ff', '#bfe3ff', '#93c6f2'][i % 3], fall: 420, drag: 0.6 }); return; }
  const notes = ['piano', 'harp', 'cello', 'music'].includes(what), colors = what === 'cat' ? ['#ff9fb6', '#ffd0dc', '#ff7d9c'] : what === 'fish' ? ['#d8f2ff', '#a8dcf6'] : what === 'ice' ? ['#ffc2d0', '#fff3d6', '#c4ecc8', '#c6cffb'] : what === 'hen' ? ['#fff6ea', '#f3dcc0'] : undefined; for (let i = 0; i < (notes ? 22 : 30); i++) dust.add(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 30, { vx: (Math.random() - 0.5) * 80, vy: -50 - Math.random() * 110, life: 0.6 + Math.random() * 0.9, size: Math.random() < 0.4 ? 2 : 1, ...(colors && { color: colors[i % colors.length] }), fall: -16, drag: 1.5 });
}

/** Sky for a picture that is `off` heights below its place (or above it, if negative). */
const open = (off, lip) => ({ ...look, shift: lift - off * 0.84, edge: [lip - off - 0.085, 0.19, off > 0 ? 1.1 - off * 1.1 : 9, 0.1] });
/** From the avatar to the close-up one keeps looking into the same eyes: the picture becomes small and comes to where they will be, and there one becomes the other. `EYES`: the middle between them on the avatar, how far apart, in widths of it, and how far they are aslant. */
const MEET = [-0.54, 0.04, 0.90], EYES = [0.5428, 0.508, 0.2334, 4.04], prose = $('.about .words'); let met = ''; paper.style.transformOrigin = `${EYES[0] * 100}% ${EYES[1] * 100}%`;
function meet(t) {
  const u = unit((t - MEET[0]) / 1.16), g = u * u * u * (u * (u * 6 - 15) + 10), to = g > 0 ? drive?.gaze?.(Math.max(0, t)) : null, { x, y, w } = spots.art, k = to ? Math.exp(g * Math.log(to.d / (w * EYES[2]))) : 1, key = to ? `${((to.x - x - w * EYES[0]) * g).toFixed(1)}px ${((to.y - y - w * EYES[1]) * g).toFixed(1)}px` : ''; if (key === met) return;
  met = key; Object.assign(paper.style, to ? { translate: key, scale: k.toFixed(4), rotate: `${(EYES[3] * g).toFixed(2)}deg` } : { translate: '', scale: '', rotate: '' });
}
const show = (el, on) => { if (el.classList.contains('on') !== on) { el.classList.toggle('on', on); el.inert = !on; } };
/** Her place on the last page, clear of the words: to the right of them; above them on a phone, below them on an upright tablet. From where she sits she reaches 690 units up, 430 down and 770 to the left. `keep`: how far to the left, up and down she may go from there. */
function place(top) {
  const { W, H, words, footH, fine } = spots, to = top + words.bottom, low = top + footH - fine, flip = -1;
  if (W > H || W > 900) { const s = Math.min(0.42 * Math.min(W / 1600, H / 900), 0.5); return { x: Math.min(W - 500 * s, Math.max(W * 0.73, words.right + 20 + 800 * s)), y: Math.max(top + H * 0.42, 700 * s), s, flip, keep: [words.right + 20 + 720 * s, -1e9, low - 430 * s] }; }
  if (W > 640) { const s = Math.min((W * 0.62) / 1420, ((low - to) * 0.9) / 1120); return { x: W * 0.62, y: (to + low) / 2 + 130 * s, s, flip, keep: [-1e9, to + 640 * s, low - 430 * s] }; }
  const s = Math.min((W * 0.5) / 1420, (words.top - 8) / 1180); return { x: W * 0.62, y: top + Math.max(H * 0.115, 710 * s + 2), s, flip, keep: [-1e9, -1e9, top + words.top - 440 * s] };
}
/** Where she flies when the pointer leads her there; as soon as it goes to the words she is not led any more. */
function beside(p, { keep: [left, up, down] }, top) {
  const { words, footH, fine } = spots; if (mouse.y > top + footH - fine - 24 || (mouse.y > top + words.top - 40 && mouse.y < top + words.bottom + 40 && mouse.x < words.right + 60)) return null;
  return { x: Math.max(p.x, left), y: Math.min(Math.max(p.y, up), down) };
}
/** The hour a scene belongs to; the sky runs there while she comes in. */
const travelTo = h => { if (h === hourOf) return; hourOf = h; if (h === CUES.hour) time.travel(h, when(AT.look) - when(AT.ink)); else if (h && time.hour > 4.6 && time.hour < 20.9) time.travel(h, when(AT.zero + CUES.night[1]) - when(AT.zero + CUES.night[0])); };

/* ---- one step of everything that is in view ---- */
function tick(dt, now) {
  const { H, W } = spots; if (!drive?.baked || !waiting()) asking = 0; else if (!asking) asking = performance.now(); else if (performance.now() - asking > 2200) enough = true; pages.tick(dt); clock += dt; led -= dt; const air = pages.paused ? 0 : dt, film = pages.time, T = reel(film), past = Math.max(0, scrollY), frozen = looks(film) && !still;
  moving = T !== before ? 0.12 : moving - dt; const runs = moving > 0, rush = Math.abs(film - passed) > dt * 5; before = T; passed = film;      // `rush`: the film is only passed through, on the way to another page
  look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
  const L = T, a = T - AT.draw, t = T - AT.zero, N = T - AT.map;                                  // seconds into the leap, the portrait, the drive, the nightfall

  /* who is on the stage */
  const inFilm = past < H, group = T <= 0 ? 'top' : L < LEAP.end ? 'leap' : T <= AT.ink ? 'about' : N <= 0 ? 'drive' : 'stars', city = group === 'drive' && t > CUES.night[0];
  if (group !== scene) { const was = scene; scene = group; if (group !== 'top') callDrive(); if (was) bar.wake(2); } travelTo(group === 'drive' ? (city ? 21.6 : CUES.hour) : group === 'stars' ? 21.6 : 0);
  const inAbout = inFilm && L > LEAP.said - 0.3 && t < MEET[2] && N <= 0, inDrive = inFilm && t >= 0 && N < 2.5, inStars = inFilm && N > 0;
  show(heroEl, inFilm && L < 0.62); show(about, inAbout); show(road, inDrive); show(night, inStars);
  if (heroEl.classList.contains('on')) heroEl.style.opacity = (1 - span(0.05, 0.55, L)).toFixed(3); if (inStars && !still) nightFoot.style.opacity = span(1.7, 2.7, N).toFixed(3);
  const said = !inAbout ? '0' : a < 0.5 ? '1' : a < 1.9 ? '2' : '3'; if (about.dataset.said !== said) about.dataset.said = said;
  if (inAbout) prose.style.opacity = still ? '' : (1 - span(-.52, -.10, t)).toFixed(3); if (!still) meet(inAbout ? t : -9);
  if (inAbout) paper.style.opacity = still ? '' : span(3.6, 4.4, L).toFixed(3);

  /* what passes by itself; at night it stays night until the reader has left */
  const live = still || (t >= CUES.live && (!pages.paused || runs)), standing = inDrive && !still && (frozen || (t > 2.5 && t < CUES.live)), late = (city || group === 'stars') && time.hour > 2.6 && time.hour < 4.6; time.rest = standing || freeze > 0 || late || pages.paused || (group === 'drive' && !city); freeze -= dt;      // the street holds its light through the orbit
  if (hold) { hold.t += dt; if (hold.t > 0.32) { time.spin = 7; led = 2; } } else time.spin = 0;
  const turning = time.tick(dt), rise = H > W ? 0.13 : 0; lift = lift === null || still ? rise : lift + (rise - lift) * (1 - Math.exp(-dt * 1.6));
  if (ring) { ring.t += dt; if (ring.t > 1.9) ring = null; } const wave = ring ? { r: ring.t * H * 1.05 + 20, w: Math.min(1, ring.t * 9) * (1 - unit((ring.t - 0.7) / 1.2)) } : null;
  const steer = led > 0 && mouse && !still ? { x: mouse.x, y: Math.max(mouse.y + 24, 570 * (flight?.rest.s ?? 0)) } : null; if (steer && hold?.t > 0.32) { const q = clock * 7.5, r = 84 + 16 * Math.sin(clock * 3); steer.x += Math.cos(q) * r; steer.y += Math.sin(q) * r; }

  /* the portrait */
  const art = { x: spots.art.x, y: spots.art.y - past, w: spots.art.w }, size = 0.225 * Math.min(1.15, H / 900) * (H > W ? 0.72 : 1);
  let s = 0, busy = false; if (portrait) { let i = 1; while (i < 3 && a > DRAWN[i][0]) i++; const [p, q] = [DRAWN[i - 1], DRAWN[i]]; s = mix(p[1], q[1], unit((a - p[0]) / (q[0] - p[0]))); busy = a > 0 && T < AT.ink - 1e-6; if (a > 0 && !busy) s = 1; }      // a film stops a hair before its end, never quite on it
  after = group === 'about' && a > 0 && !busy ? after + dt : 0;
  if (portrait && inAbout) {
    if (!still) {
      const bare = after > 0 && t < -0.5, on = p => p && p.x > art.x && p.x < art.x + art.w && p.y > art.y && p.y < art.y + art.w, hand = !bare ? null : on(mouse) ? mouse : dab && (dab.id !== null || (dab.left -= dt) > 0) && on(dab) ? dab : null, b = flight?.broom, out = bare && b && !!outing() && on({ x: b.x + size * 90, y: b.y });
      roam = !bare ? 0 : (hand || (drive?.strains && after < 8) || (drive?.baked && !drive.rehearsed && after < 9)) && !outing() ? roam : roam + dt;                                 // it does not get in the way of a hand
      portrait.wipe('hand', hand ? hand.x - art.x : 0, hand ? hand.y - art.y : 0, hand ? 146 : 0); portrait.wipe('broom', b ? b.x - art.x : 0, b ? b.y - art.y : 0, out ? 112 : 0);
    }
    portrait.update(s, dt, true, !busy || !runs);
  } else roam = 0;
  const nib = () => { const p = portrait ? portrait.tip() : { x: art.w * 0.4, y: art.w * 0.3 }; return { x: art.x + p.x, y: art.y + p.y }; };

  /* she and her broom */
  let owner = null;
  if (flight && !still) {
    const surface = { x: flight.rest.x - W * (H > W ? 0.02 : 0.045), y: H * (0.735 - (H > W ? 0.02 : 0)) - lift * H * 0.4, s: flight.rest.s * 0.42 };
    if (past > 0 && past < H) flight.none();
    if (group === 'top' && past === 0) { flight.hero(dt, air, flight.writing || !steer || (mouse.y < spots.knobs.bottom + 40 && mouse.x > spots.knobs.left - 60) ? null : steer); owner = flight.me; }
    else if (group === 'leap') { const g = nib(), hit = flight.leap(L, dt, air, { ...g, s: size, a: -0.95 }, surface, spots.line); owner = L < LEAP.land + 0.6 ? flight.me : null; if (hit.hit) { ring = { x: hit.x, y: hit.y, t: 0 }; const hue = (c, k) => `rgb(${[0, 1, 2].map(i => Math.round(255 * mix(tone.ground[i], c[i], k))).join()})`, shades = [hue([1, 1, 1], 0.6), hue([1, 0.86, 0.80], 0.5), hue([0.96, 0.93, 1], 0.5), hue(tone.sky, 0.36), hue([0.86, 0.52, 0.62], 0.36), hue(tone.sky, 0.55)]; for (let i = 0; i < 34; i++) { const q = -Math.PI * (0.08 + 0.84 * Math.random()), v = H * (0.16 + 0.62 * Math.random() ** 1.6), warm = i % 3; dust.ball(hit.x + Math.cos(q) * 30, hit.y + 26 - Math.random() * 14, { vx: Math.cos(q) * v * 0.8, vy: Math.sin(q) * v, r: 3 + Math.random() * 8 * (H / 900), life: 0.8 + Math.random() * 0.7, light: shades[warm], shade: shades[3 + warm], fall: H * 0.95, drag: 1.1 }); } dust.puff(hit.x, hit.y - 10, { n: 40, speed: 300 }); } }
    else if (group === 'about' && past === 0) {
      const k = s < 0.2 ? 0 : s < 0.546 ? 1 : 2, tint = k < 2 ? INKS[k] : PAINTS[Math.floor(s * 34) % PAINTS.length], home = spots.nook ?? { x: -size * 2300 - 40, y: art.y + art.w * 0.7, s: size, a: -0.5 }, out = busy ? null : outing(), [ox, oy] = out ? along([[home.x, home.y], ...OUT.ways[out.k % OUT.ways.length].map(([x, y]) => [art.x + x * art.w, art.y + y * art.w]), [home.x, home.y]], mix(out.u, soft(out.u), 0.6)) : [0, 0];      // in a small window there is no place for it but outside
      flight.pen(dt, air, busy ? { ...nib(), s: size * (k === 2 ? 1.12 : k ? 0.94 : 0.82), a: -0.95, busy: true, tint, amount: k ? 0.95 : 0.55 } : out ? { x: ox, y: oy, s: out.u > 0.08 && out.u < 0.86 ? size : home.s, a: out.u > 0.1 && out.u < 0.84 ? -0.95 : home.a - 0.2, busy: false, tint: INKS[0], amount: 0.8, stiff: 14 }
        : { x: home.x, y: home.y + Math.sin(clock * 1.1) * 5, s: home.s, a: home.a + Math.sin(clock * 0.8) * 0.03, busy: false, tint: PAINTS[1], amount: 0.8, stiff: 5 });
      if (out) for (let n = dt * 46; Math.random() < n; n--) dust.add(flight.broom.x + (Math.random() - 0.5) * 60 * size / 0.225, flight.broom.y + (Math.random() - 0.5) * 50, { vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 90, life: 0.5 + Math.random() * 0.7, size: Math.random() < 0.3 ? 1 : 0, color: ['#7f8df4', '#ffd257', '#b9b8ff', '#5b6ae0'][Math.floor(Math.random() * 4)], fall: 130 });
      if (busy && runs && Math.random() < dt * 14) dust.add(flight.broom.x, flight.broom.y, { vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 60, life: 0.5, size: 0, color: `rgb(${tint.map(v => Math.round(v * 255)).join()})` });
    } else if (past < H) flight.none();
  }

  if (inAbout && flight && !still) { const cut = L < LEAP.end - 0.6 ? unit((flight.broom.x + 20 - spots.line[0]) / (spots.line[2] / 0.9 + 20)) : 1; heading.style.clipPath = cut >= 1 ? '' : `inset(-20% ${((1 - cut) * 100).toFixed(1)}% -20% -4%)`; }      // the broom brushes the heading onto the page

  /* the drive */
  const at = name => inDrive && pages.page === pageOf(name) && past < H * 0.4, free = at('drive') && pages.resting && past === 0 && !!drive?.baked; wide.tick(dt); walk.tick(dt, free, at('drive')); guest.tick(dt, free && !walk.on, mouse, look); guest.view.foot = walk.foot; race.tick(dt, at('plan') && pages.resting && past === 0 && t >= CUES.end - 0.02 && !!drive?.baked, at('plan')); if (t >= CUES.end - 0.02 && pages.page === pageOf('plan')) mapped();
  if (inDrive) {
    /* only the words of the page the way leads to, and none while a page is just passed through */
    const to = pages.page, here = to === pageOf('drive') ? 0 : to < pageOf('stars') ? 1 : 2, beat = plain() && t > 1 && N < .2 ? (here ? '2' : '1') : rush || here !== 1 ? '-1' : t >= CUES.aside[1] - 0.5 && t <= 16.44 ? '1' : t >= CUES.melt[0] - 0.15 && N < 0.2 ? '2' : '-1'; if (road.dataset.beat !== beat) road.dataset.beat = beat;
    if (frozen && drive?.rush()) stale = true;                                                // the close-up holds while later scenes warm up
    const alive = live || walk.on || race.on; if (drive && (alive || stale || turning || t !== filmAt || !shot || (air > 0 && !still && t > -0.4 && t < 4.7))) {
      if (alive) roadTime += air; const r = drive.frame({ dt: alive ? (pages.paused && !walk.on && !race.on ? dt * 0.5 : dt) : 0, by: air, t: Math.min(CUES.end, t), live: alive, hour: time.hour, look, guest: still ? null : guest.view, dusk: Math.max(0, N) });
      if (r) { shot = r; stale = false; filmAt = t; }
    }
    walk.place(); race.place();                                                               // the signs over her and over her car
    const q = drive?.tally, key = q ? `${q.stage} ${q.looks} ${q.km}` : ''; if (q && key !== told) { told = key; road.dataset.sum = q.looks ? q.stage : ''; $$('[data-looks]').forEach(e => { e.textContent = String(q.looks).replace(/\B(?=(\d{3})+$)/g, ','); }); if (q.stage) $$('[data-km]').forEach(e => { e.textContent = q.km; }); }
  } else if (drive) { drive.rest(); if (!drive.baked && (!flight?.writing || waiting())) drive.warm(); }
  const veil = (still ? 1 : span(MEET[1], MEET[2], t)) * (1 - span(1.7, 2.4, N)); if (shown !== veil) { shown = veil; lot.style.opacity = veil.toFixed(3); }

  /* the stars: lights of the city rise into the sky */
  if (inStars) { if (N >= 2.6 || still) stars.enter(); else { if (!stops && drive) stops = drive.stops(); stars.rise(stops ?? [], unit((N - 0.1) / 2.5)); } stars.tick(dt); } else if (N <= 0) { stars.leave(); stops = null; }

  /* one sky for everybody */
  const footTop = spots.foot - past, inFoot = footTop < H, whose = inFoot && (!inFilm || footTop < H * 0.5) ? 'foot' : !inFilm ? '' : group === 'top' || group === 'leap' ? 'hero' : t >= 1.10 && shot && N <= 0 ? 'drive' : inStars ? 'stars' : 'about';
  const berth = place(footTop);
  if (flight && !still) {
    const me = owner ?? (whose === 'foot' ? flight.me : null), aspect = W / H; flight.wakes.forEach((q, i) => { wakes.set([(q.x / W - 0.5) * aspect, 0.5 - q.y / H, (0.105 + i * 0.012) * (H > W ? 0.8 : 1), me ? q.w : 0], i * 4); });
    if (whose === 'foot' || (!inFilm && footTop < H * 1.05)) flight.home(dt, air, berth, whose === 'foot' && steer ? beside(steer, berth, footTop) : null); else if (past >= H) flight.none();
  }
  if (sky?.ready && whose && !(whose === 'drive' && shot.full)) {
    const sink = 1.07 * span(...LEAP.sink, L), off = past / H; let v = null, at = clock + 40;
    if (whose === 'hero') v = open(-sink, spots.lip); else if (whose === 'about') v = open(-1.07, spots.lip); else if (whose === 'stars') v = open(past > 0 ? -off : span(0.2, 2.6, N) - 1, spots.rim);
    else if (whose === 'foot') v = { ...look, shift: Math.min(0, -(footTop / H) * 0.42), edge: [(H - footTop - spots.footH + spots.fine) / H - 0.05, 0.15, 1 - footTop / H, 0.13] };
    else { v = { ...shot.sky, shift: shot.sky.shift + off, edge: shot.sky.edge.map((q, i) => (i % 2 ? q : q + off)) }; at = roadTime; }
    if (whose === 'hero' || whose === 'foot' || whose === 'stars') { const shifted = v.shift; if (wave) v.ring = [(ring.x / W - 0.5) * (W / H), 0.5 - ring.y / H - shifted, wave.r / H, wave.w]; if (whose !== 'stars') { v.wake = wakes.slice(); for (let i = 0; i < 6; i++) v.wake[i * 4 + 1] -= shifted; } }
    const key = `${whose}${v.shift.toFixed(4)}${v.edge[0].toFixed(4)}${whose === 'drive' ? t.toFixed(3) : ''}`, asleep = whose === 'about' ? !turning : (standing || (pages.paused && !runs)) && whose === 'drive' && !turning, due = key !== skyKey || (still ? turning : now - skyAt > (pace > 21 ? 40 : 12));      // with every picture, or every other one on a fast screen
    if (due && !(asleep && key === skyKey && skyAt > 0)) { if (skyAt < 0) root.classList.add('lit'); skyAt = now; skyKey = key; sky.draw(at, v); }
  }
  if (still && flight) { if (whose === 'hero') flight.poster(); else if (footTop < H) flight.poster('home', berth); else flight.none(); }
  if (!still) dust.tick(dt);

  /* the bar */
  const tall = H > W, pale = inDrive && past === 0 && ((t > 3.72 && t < CUES.plane[0] + 0.1) || (t > CUES.lights[0] + 0.1 && (tall ? t < CUES.seek[0] : N < 1.4))); if (barEl.classList.contains('pale') !== pale) barEl.classList.toggle('pale', pale);      // light on dark as soon as the lights of the city come on
  const solid = rich && spots.made - past < H - 24 && footTop > H - 24; if (barEl.classList.contains('solid') !== solid) barEl.classList.toggle('solid', solid);      // the list runs on underneath the bar
  const early = group === 'top' && (flight ? flight.writing || flight.waits : !root.classList.contains('no-cast')); 
  /* what a page has to show is over: from now on it says how to go on; `more`: a list that is longer than the window goes on itself */
  more = !inFilm && footTop > H + 8;
  const over = !root.classList.contains('cut') && !early && !pages.wishing && pages.resting && !pages.last && (!inFilm || past < 1) && (group === 'top' ? !flight || flight.rested > 0.9 : group === 'stars' && inFilm ? stars.done || pages.calm > 7 : inFilm ? Math.abs(pages.place - Math.round(pages.place)) < 1e-3 && (group !== 'about' || after > OUT.home) : more ? past < spots.made + 6 && pages.calm > 0.4 : footTop > H * 0.8);
  if (next.classList.contains('on') !== over) next.classList.toggle('on', over); if (next.classList.contains('pale') !== pale) next.classList.toggle('pale', pale);
  bar.tick(dt, !over); if (pages.page !== kept) { kept = pages.page; keep('sessionStorage', 'at', kept); }
}

/* ---- begin ---- */
if (rich) history.scrollRestoration = 'manual';
setLanguage(root.dataset.lang); resize();
new ResizeObserver(survey).observe(document.body); addEventListener('resize', resize);
document.fonts?.ready.then(() => { survey(); fitDrive(); fitStars(); });
{ const again = performance.getEntriesByType?.('navigation')[0]?.type, page = rich && (again === 'reload' || again === 'back_forward') ? +keep('sessionStorage', 'at') : 0; if (page > 0) pages.jump(page); else if (location.hash.length > 1) { const i = rich ? pageOf(location.hash.slice(1)) : -1; if (i >= 0) pages.jump(i, true); else visit(location.hash.slice(1)); } }

/** Resolves once a few pictures in a row have come on time. */
const calm = most => new Promise(done => { const t0 = performance.now(); let last = t0, good = 0; const step = now => { good = now - last < 21 ? good + 1 : 0; last = now; if (good > 4 || now - t0 > most) done(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
async function meetHer() {
  const c = await createCast($('#cast')); if (!c) throw 0; flight = createFlight(c, { dust, still }); flight.lang = root.dataset.lang; flight.resize(spots.W, spots.H, spots.low, spots.side, spots.said, spots.crest);
  if (pages.place > 0 || still) { flight.begin(true); return; }
  await Promise.race([sky.up, new Promise(r => { setTimeout(r, 1500); })]); await calm(700); flight.begin(pages.place > 0); while (flight.writing && pages.place === 0) await breath(); for (let n = 0; !flight.seated && pages.place === 0 && n < 200; n++) await breath();
}
/** What later pages need, one thing after the other, once the first one has had its turn. */
async function prepare() {
  try { const p = await createPortrait(paper, { strokes: 'assets/portrait.bin', picture: 'assets/portrait.webp' }); if (!p) throw 0; p.resize(); if (rich) await p.rehearse(() => pages.place === 0); portrait = p; survey(); if (!rich) p.update(1, 0, true, true); } catch { $('.portrait').classList.add('plain'); }
  callDrive();
}
if (rich) {
  let last = performance.now();
  const frame = now => { requestAnimationFrame(frame); const gap = now - last, dt = Math.min(0.05, Math.max(0, gap / 1000)); last = now; if (document.hidden) return; if (gap < 200) pace += (gap - pace) * 0.04; tick(dt * breeze(dt), now); };
  requestAnimationFrame(frame);
  meetHer().catch(() => root.classList.add('no-cast')).then(prepare);
} else { survey(); stars.enter(); prepare(); }
