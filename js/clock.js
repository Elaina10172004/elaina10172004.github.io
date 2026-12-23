// The hour starts at the visitor's own time and then runs on its own, lingering at dawn and dusk.
import { tone, setHour, css, light, smooth } from './palette.js';

const NAMED = { day: 10.5, dusk: 18.35, night: 22.5 };

/** Minutes of sky per second of watching. */
const pace = h => 9 - 1.8 * smooth(6, 8, h) * (1 - smooth(18, 20, h)) - 5.0 * smooth(4, 5, h) * (1 - smooth(6.6, 8, h)) - 4.8 * smooth(16, 17.2, h) * (1 - smooth(19.7, 21.2, h));

/** How far the colours have come by the hour `h`, counted from midnight: dawn and dusk are long, day and night are short. */
const FAR = [0]; for (let i = 0; i < 480; i++) { const h = i / 20; FAR.push(FAR[i] + 0.05 * (1 + 2.4 * smooth(4.6, 5.2, h) * (1 - smooth(6.6, 7.4, h)) + 2.4 * smooth(18.1, 18.8, h) * (1 - smooth(19.9, 20.6, h)))); }
const far = h => { const d = Math.floor(h / 24), q = (h - d * 24) * 20, i = Math.min(479, Math.floor(q)); return d * FAR[480] + FAR[i] + (FAR[i + 1] - FAR[i]) * (q - i); };
const hourAt = w => { const d = Math.floor(w / FAR[480]); w -= d * FAR[480]; let a = 0, b = 480; while (b - a > 1) { const m = (a + b) >> 1; if (FAR[m] <= w) a = m; else b = m; } return d * 24 + (a + (w - FAR[a]) / (FAR[b] - FAR[a])) / 20; };

export function createClock({ root, dial, hold, readout, bar }) {
  const ask = new URLSearchParams(location.search), now = new Date();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let hour = ask.has('hour') ? +ask.get('hour') : NAMED[ask.get('sky')] ?? now.getHours() + now.getMinutes() / 60;
  let paused = still || ask.has('hold'), grabbed = false, painted = '', shown = '', rush = 0, trip = null, spin = 0, want = 0, rest = false;
  if (!(hour >= 0 && hour < 24)) hour = 12;

  const dot = dial.querySelector('.orb'), input = dial.querySelector('input');
  function show() {
    const five = Math.floor(hour * 12) * 5, text = `${String(Math.floor(five / 60)).padStart(2, '0')}:${String(five % 60).padStart(2, '0')}`;
    dot.style.transform = `translate(${(4 + (hour / 24) * 112).toFixed(2)}px,${(20 - 13 * Math.sin(((hour - 6) / 12) * Math.PI)).toFixed(2)}px)`;
    if (text === shown) return;
    shown = text; readout.textContent = text; readout.dateTime = text;
    dial.classList.toggle('moonlit', hour < 5.8 || hour >= 18.6);
    if (!grabbed) input.value = Math.round(hour * 60);
    input.setAttribute('aria-valuetext', text);
  }
  function paint() {
    const v = { '--ground': css(tone.ground), '--ink': css(tone.ink), '--soft': css(tone.soft), '--rule': css(tone.rule), '--gold': css(tone.gold), '--over': css(tone.over), '--high': css(tone.sky), '--low-sky': css(tone.sky.subarray(12)) };
    const key = Object.values(v).join();
    if (key === painted) return;
    painted = key;
    for (const n in v) root.style.setProperty(n, v[n]);
    root.style.colorScheme = light(tone.ground) < 0.19 ? 'dark' : 'light';
    bar.content = css(tone.sky);
  }

  const mark = () => { hold.setAttribute('aria-pressed', paused); };
  hold.addEventListener('click', () => { paused = !paused; mark(); });
  input.addEventListener('input', () => { hour = Math.min(23.999, input.value / 60); rush = 1; });
  input.addEventListener('pointerdown', () => { grabbed = true; });
  addEventListener('pointerup', () => { grabbed = false; }); addEventListener('pointercancel', () => { grabbed = false; });

  setHour(hour); paint(); show(); mark();
  return {
    get hour() { return hour; }, get paused() { return paused; },
    set(h) { hour = ((h % 24) + 24) % 24; setHour(hour); paint(); show(); },
    /** Let the day run on (or back) to `h`, whichever is nearer. A visitor who has stopped the time keeps it. */
    travel(h, seconds = 2.4) { if (paused) return; const by = ((h - hour + 36) % 24) - 12; trip = Math.abs(by) < 0.03 ? null : { from: far(hour), to: far(hour + by), t: 0, s: seconds }; },
    /** Hours per second while somebody holds the sky down. */
    set spin(v) { want = v; },
    /** No time passes while a picture stands still. */
    set rest(v) { rest = v; },
    /** Let `dt` seconds pass. Returns true when any colour may have changed. */
    tick(dt) {
      if (grabbed) trip = null;
      spin += (want - spin) * (1 - Math.exp(-dt * (want ? 3 : 6))); if (spin > 0.02) { trip = null; hour = (hour + spin * dt) % 24; rush = 1; }
      if (trip) { trip.t += dt; const k = Math.min(1, trip.t / trip.s), e = k * k * (3 - 2 * k); hour = (hourAt(trip.from + (trip.to - trip.from) * e) + 48) % 24; rush = 1; if (k === 1) trip = null; }
      const moving = !paused && !grabbed && !rest && !trip;
      if (moving) hour = (hour + (pace(hour) * dt) / 60) % 24;
      if (!moving && !rush && tone.dark % 1 === 0 && tone.dim % 1 === 0) return false;
      rush = 0; setHour(hour, dt); paint(); show();
      return true;
    },
  };
}
