// The measures of the junction: two left-turn lanes into three exit lanes, the same on all four arms.
// x points east, z south, y up, in metres. Every arm is built in its own frame: +z away from the centre, approaching traffic on +x.
export const HALF = 40, LANE = 3.3, MID = 0.4, STOP = 21.6, CURB = 0.16, DEEP = 3.6;      // DEEP: how thick the ground is that all of it stands on
export const EAST = 14, WEST = 10.7, BEND = 7;                // half widths of the road on the approach side and on the exit side, corner radius
export const turn = k => (-k * Math.PI) / 2;
export const LASTING = /hall|passage|landing|corridor|stairs|link|lobby/;      // rooms in the houses whose lamps burn all day long
/** The left turn: a quarter ellipse about HUB. `i` counts lane borders from the middle line, so 0.5 and 1.5 are the two turning lanes. */
export const HUB = [-16.6, 17.4], bow = (i, f, d = 0) => { const r = MID + LANE * i + d; return [HUB[0] + (r - HUB[0]) * Math.cos(f), HUB[1] - (HUB[1] + r) * Math.sin(f)]; };
/** Approach lane i (1 inner … 4 outer) and exit lane j (1 … 3): their offset in the arm's frame. */
export const inLane = i => MID + LANE * (i - 0.5), outLane = j => -(MID + LANE * (j - 0.5));
