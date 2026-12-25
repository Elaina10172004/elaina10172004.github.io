// Small sounds for what the reader touches on foot, and for the car when somebody drives it. All of them are made here, nothing is loaded, nothing sounds before the first click, and
// nothing is loud. Every one comes from where the thing is.
const pitch = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** J. S. Bach, Prelude in C: a bar every time somebody touches a piano. */
const PRELUDE = [[60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76], [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72], [57, 60, 64, 67, 72], [50, 57, 62, 66, 72], [55, 59, 62, 67, 71]];
/** Fireworks are heard from afar: the distance at which something is half as loud, compared with what one touches. */
const FAR = { gong: 15, boom: 13, crackle: 11, whistle: 6, rise: 9, spell: 16, swell: 22, draw: 16, turn: 15, cry: 18, flap: 12, moths: 15, shimmer: 24, fuse: 1.6, ting: 2.6, found: 2, mount: 2, honk: 4, thud: 3, bump: 3 };
/** How many of them at most are heard within a second. */
const CROWD = { boom: 5, crackle: 2, rise: 3, honk: 2, thud: 4, bump: 3, clatter: 5 };
/** Erik Satie, the first Gymnopédie, for the gramophones: melody [beat, note, beats], over a bass and a chord in every bar. */
const WALTZ = { beat: 0.80, long: 36, song: [[13, 78, 1], [14, 81, 1], [15, 79, 1], [16, 78, 1], [17, 73, 1], [18, 71, 1], [19, 73, 1], [20, 74, 1], [21, 69, 3], [24, 66, 8]], low: [[43, 59, 62, 66], [38, 57, 61, 66]] };

export function createSounds() {
  let ctx = null, all = null, hall = null, ear = null, called = false; const loops = new Map(), heard = {};
  const build = () => {
    const Context = window.AudioContext ?? window.webkitAudioContext; if (ctx || !Context) return; try { ctx = new Context(); } catch { return; }
    const press = ctx.createDynamicsCompressor(), much = ctx.createGain(); all = ctx.createGain(); all.gain.value = 0.32; all.connect(press).connect(ctx.destination); hall = ctx.createConvolver(); much.gain.value = 0.22; hall.connect(much).connect(all);
    const n = Math.floor(ctx.sampleRate * 1.5), room = ctx.createBuffer(2, n, ctx.sampleRate), side = c => { const d = room.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }; [() => side(0), () => side(1), () => { hall.buffer = room; }].forEach((f, i) => setTimeout(f, 40 + i * 40));
  };
  /** Two seconds of nothing, as a file. */
  const silence = () => { const n = 16000, b = new DataView(new ArrayBuffer(44 + n * 2)), word = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); word(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); word(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); word(36, 'data'); b.setUint32(40, n * 2, true); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); };
  /** To be called from a click. When the loudspeaker is asleep, whoever opens an AudioContext has to stand and wait until it is up, for two seconds at worst, and the picture with it. So some silence goes ahead, for which nothing has to wait; once its time moves on, the loudspeaker is awake. WebKit is quick, but listens only while the finger is down. */
  const wake = () => {
    if (ctx) { ctx.resume?.()?.catch?.(() => {}); all.gain.setTargetAtTime(0.32, ctx.currentTime, 0.2); return; } if (called) return; called = true; if ('GestureEvent' in window) { build(); return; }
    let a, n = 0; const url = silence(), done = ready => { if (ready) build(); else called = false; a?.pause(); URL.revokeObjectURL(url); }, look = () => { if (a.currentTime > 0) done(true); else if (++n < 160) setTimeout(look, 50); else done(false); };
    try { a = new Audio(url); a.play().then(look, () => done(true)); } catch { done(true); }
  };
  /** A way to the ear from a place in the world. */
  const from = (p, far = 1) => { const g = ctx.createGain(), pan = ctx.createStereoPanner?.(); if (pan) g.connect(pan).connect(all); else g.connect(all); g.connect(hall); const way = { in: g, set() { if (!ear || !p) return; const dx = p[0] - ear.eye[0], dy = p[1] - ear.eye[1], dz = p[2] - ear.eye[2], d = Math.hypot(dx, dy * 1.6, dz), side = d > 0.05 ? (dx * Math.sin(ear.yaw) + dz * Math.cos(ear.yaw)) / d : 0; g.gain.value = 1 / (1 + d * d / (7 * far * far)); if (pan) pan.pan.value = clamp(side * 0.75, -0.8, 0.8); } }; way.set(); return way; };
  const swell = (t, much, rise, long) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, much), t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + rise + long); return g; };
  const tone = (to, f, t, { much = 0.2, rise = 0.004, long = 0.5, type = 'sine', bend = 1, shake = 0 } = {}) => { const o = ctx.createOscillator(), g = swell(t, much, rise, long); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + rise + long * 0.8); if (shake) { const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.value = shake; a.gain.value = f * 0.012; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + rise + long + 0.1); } o.connect(g).connect(to); o.start(t); o.stop(t + rise + long + 0.05); };
  let grit = null; const sand = () => { if (!grit) { const n = ctx.sampleRate; grit = ctx.createBuffer(1, n, n); const d = grit.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return grit; };
  const hiss = (to, t, { much = 0.2, rise = 0.01, long = 0.3, type = 'bandpass', f = 900, q = 1, bend = 1 } = {}) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = swell(t, much, rise, long); s.buffer = sand(); s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (bend !== 1) b.frequency.exponentialRampToValueAtTime(f * bend, t + rise + long); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 0.8); s.stop(t + rise + long + 0.05); };
  const bell = (to, f, t, much = 0.16, long = 1.6) => [1, 2.76, 5.4, 8.9].forEach((k, i) => tone(to, f * k, t, { much: much / (1 + i * 1.7), long: long / (1 + i * 0.9), rise: 0.002 }));
  const string = (to, n, t, much = 0.17, long = 1.5) => { const f = pitch(n); [1, 2, 3, 4.01].forEach((k, i) => tone(to, f * k, t, { much: much / (1 + i * i * 1.3), long: long / (1 + i * 0.7), rise: 0.003, type: i ? 'sine' : 'triangle' })); };

  const NOTES = {
    chime: (o, t) => { bell(o, 2093, t + 0.05, 0.07, 0.9); bell(o, 2637, t + 0.17, 0.05, 0.9); bell(o, 2093, t + 0.33, 0.035, 0.9); },
    open: (o, t) => { hiss(o, t, { f: 1700, q: 5, long: 0.05, much: 0.26 }); tone(o, 150, t, { much: 0.03, long: 0.06, bend: 0.8 }); tone(o, 210, t + 0.04, { type: 'sawtooth', much: 0.024, long: 0.34, bend: 1.5, rise: 0.07 }); hiss(o, t + 0.04, { f: 330, q: 7, long: 0.34, much: 0.16, bend: 1.4, rise: 0.09 }); },
    hinge: (o, t) => { tone(o, 300, t, { type: 'sawtooth', much: 0.020, long: 0.36, bend: 0.68, rise: 0.08 }); hiss(o, t, { f: 420, q: 7, long: 0.34, much: 0.15, bend: 0.72, rise: 0.10 }); },
    shut: (o, t) => { hiss(o, t, { f: 170, q: 1.2, long: 0.16, much: 0.5, type: 'lowpass' }); tone(o, 92, t, { long: 0.14, much: 0.22, bend: 0.7 }); hiss(o, t + 0.045, { f: 2100, q: 5, long: 0.03, much: 0.08 }); },
    click: (o, t) => { hiss(o, t, { f: 2600, q: 3, long: 0.022, much: 0.22 }); hiss(o, t + 0.03, { f: 1500, q: 4, long: 0.03, much: 0.12 }); },
    blaze: (o, t) => { hiss(o, t, { f: 260, q: 0.8, long: 0.9, much: 0.26, rise: 0.16, bend: 2.1 }); for (let i = 0; i < 7; i++) hiss(o, t + 0.3 + Math.random() * 1.3, { f: 1500 + Math.random() * 1600, q: 5, long: 0.02, much: 0.13 }); },
    hiss: (o, t) => hiss(o, t, { f: 4200, q: 0.7, long: 0.9, much: 0.10, bend: 0.35 }),
    till: (o, t) => { hiss(o, t, { f: 900, q: 2, long: 0.09, much: 0.16 }); bell(o, 1568, t + 0.09, 0.10, 0.9); hiss(o, t + 0.13, { f: 480, q: 2, long: 0.2, much: 0.10 }); },
    strike: (o, t) => { for (let i = 0; i < 2; i++) { bell(o, 392, t + i * 1.05, 0.14, 2.4); tone(o, 196, t + i * 1.05, { much: 0.10, long: 2.2 }); } },
    whirr: (o, t) => hiss(o, t, { f: 520, q: 3, long: 1.3, much: 0.05, rise: 0.2, bend: 0.55 }),
    creak: (o, t) => { for (let i = 0; i < 3; i++) hiss(o, t + i * 0.95, { f: 380 + 60 * (i % 2), q: 11, long: 0.34, much: 0.11, rise: 0.12, bend: 1.3 }); },
    sit: (o, t) => hiss(o, t + 0.12, { f: 420, q: 0.7, long: 0.24, much: 0.09, type: 'lowpass', rise: 0.05 }),
    cat: (o, t, { n }) => { if (n % 2) { tone(o, 560, t, { type: 'triangle', much: 0.10, long: 0.42, rise: 0.08, bend: 0.72 }); tone(o, 1130, t, { much: 0.035, long: 0.36, rise: 0.08, bend: 0.74 }); } for (let i = 0; i < 26; i++) hiss(o, t + 0.5 + i * 0.045, { f: 150, q: 1.4, long: 0.03, much: 0.13 * Math.sin((i / 26) * Math.PI), type: 'lowpass' }); },
    owl: (o, t) => { for (const [d, l] of [[0, 0.2], [0.34, 0.12], [0.5, 0.42]]) tone(o, 392, t + d, { much: 0.13, long: l, rise: 0.05, bend: 0.9 }); },
    water: (o, t) => { hiss(o, t, { f: 1500, q: 0.6, long: 1.3, much: 0.11, rise: 0.08, bend: 1.3 }); for (let i = 0; i < 12; i++) tone(o, 480 + Math.random() * 900, t + 0.1 + Math.random() * 1.2, { much: 0.025, long: 0.06, bend: 1.7 }); },
    fish: (o, t) => { for (let i = 0; i < 7; i++) tone(o, 420 + Math.random() * 500, t + i * 0.09 + Math.random() * 0.05, { much: 0.06, long: 0.08, bend: 1.9 }); },
    bell: (o, t) => bell(o, 1760, t, 0.15, 1.7),
    piano: (o, t, { n }) => { const b = PRELUDE[(n - 1) % PRELUDE.length], order = [0, 1, 2, 3, 4, 2, 3, 4]; order.forEach((k, i) => string(o, b[k], t + i * 0.165, 0.15, 1.5)); },
    harp: (o, t, { n }) => { const s = [[60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81]][n % 2]; s.forEach((k, i) => string(o, k, t + i * 0.06, 0.10, 1.7)); },
    cello: (o, t, { n }) => { const f = pitch([48, 55, 52, 50][n % 4]); for (const [k, m] of [[1, 0.09], [2, 0.05], [3, 0.03], [4, 0.015]]) tone(o, f * k, t, { type: k === 1 ? 'sawtooth' : 'sine', much: m * 0.7, long: 1.5, rise: 0.28, shake: 5.2 }); },
    ball: (o, t) => { for (let i = 0; i < 4; i++) tone(o, 230, t + [0, 0.32, 0.55, 0.71][i], { much: 0.16 / (i + 1), long: 0.12, bend: 0.55 }); },
    easel: (o, t) => { for (let i = 0; i < 4; i++) hiss(o, t + i * 0.17, { f: 2300, q: 0.8, long: 0.11, much: 0.05, rise: 0.05, bend: i % 2 ? 0.7 : 1.4 }); },
    mirror: (o, t) => [88, 91, 95, 100].forEach((k, i) => tone(o, pitch(k), t + i * 0.07, { much: 0.045, long: 0.8 })),
    cart: (o, t) => { hiss(o, t, { f: 300, q: 2, long: 0.4, much: 0.12, rise: 0.05 }); bell(o, 1319, t + 0.1, 0.03, 0.6); },
    flutter: (o, t) => { for (let i = 0; i < 11; i++) hiss(o, t + i * 0.068 + Math.random() * 0.008, { f: 700 + 260 * (i % 2) + i * 30, q: 1.1, long: 0.045, much: 0.15 * (1 - i / 12), rise: 0.008 }); },
    ring: (o, t) => { for (const d of [0, 0.42]) for (let i = 0; i < 7; i++) { tone(o, 2349, t + d + i * 0.042, { much: 0.045, long: 0.32, rise: 0.002 }); tone(o, 3729, t + d + i * 0.042, { much: 0.022, long: 0.22, rise: 0.002 }); } },
    post: (o, t) => { hiss(o, t, { f: 1500, q: 1.4, long: 0.13, much: 0.07, rise: 0.05 }); tone(o, 640, t + 0.17, { type: 'triangle', much: 0.05, long: 0.10, bend: 0.8 }); hiss(o, t + 0.17, { f: 2400, q: 5, long: 0.05, much: 0.10 }); hiss(o, t + 0.36, { f: 190, q: 1, long: 0.14, much: 0.30, type: 'lowpass' }); },
    hen: (o, t, { n }) => { const say = n % 3 ? [[0, 0.06], [0.17, 0.06], [0.36, 0.08]] : [[0, 0.06], [0.15, 0.06], [0.30, 0.06], [0.46, 0.34]]; for (const [d, l] of say) { tone(o, l > 0.2 ? 640 : 470, t + d, { type: 'sawtooth', much: 0.030, long: l, rise: 0.018, bend: l > 0.2 ? 1.35 : 0.72 }); tone(o, l > 0.2 ? 1290 : 930, t + d, { much: 0.030, long: l, rise: 0.018, bend: 0.8 }); } },
    bees: (o, t) => { for (const [f, d] of [[196, 0], [233, 0.15], [221, 0.4]]) tone(o, f, t + d, { type: 'sawtooth', much: 0.012, long: 1.3, rise: 0.35, shake: 17, bend: 0.94 }); },
    ice: (o, t) => { hiss(o, t, { f: 620, q: 1.6, long: 0.30, much: 0.10, rise: 0.10, bend: 1.9 }); bell(o, 1976, t + 0.40, 0.055, 0.9); bell(o, 2489, t + 0.52, 0.045, 0.9); },
    lick: (o, t) => { hiss(o, t, { f: 1700, q: 2.2, long: 0.13, much: 0.05, rise: 0.05, bend: 1.5 }); tone(o, 310, t + 0.14, { much: 0.045, long: 0.05, bend: 1.8 }); },
    crunch: (o, t) => { for (let i = 0; i < 9; i++) hiss(o, t + i * 0.045 + Math.random() * 0.03, { f: 2100 + Math.random() * 1700, q: 3, long: 0.022, much: 0.16 * (1 - i / 14) }); },
    /* the car: against a wall, against another one, through chairs and flowerpots, a leap back onto the street, a star, out of the sky and up again, stardust */
    thud: (o, t, { hard = 0.4 }) => { hiss(o, t, { f: 150, q: 0.9, long: 0.12 + 0.12 * hard, much: 0.55 + 1.7 * hard, type: 'lowpass' }); tone(o, 96, t, { much: 0.26 + 0.60 * hard, long: 0.14, bend: 0.6 }); hiss(o, t + 0.01, { f: 1900, q: 2.4, long: 0.05, much: 0.18 + 0.36 * hard }); },
    bump: (o, t, { hard = 0.4 }) => { hiss(o, t, { f: 210, q: 0.9, long: 0.12, much: 0.45 + 1.0 * hard, type: 'lowpass' }); tone(o, 148, t, { type: 'triangle', much: 0.32 + 0.30 * hard, long: 0.20, bend: 1.7 }); },
    clatter: (o, t, { n = 1 }) => { for (let i = 0; i < 3 + Math.min(3, n); i++) { const at = t + i * 0.055 + Math.random() * 0.03, k = 1 - i / 8; tone(o, 420 + Math.random() * 620, at, { type: 'triangle', much: 0.24 * k, long: 0.07, bend: 0.8, rise: 0.002 }); hiss(o, at, { f: 1500 + Math.random() * 1500, q: 3, long: 0.04, much: 0.48 * k }); } },
    boing: (o, t) => { tone(o, 190, t, { type: 'triangle', much: 0.32, long: 0.42, bend: 2.7, shake: 15 }); bell(o, 1568, t + 0.30, 0.09, 0.7); },
    star: (o, t, { n = 1 }) => { const s = [0, 2, 4, 7, 9][(n - 1) % 5]; [72, 76, 79, 84, 88, 91].forEach((k, i) => { string(o, k + s, t + i * 0.052, 0.12, 1.3); bell(o, pitch(k + s + 12), t + i * 0.052 + 0.01, 0.034, 1.1); }); hiss(o, t, { f: 2600, q: 0.8, long: 0.8, much: 0.07, rise: 0.06, bend: 2 }); },
    swoop: (o, t) => { hiss(o, t, { f: 1500, q: 0.6, long: 0.35, much: 0.46, rise: 2.0, bend: 0.22 }); [96, 93, 91, 88, 84, 81, 79, 76, 72, 69, 67].forEach((k, i) => tone(o, pitch(k), t + i * 0.19, { much: 0.042, long: 0.8, rise: 0.05, shake: 4 })); },
    down: (o, t) => { hiss(o, t, { f: 190, q: 0.8, long: 0.5, much: 1.2, type: 'lowpass' }); tone(o, 66, t, { much: 0.66, long: 0.34, bend: 0.55 }); [79, 84, 88, 91].forEach((k, i) => bell(o, pitch(k), t + 0.03 + i * 0.05, 0.075, 1.2)); },
    soar: (o, t) => { hiss(o, t, { f: 330, q: 0.6, long: 1.0, much: 0.40, rise: 0.9, bend: 4.5 }); [67, 72, 76, 79, 84, 88, 91, 96].forEach((k, i) => tone(o, pitch(k), t + i * 0.16, { much: 0.044, long: 1.2, rise: 0.06, shake: 4 })); },
    flare: (o, t) => { hiss(o, t, { f: 520, q: 0.7, long: 0.55, much: 0.48, rise: 0.07, bend: 4 }); [84, 91, 96].forEach((k, i) => bell(o, pitch(k), t + i * 0.045, 0.08, 0.8)); },
    honk: (o, t) => { for (const d of [0, 0.22]) for (const f of [392, 494]) tone(o, f, t + d, { type: 'square', much: 0.055, long: 0.13, rise: 0.015 }); },
    /* on her feet, in the water, in the air */
    hop: (o, t) => hiss(o, t, { f: 480, q: 0.7, long: 0.08, much: 0.07, type: 'lowpass', rise: 0.02 }),
    step: (o, t, { fast, inside, small }) => { const k = fast ? 3 : 2; if (small) { hiss(o, t, { f: 2600 * (0.85 + 0.3 * Math.random()), q: 2.2, long: 0.016, much: 0.034 * k }); tone(o, 620 * (0.9 + 0.2 * Math.random()), t, { much: 0.010 * k, long: 0.03, bend: 0.8 }); return; } hiss(o, t, { f: (inside ? 190 : 300) * (0.9 + 0.2 * Math.random()), q: 0.9, long: 0.05, much: 0.055 * k, type: 'lowpass' }); hiss(o, t + 0.012, { f: (inside ? 1100 : 2100) * (0.85 + 0.3 * Math.random()), q: 1.2, long: 0.03, much: 0.010 * k }); },
    land: (o, t, { hard = 0.3, inside }) => { hiss(o, t, { f: inside ? 210 : 320, q: 0.9, long: 0.09 + 0.08 * hard, much: 0.12 + 0.34 * hard, type: 'lowpass' }); tone(o, inside ? 118 : 82, t, { much: 0.05 + 0.16 * hard, long: 0.10, bend: 0.68 }); },
    splash: (o, t) => { hiss(o, t, { f: 1300, q: 0.5, long: 0.55, much: 0.24, rise: 0.02, bend: 0.55 }); for (let i = 0; i < 9; i++) tone(o, 380 + Math.random() * 800, t + 0.08 + Math.random() * 0.6, { much: 0.03, long: 0.06, bend: 1.8 }); },
    wade: (o, t) => { hiss(o, t, { f: 950, q: 0.7, long: 0.24, much: 0.055, rise: 0.06, bend: 1.5 }); for (let i = 0; i < 3; i++) tone(o, 460 + Math.random() * 500, t + 0.06 + Math.random() * 0.2, { much: 0.018, long: 0.05, bend: 1.7 }); },
    cloud: (o, t) => { hiss(o, t, { f: 420, q: 0.5, long: 1.7, much: 0.14, rise: 0.5, bend: 2 }); [76, 79, 83, 88].forEach((k, i) => tone(o, pitch(k), t + 0.35 + i * 0.13, { much: 0.035, long: 1.4, rise: 0.05 })); },
    catch: (o, t) => { hiss(o, t, { f: 380, q: 0.7, long: 0.55, much: 0.22, rise: 0.10, bend: 3.4 }); [79, 84, 88].forEach((k, i) => bell(o, pitch(k), t + 0.10 + i * 0.07, 0.05, 1.0)); },
    mount: (o, t) => { hiss(o, t, { f: 340, q: 0.7, long: 0.5, much: 0.16, rise: 0.14, bend: 3 }); [81, 88].forEach((k, i) => bell(o, pitch(k), t + 0.08 + i * 0.08, 0.04, 0.8)); },
    found: (o, t) => { [72, 76, 79, 84, 88, 91, 96].forEach((k, i) => { string(o, k, t + i * 0.075, 0.10, 1.6); bell(o, pitch(k + 12), t + i * 0.075 + 0.02, 0.022, 1.1); }); [84, 88, 91].forEach(k => tone(o, pitch(k), t + 0.62, { much: 0.04, long: 2.2, rise: 0.12, shake: 5 })); },
    ting: (o, t) => [[100, 0], [107, 0.075]].forEach(([k, d]) => tone(o, pitch(k), t + d, { much: 0.045, long: 0.8, rise: 0.003 })),
    /* up in the tower, on the alchemist's table and in the attic */
    gong: (o, t, { much = 1 }) => { much *= 0.44; for (const [f, m, l] of [[98, 0.34, 6.5], [196, 0.30, 4.8], [235, 0.20, 3.8], [294, 0.10, 3], [392, 0.17, 3.2], [523, 0.06, 2], [588, 0.09, 1.7], [784, 0.05, 1.2], [1046, 0.035, 0.8]]) { tone(o, f, t, { much: m * much, long: l, rise: 0.003 }); tone(o, f * 1.0035, t, { much: m * much * 0.5, long: l * 0.9, rise: 0.003 }); } hiss(o, t, { f: 1500, q: 0.8, long: 0.05, much: 0.22 * much }); },
    potion: (o, t) => { for (let i = 0; i < 3; i++) { tone(o, 330 - i * 26, t + i * 0.17, { much: 0.11, long: 0.075, bend: 0.62 }); hiss(o, t + i * 0.17, { f: 700, q: 3, long: 0.05, much: 0.06 }); } [96, 93, 91, 88, 86, 84, 81, 79, 76, 74, 72, 69, 67].forEach((k, i) => bell(o, pitch(k), t + 0.55 + i * 0.052, 0.034, 0.6)); tone(o, 1500, t + 0.55, { much: 0.03, long: 0.8, bend: 0.28, rise: 0.05, shake: 9 }); },
    grow: (o, t) => { [60, 64, 67, 72, 76, 79, 84, 88].forEach((k, i) => bell(o, pitch(k), t + i * 0.062, 0.036, 0.8)); tone(o, 260, t, { much: 0.035, long: 0.7, bend: 3.2, rise: 0.05, shake: 8 }); },
    dive: (o, t) => { hiss(o, t, { f: 260, q: 0.6, long: 0.9, much: 0.30, rise: 0.85, bend: 4.5 }); [67, 72, 76, 79, 83, 88, 91].forEach((k, i) => tone(o, pitch(k), t + 0.12 * i, { much: 0.034, long: 1.5, rise: 0.10, shake: 4 })); },
    /* on the roof */
    fuse: (o, t) => { hiss(o, t, { f: 5200, q: 0.8, long: 0.86, much: 0.09, rise: 0.05 }); for (let i = 0; i < 12; i++) hiss(o, t + Math.random() * 0.85, { f: 2600 + Math.random() * 2600, q: 4, long: 0.014, much: 0.12 }); },
    whistle: (o, t) => { tone(o, 620, t, { much: 0.075, long: 1.3, rise: 0.06, bend: 3.1, shake: 21 }); hiss(o, t, { f: 1500, q: 0.8, long: 1.15, much: 0.20, rise: 0.02, bend: 1.9 }); hiss(o, t, { f: 300, q: 0.8, long: 0.25, much: 0.30, type: 'lowpass' }); },
    boom: (o, t, { big = 1 }) => { big *= 1.6; hiss(o, t, { f: 1100, q: 0.5, long: 0.09, much: 0.34 }); tone(o, 74, t, { much: 0.62 * big, long: 0.42, bend: 0.46, rise: 0.003 }); hiss(o, t, { f: 170, q: 0.7, long: 0.85, much: 1.1 * big, type: 'lowpass', bend: 0.6 }); hiss(o, t + 0.12, { f: 330, q: 0.5, long: 1.9, much: 0.16 * big, type: 'lowpass', rise: 0.12, bend: 0.4 }); },
    /* the great fireworks: a light goes up, a circle opens, the ground hums, time is drawn back, a picture turns into another one, the bird of fire, its wings, butterflies, gold that rains down */
    rise: (o, t) => { const k = 0.88 + 0.3 * Math.random(); tone(o, 480 * k, t, { much: 0.055, long: 1.15, rise: 0.10, bend: 2.5, shake: 9 }); tone(o, 960 * k, t, { much: 0.018, long: 1.1, rise: 0.16, bend: 2.5, shake: 13 }); hiss(o, t, { f: 900, q: 0.8, long: 1.05, much: 0.15, rise: 0.05, bend: 2.4 }); },
    spell: (o, t, { n = 0 }) => { const k = [69, 72, 76, 79, 81, 84, 88][n % 7]; bell(o, pitch(k), t, 0.13, 2.2); bell(o, pitch(k + 12), t + 0.09, 0.05, 1.6); tone(o, pitch(k - 12), t, { much: 0.06, long: 1.4, rise: 0.10, shake: 4 }); },
    swell: (o, t) => { for (const [k, m] of [[45, 0.16], [52, 0.12], [57, 0.10], [61, 0.06], [64, 0.05], [69, 0.035]]) tone(o, pitch(k), t, { much: m, long: 1.9, rise: 1.1, shake: 3.5 }); hiss(o, t, { f: 500, q: 0.6, long: 0.9, much: 0.10, rise: 1.2, bend: 5 }); [81, 84, 88, 93, 96].forEach((k, i) => bell(o, pitch(k), t + 0.9 + i * 0.07, 0.035, 1.3)); },
    draw: (o, t) => { hiss(o, t, { f: 3600, q: 0.8, long: 0.05, much: 0.34, rise: 0.56, bend: 0.16 }); tone(o, 1400, t, { much: 0.09, long: 0.05, rise: 0.56, bend: 0.22, shake: 14 }); [96, 91, 88, 84, 79, 76, 72, 67].forEach((k, i) => tone(o, pitch(k), t + i * 0.066, { much: 0.030, long: 0.10, rise: 0.05 })); },
    turn: (o, t) => { [79, 84, 86, 91, 93, 96, 98].forEach((k, i) => bell(o, pitch(k), t + i * 0.055, 0.045, 1.0)); hiss(o, t, { f: 1800, q: 1, long: 0.5, much: 0.05, rise: 0.12, bend: 2 }); },
    cry: (o, t) => { for (const [d, a, b, l, m] of [[0, 932, 1.52, 0.34, 0.11], [0.42, 1397, 0.86, 0.26, 0.10], [0.74, 1245, 1.40, 0.90, 0.13]]) { tone(o, a, t + d, { much: m, long: l, rise: 0.05, bend: b, shake: 7 }); tone(o, a * 2, t + d, { much: m * 0.32, long: l * 0.8, rise: 0.05, bend: b, shake: 7 }); tone(o, a * 3.01, t + d, { much: m * 0.10, long: l * 0.6, rise: 0.05, bend: b }); } hiss(o, t, { f: 380, q: 0.6, long: 1.4, much: 0.26, rise: 0.25, bend: 2.6 }); [64, 69, 73, 76, 81].forEach((k, i) => tone(o, pitch(k), t + 0.1 * i, { much: 0.05, long: 2.2, rise: 0.3, shake: 5 })); },
    flap: (o, t) => { hiss(o, t, { f: 210, q: 0.8, long: 0.34, much: 0.42, rise: 0.12, type: 'lowpass', bend: 0.7 }); hiss(o, t + 0.05, { f: 700, q: 0.8, long: 0.26, much: 0.07, rise: 0.10, bend: 0.6 }); },
    moths: (o, t) => { for (let i = 0; i < 22; i++) tone(o, pitch([84, 86, 88, 91, 93, 96, 98, 100][Math.floor(Math.random() * 8)]), t + Math.random() ** 1.4 * 2.2, { much: 0.026, long: 0.5, rise: 0.004 }); hiss(o, t, { f: 2600, q: 0.9, long: 0.9, much: 0.05, rise: 0.2, bend: 1.5 }); },
    shimmer: (o, t) => { for (let i = 0; i < 40; i++) tone(o, pitch([81, 84, 86, 88, 91, 93, 96, 98, 100, 103][Math.floor(Math.random() * 10)]), t + Math.random() * 3.6, { much: 0.016 + 0.018 * Math.random(), long: 0.7, rise: 0.004 }); [57, 64, 69, 73].forEach((k, i) => tone(o, pitch(k), t + i * 0.12, { much: 0.05, long: 3.2, rise: 0.8, shake: 4 })); },
    crackle: (o, t) => { for (let i = 0; i < 30; i++) hiss(o, t + Math.random() ** 1.3 * 0.95, { f: 2200 + Math.random() * 3200, q: 2.5, long: 0.018, much: 0.18 + 0.32 * Math.random() }); },
  };
  /** Things that go on until somebody touches them again: each gives the seconds until its next piece. */
  const GOING = {
    music: (o, t, l) => { const i = l.i % WALTZ.long, B = WALTZ.beat, bar = Math.floor(i / 3), c = WALTZ.low[bar % 2]; if (i % 3 === 0) string(o, c[0], t, 0.11, 2.0); if (i % 3 === 1) for (const k of c.slice(1)) string(o, k, t, 0.045, 1.3); for (const [at, n, long] of WALTZ.song) if (at === i + 1) string(o, n, t, 0.12, Math.min(2.6, long * B * 1.4)); if (i % 2) hiss(o, t + Math.random() * B, { f: 5200, q: 2, long: 0.01, much: 0.02 }); return B; },
    train: (o, t, l) => { hiss(o, t, { f: l.i % 2 ? 900 : 1200, q: 2.5, long: 0.05, much: 0.06 }); if (l.i % 34 === 0) for (const f of [880, 1109]) tone(o, f, t, { much: 0.035, long: 0.35, rise: 0.04 }); return 0.17; },
  };

  /** The wind past her ears while she flies. */
  let gale = null, pull = 0; const blow = foot => {
    const v = foot.v ? Math.hypot(...foot.v) : 0; if (!gale) { if (v < 0.5) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = sand(); s.loop = true; b.type = 'bandpass'; b.Q.value = 0.7; b.frequency.value = 260; g.gain.value = 0; s.connect(b).connect(g).connect(all); s.start(); gale = { b, g }; }
    if (++pull % 5) return; const t = ctx.currentTime; gale.g.gain.setTargetAtTime(v ? 0.02 + 0.0105 * v : 0, t, 0.22); gale.b.frequency.setTargetAtTime(230 + v * 38, t, 0.3);
  };

  /** The engine, the wind, the tyres and the stardust of a car, once per picture: { speed, boost, slide, height } and how much gas it gets; null: nobody drives. */
  const GEARS = [0, 7, 14, 23, 34, 47, 80]; let engine = null, gear = 0, beat = 0; const motor = (car, gas = 0) => {
    if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (!car) { if (engine?.runs) { engine.runs = false; for (const g of [engine.hum, engine.wind.g, engine.tyre.g, engine.dust.g, engine.glow]) g.gain.setTargetAtTime(0, t, 0.12); } return; }
    if (!engine) {
      const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, soft = ctx.createBiquadFilter(), hum = gain(0, soft), osc = (type, much, to = hum) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = 50; o.connect(gain(much, to)); o.start(); return o; }; soft.type = 'lowpass'; soft.frequency.value = 300; soft.Q.value = 0.8; soft.connect(all);
      const air = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(0, all); s.buffer = sand(); s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); s.start(0, Math.random()); return { b, g }; }, glow = gain(0, all); glow.connect(hall);
      engine = { hum, soft, runs: true, was: 0, notes: [[osc('sawtooth', 0.42), 1], [osc('triangle', 0.75), 1], [osc('square', 0.20), 0.5], [osc('sine', 0.55), 2.01]], wind: air('bandpass', 300, 0.6), tyre: air('bandpass', 1100, 5), dust: air('bandpass', 5200, 0.9), glow }; for (const k of [76, 83, 88, 95]) osc('sine', 0.25, glow).frequency.value = pitch(k); }
    if (!engine.runs) { engine.runs = true; engine.was = 0; } if (car.boost > 0.4 && engine.was <= 0.4) NOTES.flare(from(null).in, t); engine.was = car.boost; if (++beat % 2) return;
    const v = Math.abs(car.speed), set = (p, q, k = 0.06) => p.setTargetAtTime(q, t, k); while (gear < GEARS.length - 2 && v > GEARS[gear + 1] + 0.6) gear++; while (gear && v < GEARS[gear] - 0.8) gear--; const k = clamp((v - GEARS[gear]) / (GEARS[gear + 1] - GEARS[gear]), 0, 1), load = Math.max(0, car.speed < -0.3 ? -gas : gas), f = (44 + 58 * (gear ? 0.36 + 0.64 * k : k) + gear * 4) * (1 + 0.16 * car.boost) * (car.height > 0.3 ? 1.12 : 1);
    for (const [o, m] of engine.notes) set(o.frequency, f * m, 0.045); set(engine.hum.gain, 0.026 + 0.034 * load + 0.016 * k); set(engine.soft.frequency, 240 + 520 * load + 420 * k + 260 * car.boost, 0.09); set(engine.wind.g.gain, 0.0024 * v, 0.15); set(engine.wind.b.frequency, 260 + 24 * v, 0.2);
    const skids = car.height > 0.05 ? 0 : car.slide * Math.min(1, v / 13); set(engine.tyre.g.gain, 0.16 * skids, 0.05); set(engine.tyre.b.frequency, 860 + 16 * v + 90 * Math.sin(t * 31), 0.05); set(engine.dust.g.gain, 0.075 * car.boost, 0.10); set(engine.glow.gain, 0.06 * car.boost, 0.14); };

  return {
    wake, motor, /** Whether anything can be heard yet. */ get live() { return ctx?.state === 'running'; },
    /** Something has happened: { what, p, … }; `foot`: whose ears. */
    play(n, foot) {
      if (!ctx || ctx.state !== 'running') return; ear = foot; if (GOING[n.what]) { if (n.on && !loops.has(n.g)) loops.set(n.g, { what: n.what, way: from(n.p), next: ctx.currentTime + 0.15, i: 0 }); else if (!n.on && loops.has(n.g)) { loops.get(n.g).way.in.disconnect(); loops.delete(n.g); } if (n.what === 'music') NOTES.click(from(n.p).in, ctx.currentTime); return; }
      if (CROWD[n.what]) { const t = ctx.currentTime, l = (heard[n.what] ??= []); while (l.length && l[0] < t - 1) l.shift(); if (l.length >= CROWD[n.what]) return; l.push(t); }
      const f = NOTES[n.what]; if (f) f(from(n.p, FAR[n.what]).in, ctx.currentTime + 0.01, n);
    },
    /** Once per picture: what is still playing, and from where it is heard now. */
    hear(foot) { ear = foot; if (!ctx || ctx.state !== 'running') return; blow(foot); if (!loops.size) return; for (const l of loops.values()) { l.way.set(); if (ctx.currentTime > l.next - 0.12) { if (l.next < ctx.currentTime) l.next = ctx.currentTime + 0.02; l.next += GOING[l.what](l.way.in, l.next, l); l.i++; } } },
    /** Nobody is there any more. */
    hush() { motor(null); if (ctx) all.gain.setTargetAtTime(0, ctx.currentTime, 0.25); },
  };
}
