// Small sounds for what the reader touches on foot. All of them are made here, nothing is loaded, nothing sounds before the first click, and
// nothing is loud. Every one comes from where the thing is.
const pitch = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** J. S. Bach, Prelude in C: a bar every time somebody touches a piano. */
const PRELUDE = [[60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76], [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72], [57, 60, 64, 67, 72], [50, 57, 62, 66, 72], [55, 59, 62, 67, 71]];
/** Erik Satie, the first Gymnopédie, for the gramophones: melody [beat, note, beats], over a bass and a chord in every bar. */
const WALTZ = { beat: 0.80, long: 36, song: [[13, 78, 1], [14, 81, 1], [15, 79, 1], [16, 78, 1], [17, 73, 1], [18, 71, 1], [19, 73, 1], [20, 74, 1], [21, 69, 3], [24, 66, 8]], low: [[43, 59, 62, 66], [38, 57, 61, 66]] };

export function createSounds() {
  let ctx = null, all = null, hall = null, ear = null, called = false; const loops = new Map();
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
  const from = p => { const g = ctx.createGain(), pan = ctx.createStereoPanner?.(); if (pan) g.connect(pan).connect(all); else g.connect(all); g.connect(hall); const way = { in: g, set() { if (!ear || !p) return; const dx = p[0] - ear.eye[0], dy = p[1] - ear.eye[1], dz = p[2] - ear.eye[2], d = Math.hypot(dx, dy * 1.6, dz), side = d > 0.05 ? (dx * Math.sin(ear.yaw) + dz * Math.cos(ear.yaw)) / d : 0; g.gain.value = 1 / (1 + d * d / 7); if (pan) pan.pan.value = clamp(side * 0.75, -0.8, 0.8); } }; way.set(); return way; };
  const swell = (t, much, rise, long) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, much), t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + rise + long); return g; };
  const tone = (to, f, t, { much = 0.2, rise = 0.004, long = 0.5, type = 'sine', bend = 1, shake = 0 } = {}) => { const o = ctx.createOscillator(), g = swell(t, much, rise, long); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + rise + long * 0.8); if (shake) { const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.value = shake; a.gain.value = f * 0.012; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + rise + long + 0.1); } o.connect(g).connect(to); o.start(t); o.stop(t + rise + long + 0.05); };
  let grit = null; const hiss = (to, t, { much = 0.2, rise = 0.01, long = 0.3, type = 'bandpass', f = 900, q = 1, bend = 1 } = {}) => { if (!grit) { const n = ctx.sampleRate; grit = ctx.createBuffer(1, n, n); const d = grit.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = swell(t, much, rise, long); s.buffer = grit; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (bend !== 1) b.frequency.exponentialRampToValueAtTime(f * bend, t + rise + long); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 0.8); s.stop(t + rise + long + 0.05); };
  const bell = (to, f, t, much = 0.16, long = 1.6) => [1, 2.76, 5.4, 8.9].forEach((k, i) => tone(to, f * k, t, { much: much / (1 + i * 1.7), long: long / (1 + i * 0.9), rise: 0.002 }));
  const string = (to, n, t, much = 0.17, long = 1.5) => { const f = pitch(n); [1, 2, 3, 4.01].forEach((k, i) => tone(to, f * k, t, { much: much / (1 + i * i * 1.3), long: long / (1 + i * 0.7), rise: 0.003, type: i ? 'sine' : 'triangle' })); };

  const NOTES = {
    chime: (o, t) => { bell(o, 2093, t + 0.05, 0.07, 0.9); bell(o, 2637, t + 0.17, 0.05, 0.9); bell(o, 2093, t + 0.33, 0.035, 0.9); },
    open: (o, t) => { hiss(o, t, { f: 1700, q: 6, long: 0.05, much: 0.10 }); tone(o, 210, t + 0.05, { type: 'sawtooth', much: 0.012, long: 0.42, bend: 1.5, rise: 0.09 }); hiss(o, t + 0.05, { f: 330, q: 7, long: 0.4, much: 0.05, bend: 1.4, rise: 0.12 }); },
    shut: (o, t) => { hiss(o, t + 0.26, { f: 170, q: 1.2, long: 0.16, much: 0.5, type: 'lowpass' }); tone(o, 92, t + 0.26, { long: 0.14, much: 0.22, bend: 0.7 }); hiss(o, t + 0.31, { f: 2100, q: 5, long: 0.03, much: 0.08 }); },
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
    honk: (o, t) => { for (const d of [0, 0.22]) for (const f of [392, 494]) tone(o, f, t + d, { type: 'square', much: 0.028, long: 0.13, rise: 0.015 }); },
  };
  /** Things that go on until somebody touches them again: each gives the seconds until its next piece. */
  const GOING = {
    music: (o, t, l) => { const i = l.i % WALTZ.long, B = WALTZ.beat, bar = Math.floor(i / 3), c = WALTZ.low[bar % 2]; if (i % 3 === 0) string(o, c[0], t, 0.11, 2.0); if (i % 3 === 1) for (const k of c.slice(1)) string(o, k, t, 0.045, 1.3); for (const [at, n, long] of WALTZ.song) if (at === i + 1) string(o, n, t, 0.12, Math.min(2.6, long * B * 1.4)); if (i % 2) hiss(o, t + Math.random() * B, { f: 5200, q: 2, long: 0.01, much: 0.02 }); return B; },
    train: (o, t, l) => { hiss(o, t, { f: l.i % 2 ? 900 : 1200, q: 2.5, long: 0.05, much: 0.06 }); if (l.i % 34 === 0) for (const f of [880, 1109]) tone(o, f, t, { much: 0.035, long: 0.35, rise: 0.04 }); return 0.17; },
  };

  return {
    wake,
    /** Something has happened: { what, p, … }; `foot`: whose ears. */
    play(n, foot) {
      if (!ctx || ctx.state !== 'running') return; ear = foot; if (GOING[n.what]) { if (n.on && !loops.has(n.g)) loops.set(n.g, { what: n.what, way: from(n.p), next: ctx.currentTime + 0.15, i: 0 }); else if (!n.on && loops.has(n.g)) { loops.get(n.g).way.in.disconnect(); loops.delete(n.g); } if (n.what === 'music') NOTES.click(from(n.p).in, ctx.currentTime); return; }
      const f = NOTES[n.what]; if (f) f(from(n.p).in, ctx.currentTime + 0.01, n);
    },
    /** Once per picture: what is still playing, and from where it is heard now. */
    hear(foot) { ear = foot; if (!ctx || !loops.size) return; for (const l of loops.values()) { l.way.set(); if (ctx.currentTime > l.next - 0.12) { if (l.next < ctx.currentTime) l.next = ctx.currentTime + 0.02; l.next += GOING[l.what](l.way.in, l.next, l); l.i++; } } },
    /** Nobody is there any more. */
    hush() { if (ctx) all.gain.setTargetAtTime(0, ctx.currentTime, 0.25); },
  };
}
