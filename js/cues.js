// When things happen. Seconds; the drive has a clock of its own that starts as the broom begins to paint the street.
import { LEAP } from './flight.js';

/** On the drive's clock: painted by `painted`, turned into a model during `wipe`, the camera walks round it while time stands still, `hop`: all but for the witch, who leaps to the wheel, and so on up to the city. `aside`: until then the junction has the picture to itself, now it makes room for the words. `again`: before the lights of the city come on, the junction comes back in colour, lit for the night. */
export const CUES = {
  painted: 2.6, wipe: [2.6, 4.9], walk: [4.7, 8.6], hop: [5.95, 7.75], live: 7.7, lift: [7.9, 12.3], aside: [12.45, 14.4], plane: [12.5, 16], think: 15.5, go: 16.45,
  climb: [17.0, 22.3], again: [17.95, 18.8], night: [17.7, 20.2], lights: [18.75, 20.15], melt: [20.1, 20.9], swap: 20.95, seek: [22.9, 25.3], leave: 26.15, end: 26.15, hour: 17.7,
};
const DRAW = 5, SWEEP = 3.15, DUSK = 2.7, BEGIN = LEAP.end + DRAW, ZERO = BEGIN + 0.55;            // ZERO: where the drive's clock starts

/** Where the scenes begin on one line of time that runs through all pages; `stars` is its end. */
export const AT = { draw: LEAP.end, sweep: BEGIN, zero: ZERO, look: BEGIN + SWEEP, drive: ZERO + 12.4, plan: ZERO + 16.4, map: ZERO + CUES.end, stars: ZERO + CUES.end + DUSK };

/** How fast it is shown: [seconds of film, place on that line]. The same place twice is a standstill: for a moment when the painting of the street is finished, and at the junction until the car has made up its mind. */
const SHOWN = [[0, 0], [2.9, AT.draw], [5.3, AT.sweep], [6.7, AT.look], [7.2, AT.look], [8.4, ZERO + CUES.wipe[1]], [10.2, ZERO + 8.2], [12.4, AT.drive], [14.4, AT.plan], [16.5, AT.plan], [20.5, ZERO + CUES.climb[1]], [23.8, AT.map], [25.4, AT.stars]];
/* From one of these places to the next in curves that join without a jolt; a standstill begins and ends at once, for nothing moves there. */
const pitch = SHOWN.slice(1).map(([f, T], i) => (T - SHOWN[i][1]) / (f - SHOWN[i][0])), joint = (i, j) => (!pitch[i] ? 0 : !pitch[j] ? pitch[i] : (2 * pitch[i] * pitch[j]) / (pitch[i] + pitch[j]));
const PIECES = pitch.map((p, i) => ({ f: SHOWN[i][0], T: SHOWN[i][1], l: SHOWN[i + 1][0] - SHOWN[i][0], h: SHOWN[i + 1][1] - SHOWN[i][1], a: joint(i, i - 1) || p, b: joint(i, i + 1) || p }));
/** Seconds of film to a place on that line. */
export const reel = f => { let i = 0; while (i < PIECES.length - 1 && f > SHOWN[i + 1][0]) i++; const { f: f0, T, l, h, a, b } = PIECES[i], u = Math.min(1, Math.max(0, (f - f0) / l)), v = 1 - u; return h ? T + h * u * u * (3 - 2 * u) + l * u * v * (a * v - b * u) : T; };
/** The other way round; for a standstill its beginning. */
export const when = T => { let a = 0, b = SHOWN.at(-1)[0]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (reel(m) < T - 1e-9) a = m; else b = m; } return b; };
const STOPS = SHOWN.slice(1).flatMap(([f, T], i) => (T === SHOWN[i][1] ? [[SHOWN[i][0], f]] : []));
/** The film of every page on the stage. Without motion the junction and the city are a page, and so a picture, each. */
export const FILMS = still => { const ends = [0, AT.sweep, AT.drive, ...(still ? [AT.plan] : []), AT.map, AT.stars].map(when); return ends.map((e, i) => (i ? e - ends[i - 1] : 0)); };
/** A push in the middle of the fourth film goes to the green light, not past the city. Seconds from the beginning of that film; a little later than the wait, so that the film is well on its way again. */
export const GREEN = STOPS[1][1] + 0.35 - when(AT.drive);
/** The painting stands still. */
export const looks = f => f > STOPS[0][0] && f < STOPS[0][1];
