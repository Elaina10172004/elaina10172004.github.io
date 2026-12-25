// What happens on the sheet above everything else. She writes the name with her broom; when the page is scrolled the broom is
// pulled away from under her and she jumps into the clouds; from there on the broom works alone, as the pen and the brush of
// every scene, until she sits on it again on the last page.
import { SEAT } from './cast.js';
import { tone } from './palette.js';

const unit = t => Math.min(1, Math.max(0, t)), mix = (a, b, t) => a + (b - a) * t, soft = t => { t = unit(t); return t * t * t * (t * (6 * t - 15) + 10); }, span = (a, b, t) => soft((t - a) / (b - a)), part = (a, b, t) => unit((t - a) / (b - a));
const turn = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], follow = (dt, rate) => 1 - Math.exp(-dt * rate);
const NIB = [SEAT.tip[0] - SEAT.hold[0], SEAT.tip[1] - SEAT.hold[1]];                     // from where she sits to the end of the bristles
/** Sizes that make her the same height in every drawing. */
const SIZE = { rider: 1, oops: 1, dive: 0.92, wave: 1.1 };
/** Seconds she takes from outside the picture past the whole name, in one quick stroke. */
const PASS = 1.05;
/** Seconds of the scene that follows the first page. */
export const LEAP = { gone: 0.36, hop: 1.16, dive: 1.34, land: 2.16, sink: [2.28, 3.75], back: 2.75, said: 3.5, end: 5 };

/** The broom under her. */
const under = p => { const [x, y] = turn(NIB[0] * p.flip, NIB[1], p.a); return { x: p.x + x * p.s, y: p.y + y * p.s, s: p.s * SEAT.size, a: p.a + p.flip * SEAT.slope, flip: p.flip }; };
/** Where she sits when the bristles end at (x, y). */
const above = (x, y, s, a, flip) => { const [dx, dy] = turn(NIB[0] * flip, NIB[1], a); return { x: x - dx * s, y: y - dy * s, s, a, flip }; };

export function createFlight(cast, { dust, still = false }) {
  let W = 1, H = 1, floor = 1e9, said = 0, side = 20, crest = 0, tall = false, unitS = 0.4, clock = 0, lang = 'zh', words = [], line = null, rest = null, small = 0.25;
  let intro = -1, ink = -1e4, me = { x: -400, y: 200, vx: 0, vy: 0, s: 0.25, a: -0.3, flip: 1 }, broom = { x: -900, y: 0, s: 0.2, a: 0, flip: 1, bend: 0 }, from = null, was = '', spark = 0, last = 0, wet = [0.2, 0.2, 0.5, 0], lately = { x: 0, y: 0 }, rested = 0;      // rested: seconds since the name has been written
  const trail = Array.from({ length: 6 }, () => ({ x: 0, y: 0, w: 0 })), wakes = new Float32Array(24); let dropped = 0;

  /* ---- where the name stands, and where she rests ---- */
  function lay() {
    tall = H > W; words = [];
    if (!tall) {
      const s = Math.min(Math.min(W * 0.575, H * 1.02) / 1536, Math.max(0.12, (floor - 22 - H * 0.115 - crest) / 900)), x = side - 20 * s, y = H * 0.115 + crest - 20 * s, r = s * 0.76; words.push({ name: 'han', x, y, s }); words.push({ name: 'round', x: x + 190 * s, y: y + 612 * s, s: r });
      unitS = Math.min(0.42 * Math.min(W / 1600, H / 900), (W - x - 1540 * s) / 1180); rest = { x: Math.max(W * 0.795, x + 1540 * s + 640 * unitS), y: H * 0.44, s: unitS, a: 0.03, flip: -1 }; rest.x = Math.min(rest.x, W - 800 * unitS);
    } else {                                                                                  // upright: the name across the top, she below it
      const top = Math.max(46, H * 0.062) + crest, s = Math.max(0.06, Math.min((W - side * 2) / 1500, ((floor - top) * 0.62) / 940)), x = side - 20 * s, y = top - 20 * s, r = s * 0.7; words.push({ name: 'han', x, y, s }); words.push({ name: 'round', x: x + 70 * s, y: y + 612 * s, s: r });
      const low = y + 612 * s + 440 * r; unitS = Math.min(0.42, (W * 0.80) / 1330, (floor - low) / 1050); rest = { x: W - side * 0.4 - 760 * unitS, y: (low + floor) / 2 + 130 * unitS, s: unitS, a: 0.03, flip: -1 };
    }
    // she reaches 690 units up, 430 down, 700 to the left and sways by 38: the words, which end at `said`, stay free
    if (rest.x - 700 * unitS < said + 12) rest.y = Math.min(rest.y, floor - 10 - 470 * unitS);
    // the way of the bristles: one stroke that rises a little, slowly at first and at the end
    const { x, y, s } = words[0], c = (Math.PI * 0.92) / (1500 * s); small = s * (tall ? 0.42 : 0.46); line = { way: [y + 490 * s, 84 * s, c, -c * x - Math.PI * 0.36], from: Math.min(-W * 0.2, x - 900 * s), to: x + 1580 * s, s };
  }

  /* ---- drawing ---- */
  const light = () => { const n = tone.dark, d = tone.dim ?? 0; return [mix(1, 0.86, n), mix(mix(1, 0.965, d), 0.87, n), mix(mix(1, 0.95, d), 0.99, n)]; };
  const figure = (name, p, more) => cast.put(name, { x: p.x, y: p.y, s: p.s * SIZE[name], a: p.a, flip: p.flip, light: light(), time: clock, ...more });
  const sweepOff = b => cast.put('broom', { x: b.x, y: b.y, s: b.s, a: b.a, flip: b.flip, bend: b.bend ?? 0, wet, light: light(), time: clock, air: b.air ?? 1 });
  function name(sweep) {
    const main = tone.ink, gold = tone.dark > 0.5 ? [1, 0.84, 0.42] : [mix(tone.gold[0], 0.62, 0.35), mix(tone.gold[1], 0.40, 0.35), mix(tone.gold[2], 0.02, 0.35)], glow = tone.dark > 0.5 ? [0.55, 0.52, 1, 0.42 * tone.dark] : [1, 0.97, 0.90, 0.30];
    for (const w of words) { const chief = (w.name === 'han') === (lang === 'zh'); cast.write(w.name, { ...w, tip: ink, way: line.way, swash: w === words[0] && ink < line.to + 2200 * line.s ? 150 * line.s : 0, color: chief ? main : gold, hot: [1, 0.80, 0.30], halo: glow, sweep, wakes, time: clock }); }
  }

  /* ---- free flight: towards a place, leaning into the way ---- */
  function fly(p, to, dt, stiff, calm = false) {
    const w = stiff, ax = (to.x - p.x) * w * w - 2 * 0.86 * w * p.vx, ay = (to.y - p.y) * w * w - 2 * 0.9 * w * p.vy; p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const v = Math.hypot(p.vx, p.vy), side = Math.abs(p.vx) > 90 ? Math.sign(p.vx) : calm && v < 70 ? to.flip ?? p.side ?? 1 : p.side ?? 1; p.side = side; p.flip += Math.max(-dt * 6.5, Math.min(dt * 6.5, side - p.flip)); if (Math.abs(p.flip) < 0.12) p.flip = 0.12 * Math.sign(side - p.flip || 1);
    const lean = Math.max(-0.5, Math.min(0.5, (p.vy / (v + 260)) * 0.9)) * Math.sign(p.flip) + (calm ? to.a ?? 0 : 0); p.a += (lean - p.a) * follow(dt, 6); p.s += ((to.s ?? p.s) - p.s) * follow(dt, to.grow ?? 2);
  }
  function tail(p, dt, on, reach) {                                                           // the places she has just been to
    dropped += dt; if (dropped > 0.12) { dropped = 0; trail.unshift(trail.pop()); Object.assign(trail[0], { x: p.x, y: p.y, w: on ? 0.001 : 0 }); }
    trail.forEach((q, i) => { if (i === 0 && on) { q.x = p.x; q.y = p.y; } q.w += ((on ? (i === 0 ? 0.92 : 0.74 - i * 0.12) : 0) - q.w) * follow(dt, i === 0 ? 7 : 2.6); wakes.set([q.x, q.y, reach * (1 + i * 0.1), q.w * 0.62], i * 4); });
  }
  function sparkle(x, y, dt, every, spreadBy = 50) { if ((spark -= dt) > 0) return; spark = every; dust.add(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, { vx: (Math.random() - 0.5) * spreadBy, vy: (Math.random() - 0.5) * spreadBy, life: 0.6 + Math.random() * 0.7, size: Math.random() < 0.22 ? 1 : 0, fall: 40 }); }

  /* ---- the first page ---- */
  function writing(dt) {
    intro += dt; const p = unit(intro / PASS), u = p * (1.35 - 0.35 * p), [a, b, c, d] = line.way, x = ink = mix(line.from, line.to, u), y = a - b * Math.sin(c * x + d), v = ((line.to - line.from) * (1.35 - 0.7 * p)) / PASS, slope = -b * c * Math.cos(c * x + d), on = x > words[0].x;
    me.a += (Math.atan(slope) * 0.55 - 0.16 - me.a) * follow(dt, 11); me.bend = mix(me.bend ?? 0, Math.max(-0.7, Math.min(0.7, -slope * 0.45)), follow(dt, 10)); me.s = small; me.flip = me.side = 1; Object.assign(me, above(x, y, me.s, me.a, 1), { vx: v, vy: slope * v });
    wet = [...tone.ink, mix(wet[3], on ? 0.95 : 0.3, follow(dt, 6))]; sparkle(x, y, dt, on ? 0.012 : 0.04, 150); if (p >= 1) { intro = -2; rested = 0; }
  }
  const calm = () => ({ x: rest.x + Math.sin(clock * 0.62) * 9 * (unitS / 0.4), y: rest.y + Math.sin(clock * 1.07) * 15 * (unitS / 0.4), s: rest.s, a: rest.a + Math.sin(clock * 0.83) * 0.03, flip: rest.flip, grow: mix(3.4, 1.5, soft(rested - 0.6)) });

  const api = {
    get writing() { return intro >= 0; }, /** Seconds since the name has been written. */ get rested() { return intro === -2 ? rested : 0; }, /** The name is written and she sits at her place. */ get seated() { return intro === -2 && Math.hypot(me.x - rest.x, me.y - rest.y) < W * 0.03 && Math.hypot(me.vx, me.vy) < 60; }, /** Not begun yet. */ get waits() { return intro === -1; }, get wakes() { return trail; }, get me() { return me; }, get broom() { return broom; }, get rest() { return rest; }, get words() { return words; }, get tall() { return tall; },
    /** Bottom of the lettering, in pixels. */
    get bottom() { const w = words.at(-1); return w.y + 430 * w.s; },
    set lang(l) { lang = l; },
    /** `low`: where the words under the name begin, `edge`: their distance from the left; `brow`: how much of the top belongs to the phone. */
    resize(w, h, low = floor, edge = side, right = said, brow = crest) { if (w === W && h === H && Math.abs(low - floor) < 2 && Math.abs(right - said) < 2 && edge === side && brow === crest) return; W = w; H = h; floor = low; side = edge; said = right; crest = brow; cast.resize(w, h); lay(); if (intro < 0) Object.assign(me, rest, { vx: 0, vy: 0 }); },
    /** Write the name, or have it stand there already. */
    begin(skip) { if (skip || still) { intro = -2; ink = 1e5; rested = 9; Object.assign(me, rest, { vx: 0, vy: 0, side: rest.flip }); } else { intro = 0; ink = -1e4; me.a = -0.3; } },
    finish() { if (intro >= 0) { intro = -2; } },

    /** The first page. `steer`: where the reader wants her, `air`: seconds that pass for wind and wings. */
    hero(dt, air, steer) {
      if (steer) { const s = rest.s * 0.86; steer = { ...steer, s, grow: 2, y: Math.min(steer.y, floor - 8 - 450 * s + Math.max(0, steer.x - 700 * s - said - 14) * 1.5) }; }      // lower only where there are no words
      if (intro === -1) return; clock += air; was = 'hero'; from = null; last = 0; cast.clear(); if (intro === -2) { ink = Math.min(1e5, ink + dt * W * 1.3); rested += dt; } if (intro >= 0) writing(dt); else { fly(me, steer ?? calm(), dt, steer ? 5 : mix(3.8, 2.1, soft((rested - 0.6) / 1.4)), !steer); wet[3] *= Math.exp(-dt * 0.8); me.bend = 0; if (steer || Math.hypot(me.vx, me.vy) > 160) { const b = under(me); sparkle(b.x, b.y, dt, 0.045); } }
      tail(me, dt, intro < 0, 150 * (me.s / 0.4)); name(); broom = { ...under(me), bend: me.bend ?? 0 }; sweepOff(broom); figure('rider', me);
    },

    /** Everything between the first page and the portrait. `L`: seconds into the scene, `goal`: where the first pencil stroke begins, `surface`: height of the clouds, `line`: the heading the broom brushes onto the page on its way, [x, y, width]. */
    leap(L, dt, air, goal, surface, line) {
      clock += air; if (was !== 'leap') { from = was === 'hero' ? { ...me } : { ...rest }; if (was !== 'hero') Object.assign(me, rest); was = 'leap'; } intro = -2; ink = Math.min(1e5, ink + dt * W * 4); cast.clear();
      const G = LEAP, r = { ...from, flip: mix(from.flip, -1, span(0, 0.2, L)), a: mix(from.a, 0.03, span(0, 0.3, L)), s: mix(from.s, rest.s, span(0, 0.4, L)) }, s = r.s, k = H / 900;
      // the broom: a short pull back, away to the left through the letters, and round to the portrait
      const seat = under(r), pull = L < 0.2 ? Math.sin((L / 0.2) * Math.PI / 2) : 1, p = part(0.2, 1.62, L), run = p * p * (0.35 + 0.65 * p) * 0.55 + 0.45 * soft(p), swing = span(0.1, 0.35, p) * (1 - 0.3 * p), wave = Math.sin((p - 0.12) * 15.5); let b;
      if (L < G.back) { const x = mix(seat.x + Math.cos(seat.a) * 46 * k * pull, -W * 0.42, run), y = mix(seat.y + 6 * pull, (words[0].y + words.at(-1).y + 200 * words.at(-1).s) / 2 + H * 0.05, span(0, 0.4, p)) + wave * swing * H * (tall ? 0.13 : 0.17); b = { x, y, s: mix(seat.s, seat.s * 1.25, span(0.1, 0.5, p)), a: seat.a + Math.cos((p - 0.12) * 15.5) * swing * 0.42 + 0.12 * swing, flip: -1, bend: -wave * swing * 0.8 }; }
      else {                                                                                 // back from the left, along the heading, and up to the first stroke
        const u = part(G.back, G.said + 0.35, L), w = soft(part(G.said + 0.2, G.end - 0.1, L)), swash = Math.sin(u * 9.5) * H * 0.035 * Math.sin(u * Math.PI), x0 = mix(-W * 0.45, line[0] + line[2], u ** 0.8), y0 = line[1] + swash, q = 1 - w, mid = [mix(line[0] + line[2], goal.x, 0.5), Math.min(line[1], goal.y) + H * 0.02];
        b = { x: q * q * x0 + 2 * q * w * mid[0] + w * w * goal.x, y: q * q * y0 + 2 * q * w * mid[1] + w * w * goal.y, s: mix(mix(seat.s * 1.5, seat.s, w), goal.s, w * w), a: mix(-0.24 - swash * 0.004, goal.a, w), flip: 1, bend: mix(0.5, 0, w) }; }
      wet = [...tone.ink, L < G.back ? span(0.3, 0.8, p) * 0.95 : mix(0.95, 0.6, part(G.back, G.end, L))]; if (p > 0 && L < 1.8 || L > G.back) sparkle(b.x, b.y, dt, 0.018, 160); broom = b;
      if (L < 2) name(p > 0 ? [b.x + 30 * k, 130 * k, 1] : null);
      // she: astonished, a hop, and down
      const head = [129 * -r.flip * s, -418 * s], drop = (L - G.gone) * 9 * k, crouch = Math.sin(part(G.hop - 0.14, G.dive - 0.02, L) * Math.PI) * 12 * k; let spot = { x: r.x, y: r.y };
      if (L < G.gone) { sweepOff(b); figure('rider', { ...r, a: r.a + 0.07 * pull * (L < 0.2 ? 1 : 1 - part(0.2, G.gone, L)) }); }
      else if (L < G.dive) { sweepOff(b); const shock = Math.exp(-(L - G.gone) * 5), j = part(G.hop, G.dive, L); spot.y += drop + crouch - j * j * 46 * k; figure('oops', { x: spot.x + Math.sin(L * 46) * 7 * shock * k, y: spot.y, s: s * (1 + 0.05 * shock), a: Math.sin(L * 5.2) * 0.035 - j * 0.12, flip: r.flip }); }
      else if (L < G.land + 0.42) {
        const f = (L - G.dive) / (G.land - G.dive), y0 = r.y + (G.dive - G.gone) * 9 * k - 46 * k, y1 = surface.y, up = 0.30, g = f < up ? -(1 - (1 - f / up) ** 2) * 62 * k : 0, fall = f < up ? 0 : ((f - up) / (1 - up)) ** 2, size = mix(1, surface.s / s, unit(f) ** 1.7), at = { x: mix(r.x, surface.x, unit(f) ** 1.2), y: y0 + (f < up ? g : mix(-62 * k, y1 - y0, fall)) }; spot = at;
        sweepOff(b); figure('dive', { x: at.x + (head[0] * -0.0), y: at.y + 60 * s * size, s: s * size, a: mix(-0.10, 0.12, soft(f)) * r.flip, flip: r.flip }, { cut: f > 0.7 ? [surface.y + 34 * s * size * 4, 46 * k] : null });
      } else sweepOff(b);
      tail(spot, dt, L < G.land + 0.5, 120 * (s / 0.4)); const hit = L >= G.land && last < G.land && last > 0 && L - last < 0.4; last = L; return { hit, x: surface.x, y: surface.y };
    },

    /** The broom as a pen: its bristles end at (x, y). `busy`: it is drawing just now. */
    pen(dt, air, { x, y, s, a, busy, tint, amount = 0.95, stiff = 5 }) {
      clock += air; was = 'pen'; cast.clear(); const px = broom.x, py = broom.y, k = follow(dt, busy ? 30 : stiff); broom.flip += (1 - broom.flip) * follow(dt, 9); broom.x += (x - broom.x) * k; broom.y += (y - broom.y) * k; const vx = (broom.x - px) / (dt || 0.016), vy = (broom.y - py) / (dt || 0.016); lately.x += (vx - lately.x) * follow(dt, 9); lately.y += (vy - lately.y) * follow(dt, 9);
      const lean = a + Math.max(-0.22, Math.min(0.22, lately.x * 0.00022)); broom.a += (lean - broom.a) * follow(dt, busy ? 8 : 4); broom.s += (s - broom.s) * follow(dt, 4); broom.bend = mix(broom.bend, busy ? Math.max(-0.8, Math.min(0.8, -lately.y * 0.0009 + lately.x * 0.0004)) : 0, follow(dt, 10)); for (let i = 0; i < 3; i++) wet[i] = mix(wet[i], tint[i], follow(dt, 6)); wet[3] = mix(wet[3], amount, follow(dt, 4)); sweepOff(broom);
    },

    /** The broom as a wide brush, exactly where the picture is being painted; a little of the way there if it comes from somewhere else. */
    brush(dt, air, to, near = 1) {
      clock += air; was = 'brush'; cast.clear(); const k = near >= 1 ? 1 : follow(dt, 9); for (const q of ['x', 'y', 's', 'a', 'flip']) broom[q] = near >= 1 && q !== 'flip' && q !== 'a' ? to[q] : broom[q] + (to[q] - broom[q]) * (q === 'flip' || q === 'a' ? follow(dt, 16) : k); broom.bend = mix(broom.bend, to.bend ?? 0, follow(dt, 14)); if (to.tint) { for (let i = 0; i < 3; i++) wet[i] = mix(wet[i], to.tint[i], follow(dt, 8)); } wet[3] = mix(wet[3], to.amount ?? 0.95, follow(dt, 8)); if (to.x > -W * 0.1 && to.x < W * 1.1) sparkle(broom.x, broom.y, dt, 0.02, 200); sweepOff(broom);
    },

    /** Nobody is on the sheet. */
    none() { if (was !== 'none') { cast.clear(); was = 'none'; broom.x = -W * 0.4; broom.y = H * 0.3; wet[3] = 0; } },

    /** The last page: she is back, and waves. */
    home(dt, air, place, steer) {
      clock += air; if (was !== 'home') { was = 'home'; Object.assign(me, { x: W * 1.25, y: place.y - H * 0.1, vx: 0, vy: 0, a: 0, flip: -1, side: -1, s: place.s }); } cast.clear(); fly(me, steer ? { ...steer, s: place.s * 0.86 } : { ...place, x: place.x + Math.sin(clock * 0.5) * 34 * place.s, y: place.y + Math.sin(clock * 1.05) * 29 * place.s, a: Math.sin(clock * 0.8) * 0.03 }, dt, steer ? 5 : 2.2, !steer);
      const greet = !steer && Math.hypot(me.vx, me.vy) < 260; tail(me, dt, true, 130); wet[3] = 0; if (greet) figure('wave', me); else { broom = under(me); sweepOff(broom); figure('rider', me); } sparkle(me.x + me.flip * -300 * me.s, me.y + 100 * me.s, dt, steer ? 0.045 : 0.1);
    },

    /** One picture that does not move. */
    poster(what, place) { cast.clear(); clock = 1.3; was = 'poster'; if (what === 'home') { figure('wave', { a: 0, ...place }); return; } name(); broom = under(rest); wet[3] = 0; sweepOff(broom); figure('rider', rest); },
  };
  return api;
}
