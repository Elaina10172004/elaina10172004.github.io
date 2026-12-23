// When things happen. Seconds; the drive has a clock of its own that starts as the broom begins to paint the street.
import { LEAP } from './flight.js';

/** On the drive's clock: painted by `painted`, turned into a model during `wipe`, the camera walks round it while time stands still, and so on up to the city. `aside`: until then the junction has the picture to itself, now it makes room for the words. `again`: before the lights of the city come on, the junction comes back in colour, lit for the night. */
export const CUES = {
  painted: 2.6, wipe: [2.6, 4.9], walk: [4.7, 8.6], live: 7.7, lift: [7.9, 12.3], aside: [12.45, 14.4], plane: [12.5, 16], think: 15.5, go: 16.45,
  climb: [17.0, 22.3], again: [17.95, 18.8], night: [17.7, 20.2], lights: [18.75, 20.15], melt: [20.1, 20.9], swap: 20.95, seek: [22.0, 26.8], leave: 28.1, end: 28.6, hour: 17.7,
};
const DRAW = 5, SWEEP = 3.15, LOOK = 1.6, PONDER = 4, DUSK = 3, BEGIN = LEAP.end + DRAW, ZERO = BEGIN + 0.55;            // ZERO: where the drive's clock starts

/** Where the scenes begin on one line of time that runs through all pages; `stars` is its end. */
export const AT = { draw: LEAP.end, sweep: BEGIN, zero: ZERO, look: BEGIN + SWEEP, drive: ZERO + 12.4, plan: ZERO + 16.4, map: ZERO + CUES.end, stars: ZERO + CUES.end + DUSK };
/** The film of every page on the stage. The third one stands still for a moment when the painting has turned into a model; the fourth waits at the junction until the car has made up its mind, and then goes straight on up to the city. Without motion the junction and the city are a page, and so a picture, each. */
export const FILMS = still => [0, AT.sweep, AT.drive - AT.sweep + LOOK, ...(still ? [AT.plan - AT.drive, AT.map - AT.plan + PONDER] : [AT.map - AT.drive + PONDER]), DUSK];
/** A push in the middle of the fourth film goes to the green light, not past the city. Seconds from the beginning of that film; a little later than the wait, so that the film is well on its way again. */
export const GREEN = AT.plan - AT.drive + PONDER + 0.45;
/** Seconds of film to a place on that line. */
export const reel = f => { for (const [at, wait] of [[AT.look, LOOK], [AT.plan, PONDER]]) { if (f <= at) return f; f = Math.max(at, f - wait); } return f; };
export const looks = f => f > AT.look && f < AT.look + LOOK;
