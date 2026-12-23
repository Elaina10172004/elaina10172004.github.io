// Every colour on the page follows from one number, the hour. Key hours are painted by hand
// and mixed in OKLab; `tone` is the live result that the page, the clouds and the lines all read.

const parse = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));
export const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };

function toLab([r, g, b]) {
  r = linear(r); g = linear(g); b = linear(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(c => gamma(clamp(c)));
}
const lab = s => toLab(parse(s));
const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const css = c => '#' + Array.from(c).slice(0, 3).map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
export const light = c => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
const contrast = (a, b) => { const x = light(a) + 0.05, y = light(b) + 0.05; return x > y ? x / y : y / x; };

/* ---- the painted hours: sky from zenith to horizon, clouds from shadow to light ---- */
const NIGHT = { sky: '#0f1138 #13164a #191d5b #21266d #2d3283 #41469d #6264ba', cloud: '#13153f #1c1f55 #2a2f72 #40459a #6a6fc6 #bfc3f6' };
const DAY = { sky: '#879dee #93a8f1 #a0b4f4 #b0c1f7 #c6d0fa #dedffd #f6ecfa', cloud: '#8492dd #9caaea #b7c1f4 #d2d7fb #e9e9ff #fffdf9' };
const HOURS = [
  [0, NIGHT],
  [3.9, NIGHT],
  [5.0, { sky: '#1b2160 #282d75 #3d3f8e #5d56a3 #8870b2 #bd8fbb #e9b6bd', cloud: '#1f2460 #30357a #4c4c97 #766cb0 #ab8fc2 #e4bccb' }],
  [5.9, { sky: '#5a68c2 #7479cd #958ad4 #bb9dd6 #e2b1d0 #fcc6c2 #ffe3c0', cloud: '#5f62b4 #8078c3 #a990cd #d5a9cf #fcc6c8 #fff0da' }],
  [7.1, { sky: '#7a92e6 #8ea1ea #a4b1ee #bcc1f1 #d6d0f1 #eedeec #fdeddd', cloud: '#7d8ed8 #98a7e6 #b8bfef #d8d4f5 #f2e5f3 #fffbef' }],
  [9.5, DAY],
  [14.6, DAY],
  [16.2, { sky: '#7f90e8 #8f9cec #a4abed #bdb9eb #dac8e4 #f2d8d8 #ffeacf', cloud: '#7f87d4 #9da0e0 #c0bae8 #e0d1e8 #f8e3df #fff9eb' }],
  [17.4, { sky: '#6469c9 #7b78cb #9988cb #be99c6 #e4acb7 #ffc49f #ffe1a6', cloud: '#6862b4 #8b74bc #b78bc1 #e5a8b2 #ffcaa3 #fff1cb' }],
  [18.4, { sky: '#413f98 #574ca5 #7359b0 #9a6cb8 #cd87b3 #f7a898 #ffd9a0', cloud: '#5b4d9f #8064b0 #ae7bb7 #de97ae #ffbfa2 #ffecc9' }],
  [19.2, { sky: '#28286f #393485 #523f95 #7650a1 #a666a2 #d98396 #f9b18b', cloud: '#322e76 #493c89 #69509b #9368a7 #c589a9 #f0b8a6' }],
  [20.1, { sky: '#161a4e #1d2160 #282c74 #393a87 #524b97 #7561a3 #9f7fac', cloud: '#1a1b4f #262664 #383780 #554d99 #7f6fb4 #c1a8cb' }],
  [21.4, NIGHT],
  [24, NIGHT],
].map(([h, p]) => ({ h, sky: p.sky.split(' ').map(lab), cloud: p.cloud.split(' ').map(lab) }));

// The paper the text sits on goes through its own twilight.
const PAPER = [[0, '#11133a'], [4.3, '#11133a'], [4.9, '#24265c'], [5.3, '#554f8e'], [5.6, '#a392c0'], [5.9, '#e6cfdd'], [6.4, '#fdeef0'], [7.6, '#f8f3fc'], [9.5, '#f5f4ff'], [15.4, '#f5f4ff'], [16.6, '#fbf3f3'], [17.6, '#fff2e3'], [18.5, '#fff0e1'],
  [18.9, '#f6d6cb'], [19.2, '#cfa4bd'], [19.45, '#8f77ae'], [19.7, '#54478a'], [20.0, '#2a2662'], [20.6, '#151742'], [21.4, '#11133a'], [24, '#11133a']].map(([h, c]) => ({ h, c: lab(c) }));
const DARK = [lab('#1d1c54'), lab('#2b1a4c')], PALE = [lab('#fff4de'), lab('#f3efff')], BLACK = lab('#0d0a2c'), WHITE = lab('#ffffff');
const GOLD = { dark: lab('#ffd257'), day: lab('#e0a100'), dusk: lab('#d97a12') };

const track = (keys, h) => { let i = 0; while (i < keys.length - 2 && keys[i + 1].h <= h) i++; return [keys[i], keys[i + 1], clamp((h - keys[i].h) / (keys[i + 1].h - keys[i].h))]; };

/** The live state. Colours are 0..1 sRGB triples unless noted. */
export const tone = {
  hour: 12, sky: new Float32Array(21), cloud: new Float32Array(18), ground: [1, 1, 1],
  ink: [0, 0, 0], pair: [[0, 0, 0], [1, 1, 1]], soft: [0, 0, 0], rule: [0, 0, 0], gold: [0, 0, 0],      // on paper
  over: [0, 0, 0], hot: [1, 0.82, 0.24], veil: [1, 1, 1, 0.46],            // on the sky
  dark: 0, dim: 0,                                                         // 0 = dark ink, 1 = pale ink; on paper, on the sky
  stars: 0, sun: { x: 0, y: 0, up: 0, seen: 0 }, moon: { x: 0, y: 0, seen: 0 }, key: [0.7, 0.5, 0], power: 1, glow: 0, sink: 0.97,
};
let turned = false;                                                        // whether the ink has been set once

/** Recompute everything for `h`. The two inks cross over in about half a second, never slower: text stays readable. */
export function setHour(h, dt = 0) {
  h = ((h % 24) + 24) % 24; tone.hour = h;
  const [a, b, k] = track(HOURS, h);
  for (let i = 0; i < 7; i++) tone.sky.set(toRgb(between(a.sky[i], b.sky[i], k)), i * 3);
  for (let i = 0; i < 6; i++) tone.cloud.set(toRgb(between(a.cloud[i], b.cloud[i], k)), i * 3);
  const [p, q, m] = track(PAPER, h), paper = between(p.c, q.c, m); tone.ground = toRgb(paper);

  const warm = smooth(15.5, 18, h) * (1 - smooth(20, 22, h)), step = turned ? dt / 0.5 : 9;
  const inks = (on, was) => {                                              // [colour, 0 dark … 1 pale]
    // near the crossing both inks go to their extremes
    const mid = Math.exp(-(((light(on) - 0.19) / 0.13) ** 2)) * 0.85;
    const d = between(between(DARK[0], DARK[1], warm), BLACK, mid), w = between(between(PALE[1], PALE[0], warm), WHITE, mid);
    const dc = toRgb(d), wc = toRgb(w), lean = contrast(on, wc) / contrast(on, dc), want = lean > (was > 0.5 ? 0.94 : 1.06) ? 1 : 0;
    const now = was + clamp(want - was, -step, step);
    return [now === 0 ? dc : now === 1 ? wc : toRgb(between(d, w, now * now * (3 - 2 * now))), now, [dc, wc]];
  };
  [tone.ink, tone.dark, tone.pair] = inks(tone.ground, tone.dark);
  const high = [0, 1, 2].map(i => tone.sky[i] * 0.7 + tone.sky[3 + i] * 0.3);           // the words on the sky stand near its top
  [tone.over, tone.dim] = inks(high, tone.dim);
  turned = true;

  // quieter text, as quiet as it can be while keeping 4.6 : 1
  const inkLab = toLab(tone.ink); let lo = 0, hi = 0.3;
  for (let i = 0; i < 6; i++) { const t = (lo + hi) / 2; if (contrast(toRgb(between(inkLab, paper, t)), tone.ground) > 4.6) lo = t; else hi = t; }
  tone.soft = toRgb(between(inkLab, paper, lo));
  tone.rule = toRgb(between(paper, inkLab, 0.17 + tone.dark * 0.05));
  tone.gold = toRgb(between(between(GOLD.day, GOLD.dusk, warm), GOLD.dark, tone.dark));
  const v = tone.dim, vw = warm;
  tone.veil = [...between(between([1, 1, 1], [1, 0.95, 0.9], vw), between([0.024, 0.031, 0.125], [0.165, 0.11, 0.4], vw), v), (0.46 - 0.02 * vw) * (1 - v) + (0.5 - 0.12 * vw) * v];

  /* ---- sun and moon cross the view from left to right ---- */
  const day = (h - 5.5) / 13.6, sun = day * Math.PI, dusk = ((h - 18.2 + 24) % 24) / 11.6, moon = dusk * Math.PI;
  tone.sun = { x: 0.5 - 0.42 * Math.cos(sun), y: -0.125 + 0.55 * Math.sin(sun), up: Math.sin(sun), seen: day > -0.03 && day < 1.03 ? 1 : 0 };
  tone.moon = { x: 0.5 - 0.44 * Math.cos(moon), y: -0.125 + 0.545 * Math.sin(moon), seen: dusk < 1.02 ? smooth(19.0, 20.4, h < 12 ? h + 24 : h) * (1 - smooth(28.4, 29.6, h < 12 ? h + 24 : h)) : 0 };
  tone.stars = h > 12 ? smooth(19.5, 21, h) : 1 - smooth(3.9, 5.2, h);
  // the light on the clouds hands over from sun to moon while both are weak
  const sunny = smooth(5.2, 6.3, h) * (1 - smooth(18.7, 19.5, h)), moony = h > 12 ? smooth(19.9, 21, h) : 1 - smooth(4.2, 5.2, h);
  const s = [-Math.cos(sun) * 0.84, 0.26 + 0.52 * Math.max(0, Math.sin(sun)), -0.06], n = [-Math.cos(moon) * 0.7, 0.36 + 0.3 * Math.sin(moon), 0.16];
  const total = sunny + moony, w = total > 0 ? moony / total : h > 12 ? 1 : 0;
  tone.key = between(s, n, w); tone.power = clamp(total, 0.3, 1);
  tone.glow = tone.sun.seen * Math.exp(-(((h - 18.1) / 0.95) ** 2)) + tone.sun.seen * 0.9 * Math.exp(-(((h - 6.0) / 0.7) ** 2));

  // which cloud shade lies closest to the paper, so that the clouds can sink into it
  const at = i => tone.cloud.slice(i * 3, i * 3 + 3), g = light(tone.ground);
  let best = 0, d = Infinity; for (let i = 0; i < 6; i++) { const e = Math.abs(Math.sqrt(light(at(i))) - Math.sqrt(g)); if (e < d) { d = e; best = i; } }
  tone.sink += ((best + 0.5) / 6 - tone.sink) * (dt ? 1 - Math.exp(-dt * 2) : 1);
  return tone;
}

/** 8×8 ordered dither threshold, 0..1. */
export function bayer(x, y) {
  let m = 0;
  for (let i = 0; i < 3; i++) { const a = (x >> i) & 1, b = (y >> i) & 1; m = (m << 2) | ((a ^ b) << 1) | b; }
  return (m + 0.5) / 64;
}
