// What the masons, the brush and the driver have to agree on.

/** Metres: the side of a cell of the city, and how high its pavements are. */
export const CELL = 256, KERB = 0.14;
/** Half the width of a lane, a street, an avenue and a bridge. */
export const WIDE = [5, 7, 11, 13];
/** Chance that comes out the same here and in the shader: which window is lit, where the door is, what a shop sells. */
export const chance = (a, b) => { a = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801 | 0); a ^= a >>> 15; a = Math.imul(a, 2246822519 | 0); a ^= a >>> 13; return a >>> 0; };
export const CHANCE = `uint chance(uint a, uint b){ a = a * 1597334677u ^ b * 3812015801u; a ^= a >> 15; a *= 2246822519u; a ^= a >> 13; return a; }`;
/** Kinds of windows: width, height, foot above the floor, how high its head is rounded; panes across and up; width of its frame of stone; with shutters; height of a storey; how far apart they stand. */
export const FORMS = [
  [1.10, 1.60, 0.80, 0.00, 2, 3, 0.13, 1, 3.10, 2.55], [1.12, 1.52, 0.72, 0.32, 2, 3, 0.15, 0, 3.15, 2.50], [1.16, 2.02, 0.42, 0.00, 2, 4, 0.14, 0, 3.35, 2.45], [0.96, 1.26, 0.88, 0.00, 2, 2, 0.10, 1, 2.90, 2.35],
  [1.70, 1.58, 0.74, 0.24, 3, 2, 0.13, 0, 3.10, 3.00], [1.46, 2.42, 0.42, 0.00, 2, 3, 0.00, 0, 3.45, 2.30], [2.05, 1.85, 0.75, 0.22, 4, 4, 0.12, 0, 3.40, 3.10], [0.86, 1.10, 0.24, 0.00, 2, 2, 0.09, 0, 3.10, 1.40],
];
/** What shops have on their boards (rows of the sheet of signs), their colours, and which sign hangs out. */
export const SHOPS = [[0, '#a93644', 'bread'], [1, '#34458c', 'book'], [2, '#5b4a9c', 'hat'], [3, '#b24a66', 'flower'], [4, '#b4553a', 'cup'], [5, '#4f7f68', 'potion'], [6, '#c06038', 'star'], [7, '#4f7a3c', 'flower'], [8, '#b27a2e', 'broom'], [9, '#2f7278', 'hat'], [10, '#7a3f62', 'star'], [11, '#b83f3a', 'book'], [3, '#b8607c', 'flower'], [4, '#2f6a72', 'cup']];
/** Which windows go down to the floor: 1 with a balcony of their own, 2 along a gallery. */
export function opens(no, i, j, F, form) { if (form === 5 || form === 7) return 0; if (F > 4 && form !== 6) return j === 1 || j === F - 2 ? 2 : 0; return form < 3 && j < 3 && chance(no, 400 + i) % 5 === 0 ? 1 : 0; }
export const OPENS = `int opens(uint no, int i, int j, int F, int form){ if (form == 5 || form == 7) return 0; if (F > 4 && form != 6) return j == 1 || j == F - 2 ? 2 : 0; return form < 3 && j < 3 && chance(no, 400u + uint(i)) % 5u == 0u ? 1 : 0; }`;
