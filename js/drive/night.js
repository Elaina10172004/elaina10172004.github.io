// The city around the junction: a paper town first, then, as its lights come on one after the other, the same houses by night. And the
// search that runs through it: every street lights up at the moment A* comes upon it and cools down behind the front. Nothing here
// remembers anything: each picture follows from the time alone.
import { programs, frame } from '../gl.js';
import { VIEW, fromRF } from './city.js';

/** Metres a second at which light runs along a street, and how the search spreads over its time: quickly at first. */
const RUN = 520, SPREAD = 0.62;
export const looked = (sec, long) => Math.min(1, Math.max(0, sec / long)) ** (1 / SPREAD);

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform float uLit, uHub;
/* Night has come uLit metres far from the junction. How much of it there is at a place d metres away; r makes one house a little earlier than the next. uHub: the same for the junction itself, where the model stands until then. */
float lit(float d, float r){ return smoothstep(0., 1., (uLit - d * (.78 + .44 * r)) / (min(uLit, 1e5) * .13 + 7.)); }
float bayer(ivec2 p){ int m = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; } return (float(m) + .5) / 64.; }
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); vec3 q = vec3(p, p.x) ; q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;
const FULL = HEAD + `out vec2 vU; void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; vU = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;

/* What lies flat: the ground, the river, the parks. `u`: across and along the river. */
const LAND_VERT = HEAD + `layout(location = 0) in vec2 p; layout(location = 1) in vec3 u; uniform mat4 uView; out vec2 vP; out vec2 vU; flat out float vK; void main(){ vP = p; vU = u.xy; vK = u.z; gl_Position = uView * vec4(p.x, 0, p.y, 1); }`;
const LAND_FRAG = HEAD + `in vec2 vP, vU; flat in float vK; uniform float uPxm; out vec4 o;
void main(){ vec3 c;
  if (vK < .5) { float n = noise(vP / 310.) * .6 + noise(vP / 90.) * .4; c = mix(vec3(.036, .042, .138), vec3(.056, .062, .190), n); }
  else if (vK < 1.5) { float e = 1. - abs(vU.x), n = noise(vec2(vU.y / 130., vU.x * 5.)) * .6 + noise(vec2(vU.y / 34., vU.x * 13.)) * .4; c = mix(vec3(.052, .084, .285), vec3(.080, .135, .395), smoothstep(.25, .85, n) * .55 + .10 + .22 * e); c = mix(c, vec3(.040, .050, .175), exp(-e * 11.) * .8); }
  else { float n = noise(vP / 60.); c = mix(vec3(.036, .085, .165), vec3(.050, .120, .205), n); vec2 q = vP / 15., i = floor(q); float best = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y), r = vec2(hash(g), hash(g + 7.3)); vec2 d = q - g - .5 - (r - .5) * .7; float a = 1. - length(d) / (.34 + .24 * r.x); if (a > 0.) best = max(best, a + .45 * dot(normalize(d + .001), vec2(-.55, -.25))); } c = mix(c, vec3(.070, .190, .275), smoothstep(.05, .5, best) * smoothstep(.12, .3, uPxm)); }
  float a = lit(length(vP), noise(vP / 52.)); c += vec3(1., .58, .26) * a * (1. - a) * .55; o = vec4(c, 1) * a; }`;

/* The light on the river, on its way down. Broad ripples, and between them short glints: every one keeps to its own strand of the stream, and the strands in the middle are the fastest. Nothing of it on the bridges, nor where a house stands in front (`uSeen`: this is known from the picture that was kept, in its opacity). */
const FLOW_FRAG = HEAD + `in vec2 vP, vU; flat in float vK; uniform float uPxm, uTime, uGain, uKept; uniform vec2 uPx; uniform vec4 uBridge[5]; uniform sampler2D uSeen; out vec4 o;
void main(){ if (uGain <= 0.) { o = vec4(0); return; } float u = vU.x, s = vU.y, e = 1. - abs(u), free = 1.; for (int i = 0; i < 5; i++) { vec2 a = uBridge[i].xy, b = uBridge[i].zw - a, q = vP - a; free *= smoothstep(9., 15., length(q - b * clamp(dot(q, b) / dot(b, b), 0., 1.))); }
  float bend = .10 * sin(s / 210.) + .06 * sin(s / 83. + 1.7), w = u + bend, wide = 1.15 / (84. * uPxm);                       // wide: a little more than a pixel, in halves of the river
  float broad = noise(vec2((s - uTime * 62.) / 190., w * 3.1)) * .55 + noise(vec2((s - uTime * 88.) / 84., w * 6.3 + 5.)) * .45; vec3 c = vec3(.088, .132, .360) * smoothstep(.42, .80, broad);
  float fine_ = noise(vec2((s - uTime * 104.) / 46., w * 11.)) * noise(vec2((s - uTime * 71.) / 27., w * 17. + 3.)); c += vec3(.16, .235, .52) * smoothstep(.30, .62, fine_);
  for (int k = 0; k < 2; k++) {                                                                                                  // glints: strands, and along each of them short strokes of light one behind the other
    float n = k == 0 ? 7. : 11., y = (w * .5 + .5) * n + float(k) * .37, strand = floor(y), h = hash(vec2(strand, 3. + float(k) * 9.)), mid = (strand + .5 - float(k) * .37) / n * 2. - 1., v = (118. + 60. * h) * (1. - .42 * mid * mid), gap = k == 0 ? 230. : 150., x = (s - uTime * v) / gap + h * 17., cell = floor(x), f = fract(x), r = hash(vec2(cell, strand * 3.7 + float(k) * 41.));
    if (r > .62) continue; float long_ = .16 + .34 * hash(vec2(cell, strand + 71.)), t = (f - .5) / long_, off = abs(fract(y) - .5 + .16 * sin(s / 38. + r * 40.)) / n * 2.; float a = smoothstep(1., .1, abs(t)) * smoothstep(wide * (1.5 + r), wide * .35, off);
    c += mix(vec3(.36, .48, .90), vec3(.78, .84, 1.), smoothstep(.42, .62, r)) * a * (k == 0 ? .85 : .55); }
  vec2 p = gl_FragCoord.xy / uPx; float far = smoothstep(.62, 1.34, p.y) * .74; o = vec4(c, 0) * uGain * free * smoothstep(.02, .20, e) * (1. - far) * lit(length(vP), noise(vP / 52.)) * (uKept > .5 ? 1. - texelFetch(uSeen, ivec2(gl_FragCoord.xy), 0).a : 1.); }`;

/* Streets before anybody looks at them. */
const ROAD_VERT = HEAD + `layout(location = 0) in vec4 ab; layout(location = 1) in float k; uniform mat4 uView; uniform float uPxm; out vec3 vU; out vec2 vP; flat out float vK;
void main(){ vec2 d = ab.zw - ab.xy; float l = length(d); d /= l; float e = float(gl_VertexID & 1), s = float(gl_VertexID >> 1) * 2. - 1., h = max(k < .5 ? 3.9 : k < 1.5 ? 5.4 : k < 2.5 ? 8.6 : 10., (k < .5 ? .52 : k < 1.5 ? .62 : 1.05) / uPxm); vec2 p = mix(ab.xy, ab.zw, e) + d * (e * 2. - 1.) * h * .8 + vec2(-d.y, d.x) * s * h; vU = vec3(e * l, s * h, h); vK = k; vP = p; gl_Position = uView * vec4(p.x, 0, p.y, 1); }`;
const ROAD_FRAG = HEAD + `in vec3 vU; in vec2 vP; flat in float vK; uniform float uPxm; out vec4 o;
void main(){ vec3 c = vK < .5 ? vec3(.098, .108, .300) : vK < 1.5 ? vec3(.128, .140, .370) : vK < 2.5 ? vec3(.190, .196, .490) : vec3(.330, .340, .700);
  if (vK > .5) { float gap = vK > 1.5 ? 34. : 46., r = max(2.4, 1.05 / uPxm), side = vK > 2.5 ? vU.z * .7 : vU.z * .62; vec2 q = vec2((fract(vU.x / gap) - .5) * gap, abs(vU.y) - side); c += (vK > 1.5 ? vec3(.95, .74, .52) : vec3(.46, .46, .80)) * smoothstep(r, r * .35, length(q)) * (vK > 1.5 ? .62 : .42); }
  float a = lit(length(vP), noise(vP / 52.) * .8); c += vec3(1., .66, .30) * a * (1. - a) * 1.6; o = vec4(c, 1) * a; }`;

/* Houses. On paper they rise in rings around the junction, each with a little spring; when night gets to one of them, its windows light up. Those that fill the junction's own place wait for its model to go. */
const RISE = `float rise(float d){ float t = clamp((uReach - d) / (uReach * .16 + 34.), 0., 1.) - 1.; return max(0., 1. + 2.3 * t * t * t + 1.3 * t * t); }`;
const HOUSE_VERT = HEAD + `layout(location = 0) in vec4 a; layout(location = 1) in vec2 b; uniform mat4 uView; uniform float uReach; out vec3 vP; out float vN; flat out vec4 vB;
${RISE}
void main(){ vec2 p = a.xy * .5; bool hub = a.w >= 200.; float g = uReach < 0. ? 1. : rise(floor(b.y / 256.) * 6.); if (g <= 0. || (hub && uHub <= 0.)) { gl_Position = vec4(2, 2, 2, 1); return; } vP = vec3(p.x, a.z * g, p.y); vB = vec4(hub ? a.w - 200. : a.w, b.x, mod(b.y, 256.), hub ? 1. : 0.); vN = lit(length(p), fract(vB.z * .618)); gl_Position = uView * vec4(vP, 1); }`;
const HOUSE_FRAG = HEAD + `in vec3 vP; in float vN; flat in vec4 vB; uniform float uPxm; uniform vec3 uMoon, uPaper, uInk; out vec4 o;
void main(){ if (vB.w > .5 && bayer(ivec2(gl_FragCoord.xy)) > uHub) discard; vec3 c, q0 = vec3(0); if (vN < 1.) { float an = (vB.y - 1.) / 250. * 6.28319 - 3.14159, w = vB.y < .5 ? 0. : .6 + .4 * cos(an); q0 = mix(uPaper, uInk, .018 + .045 * w); if (vN <= 0.) { o = vec4(q0, 1); return; } }
  if (vB.y < .5) { c = mix(vec3(.094, .104, .300), vec3(.178, .190, .480), vB.x / 190.); c *= .92 + .16 * smoothstep(8., 40., vP.y); }
  else { float an = (vB.y - 1.) / 250. * 6.28319 - 3.14159; vec2 n = vec2(cos(an), sin(an)), t = vec2(-n.y, n.x); c = mix(vec3(.042, .047, .160), vec3(.140, .152, .400), clamp(dot(n, uMoon.xz) * 1.2, 0., 1.));
    float m = 1. / uPxm, q = 3.4 * exp2(ceil(log2(max(1., m * 1.5 / 3.4)))); vec2 s = vec2(dot(vP.xz, t), vP.y), w = floor(s / q), f = fract(s / q); float r = hash(w + vB.z * 1.7), near_ = smoothstep(.55, .25, m), pane = mix(1., step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .8), near_); c += mix(vec3(1., .76, .42), vec3(.62, .74, 1.), step(.78, fract(r * 41.))) * step(r, .27) * pane * mix(.40, .62, near_) * (1. + 2.2 * (1. - vN)); }
  o = vec4(mix(q0, c, vN) + vec3(1., .60, .28) * vN * (1. - vN) * .8, 1); }`;
const WIRE_VERT = HEAD + `layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in float far; uniform mat4 uView; uniform vec2 uPx; uniform float uReach, uWide; out float vD, vA, vN; out vec3 vP; flat out float vR;
${RISE}
void main(){ float ga = far < 0. ? smoothstep(uReach, uReach * .72, length(a.xz)) : rise(far), gb = far < 0. ? smoothstep(uReach, uReach * .72, length(b.xz)) : ga; if (max(ga, gb) <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; } vec3 A = vec3(a.x, a.y * ga, a.z), B = vec3(b.x, b.y * gb, b.z); vec4 c = uView * vec4(A, 1), d = uView * vec4(B, 1); vec2 g = c.xy / c.w * uPx * .5, h = d.xy / d.w * uPx * .5, t = h - g; float l = length(t); t = l > 1e-4 ? t / l : vec2(1, 0); float e = float(gl_VertexID & 1), s = float(gl_VertexID >> 1) * 2. - 1., r = max(uWide, 1.) * .5 + 1.; vec4 m = mix(c, d, e); m.xy += vec2(-t.y, t.x) * s * r / uPx * 2. * m.w; m.z -= .00016 * m.w; vD = s * r; vA = mix(ga, gb, e); vP = mix(A, B, e); vR = far < 0. ? fract(dot(floor(a.xz / 40.), vec2(.37, .61))) : fract(far); vN = lit(length(vP.xz), far < 0. ? .5 : vR); gl_Position = m; }`;
const WIRE_FRAG = HEAD + `in float vD, vA, vN; in vec3 vP; flat in float vR; uniform vec3 uInks[2]; uniform float uWide, uAlpha, uDark; out vec4 o; vec3 flip(float r){ return mix(uInks[0], uInks[1], smoothstep(r * .8, r * .8 + .2, uDark)); } void main(){ if (max(abs(vP.x), abs(vP.z)) < 40.) discard; float w = max(uWide, 1.); o = vec4(mix(flip(vR), vec3(1., .80, .42), min(vN * 3., 1.)), 1) * smoothstep(w * .5 + .5, w * .5 - .5, abs(vD)) * min(uWide, 1.) * uAlpha * smoothstep(0., .5, vA) * (1. - vN); }`;

/* Lamps, windows, warning lights and cars are points of light. */
const SPARK_VERT = HEAD + `layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; uniform mat4 uView; uniform float uPxm, uDpr, uTime, uMode, uShow; out vec4 vC;
void main(){ vec3 p; float s = 1.; if (uMode < .5) { p = a.xyz; s = b.x; float k = a.w; vC = k < .5 ? vec4(1., .78, .46, .62) : k < 1.5 ? vec4(.70, .80, 1., .62) : vec4(1., .28, .32, .15 + .85 * smoothstep(.55, .9, sin(uTime * 2.1 + b.y * 6.3))); vC.a *= k > 1.5 ? 1. : .8 + .2 * sin(uTime * (.5 + b.y) + b.y * 40.); }
  else { float t = fract(b.x + uTime / b.y); vec2 q = mix(a.xy, a.zw, t); p = vec3(q.x, 1.5, q.y); vC = b.z > .5 ? vec4(1., .34, .42, .75) : vec4(.92, .93, 1., .85); vC.a *= smoothstep(0., .06, t) * smoothstep(1., .94, t) * (.6 + .4 * b.w); }
  vC.a *= lit(length(p.xz), .5) * (max(abs(p.x), abs(p.z)) < 44. ? uHub : 1.); if (vC.a <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; } gl_Position = uView * vec4(p, 1); gl_Position.z -= .0004 * gl_Position.w; gl_PointSize = max(uMode < .5 ? 1.75 * uDpr * s : 1.7 * uDpr, (uMode < .5 ? 1.5 : 2.4) * uPxm); vC.a *= uShow; }`;
const SPARK_FRAG = HEAD + `in vec4 vC; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(vC.rgb * vC.a * smoothstep(1., .35, r), 0); }`;

/* How much of a light is kept where the words stand: most of it goes, so that they can be read while the search runs past behind them. */
const QUIET = `uniform vec4 uWords; uniform float uDrop; float quiet(vec4 p){ if (uWords.z <= 0.) return 1.; vec2 d = max(abs(p.xy / p.w * .5 + .5 + vec2(0, uDrop) - uWords.xy) - uWords.zw, 0.) * vec2(uPx.x / uPx.y, 1.); return mix(.20, 1., smoothstep(0., .10, length(d))); }`;

/* The search. An instance is a street: from the crossing it was seen from to the other end, when that happened, when somebody went on from there. */
const HEAT = `vec3 heat(float a){ vec3 c = mix(vec3(1., .975, .87), vec3(1., .80, .32), smoothstep(.03, .15, a)); c = mix(c, vec3(1., .46, .36), smoothstep(.22, .62, a)); c = mix(c, vec3(.80, .29, .68), smoothstep(.62, 1.35, a)); return mix(c, vec3(.36, .30, .88), smoothstep(1.35, 2.7, a)); }`;
const SEEK_VERT = HEAD + `layout(location = 0) in vec4 ab; layout(location = 1) in vec4 w; uniform mat4 uView; uniform vec2 uPx; uniform float uDpr, uSec, uLong, uWide, uCool, uPart; out vec4 vC; out float vD, vW;
${HEAT}
${QUIET}
void main(){ float age = uSec - uLong * pow(w.x, ${SPREAD}); if (age <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; }
  float l = distance(ab.xy, ab.zw), g = min(1., age / clamp(l / ${RUN}., .06, .34)); vec2 b = mix(ab.xy, ab.zw, g); vec4 c = uView * vec4(ab.x, 0, ab.y, 1), d = uView * vec4(b.x, 0, b.y, 1); vec2 p = c.xy / c.w * uPx * .5, q = d.xy / d.w * uPx * .5, t = q - p; float m = length(t); t = m > 1e-4 ? t / m : vec2(1, 0);
  float hot = exp(-age * 5.5); vW = ((w.z < .5 ? 1.05 : w.z < 1.5 ? 1.3 : w.z < 2.5 ? 2. : 2.6) * (1. + 1.0 * hot) + uWide) * uDpr; float e = float(gl_VertexID & 1), s = float(gl_VertexID >> 1) * 2. - 1., r = vW * .5 + 1.; vec4 v = mix(c, d, e); v.xy += (vec2(-t.y, t.x) * s * r + t * (e * 2. - 1.) * vW * .4) / uPx * 2. * v.w; vD = s * r;
  vC = vec4(heat(age), mix(.95, w.z > 1.5 ? .74 : .50, smoothstep(.4, 2.4, age))); vC.rgb = mix(vC.rgb, vec3(.33, .30, .82), uCool * .85); vC.a *= mix(1., .55, uCool) * uPart * quiet(v); gl_Position = v; }`;
const SEEK_FRAG = HEAD + `in vec4 vC; in float vD, vW; out vec4 o; void main(){ o = vec4(vC.rgb, 0) * vC.a * smoothstep(vW * .5 + .5, vW * .5 - .5, abs(vD)); }`;
/* Crossings that have been seen but nobody has gone on from yet: this is what A* chooses from. */
const OPEN_VERT = HEAD + `layout(location = 0) in vec4 ab; layout(location = 1) in vec4 w; uniform mat4 uView; uniform vec2 uPx; uniform float uDpr, uSec, uLong, uTime, uPart; out vec4 vC; out vec2 vU;
${QUIET}
void main(){ float born = uLong * pow(w.x, ${SPREAD}) + clamp(distance(ab.xy, ab.zw) / ${RUN}., .06, .34), gone = w.y > 1. ? uLong : uLong * pow(w.y, ${SPREAD}), a = smoothstep(born, born + .05, uSec) * smoothstep(gone + .10, gone, uSec); if (a <= 0.) { gl_Position = vec4(2, 2, 2, 1); return; }
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vU = q; float r = (2.7 + 1.1 * sin(uTime * 11. + w.w * 6.3)) * uDpr; vec4 c = uView * vec4(ab.z, 0, ab.w, 1); c.xy += q * r / uPx * 2. * c.w; vC = vec4(1., .95, .80, a * .95 * uPart * quiet(c)); gl_Position = c; }`;
const OPEN_FRAG = HEAD + `in vec4 vC; in vec2 vU; out vec4 o; void main(){ float d = sqrt(abs(vU.x)) + sqrt(abs(vU.y)); o = vec4(vC.rgb, 0) * vC.a * smoothstep(1.12, .8, d); }`;

/* The way that was found, and a dotted line from the best crossing so far to the star. */
const PATH_VERT = HEAD + `layout(location = 0) in vec4 ab; layout(location = 1) in vec2 s; uniform mat4 uView; uniform vec2 uPx; uniform float uWide, uFrom; out float vD, vS, vT, vL, vQ;
${QUIET}
void main(){ if (s.y <= uFrom) { gl_Position = vec4(2, 2, 2, 1); return; } float k = s.x < uFrom ? (uFrom - s.x) / (s.y - s.x) : 0.; vec2 a = mix(ab.xy, ab.zw, k); vec4 c = uView * vec4(a.x, 0, a.y, 1), d = uView * vec4(ab.z, 0, ab.w, 1); vec2 p = c.xy / c.w * uPx * .5, q = d.xy / d.w * uPx * .5, t = q - p; float m = length(t); t = m > 1e-4 ? t / m : vec2(1, 0); float e = float(gl_VertexID & 1), z = float(gl_VertexID >> 1) * 2. - 1., r = uWide * .5 + 1.; vec4 v = mix(c, d, e); v.xy += (vec2(-t.y, t.x) * z + t * (e * 2. - 1.)) * r / uPx * 2. * v.w; vD = z * r; vL = m; vT = mix(-r, m + r, e); vS = mix(mix(s.x, s.y, k), s.y, e); vQ = .35 + .65 * quiet(v); gl_Position = v; }`;
const PATH_FRAG = HEAD + `in float vD, vS, vT, vL, vQ; uniform float uWide, uFrom, uCar, uAlpha, uDash, uDpr, uTime; uniform vec3 uTint; out vec4 o;
void main(){ float d = length(vec2(vT < 0. ? vT : vT > vL ? vT - vL : 0., vD)), a = smoothstep(uWide * .5 + .5, uWide * .5 - .5, d) * uAlpha; if (uDash > 0.) a *= smoothstep(.42, .5, abs(fract((vT / uDpr - uTime * 34.) / uDash) - .5) * 1.0 + .16); vec3 c = mix(uTint, vec3(1., .98, .88), exp(-(vS - uFrom) / 260.) * step(1., uFrom)); a *= vQ * mix(.30, 1., smoothstep(uCar - 20., uCar + 20., vS)); o = vec4(c * a, a); }`;

/* Single marks: 0 the star, 1 a ring, 2 a glow, 3 the light standing over the star, 4 the car's headlights. */
const MARK_VERT = HEAD + `uniform vec2 uPx, uAt, uSize; uniform float uTurn; out vec2 vU; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vU = q; vec2 p = q * uSize; p = vec2(p.x * cos(uTurn) - p.y * sin(uTurn), p.x * sin(uTurn) + p.y * cos(uTurn)); gl_Position = vec4((uAt + p) / uPx * 2. - 1., 0, 1); }`;
const MARK_FRAG = HEAD + `in vec2 vU; uniform vec2 uSize; uniform vec4 uTint; uniform float uKind, uWidth; out vec4 o;
void main(){ vec2 u = vU; float r = length(u), a = 0.; vec3 c = uTint.rgb;
  if (uKind < .5) { float d = pow(abs(u.x), .56) + pow(abs(u.y), .56), e = 1.6 / uSize.x; a = smoothstep(1. + e, 1. - e * 2., d * 1.03); c = mix(c, vec3(1., .985, .92), smoothstep(.9, .35, d)); o = vec4(c * a, a) * uTint.a; return; }
  if (uKind < 1.5) { a = smoothstep(uWidth, 0., abs(r - 1. + uWidth)); }
  else if (uKind < 2.5) { a = pow(max(1. - r, 0.), 2.2); }
  else if (uKind < 3.5) { float y = u.y * .5 + .5; a = exp(-u.x * u.x * (5. + 26. * y)) * pow(1. - y, 1.6) * smoothstep(0., .03, y); }
  else { float x = u.x * .5 + .5, y = u.y / (.16 + .84 * x); a = smoothstep(0., .05, x) * pow(1. - x, 1.5) * smoothstep(1., .1, abs(y)); }
  o = vec4(c * a * uTint.a, 0); }`;

/* Light that spills over: blurred, then laid on top so that nothing burns out. */
const BLUR_FRAG = HEAD + `in vec2 vU; uniform sampler2D uPic; uniform vec2 uStep; out vec4 o; void main(){ vec3 c = texture(uPic, vU).rgb * .1964; for (int i = 0; i < 2; i++) { vec2 d = uStep * (i == 0 ? 1.4118 : 3.2941); float w = i == 0 ? .2969 : .0945; c += (texture(uPic, vU + d).rgb + texture(uPic, vU - d).rgb) * w; } o = vec4(c, 1); }`;
const COPY_FRAG = HEAD + `in vec2 vU; uniform sampler2D uPic; uniform float uGain; out vec4 o; void main(){ o = vec4(texture(uPic, vU).rgb * uGain, 1); }`;
const SPILL_FRAG = HEAD + `in vec2 vU; uniform sampler2D uNear, uWide; uniform vec2 uGain; out vec4 o; void main(){ vec3 c = texture(uNear, vU).rgb * uGain.x + texture(uWide, vU).rgb * uGain.y; o = vec4(1. - exp(-c), 0); }`;
/* Far streets fade into the haze, and the picture darkens where the words stand. */
const AIR_FRAG = HEAD + `in vec2 vU; uniform vec2 uPx; uniform vec4 uWords; uniform float uDrop, uHush, uAll; out vec4 o;
void main(){ vec2 u = vU + vec2(0, uDrop);
  float far = smoothstep(.62, 1.34, u.y), a = far * .74; vec3 c = vec3(.135, .150, .415) * a; vec2 q = (vec2(u.x, min(u.y, 1.)) - .5) * vec2(1.05, 1.); float v = smoothstep(.42, .86, length(q)) * .42; c *= 1. - v; a = 1. - (1. - a) * (1. - v);
  if (uWords.z > 0.) { vec2 d = max(abs(u - uWords.xy) - uWords.zw, 0.) * vec2(uPx.x / uPx.y, 1.); float w = smoothstep(.26, 0., length(d)) * .80 * uHush; c = mix(c, vec3(.045, .050, .165), w); a = 1. - (1. - a) * (1. - w); }
  o = vec4(c, a) * uAll; }`;

const T = 0.16;                                            // seconds the mark for the best crossing needs to get to the next one

export async function createNight(gl, { net, town }, { busy = frame } = {}) {
  const [land, flow, road, house, wire, spark, seek, open, path, mark, blur, copy, spill, air] = await programs(gl, [[LAND_VERT, LAND_FRAG], [LAND_VERT, FLOW_FRAG], [ROAD_VERT, ROAD_FRAG], [HOUSE_VERT, HOUSE_FRAG, true], [WIRE_VERT, WIRE_FRAG, true], [SPARK_VERT, SPARK_FRAG], [SEEK_VERT, SEEK_FRAG], [OPEN_VERT, OPEN_FRAG], [PATH_VERT, PATH_FRAG], [MARK_VERT, MARK_FRAG], [FULL, BLUR_FRAG], [FULL, COPY_FRAG], [FULL, SPILL_FRAG], [FULL, AIR_FRAG]]);
  const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); if (data) gl.bufferData(target, data, gl.STATIC_DRAW); return b; }, attrib = (i, n, stride, at, div = 0, type = gl.FLOAT) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, false, stride, at); if (div) gl.vertexAttribDivisor(i, div); };
  const array = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const r = f(); gl.bindVertexArray(null); return { v, ...r }; }, bare = gl.createVertexArray();

  /* ---- what never changes goes to the graphics card once, a piece at a time ---- */
  const flat = (() => {                                                                 // ground, then parks, then the river
    const o = [], tri = (a, b, c) => o.push(...a, ...b, ...c), big = [[-16000, -14000], [9000, -14000], [9000, 9000], [-16000, 9000]].map(([r, f]) => [...fromRF(r, f), 0, 0, 0]); tri(big[0], big[1], big[2]); tri(big[0], big[2], big[3]);
    const fan = p => { const m = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); p.forEach((q, i) => { const w = p[(i + 1) % p.length]; tri([...m, 0, 0, 2], [...q, 0, 0, 2], [...w, 0, 0, 2]); }); };
    for (const g of town.green) { const p = []; for (let i = 0; i < g.length; i += 2) p.push([g[i], g[i + 1]]); fan(p); }
    for (const [a, b, w, h, q] of net.parks) fan(Array.from({ length: 56 }, (_, i) => { const t = (i / 56) * Math.PI * 2, k = 1 + 0.07 * Math.sin(3 * t + a), u = Math.cos(t) * k * (w - 14), v = Math.sin(t) * k * (h - 14); return fromRF(a + u * Math.cos(q) - v * Math.sin(q), b + u * Math.sin(q) + v * Math.cos(q)); }));
    const { p, half } = net.river, first = o.length / 5; let s = 0; const rim = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [1, -1].map(w => [q[0] + nx * half[i] * w, q[1] + nz * half[i] * w, w, s, 1]); }); for (let i = 1; i < rim.length; i++) { const [a, b] = rim[i - 1], [c, d] = rim[i]; tri(a, b, d); tri(a, d, c); }
    return array(() => { buffer(new Float32Array(o)); attrib(0, 2, 20, 0); attrib(1, 3, 20, 8); return { n: o.length / 5, first }; });
  })(), bridges = new Float32Array(20); net.bridges.slice(0, 5).forEach((q, i) => bridges.set(q.flatMap(j => [net.xy[j * 2], net.xy[j * 2 + 1]]), i * 4)); await busy();
  const roads = (() => { const by = Array.from({ length: net.m }, (_, i) => i).sort((a, b) => net.kind[a] - net.kind[b]), o = new Float32Array(net.m * 5); by.forEach((e, i) => { const a = net.ends[e * 2], b = net.ends[e * 2 + 1]; o.set([net.xy[a * 2], net.xy[a * 2 + 1], net.xy[b * 2], net.xy[b * 2 + 1], net.kind[e]], i * 5); }); return array(() => { buffer(o); attrib(0, 4, 20, 0, 1); attrib(1, 1, 20, 16, 1); return { n: net.m }; }); })(); await busy();
  const houses = array(() => { buffer(town.house); attrib(0, 4, 12, 0, 0, gl.SHORT); attrib(1, 2, 12, 8, 0, gl.SHORT); return {}; }); await busy(); gl.bindVertexArray(houses.v); buffer(town.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); houses.n = town.idx.length; await busy();
  const lines = array(() => { buffer(town.wire); attrib(0, 3, 28, 0, 1); attrib(1, 3, 28, 12, 1); attrib(2, 1, 28, 24, 1); return { n: town.wire.length / 7 }; });
  const glows = array(() => { buffer(town.glow); attrib(0, 4, 24, 0); attrib(1, 2, 24, 16); return { n: town.glow.length / 6 }; }), cars = array(() => { buffer(town.cars); attrib(0, 4, 32, 0); attrib(1, 4, 32, 16); return { n: town.cars.length / 8 }; }); await busy();
  const found = array(() => { const b = buffer(null); attrib(0, 4, 32, 0, 1); attrib(1, 4, 32, 16, 1); return { b, n: 0 }; }), [way, past] = [0, 1].map(() => array(() => { const b = buffer(null); attrib(0, 4, 24, 0, 1); attrib(1, 2, 24, 16, 1); return { b, n: 0, long: 0 }; })), hint = array(() => { const b = buffer(null); gl.bufferData(gl.ARRAY_BUFFER, 24, gl.DYNAMIC_DRAW); attrib(0, 4, 24, 0, 1); attrib(1, 2, 24, 16, 1); return { b, n: 1 }; });

  /* ---- pictures in between: the light alone at a quarter and at a sixteenth of the size, and the city without what moves ---- */
  const image = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, f: gl.createFramebuffer(), w: 0, h: 0 }; }, near = [image(), image()], wide = [image(), image()], base = image(); let kept = '';
  const size = (p, w, h) => { if (p.w === w && p.h === h) return; p.w = w; p.h = h; gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, p.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const bind = (unit, p) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, p.t); }, into = p => { gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.viewport(0, 0, p.w, p.h); }, all = () => { gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const shine = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); }, lay = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); };
  const moon = (() => { const r = [Math.sin(VIEW), Math.cos(VIEW)], f = [Math.cos(VIEW), -Math.sin(VIEW)], v = [-r[0] * 0.78 - f[0] * 0.3, 0.6, -r[1] * 0.78 - f[1] * 0.3], l = Math.hypot(...v); return v.map(q => q / l); })();

  function one({ W, H }, kind, x, y, sx, sy, tint, alpha, turn = 0, width = 0.1) { gl.uniform1f(mark.u.uKind, kind); gl.uniform2f(mark.u.uAt, x, H - y); gl.uniform2f(mark.u.uSize, sx, sy); gl.uniform4f(mark.u.uTint, ...tint, alpha); gl.uniform1f(mark.u.uTurn, turn); gl.uniform1f(mark.u.uWidth, width); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  const calm = (p, s) => { gl.uniform4fv(p.u.uWords, s.words); gl.uniform1f(p.u.uDrop, s.drop); };
  /** Streets that are lit and crossings that are open. */
  function streets(s, px, dpr, fat) { const q = s.hunt; if (!found.n || q.sec <= 0 || q.part <= 0) return; gl.useProgram(seek.p); calm(seek, s); gl.uniformMatrix4fv(seek.u.uView, false, s.view); gl.uniform2fv(seek.u.uPx, px); gl.uniform1f(seek.u.uDpr, dpr); gl.uniform1f(seek.u.uSec, q.sec); gl.uniform1f(seek.u.uLong, q.long); gl.uniform1f(seek.u.uWide, fat); gl.uniform1f(seek.u.uCool, q.cool); gl.uniform1f(seek.u.uPart, q.part); gl.bindVertexArray(found.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, found.n);
    if (q.sec < q.long + 0.1) { gl.useProgram(open.p); calm(open, s); gl.uniformMatrix4fv(open.u.uView, false, s.view); gl.uniform2fv(open.u.uPx, px); gl.uniform1f(open.u.uDpr, dpr); gl.uniform1f(open.u.uSec, q.sec); gl.uniform1f(open.u.uLong, q.long); gl.uniform1f(open.u.uTime, s.time); gl.uniform1f(open.u.uPart, q.part); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, found.n); } }
  /** The way that was found, and the road our car has come on before: `from` where it begins to show, `car` where our car is on it. */
  function trail(s, px, dpr, fat) { const q = s.hunt; if (s.lead?.gold > 0) gild(past, s, px, dpr, fat, 0, s.lead.car, s.lead.gold); if (q.traced > 0 && q.gold > 0) gild(way, s, px, dpr, fat, q.traced >= 1 ? 0 : way.long * (1 - q.traced), q.car, q.gold); }
  function gild(way, s, px, dpr, fat, from, car, gold) { if (!way.n) return; gl.useProgram(path.p); calm(path, s); gl.uniformMatrix4fv(path.u.uView, false, s.view); gl.uniform2fv(path.u.uPx, px); gl.uniform1f(path.u.uWide, (3.1 + fat) * dpr); gl.uniform1f(path.u.uDpr, dpr); gl.uniform1f(path.u.uFrom, from); gl.uniform1f(path.u.uCar, car); gl.uniform1f(path.u.uAlpha, gold); gl.uniform1f(path.u.uDash, 0); gl.uniform1f(path.u.uTime, s.time); gl.uniform3f(path.u.uTint, 1, 0.80, 0.32); gl.bindVertexArray(way.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, way.n); }

  const EVERYWHERE = 1e9, use = (p, s) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uView, false, s.view); gl.uniform1f(p.u.uLit, s.lit ?? EVERYWHERE); gl.uniform1f(p.u.uHub, s.hub ?? 1); };
  function flats(s) {
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); use(land, s); gl.uniform1f(land.u.uPxm, s.pxm); gl.bindVertexArray(flat.v); gl.drawArrays(gl.TRIANGLES, 0, flat.n);
    use(road, s); gl.uniform1f(road.u.uPxm, s.pxm); gl.bindVertexArray(roads.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, roads.n);
  }
  /** The river alone. `gain`: how bright its light is; 0 marks the places where it can be seen. `kept`: the city is laid on again, and what stands in front of the river has to be looked up. */
  function water(s, gain, kept) { use(flow, s); gl.uniform1f(flow.u.uPxm, s.pxm); gl.uniform1f(flow.u.uTime, s.time); gl.uniform1f(flow.u.uGain, gain); gl.uniform1f(flow.u.uKept, kept ? 1 : 0); gl.uniform2f(flow.u.uPx, s.W, s.H); gl.uniform4fv(flow.u.uBridge, bridges); gl.uniform1i(flow.u.uSeen, 10); bind(10, base); gl.bindVertexArray(flat.v); gl.drawArrays(gl.TRIANGLES, flat.first, flat.n - flat.first); }
  function blocks(s, reach) { use(house, s); gl.uniform1f(house.u.uPxm, s.pxm); gl.uniform1f(house.u.uReach, reach); gl.uniform3fv(house.u.uMoon, moon); gl.uniform3fv(house.u.uPaper, s.paper ?? moon); gl.uniform3fv(house.u.uInk, s.ink ?? moon); gl.bindVertexArray(houses.v); gl.drawElements(gl.TRIANGLES, houses.n, gl.UNSIGNED_INT, 0); }
  function haze(s) { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); lay(); gl.useProgram(air.p); gl.uniform2f(air.u.uPx, s.W, s.H); gl.uniform4fv(air.u.uWords, s.words); gl.uniform1f(air.u.uDrop, s.drop); gl.uniform1f(air.u.uHush, s.hush ?? 1); gl.uniform1f(air.u.uAll, s.air ?? 1); all(); }
  /** Star and ring, on a picture `k` times as large as the whole. */
  const beacon = s => { const { dpr, hunt: q } = s, star = q.star > 0 || q.burst > 0 ? s.place(q.goal[0], 0, q.goal[1]) : null, pulse = 1 + 0.10 * Math.sin(s.time * 2.6), big = dpr * s.big, up = 20 * big * q.star, stops = (q.stops ?? []).filter(o => o.k > 0).map((o, i) => [s.place(o.at[0], 0, o.at[1]), o.k * (1 + 0.12 * Math.sin(s.time * 2.2 + i * 1.3))]), glint = q.glint ? s.place(q.glint.at[0], 0, q.glint.at[1]) : null; return { star, big, marks: (k, z, glow) => { for (const [p, n] of stops) { one(z, 0, p.x * k, p.y * k, 9.5 * big * k * n, 12 * big * k * n, [1, 0.86, 0.50], 1); if (glow) one(z, 2, p.x * k, p.y * k, 20 * big * k, 20 * big * k, [1, 0.74, 0.34], 0.55 * n); } if (glint && glow) one(z, 2, glint.x * k, glint.y * k, 34 * big * k, 30 * big * k, [1, 0.88, 0.60], 1.1 * q.glint.k); else if (glint) one(z, 0, glint.x * k, glint.y * k, 6 * big * k, 6 * big * k, [1, 0.98, 0.90], q.glint.k); if (q.star > 0) { one(z, 0, star.x * k, (star.y - up * pulse) * k, 23 * big * k * q.star * pulse, 29 * big * k * q.star * pulse, [1, 0.84, 0.42], 1); if (glow) one(z, 2, star.x * k, (star.y - up) * k, 46 * big * k, 46 * big * k, [1, 0.72, 0.3], 0.9 * q.star); } if (q.burst > 0 && q.burst < 1) { const r = (14 + 130 * (1 - (1 - q.burst) ** 2.4)) * big * k; one(z, 1, star.x * k, star.y * k, r, r * 0.84, [1, 0.86, 0.5], (1 - q.burst) * 1.2, 0, 0.10 + 0.10 * q.burst); } } }; };
  /** The light alone, small, and spread out: this has to be there before the large picture is begun. */
  function spread(s) {
    const { W, H, dpr } = s, w = Math.ceil(W / 4), h = Math.ceil(H / 4), { marks } = beacon(s); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    for (const p of near) size(p, w, h); for (const p of wide) size(p, Math.ceil(w / 4), Math.ceil(h / 4)); into(near[0]); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const px = [w, h], f = dpr / 4, small = { W: w, H: h }; shine(); streets(s, px, f, 1.4); trail(s, px, f, 2.2); shine(); gl.useProgram(mark.p); gl.uniform2fv(mark.u.uPx, px); gl.bindVertexArray(bare); marks(0.25, small, true); if (s.car) one(small, 2, s.car.x / 4, s.car.y / 4, 74 * f * s.big, 60 * f * s.big, [1, 0.74, 0.34], 0.55 * s.car.glow);
    gl.disable(gl.BLEND); gl.useProgram(blur.p); gl.uniform1i(blur.u.uPic, 10); const soften = ([a, b], k) => { for (let i = 0; i < k; i++) { into(b); bind(10, a); gl.uniform2f(blur.u.uStep, (1 + i) / a.w, 0); all(); into(a); bind(10, b); gl.uniform2f(blur.u.uStep, 0, (1 + i) / a.h); all(); } }; soften(near, 1); into(wide[0]); gl.useProgram(copy.p); gl.uniform1i(copy.u.uPic, 10); gl.uniform1f(copy.u.uGain, 1); bind(10, near[0]); all(); gl.useProgram(blur.p); soften(wide, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindVertexArray(null); gl.clearColor(0, 0, 0, 0);
  }
  function lights(s, kept = false) {
    const { W, H, dpr, pxm, hunt: q } = s, { star, big, marks } = beacon(s);
    // the river
    shine(); if (!kept) gl.enable(gl.DEPTH_TEST); water(s, 1, kept); gl.disable(gl.DEPTH_TEST);
    // small lights
    use(spark, s); gl.uniform1f(spark.u.uPxm, pxm); gl.uniform1f(spark.u.uDpr, dpr); gl.uniform1f(spark.u.uTime, s.time); for (const [m, v, n] of [[0, glows, 0.8], [1, cars, 0.75]]) { gl.uniform1f(spark.u.uMode, m); gl.uniform1f(spark.u.uShow, n); gl.bindVertexArray(v.v); gl.drawArrays(gl.POINTS, 0, v.n); }
    // the light that spreads
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE); gl.useProgram(spill.p); gl.uniform1i(spill.u.uNear, 13); gl.uniform1i(spill.u.uWide, 14); bind(13, near[0]); bind(14, wide[0]); gl.uniform2f(spill.u.uGain, 0.95, 1.5); all();
    // and sharp on top
    const all_ = [W, H], full = { W, H }; shine(); streets(s, all_, dpr, 0);
    if (q.tip && q.seen > 0) { const a = q.tip, b = q.goal; gl.bindVertexArray(hint.v); gl.bindBuffer(gl.ARRAY_BUFFER, hint.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([a[0], a[1], b[0], b[1], 0, 1])); lay(); gl.useProgram(path.p); calm(path, s); gl.uniformMatrix4fv(path.u.uView, false, s.view); gl.uniform2fv(path.u.uPx, all_); gl.uniform1f(path.u.uWide, 1.5 * dpr); gl.uniform1f(path.u.uDpr, dpr); gl.uniform1f(path.u.uFrom, 0); gl.uniform1f(path.u.uCar, -99); gl.uniform1f(path.u.uAlpha, 0.55 * q.seen); gl.uniform1f(path.u.uDash, 11); gl.uniform1f(path.u.uTime, s.time); gl.uniform3f(path.u.uTint, 1, 0.92, 0.72); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
    lay(); trail(s, all_, dpr, 0); gl.useProgram(mark.p); gl.uniform2fv(mark.u.uPx, all_); gl.bindVertexArray(bare); shine(); if (q.star > 0) one(full, 3, star.x, star.y - 104 * big, 16 * big, 104 * big, [1, 0.80, 0.45], 0.6 * q.star); lay(); if (q.tip && q.seen > 0) { const p = s.place(q.tip[0], 0, q.tip[1]), r = 8.5 * dpr * (1 + 0.14 * Math.sin(s.time * 13)); one(full, 0, p.x, p.y, r, r, [1, 0.9, 0.62], q.seen); } marks(1, full, false);
    if (s.car) { shine(); one(full, 2, s.car.x, s.car.y, 58 * big, 46 * big, [1, 0.72, 0.36], 0.30 * s.car.glow); one(full, 4, s.car.x + Math.cos(s.car.turn) * 74 * big, s.car.y - Math.sin(s.car.turn) * 74 * big, 60 * big, 34 * big, [1, 0.88, 0.62], 0.42 * s.car.glow, s.car.turn); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindVertexArray(null); gl.clearColor(0, 0, 0, 0);
  }

  /** Puts a line through these places on the card, with the metres along it. */
  const string = (to, p) => { const l = []; let s = 0; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); l.push(...a, ...b, s, s + d); s += d; } gl.bindBuffer(gl.ARRAY_BUFFER, to.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.STATIC_DRAW); to.n = l.length / 6; to.long = s; };
  const api = {
    get light() { return wide[0].t; }, moon,
    /** The road on which our car comes out of the junction, and how long it is. */
    road(p) { string(past, p); }, get lead() { return past.long; },
    /** Put a search on: `q` from search.js. Streets go to the card in the order in which they are found. */
    load(q) {
      const K = q.order.length, { ends, xy, kind } = net, o = []; for (let e = 0; e < net.m; e++) { let a = ends[e * 2], b = ends[e * 2 + 1], i = q.at[a], j = q.at[b]; if (i < 0 && j < 0) continue; if (i < 0 || (j >= 0 && j < i)) { [a, b] = [b, a]; [i, j] = [j, i]; } o.push(xy[a * 2], xy[a * 2 + 1], xy[b * 2], xy[b * 2 + 1], i / K, j < 0 ? 2 : j / K, kind[e], (e * 0.618) % 1); }
      gl.bindBuffer(gl.ARRAY_BUFFER, found.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.STATIC_DRAW); found.n = o.length / 8;
      string(way, q.path.map(i => [xy[i * 2], xy[i * 2 + 1]]));
      const goal = q.path.at(-1), gx = xy[goal * 2], gz = xy[goal * 2 + 1]; q.best = []; let least = 1e18; q.order.forEach((u, i) => { const d = Math.hypot(xy[u * 2] - gx, xy[u * 2 + 1] - gz); if (d < least - 30) { least = d; q.best.push([(i / K) ** SPREAD, xy[u * 2], xy[u * 2 + 1]]); } }); q.goal = [gx, gz];
    },
    /** The crossing that has come closest to the star, `sec` seconds into a search of `long`. */
    tip(q, sec, long) { const b = q.best; let i = 0; while (i < b.length - 1 && b[i + 1][0] * long <= sec) i++; const a = b[Math.max(0, i - 1)], k = Math.min(1, Math.max(0, (sec - b[i][0] * long) / T)), e = k * k * (3 - 2 * k); return [a[1] + (b[i][1] - a[1]) * e, a[2] + (b[i][2] - a[2]) * e]; },

    /* The three parts of a picture in which the junction still stands, in the order in which they are drawn around its model. `s` is what `draw` takes and besides: `reach` how far away from the junction houses stand, `lit` how far night has come, `hub` how far the model has made way for the town, `air` how much haze there is, paper, ink, `inks` the dark one and the pale one, `turned` how many lines have changed from one to the other, `alpha` and `thin` of the lines on paper. */
    /** What lies flat, as far as night has come. */
    ground(s) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); flats(s); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); },
    /** The houses, by night or on paper, and the lines of those on paper. */
    town(s) {
      gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); blocks(s, s.reach); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use(wire, s); gl.uniform2f(wire.u.uPx, s.W, s.H); gl.uniform1f(wire.u.uReach, s.reach); gl.uniform1f(wire.u.uWide, 1.1 * s.dpr * s.thin); gl.uniform1f(wire.u.uAlpha, s.alpha); gl.uniform3fv(wire.u.uInks, s.inks); gl.uniform1f(wire.u.uDark, s.turned); gl.bindVertexArray(lines.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines.n); gl.depthMask(true); gl.disable(gl.BLEND);
    },
    /** The small pictures that `glow` and `draw` need. */
    ahead: spread,
    /** Haze and lights over all of it. */
    glow(s) { haze(s); lights(s); },

    /** The whole night picture without our car and the clouds. `s`: view, W, H, dpr, `pxm` device pixels a metre, `rest` the camera stands still, `drop` by how many heights the picture has slid down, time, words, `big` how large star and car are drawn, `hunt` { sec, long, cool, part, traced, car, gold, tip, star, burst, … }, `place` (x, y, z) → pixels. `onto` is the framebuffer it is drawn on. */
    draw(s) {
      const { W, H } = s, key = `${W} ${H} ${Array.from(s.view, v => v.toPrecision(7)).join()} ${s.words}`, again = s.rest && key === kept;
      gl.viewport(0, 0, W, H); if (again) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bind(10, base); gl.useProgram(copy.p); gl.uniform1i(copy.u.uPic, 10); gl.uniform1f(copy.u.uGain, 1); all(); }
      else {
        gl.disable(gl.BLEND); flats(s); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); blocks(s, -1); haze(s);
        if (s.rest) { const clear = () => { gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }; clear(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); water(s, 0, false); gl.depthMask(true); gl.colorMask(true, true, true, true);
          size(base, W, H); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.onto); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, base.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, s.onto); clear(); gl.colorMask(true, true, true, true); kept = key; }
      }
      lights(s, again);
    },
    forget() { kept = ''; },
  };
  return api;
}
