// The same crossing in ink, in colour, and as a wireframe.
// Sky light is measured once per vertex with 128 shadow maps and kept as a small light field, so it follows the time of day.
import { mul, look, ortho, unit } from './kit.js';
import { programs, upload, feed, MODEL } from '../gl.js';
import { HALF, DEEP } from './town.js';
import { PASSENGER } from './dolls.js';
import { PRINT, CARD, STREET, alignSun, COMETS } from './opening.js';
import { createPainter } from './paint.js';
import { PAPER, createStage } from './paper.js';
import { BONES } from './leap.js';

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform float uGone; float bayer(ivec2 p){ int m = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; } return (float(m) + .5) / 64.; }      // the model makes way for the city pixel by pixel: what stands under it takes the others
`;
const MOVE = `uniform float uTime, uWind; uniform vec4 uNod;
/* Hair and cloth give way to the wind by the amount kept with each point; the head can turn on its neck. */
vec3 blow(vec3 p, float w){ float k = float(int(w + .5) >> 4) / 7.; if (uNod.y != 0.) { vec2 q = p.xz - uNod.zw; p.xz = vec2(q.x * uNod.x + q.y * uNod.y, -q.x * uNod.y + q.y * uNod.x) + uNod.zw; } if (k == 0.) return p; float t = uTime; return p + k * vec3(-uWind * (.10 + .03 * sin(t * 6.3 + p.y * 8.)), uWind * .035 * sin(t * 7.7 + p.x * 9. + p.z * 5.), .010 * sin(t * 1.7 + p.y * 4.) + uWind * .02 * sin(t * 5.1 + p.y * 7.)); }
vec3 nod(vec3 n){ return uNod.y == 0. ? n : vec3(n.x * uNod.x + n.z * uNod.y, n.y, -n.x * uNod.y + n.z * uNod.x); }
vec3 turnBy(vec3 v, vec4 s){ if (s.w != 0.) { float r = roundEven(s.w * .125), p = s.w - r * 8., c = cos(p), n = sin(p); if (r != 0.) { float e = cos(r * .0025), f = sin(r * .0025); v = vec3(v.x, v.y * e - v.z * f, v.y * f + v.z * e); } v = vec3(v.x * c - v.y * n, v.x * n + v.y * c, v.z); } return vec3(v.x * s.x + v.z * s.y, v.y, -v.x * s.y + v.z * s.x); }`;

/* Bones (leap.js): each point is held by up to four of them, in two baked poses, and lies somewhere between the two. `rig` moves it and its normal, `tall` is how high it was before. uRig: 0 no bones, 1 one pose, 2 both. */
const RIG = `layout(location = 10) in vec3 aTo; layout(location = 11) in vec4 aToDir; layout(location = 12) in vec4 aBones; layout(location = 13) in vec4 aHold; layout(location = 14) in vec4 aOpen;
uniform int uRig; uniform vec4 uBone[${6 * BONES}]; uniform float uShare[9]; uniform vec2 uOpen;
float rig(inout vec3 p, inout vec3 n){ float tall = p.y; if (uRig == 0) return tall; vec4 a0 = vec4(0), a1 = a0, a2 = a0, b0 = a0, b1 = a0, b2 = a0;
  for (int i = 0; i < 4; i++) { float w = aHold[i]; if (w > 0.) { int b = int(aBones[i] + .5) * 6; a0 += w * uBone[b]; a1 += w * uBone[b + 1]; a2 += w * uBone[b + 2]; if (uRig == 2) { b0 += w * uBone[b + 3]; b1 += w * uBone[b + 4]; b2 += w * uBone[b + 5]; } } }
  vec4 q = vec4(p, 1); p = vec3(dot(a0, q), dot(a1, q), dot(a2, q)); n = vec3(dot(a0.xyz, n), dot(a1.xyz, n), dot(a2.xyz, n)); if (uRig == 1) return tall;
  int part = int(aToDir.w + .5); float k = uShare[part]; vec4 t = vec4(aTo + aOpen.xyz * .00025 * (part == 7 ? uOpen.x : part == 8 ? uOpen.y : 0.), 1); vec3 m = aToDir.xyz / 127.;
  p = mix(p, vec3(dot(b0, t), dot(b1, t), dot(b2, t)), k); n = mix(n, vec3(dot(b0.xyz, m), dot(b1.xyz, m), dot(b2.xyz, m)), k); return mix(tall, aTo.y, k); }`;

const SOLID_VERT = HEAD + `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 2) in vec4 aCol;
layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; layout(location = 5) in vec4 iTint;
layout(location = 9) in vec2 aAtlas;
invariant gl_Position; uniform mat4 uView; uniform sampler2D uBake; uniform bool uBaked; uniform vec3 uS0, uS1, uS2, uSide, uBounce, uLamp; uniform vec3 uLamps[16];
out vec3 vP, vN, vC, vSky; out vec2 vAtlas; out float vSeed; flat out int vMat; flat out vec4 vSpin;
${MOVE}
${RIG}
void main(){
  vec3 own = aPos, way = aDir.xyz / 127.; float tall = rig(own, way); vec3 P = turnBy(blow(own, aDir.w) * iPlace.w, iSpin) + iPlace.xyz, N = turnBy(nod(way), iSpin); vMat = int(aDir.w + .5) & 15; vAtlas = aAtlas; vSeed = aCol.a; vSpin = iSpin; vP = P; vN = N;
  vC = vMat == 2 ? iTint.rgb : pow(aCol.rgb, vec3(2.2)); if (vMat == 3) vC *= iTint.rgb;
  vec4 sh; float open;
  if (uBaked) { sh = texelFetch(uBake, ivec2(gl_VertexID & 511, gl_VertexID >> 9), 0); open = sh.x; }
  else if (vMat == 3) { float h = mix(.42, 1., vSeed) * (.72 + .28 * N.y); sh = vec4(h, N.x * .3 * h, .55 * h, N.z * .3 * h); open = h; }
  else { float h = (.5 + .5 * N.y) * mix(.5, 1., smoothstep(0., .9, tall)); if (vMat > 12) h = mix(h, .78, .45) * mix(.45, 1., aCol.a); sh = vec4(h, N.x * .3 * h, .33 * (h + N.y * h), N.z * .3 * h); open = mix(.4, 1., smoothstep(0., .8, tall)); }
  vSky = uS0 * sh.x + uS1 * sh.z + uS2 * max(sh.y * uSide.x + sh.w * uSide.z, 0.) + uBounce * (1. - N.y) * .5 * mix(.35, 1., open);
  if (uLamp.r > .002) { vec3 l = vec3(0); for (int i = 0; i < 16; i++) { vec3 d = uLamps[i] - P; float r = dot(d, d); d /= sqrt(r); l += (max(dot(N, d), 0.) * .85 + .15) * smoothstep(.0, .55, d.y) / (r + 7.); } vSky += uLamp * l * 34. * mix(.55, 1., open); }
  gl_Position = uView * vec4(P, 1);
}`;
const SOLID_FRAG = HEAD + `
in vec3 vP, vN, vC, vSky; in vec2 vAtlas; in float vSeed; flat in int vMat; flat in vec4 vSpin;
uniform sampler2DShadow uShade; uniform sampler2D uPoster; ${PASSENGER} ${PRINT} uniform mat4 uSunView; uniform vec3 uSunDir, uSun, uS0, uS1, uS2, uEye, uGold, uPaper, uInk; uniform vec4 uScan, uFrame; uniform float uNight, uLit, uExpose, uTime, uHot; uniform bool uClip, uPlain, uTwo; uniform sampler2DShadow uStill; uniform float uKeep; uniform int uSignal[12];
out vec4 color;

${NOISE}
const vec2 TAPS[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480), vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shade(vec3 P, vec3 N){ vec4 q = uSunView * vec4(P + N * .07 + uSunDir * .05, 1); vec3 p = q.xyz * .5 + .5; float s = 0.; for (int i = 0; i < 12; i++) s += texture(uShade, vec3(p.xy + TAPS[i] * .00105, p.z - .0004)); if (!uTwo) return s / 12.; float t = 0.; for (int i = 0; i < 12; i++) t += texture(uStill, vec3(p.xy + TAPS[i] * .0007, p.z - .0004)); return min(s, t) / 12.; }
vec3 air(vec3 d){ return uS0 * 1.05 + uS1 * (d.y * 1.5 - .35) + (uS2 * 1.2 + uSun * .10) * pow(max(dot(d, uSunDir), 0.), 6.); }
void main(){
  if (uClip && max(abs(vP.x), abs(vP.z)) > ${HALF.toFixed(1)}) discard; if (uGone > 0. && bayer(ivec2(gl_FragCoord.xy)) < uGone) discard;
  float s = dot(vP, uScan.xyz) - uScan.w; vec3 N = normalize(vN), V = normalize(uEye - vP);
  if (s < 0.) {                                                  // already scanned: blank paper with a hint of form
    vec3 c = mix(uPaper, uInk, .018 + .045 * (1. - abs(N.y)) * (.6 + .4 * N.x)); c = mix(c, uGold, (.55 * exp(s * 1.6) + .12 * exp(s * .22)) * uHot); if (s > -.12) c = mix(c, uGold, .9 * uHot);
    color = vec4(c, 1); return; }
  if (vMat == 3 && !gl_FrontFacing) N = N;
  if (uClip && !gl_FrontFacing && !(vMat > 12 && vAtlas.x > 0.)) { color = vec4(mix(uPaper, vec3(.24, .25, .47), .85), 1); return; }
  vec3 base = vC, L = uSunDir; float d = max(dot(N, L), 0.), k = 1.; if (vMat == 3) d = pow(clamp(dot(N, L) * .5 + .5, 0., 1.), 1.6) * .95;
  if (vMat == 9) { float n = noise(vP.xz * .23) * .4 + noise(vP.xz * 1.9) * .3 + noise(vP.xz * 13.) * .3; base *= .82 + .36 * n; }
  if (vMat == 10) base = mix(base, vec3(.15, .16, .27), .34 * smoothstep(.45, .8, noise(vP.xz * 3.1) * .6 + noise(vP.xz * 15.) * .4));
  float lit = uPlain ? 1. : d > 0. ? shade(vP, N) : 0.; if (vMat == 3) base = mix(base * vec3(.62, .86, .80), base * vec3(1.16, 1.06, .74), smoothstep(.12, .75, d * lit));      // leaves: cool inside, gold where the sun gets
  vec3 light = vSky + uSun * d * lit, c = base * light, R = reflect(-V, N), H = normalize(L + V); float f = pow(1. - max(dot(N, V), 0.), 4.);
  if (vMat == 1 || vMat == 11) {
    float room = hash(vec2(floor(vSeed * 255. + .5) * .37, 3.1)), shop = step(.81, vSeed), on = shop > .5 ? smoothstep(.02, .10, uLit) : step(room, uLit);
    c = base * light * (vMat == 1 ? .34 : .16) + air(R) * (.17 + .83 * f) * (R.y > 0. ? 1. : .5) + uSun * lit * pow(max(dot(N, H), 0.), 220.) * 5.;
    if (vMat == 1) c += (shop > .5 ? vec3(1., .70, .36) : mix(vec3(1., .55, .22), vec3(1., .78, .46), hash(vec2(room, 7.)))) * on * uNight * (shop > .5 ? .85 : .62); }
  if (vMat == 9 || vMat == 10) c += uSun * lit * (pow(max(dot(R, L), 0.), 4.) * .16 + pow(max(dot(R, L), 0.), 22.) * .22) * (.55 + .9 * noise(vP.xz * .9));      // low light glances off the road
  if (vMat == 2) c = c * .92 + air(R) * (.035 + .5 * f) + uSun * lit * (pow(max(dot(N, H), 0.), 90.) * 1.1);
  if (vMat == 4) c = mix(c, vec3(1., .80, .48) * 2.6, uNight);
  if (vMat == 5) { int id = int(vSeed * 255. + .5); c = id > 250 || uSignal[min(id >> 2, 11)] == (id & 3) ? base * 3.2 + .10 : base * light * .16; }
  if (vMat == 6) c = mix(c, vec3(1., .94, .80) * 3., uNight * .95 + .05);
  if (vMat == 7) c = base * light * .5 + base * (vSpin.z * 1.9 + uNight * .7);
  if (vMat == 8) { vec2 u = vec2(vC.r, vC.g); u = pow(u, vec2(1. / 2.2)); vec4 t = texture(uPoster, (uFrame.xy + vec2(mix(-.12, 1.12, u.x), mix(-.02, 1.0, u.y)) * uFrame.zw)); if (u.x < .108 || u.x > .892) t = vec4(0); vec3 bg = mix(vec3(.52, .50, .93), vec3(.20, .19, .62), u.y); vec3 px = pow(t.rgb / max(t.a, .01), vec3(2.2)); c = mix(bg, px, t.a) * (.55 + .5 * uNight + .5 * dot(light, vec3(.33)) * (1. - uNight)); }
  if (vMat == 12) c = c * mix(1., .55, uNight) + base * uNight * (vSeed > 0. ? 1.5 : .42);
  if (vMat > 12) {                                              // the figure and her car: two tones with a clean edge, like a drawn cel
    base = passenger(base, vAtlas);
    float n = dot(N, L), step_ = vMat == 13 ? smoothstep(-.30, .10, n) : smoothstep(-.02, .05, n), sun = step_ * mix(.18, 1., smoothstep(.30, .62, lit)) * smoothstep(.10, .42, vSeed); if (vMat == 13) {
      sun = vAtlas.x > 0. ? .59 + .21 * smoothstep(-.5, .75, n) * lit : .34 + .59 * smoothstep(-.35, .48, n) * lit;
    }      // a face is never left in the dark
    c = base * (vSky * 1.12 + uSun * sun * .62);
    float rim = smoothstep(.66, .74, 1. - max(dot(N, V), 0.)) * smoothstep(-.1, .25, n) * lit; c += (base * .6 + .10) * uSun * rim * (vMat == 13 ? .07 : .55);
    if (vMat == 15) { float g = dot(N, H); c = mix(c, air(R), .07 + .38 * f) + uSun * lit * (smoothstep(.962, .974, g) * .85 + smoothstep(.86, .90, g) * .10); } }
  c += base * uGold * uGold * (exp(-s * .8) * 1.5 + exp(-s * .16) * .16) * uHot;      // the plane throws its own light
  c = 1. - exp(-c * uExpose); c = pow(c, vec3(1. / 2.2)); c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.20); c = mix(c, c * c * (3. - 2. * c), .22);
  // Preserve the original emissive colours under the brim while the street light changes.
  if (vMat > 12 && vAtlas.x > 0.) {
    float albedo = vMat == 13 ? .78 : .54;
    c = mix(c, pow(base, vec3(1. / 2.2)), albedo * mix(1., .35, uNight));
  }
  if (s < .12) c = mix(c, uGold, .95 * uHot);
  if (uPrint.x + uPrint.y > 0.) c = printColor(c, base, N, V, vMat, vAtlas);
  color = vec4(c, uKeep);
}`;
const DEPTH_VERT = HEAD + `layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; invariant gl_Position; uniform mat4 uView; ${MOVE}
${RIG}
void main(){ vec3 own = aPos, way = aDir.xyz / 127.; rig(own, way); vec3 P = turnBy(blow(own, aDir.w) * iPlace.w, iSpin) + iPlace.xyz; gl_Position = uView * vec4(P, 1); }`;
/* An ink line around every part of the figure: its back faces, pushed outwards by a constant width on the screen. */
const HULL_VERT = HEAD + `layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 2) in vec4 aCol; layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; layout(location = 9) in vec2 aAtlas; uniform mat4 uView; uniform vec2 uPx; uniform float uThick; out vec3 vC, vP; ${MOVE}
${RIG}
void main(){ vec3 own = aPos, way = aDir.xyz / 127.; rig(own, way); vec3 P = turnBy(blow(own, aDir.w) * iPlace.w, iSpin) + iPlace.xyz, N = turnBy(nod(way), iSpin); vP = P; vC = aCol.rgb; vec4 c = uView * vec4(P, 1); vec2 d = (uView * vec4(N, 0)).xy * uPx; float l = length(d); int m = int(aDir.w + .5) & 15; if (m == 11 || l < 1e-5) { gl_Position = c; return; } // Fine strands and eyelashes need a lighter line than the car.
  // The upper-right tile holds silver hair. Keep the gaps between locks open on small screens.
  bool hair = m == 14 && aAtlas.x > .5 && aAtlas.y < .5;
  float weight = m == 13 ? (aAtlas.x > 0. ? .15 : (aCol.r < .75 ? 0. : .39)) : (aAtlas.x > 0. ? .48 : 1.);
  if (hair) weight = .25;
  c.xy += d / l * weight * uThick / uPx * 2. * c.w; gl_Position = c; }`;
const HULL_FRAG = HEAD + `in vec3 vC, vP; uniform vec4 uScan; uniform vec3 uLine; out vec4 color; void main(){ if (dot(vP, uScan.xyz) < uScan.w) discard; color = vec4(mix(vC * vC * .30, uLine, .72), 1); }`;
const DEPTH_FRAG = HEAD + `void main(){}`;
/* The windscreen: a breath of sky and two slanting streaks. */
const GLASS_VERT = HEAD + `layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; uniform mat4 uView; out vec3 vP, vO; ${MOVE} void main(){ vec3 P = turnBy(blow(aPos, aDir.w) * iPlace.w, iSpin) + iPlace.xyz; vP = P; vO = aPos; gl_Position = uView * vec4(P, 1); }`;
const GLASS_FRAG = HEAD + `in vec3 vP, vO; uniform vec4 uScan; uniform vec3 uTint; out vec4 color; void main(){ if (dot(vP, uScan.xyz) < uScan.w) discard; float d = vO.z * .62 + vO.y, w = fwidth(d), a = .13; a += .30 * smoothstep(.115 + w, .115, abs(d - 1.16)) + .30 * smoothstep(.024 + w, .024, abs(d - 1.36)) + .16 * smoothstep(.05 + w, .05, abs(d - .72)); color = vec4(uTint, 1) * a; }`;

/* One texel per vertex: add up how much of each sky direction it can see. */
const FULL = HEAD + `void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const BAKE_FRAG = HEAD + `uniform sampler2D uPos, uDir; uniform sampler2DShadow uShade; uniform mat4 uSunView; uniform vec3 uFrom; uniform float uPart, uFloor; out vec4 o;
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); vec3 n = vec3(0, 1, 0), P; if (uFloor > 0.) { P = vec3(gl_FragCoord.x * uFloor - ${HALF.toFixed(1)}, .19, gl_FragCoord.y * uFloor - ${HALF.toFixed(1)}); } else { n = texelFetch(uDir, t, 0).xyz; P = texelFetch(uPos, t, 0).xyz; } float c = dot(n, uFrom); if (c <= 0.) discard; vec4 q = uSunView * vec4(P + n * .07 + uFrom * .08, 1); vec3 p = q.xyz * .5 + .5; o = vec4(1, uFrom) * c * uPart * texture(uShade, vec3(p.xy, p.z - .0008)); }`;

/* Edges, cut at the plane, a constant number of pixels wide. */
const LINE_VERT = HEAD + `
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in float w;
uniform mat4 uView; uniform vec2 uPx; uniform vec4 uPlace, uSpin, uScan; uniform float uWide, uLift; out float vS, vD, vW; out vec3 vP;
${MOVE}
void main(){
  vec3 A = turnBy(blow(a, 0.) * uPlace.w, uSpin) + uPlace.xyz, B = turnBy(blow(b, 0.) * uPlace.w, uSpin) + uPlace.xyz; float p = dot(A, uScan.xyz) - uScan.w, q = dot(B, uScan.xyz) - uScan.w;
  if (p > 0. && q > 0.) { gl_Position = vec4(2, 2, 2, 1); return; }
  if (p > 0.) { A = mix(B, A, q / (q - p)); p = 0.; } else if (q > 0.) { B = mix(A, B, p / (p - q)); q = 0.; }
  vec4 c = uView * vec4(A, 1), d = uView * vec4(B, 1); vec2 g = c.xy / c.w * uPx * .5, h = d.xy / d.w * uPx * .5, t = h - g; float l = length(t); t = l > 1e-4 ? t / l : vec2(1, 0);
  float e = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2. - 1.; vW = uWide * w; float r = max(vW, 1.) * .5 + 1.; vec4 m = mix(c, d, e); vec2 o = vec2(-t.y, t.x) * side * r;
  vD = side * r; vS = mix(p, q, e); vP = mix(A, B, e); m.xy += o / uPx * 2. * m.w; m.z -= uLift * m.w; gl_Position = m;
}`;
const LINE_FRAG = HEAD + `in float vS, vD, vW; in vec3 vP; uniform vec3 uInks[2], uGold; uniform float uAlpha, uHot, uDark, uLow; uniform vec4 uTone; uniform bool uClip; out vec4 color;
void main(){ if (vP.y < uLow || uClip && max(abs(vP.x), abs(vP.z)) > ${HALF.toFixed(1)}) discard; float a = smoothstep(max(vW, 1.) * .5 + .5, max(vW, 1.) * .5 - .5, abs(vD)) * min(vW, 1.) * uAlpha, h = exp(vS * .22) * uHot; float r = min(length(vP.xz) / 62., .98); vec3 c = mix(mix(mix(uInks[0], uInks[1], smoothstep(r * .8, r * .8 + .2, uDark)), uTone.rgb, uTone.a), uGold, clamp(h * 1.2, 0., 1.)); a = min(1., a * (1. + h)); color = vec4(c, 1) * a; }`;

/* Free strokes for trajectories: world-space segments with their own colour. */
const STROKE_VERT = HEAD + `layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in float w; layout(location = 3) in vec4 tint; uniform mat4 uView; uniform vec2 uPx; uniform float uDpr; out float vD, vW; out vec4 vC; out vec3 vP;
void main(){ vec4 c = uView * vec4(a, 1), d = uView * vec4(b, 1); vec2 g = c.xy / c.w * uPx * .5, h = d.xy / d.w * uPx * .5, t = h - g; float l = length(t); bool dot_ = l < .01; t = dot_ ? vec2(1, 0) : t / l; float e = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2. - 1.; vW = w * uDpr; float r = vW * .5 + 1.; vec4 m = mix(c, d, e); vP = mix(a, b, e); vec2 o = vec2(-t.y, t.x) * side * r + (dot_ ? t * (e * 2. - 1.) * r : vec2(0)); vD = dot_ ? side * r : side * r; m.xy += o / uPx * 2. * m.w; m.z -= .0012 * m.w; vC = tint; gl_Position = m; }`;
const STROKE_FRAG = HEAD + `in float vD, vW; in vec4 vC; in vec3 vP; uniform vec4 uScan; out vec4 color; void main(){ if (dot(vP, uScan.xyz) > uScan.w) discard; color = vec4(vC.rgb, 1) * vC.a * smoothstep(vW * .5 + .5, vW * .5 - .5, abs(vD)); }`;

const CARD_FRAG = HEAD + NOISE + CARD, STREET_FRAG = HEAD + STREET;
/* Where nothing stands, the plane still turns the world behind it into paper. */
const BACK_FRAG = HEAD + `uniform vec3 uEye, uX, uY, uZ, uPaper, uGold; uniform vec2 uPx; uniform vec4 uScan; uniform float uHot; out vec4 o; void main(){ vec2 n = gl_FragCoord.xy / uPx * 2. - 1.; vec3 r = uX * n.x + uY * n.y + uZ; if (r.y > -.02) discard; vec3 P = uEye + r * ((-${DEEP.toFixed(1)} - uEye.y) / r.y); float s = dot(P, uScan.xyz) - uScan.w; if (s > .5) { float g = (exp(-s * .22) * .30) * uHot; o = vec4(min(uGold + .6 * uPaper, 1.) * g, g); return; } vec3 c = mix(uPaper, uGold, (.55 * exp(min(s, 0.) * .9) + .12 * exp(min(s, 0.) * .16)) * uHot); if (s > -.35) c = mix(c, uGold, uHot); o = vec4(c, 1); }`;

/* Fades the picture out where the words are, so the paper under them stays untouched. */
const VEIL_FRAG = HEAD + `uniform vec2 uPx; uniform vec4 uVeil; uniform float uCell, uDry; uniform vec3 uPaper; out vec4 o;
${NOISE}
void main(){
  if (uDry > 0.) { vec2 q = gl_FragCoord.xy / uPx.y, e = vec2(.955, .297), w = vec2(dot(q, e), dot(q, vec2(-e.y, e.x))); float far = (dot(gl_FragCoord.xy / uPx, uVeil.xy) - uVeil.z) / uVeil.w, hair = noise(w * vec2(3.1, 21.)) * .46 + noise(w * vec2(7.3, 58.) + 7.) * .32 + noise(w * vec2(13., 150.) + 3.) * .22, wash = smoothstep(-.05, 1.15, far), brush = smoothstep(.0, .16, far * 1.25 - .10 - hair * .95); float a = 1. - clamp(mix(wash * wash, 1., brush), 0., 1.); o = vec4(uPaper, 1) * a; return; }      // the brush runs dry where the words begin
  ivec2 p = ivec2(gl_FragCoord.xy / uCell); int m = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; } float t = clamp((dot(gl_FragCoord.xy / uPx, uVeil.xy) - uVeil.z) / uVeil.w, 0., 1.); o = vec4(0, 0, 0, step((float(m) + .5) / 64., t)); }`;

/* Ribbons on the road, soft shadows under cars, light cones, glows, and the plane itself. */
const PATCH_VERT = HEAD + `layout(location = 0) in vec3 p; layout(location = 1) in vec2 uv; layout(location = 2) in vec4 tint; layout(location = 3) in float kind; uniform mat4 uView; out vec2 vU; out vec4 vC; out vec3 vP; flat out float vK; void main(){ vU = uv; vC = tint; vP = p; vK = kind; gl_Position = uView * vec4(p, 1); gl_Position.z -= (.00002 + .0004 * smoothstep(420., 900., gl_Position.w)) * gl_Position.w; }`;
const PATCH_FRAG = HEAD + `in vec2 vU; in vec4 vC; in vec3 vP; flat in float vK; uniform float uTime; uniform vec3 uDay; uniform vec4 uScan; out vec4 color;
${NOISE}
void main(){ float k = vK, a = 0.; vec2 u = vU;
  if (k < 5.5 && (k < 1.5 || k > 2.5) && max(abs(vP.x), abs(vP.z)) > ${HALF.toFixed(1)}) discard;
  if (k > 2.5 && k < 5.5 && dot(vP, uScan.xyz) > uScan.w) discard;                             // thoughts belong to the wireframe
  if (k < .5) { vec2 q = max(abs(u) - vec2(.62, .30), 0.) / vec2(.38, .70); a = pow(clamp(1. - length(q), 0., 1.), 1.3); color = vec4(vC.rgb, 1) * a * vC.a; return; }        // under a car
  if (k < 1.5) { float x = u.x, y = abs(abs(u.y) - .30 * (1. - x * .5)); a = smoothstep(0., .06, x) * pow(1. - x, 1.8) * exp(-y * y * (26. - 20. * x)); color = vec4(vC.rgb * a * vC.a, 0); return; }   // headlights
  if (k < 2.5) { float e = 1. - abs(u.y), c = fract(u.x * .42 - uTime * .9 + abs(u.y) * .34); a = smoothstep(0., .12, e) * (.42 + .5 * smoothstep(.0, .10, c) * smoothstep(.42, .30, c)); color = vec4(vC.rgb, 1) * a * vC.a; return; }   // the chosen way
  if (k < 4.5) { float r = length(u); a = smoothstep(1., .93, r) * smoothstep(.70, .78, r); color = vec4(vC.rgb, 1) * a * vC.a; return; }
  if (k < 5.5) { a = (1. - smoothstep(.0, 1., length(u))); color = vec4(vC.rgb, 1) * a * vC.a; return; }
  if (k < 6.5) { float r = length(u); a = pow(max(1. - r, 0.), 2.4) * .8 + pow(max(1. - r * 3.4, 0.), 2.) * .6; vec3 q = min(vC.rgb * a * vC.a, 1.); color = vec4(q, max(q.r, max(q.g, q.b))); return; }                    // glow
  if (k > 11.5) {                                                                              // a cloud, heaped up from round ones and lit by the sun; what comes after the point tells the clouds apart
    float s = floor((k - 12.) * 64. + .5), cover = 0., l = 0., top = -9.; vec2 q = vec2(u.x * 1.16, u.y * .92 + .06), w = vec2(noise(q * 2.7 + s * 3.7), noise(q * 2.7 + s * 3.7 + 19.)) * .56 + vec2(noise(q * 7.3 + s), noise(q * 7.3 + s + 27.)) * .30 + vec2(noise(q * 19. + s), noise(q * 19. + s + 41.)) * .14 - .5, p = q + w * vec2(.34, .30);
    for (int i = 0; i < 11; i++) { float f = float(i), h = hash(vec2(s * .37 + 1.3, f * 1.7 + .7)), g = hash(vec2(f * 2.3 + 3.1, s * .53 + 2.9)), x = (f - 5.) / 5. * .80 + (h - .5) * .20, e = 1. - x * x * 1.15, r = (.13 + .23 * e) * (.74 + .5 * g); vec2 n = (p - vec2(x, -.34 + r * .7 + e * .44 * h)) / r; float d = dot(n, n); if (d > 1.) continue; float z = sqrt(1. - d), o = z * r + g * .30; if (o > top) { top = o; l = dot(vec3(n, z), uDay); } cover = max(cover, 1. - d); }
    a = smoothstep(.0, .20, cover) * smoothstep(-.44, -.24, p.y + w.x * .20); if (a * vC.a < .004) discard;
    float t = .52 + .48 * l - .34 * smoothstep(.10, -.42, p.y) + (noise(vec2(q.x * 5. + q.y * 2., q.y * 26.) + s) - .5) * .20; vec3 c = mix(vC.rgb * vec3(.60, .47, .82), vC.rgb * vec3(.95, .68, .80), smoothstep(.20, .36, t)); c = mix(c, vC.rgb * vec3(1., .90, .88), smoothstep(.46, .58, t)); color = vec4(min(mix(c, vC.rgb * 1.10 + .03, smoothstep(.74, .86, t)), 1.), 1) * a * vC.a; return; }
if (k > 10.5) { float x = u.x, y = abs(u.y), w = mix(.12, 1., pow(x, .75)), body = smoothstep(w, w * .30, y) * x * sqrt(x), core = smoothstep(w * .46, 0., y) * smoothstep(.20, 1., x); a = min(body * .82 + core * .5, 1.) * smoothstep(1., .90, x + y * .10); vec3 q = min(mix(vC.rgb, vec3(1), core * .62) * a * vC.a, 1.); color = vec4(q, max(q.r, max(q.g, q.b))); return; }      // a trail of light, thin behind and brightest in front
  if (k > 9.5) { float w = (1. - u.x * u.x) * .46, d = abs(u.y); if (d > w) discard; color = vec4(min(vC.rgb * (d < .05 ? .82 : u.y > 0. ? 1.06 : .94), 1.), 1) * vC.a; return; }     // a leaf
  if (k > 9.1) {                                                                               // the wing of a butterfly, of light: from the body outwards, and from the tail to the head
    float r = length(u), t = atan(u.y, u.x), f = cos(clamp((t - .66) * 1.72, -1.57, 1.57)), h = cos(clamp((t + .84) * 1.78, -1.57, 1.57)), R1 = 1.10 * pow(max(f, 0.), .46) * (.955 + .045 * sqrt(abs(sin(t * 7.)))), R2 = .88 * pow(max(h, 0.), .42) * (.93 + .07 * sqrt(abs(sin(t * 5. + 1.)))), fore = step(r / max(R2, .01), r / max(R1, .01)); fore = 1. - fore;
    float d = min(r / max(R1, .01), r / max(R2, .01)); if (d > 1.) discard; float R = mix(R2, R1, fore), n = mix(5., 6., fore), q = abs(fract(t * n / 1.6 + .5) - .5) / n * 1.6 * r, vein = smoothstep(.022, .004, q) * smoothstep(.10, .3, d), rim = smoothstep(.74, .90, d) * (1. - .4 * smoothstep(.94, 1., d)), dots = smoothstep(.055, .030, length(vec2((abs(fract(t * n / 1.6) - .5)) / n * 1.6 * r, r - R * .84))), eye = smoothstep(.13, .10, abs(length(u - mix(vec2(.34, -.40), vec2(.52, .40), fore)) - .06) * 2. + .06), heart = exp(-r * 5.);
    vec3 tone = mix(mix(vC.rgb, vC.brg, .45), vC.rgb, fore); a = (.20 + .34 * d * d + .40 * vein + .75 * rim + 1.1 * dots + .5 * eye + 1.2 * heart) * smoothstep(1., .955, d); vec3 c = min(mix(tone, vec3(1), clamp(.75 * dots + .35 * vein + .7 * heart + .25 * rim, 0., 1.)) * a * vC.a, 1.); color = vec4(c, max(c.r, max(c.g, c.b))); return; }
  if (k > 8.5) { color = vec4(vC.rgb, 1) * step(length(u), 1.) * vC.a; return; }
  if (k > 7.5) { color = vec4(vC.rgb, 1) * step(pow(abs(u.x), .6) + pow(abs(u.y), .6), 1.) * vC.a; return; }
  float h = u.y, fine = .5 + .5 * sin(h * 260. - uTime * 6.), foot = exp(-h * 16.); a = (pow(1. - h, 2.2) * (.10 + .05 * fine) + foot * .35) * smoothstep(0., .04, u.x) * smoothstep(1., .96, u.x); color = vec4(vC.rgb, max(.75, max(vC.r, max(vC.g, vC.b)))) * a * vC.a; }`;

export async function createRenderer(canvas, { sky, signs, early }) {
  const gl = canvas.getContext('webgl2', MODEL);
  if (!gl) return null;
  const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const first = gl.getExtension('WEBGL_provoking_vertex'); first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL);      // on Metal the other way costs a new list of corners for every drawing
  const sources = [[SOLID_VERT, SOLID_FRAG], [DEPTH_VERT, DEPTH_FRAG], [HULL_VERT, HULL_FRAG], [GLASS_VERT, GLASS_FRAG], [LINE_VERT, LINE_FRAG], [STROKE_VERT, STROKE_FRAG], [PATCH_VERT, PATCH_FRAG], COMETS.map(x => HEAD + x), PAPER.map(x => HEAD + x), ...[VEIL_FRAG, STREET_FRAG, CARD_FRAG, BACK_FRAG, BAKE_FRAG].map(f => [FULL, f])];
  const painter = await createPainter(gl, { sky, signs, early }), [solid, depth, hull, glass, line, stroke, patch, comets, card, veil, print, chart, back, baking] = await programs(gl, sources), bare = gl.createVertexArray();
  const texture = (unit, w, h, inner, format, type, data, filter = gl.NEAREST) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); return t; };
  const shadowMap = (unit, size) => { const t = texture(unit, size, size, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, size, unit }; };
  const sunMap = shadowMap(0, 2048); 
  let bakeTex = texture(1, 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 0, 140, 0]));
  const buffer = (data, target = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); return b; };
  const attrib = (i, n, type, stride, at, div = 0, norm = false) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, at); if (div) gl.vertexAttribDivisor(i, div); };

  /** Upload a mesh; with `instances` it is drawn once per 12-float record (place, spin, tint). With a list `later` its buffers are only laid out, `pour` fills them. */
  function mesh(m, instanced, later = null) {
    const made = [], buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); made.push(b); gl.bindBuffer(target, b); if (later) { gl.bufferData(target, data.byteLength, gl.STATIC_DRAW); later.push([b, data]); } else gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(m.pos); attrib(0, 3, gl.FLOAT, 12, 0); buffer(m.dir); attrib(1, 4, gl.BYTE, 4, 0); buffer(m.col); attrib(2, 4, gl.UNSIGNED_BYTE, 4, 0, 0, true); if (m.uv && m.look) { buffer(m.uv); attrib(6, 2, gl.SHORT, 4, 0); buffer(m.look); attrib(7, 4, gl.UNSIGNED_BYTE, 4, 0); }
    else if (m.uv) { buffer(m.uv); attrib(9, 2, gl.SHORT, 4, 0, 0, true); vao.form = 1; }
    if (m.more) { buffer(m.more); attrib(8, 4, gl.UNSIGNED_BYTE, 4, 0); } const rest = m.p ?? 0, own = m.b || rest ? new Uint32Array(m.t + m.b + rest) : m.idx; if (m.b || rest) { own.set(m.idx); if (m.b) own.set(m.big, m.t); if (rest) own.set(m.thin, m.t + m.b); } buffer(own, gl.ELEMENT_ARRAY_BUFFER);
    let inst = null; if (instanced) { inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (const i of [0, 1, 2]) attrib(3 + i, 4, gl.FLOAT, 48, i * 16, 1); }
    const wire = gl.createVertexArray(); gl.bindVertexArray(wire); buffer(m.lin); attrib(0, 3, gl.FLOAT, 28, 0, 1); attrib(1, 3, gl.FLOAT, 28, 12, 1); attrib(2, 1, gl.FLOAT, 28, 24, 1); gl.bindVertexArray(null);
    return { vao, count: m.t, few: m.b || m.t, from: m.b ? m.t * 4 : 0, panes: rest, after: (m.t + m.b) * 4, inst, wire, buffers: made, edges: m.edges, inked: m.inked ?? 0, n: 0, list: null, fill(list) { this.list = list; this.n = list.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW); } };
  }
  /** Give a mesh bones: which ones hold every point, and, for a figure with two baked poses, the second one. */
  function rigged(m, { bones, hold, to = null, toDir = null, open = null }) {
    gl.bindVertexArray(m.vao); buffer(bones); attrib(12, 4, gl.UNSIGNED_BYTE, 4, 0); buffer(hold); attrib(13, 4, gl.UNSIGNED_BYTE, 4, 0, 0, true); if (to) { buffer(to); attrib(10, 3, gl.FLOAT, 12, 0); buffer(toDir); attrib(11, 4, gl.BYTE, 4, 0); buffer(open); attrib(14, 4, gl.BYTE, 4, 0); } gl.bindVertexArray(null);
    m.vao.form = (m.vao.form ?? 0) + (to ? 4 : 2); m.rig = { on: false, poses: to ? 2 : 1, rows: null, share: null, open: null }; return m.rig;
  }
  /** Fill what was laid out, a few megabytes at a time. */
  function* pour(list, most = 3 << 20) { for (const [b, data] of list) { const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength); for (let at = 0; at < bytes.length; at += most) { gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); gl.bufferSubData(gl.COPY_WRITE_BUFFER, at, bytes, at, Math.min(most, bytes.length - at)); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); yield at; } } }
  const pose = () => { gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 1, 1, 1, 0); };
  let now = 0, gust = 0; const STILL = [1, 0, 0, 0], blowing = u => { gl.uniform1f(u.uTime, now); gl.uniform1f(u.uWind, gust); };
  const paint = (m, u, few = false) => { const count = few ? m.few : m.count, from = few ? m.from : 0; gl.bindVertexArray(m.vao); gl.uniform4fv(u.uNod, m.nod ?? STILL); if (u.uRig) { const r = m.rig?.on ? m.rig : null; gl.uniform1i(u.uRig, r ? r.poses : 0); if (r) { gl.uniform4fv(u.uBone, r.rows); if (r.share) { gl.uniform1fv(u.uShare, r.share); gl.uniform2fv(u.uOpen, r.open); } } } if (m.inst) { if (m.n) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, from, m.n); } else { pose(); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from); } };

  /** Fit an orthographic view along `dir` around the slab and everything on it. */
  function along(dir, top = 36) {
    const v = look([dir[0] * 120, dir[1] * 120, dir[2] * 120], [0, 0, 0], Math.abs(dir[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const x of [-HALF, HALF]) for (const y of [-DEEP, top]) for (const z of [-HALF, HALF]) for (let i = 0; i < 3; i++) { const q = v[i] * x + v[4 + i] * y + v[8 + i] * z + v[12 + i]; a[i] = Math.min(a[i], q); b[i] = Math.max(b[i], q); }
    const w = (b[0] - a[0]) / 2 + 1, h = (b[1] - a[1]) / 2 + 1, shift = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, 0, 1]); return mul(ortho(w, h, -b[2] - 2, -a[2] + 2), mul(shift, v));
  }
  const castShadows = (map, view, list, more) => { gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.u.uView, false, view); blowing(depth.u); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); for (const m of list) if (!m.clear) paint(m, depth.u); more?.(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };

  /** Measure the sky seen from every vertex of `m`, a few directions per call. Returns a function that says when it is done. */
  function bake(m, data, casters, greens = [], { N = 128, size = 2048, floor = 1024, first = true } = {}) {
    if (!float) return () => true;
    const program = baking, H = Math.ceil(data.n / 512), pos = new Float32Array(512 * H * 4), dir = new Int8Array(512 * H * 4); for (let i = 0, a = 0, b = 0; i < data.n; i++, a += 4, b += 3) { pos[a] = data.pos[b]; pos[a + 1] = data.pos[b + 1]; pos[a + 2] = data.pos[b + 2]; dir[a] = data.dir[a]; dir[a + 1] = data.dir[a + 1]; dir[a + 2] = data.dir[a + 2]; }
    const map = shadowMap(3, size), tp = texture(4, 512, H, gl.RGBA32F, gl.RGBA, gl.FLOAT, null), td = texture(5, 512, H, gl.RGBA8_SNORM, gl.RGBA, gl.BYTE, null), out = texture(6, 512, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), f = gl.createFramebuffer(), none = gl.createVertexArray(), below = first ? texture(8, floor, floor, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR) : null, fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (below) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, below, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) return () => true;
    let i = 0, row = 0;
    return (many = 8) => {
      if (i >= N) return true;
      if (row < H) { const h = many < N ? Math.min(256, H - row) : H - row; for (const [unit, t, type, data] of [[4, tp, gl.FLOAT, pos], [5, td, gl.BYTE, dir]]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 512, h, gl.RGBA, type, data, row * 2048); } row += h; if (many < N) return false; }
      for (const [unit, t] of [[3, map.t], [4, tp], [5, td]]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }      // a picture may have been drawn in between
      for (let e = Math.min(N, i + many); i < e; i++) {
        const y = (i + 0.5) / N, a = i * 2.39996, r = Math.sqrt(1 - y * y), from = [Math.cos(a) * r, y, Math.sin(a) * r], view = along(from); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); castShadows(map, view, casters, () => painter.shade(view, from, greens, 0.3));
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 512, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(program.p); gl.uniform1i(program.u.uPos, 4); gl.uniform1i(program.u.uDir, 5); gl.uniform1i(program.u.uShade, 3); gl.uniform1f(program.u.uFloor, 0); gl.uniformMatrix4fv(program.u.uSunView, false, view); gl.uniform3fv(program.u.uFrom, from); gl.uniform1f(program.u.uPart, 2 / N); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); if (below) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, floor, floor); gl.uniform1f(program.u.uFloor, 2 * HALF / floor); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (i < N) return false; m.light = out; if (first) { painter.floor = below; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, out); gl.deleteTexture(bakeTex); bakeTex = out; } for (const t of [map.t, tp, td]) gl.deleteTexture(t); for (const q of [map.f, f, fb]) gl.deleteFramebuffer(q); return true;
    };
  }

  const strokeVao = gl.createVertexArray(), strokeBuf = gl.createBuffer(); gl.bindVertexArray(strokeVao); gl.bindBuffer(gl.ARRAY_BUFFER, strokeBuf); attrib(0, 3, gl.FLOAT, 44, 0, 1); attrib(1, 3, gl.FLOAT, 44, 12, 1); attrib(2, 1, gl.FLOAT, 44, 24, 1); attrib(3, 4, gl.FLOAT, 44, 28, 1);
  const patchVao = gl.createVertexArray(), patchBuf = gl.createBuffer(); gl.bindVertexArray(patchVao); gl.bindBuffer(gl.ARRAY_BUFFER, patchBuf); attrib(0, 3, gl.FLOAT, 40, 0); attrib(1, 2, gl.FLOAT, 40, 12); attrib(2, 4, gl.FLOAT, 40, 20); attrib(3, 1, gl.FLOAT, 40, 36); gl.bindVertexArray(null);

  texture(7, 1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  let W = 1, H = 1, ratio = 1, still = 4096, stage = null;
  /* While the sun is on its way the shadows follow it in small steps: every fourth picture, and at once when it has come to rest. */
  let held = null, seen = null, waits = 0, resting = false; const same = (a, b) => a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2], follow = d => { resting = same(seen, d); if (!held || resting || ++waits > 3) { if (!same(held, d)) held = d; waits = 0; } seen = d; return held; };
  /** Has anything that moves got to another place since the last picture? */
  let slow = null; let before = [], beforeDir = null; const moved = (list, d) => { let k = 0, other = d !== beforeDir; beforeDir = d; for (const m of list) { if (m.clear) continue; if (m.rig?.on) other = true; const l = m.list ?? []; if (before[k++] !== l.length) { before[k - 1] = l.length; other = true; } for (let i = 0; i < l.length; i++) if (before[k++] !== l[i]) { before[k - 1] = l[i]; other = true; } } return other; };
  const DAY = [0, 0, 9, 1], DONE = [1, 0, 0, -9999], BARE = [1, 0, 0, 9999];                       // a plane that has everything on its finished side, or on its bare one

  /** Everything that has a surface. */
  function solids(s, sun, scan, hot, moving = s.moving, two = false) {
    const m = s.mood; gl.useProgram(solid.p); const u = solid.u; gl.uniformMatrix4fv(u.uView, false, s.view); gl.uniformMatrix4fv(u.uSunView, false, sun); gl.uniform1i(u.uShade, 0); gl.uniform1i(u.uBake, 1); gl.uniform1i(u.uPoster, 2);
    for (const [n, v] of [['uSunDir', m.dir], ['uSun', m.sun], ['uS0', m.s0], ['uS1', m.s1], ['uS2', m.s2], ['uSide', m.side], ['uBounce', m.bounce], ['uLamp', m.lamp], ['uEye', s.eye], ['uGold', s.gold], ['uPaper', s.paper], ['uInk', s.ink]]) if (u[n]) gl.uniform3fv(u[n], v);
    gl.uniform3fv(u.uLamps, s.lamps); gl.uniform4fv(u.uScan, scan); gl.uniform4fv(u.uFrame, s.frame); gl.uniform1iv(u.uSignal, s.signals); gl.uniform1f(u.uNight, m.night); gl.uniform1f(u.uLit, m.lit); gl.uniform1f(u.uExpose, m.expose); gl.uniform1f(u.uHot, hot); blowing(u); gl.uniform1i(u.uTwo, two ? 1 : 0); gl.uniform1i(u.uStill, two ? painter.UNIT.still : 0); gl.uniform1f(u.uKeep, two ? 0.5 : 1); gl.uniform1i(u.uAtlas, 7);
    gl.uniform3f(u.uPrint, s.intro?.ink ?? 0, s.intro?.gleam ?? 0, 4.1 * ratio); gl.uniform4fv(u.uDawn, s.intro?.dawn ?? DAY); gl.uniform2f(u.uPx, W, H);
    gl.uniform1f(u.uGone, s.gone ?? 0); gl.uniform1i(u.uPlain, s.plain ? 1 : 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); s.fixed.forEach((o, i) => { gl.uniform1i(u.uBaked, i === 0 ? 1 : 0); gl.uniform1i(u.uClip, 0); paint(o, u, true); }); gl.uniform1i(u.uBaked, 0); gl.uniform1i(u.uClip, 1); for (const o of moving) if (!o.glass) { gl.polygonOffset(o.doll ? 0.25 * Math.min(1, ratio / 2) /* no farther back on a coarse screen than on a fine one: the lining of her sleeves lies just behind the cloth, and its ink would come through */ : 1, 1); paint(o, u); } gl.disable(gl.POLYGON_OFFSET_FILL);
    hulls(s, scan, moving); const m1 = Math.max(...m.sun), e = 1 + m.expose * 0.4, lit = m.s0.map((q, i) => 1 - Math.exp(-(q * 1.5 + m.sun[i] * 0.35 + 0.02 * m1) * e));
    for (const o of moving) if (o.glass) { over(); gl.useProgram(glass.p); gl.uniformMatrix4fv(glass.u.uView, false, s.view); blowing(glass.u); gl.uniform4fv(glass.u.uScan, scan); gl.uniform3fv(glass.u.uTint, lit.map(q => q ** (1 / 2.2))); paint(o, glass.u); opaque(); }
  }
  /** Ink around the figure and her car. */
  function hulls(s, scan, list) {
    if (!(s.outline > 0)) return; gl.useProgram(hull.p); const u = hull.u; gl.uniformMatrix4fv(u.uView, false, s.view); blowing(u); gl.uniform4fv(u.uScan, scan); gl.uniform2f(u.uPx, W, H); gl.uniform1f(u.uThick, s.outline * ratio); gl.uniform3fv(u.uLine, s.line ?? [0.08, 0.07, 0.24]);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); for (const o of list) if (o.doll) paint(o, u); gl.disable(gl.CULL_FACE);
  }
  let inside = false;                                                          // on the painter's own sheet the opacity says what is paint: nothing laid over it may change that, only bare paper does
  const over = (bare = false) => { gl.enable(gl.BLEND); if (inside) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, bare ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }, opaque = () => { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); };
  const screen = (p, set, test = false) => { gl.useProgram(p.p); set(p.u); if (!test) gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); };
  const patches = (s, from, to, scan) => { if (to > from) { gl.useProgram(patch.p); gl.uniformMatrix4fv(patch.u.uView, false, s.view); gl.uniform1f(patch.u.uTime, s.time); gl.uniform4fv(patch.u.uScan, scan); if (s.right) { const d = s.mood.dir, [a, b] = [s.right, s.up]; gl.uniform3f(patch.u.uDay, a[0] * d[0] + a[1] * d[1] + a[2] * d[2], b[0] * d[0] + b[1] * d[1] + b[2] * d[2], (a[1] * b[2] - a[2] * b[1]) * d[0] + (a[2] * b[0] - a[0] * b[2]) * d[1] + (a[0] * b[1] - a[1] * b[0]) * d[2]); } gl.bindVertexArray(patchVao); gl.drawArrays(gl.TRIANGLES, from / 10, (to - from) / 10); } };
  /** The edges, bright where they can be seen and faint where they are hidden. */
  function wires(s, scan, hot, strength = s.wires) {
    if (!(strength > 0)) return;
    gl.useProgram(line.p); const l = line.u; blowing(l); gl.uniform4fv(l.uNod, STILL); gl.uniformMatrix4fv(l.uView, false, s.view); gl.uniform2f(l.uPx, W, H); gl.uniform4fv(l.uScan, scan); gl.uniform3fv(l.uInks, s.inks); gl.uniform1f(l.uDark, s.turned); gl.uniform3fv(l.uGold, s.gold); gl.uniform1f(l.uHot, hot); gl.uniform1f(l.uLow, -99); gl.uniform1f(l.uLift, s.lift ?? 0.00012);
    const thin = s.thin ?? 1, shy = q => q[0] * scan[0] + q[2] * scan[2] - scan[3] > 4;
    const run = alpha => { gl.uniform1i(l.uClip, 0); gl.uniform4f(l.uTone, 0, 0, 0, 0);
      for (const o of s.fixed) { gl.bindVertexArray(o.wire); gl.uniform1f(l.uAlpha, alpha * (o.faint ?? 1)); gl.uniform1f(l.uWide, 1.15 * ratio * thin); if (!o.inst) { gl.uniform4f(l.uPlace, 0, 0, 0, 1); gl.uniform4f(l.uSpin, 1, 0, 0, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.edges); } else for (let i = 0; i < o.n; i++) { const q = o.list.subarray(i * 12, i * 12 + 12); if (shy(q)) continue; gl.uniform4fv(l.uPlace, q.subarray(0, 4)); gl.uniform4fv(l.uSpin, q.subarray(4, 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.edges); } }
      gl.uniform1i(l.uClip, 1); for (const o of s.moving) { gl.bindVertexArray(o.wire); for (let i = 0; i < o.n; i++) { const q = o.list.subarray(i * 12, i * 12 + 12); if (shy(q)) continue; gl.uniform1f(l.uAlpha, alpha * (q[11] > 0 ? 1.15 : 0.9)); gl.uniform1f(l.uWide, (q[11] > 0 ? 1.7 : 1.15) * ratio * thin); gl.uniform4f(l.uTone, ...(o.tones?.[q[11]] ?? [0, 0, 0, 0])); gl.uniform4fv(l.uPlace, q.subarray(0, 4)); gl.uniform4fv(l.uSpin, q.subarray(4, 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.edges); } } };
    gl.depthFunc(gl.LEQUAL); run(strength); gl.depthFunc(gl.GREATER); run(strength * 0.07); gl.depthFunc(gl.LEQUAL);
  }
  /** Thin coloured lines along the edges of what is finished; the same edges make up the wireframe later. */
  function contours(s, scan) {
    const a = (s.contour ?? 0) * (1 - (s.gone ?? 0)); if (!(a > 0)) return; gl.useProgram(line.p); const l = line.u; gl.uniform1f(l.uLow, s.low ?? -99); blowing(l); gl.uniform4fv(l.uNod, STILL); gl.uniformMatrix4fv(l.uView, false, s.view); gl.uniform2f(l.uPx, W, H); gl.uniform4fv(l.uScan, scan.map(v => -v)); gl.uniform3fv(l.uInks, [...s.pen, ...s.pen]); gl.uniform1f(l.uDark, 0); gl.uniform3fv(l.uGold, s.gold); gl.uniform1f(l.uHot, 0); gl.uniform1f(l.uLift, 0.00004); gl.uniform1i(l.uClip, 0); gl.uniform4f(l.uTone, 0, 0, 0, 0); gl.uniform4f(l.uPlace, 0, 0, 0, 1); gl.uniform4f(l.uSpin, 1, 0, 0, 0);
    over(); for (const o of s.fixed) { gl.bindVertexArray(o.wire); gl.uniform1f(l.uAlpha, a); gl.uniform1f(l.uWide, s.nib * ratio); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.inked); } opaque();
  }
  function ink(s, scan) { if (!s.strokes.n) return; gl.useProgram(stroke.p); gl.uniformMatrix4fv(stroke.u.uView, false, s.view); gl.uniform2f(stroke.u.uPx, W, H); gl.uniform1f(stroke.u.uDpr, ratio); gl.uniform4fv(stroke.u.uScan, scan); gl.bindVertexArray(strokeVao); gl.bindBuffer(gl.ARRAY_BUFFER, strokeBuf); gl.bufferData(gl.ARRAY_BUFFER, s.strokes.data, gl.DYNAMIC_DRAW, 0, s.strokes.n * 11); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.strokes.n); }

  return {
    gl, mesh, rigged, pour, bake, painter, get size() { return { W, H, ratio }; },
    resize(w, h, dpr) { ratio = dpr; W = canvas.width = Math.max(1, Math.round(w * dpr)); H = canvas.height = Math.max(1, Math.round(h * dpr)); },
    /** The shadows of what moves are drawn afresh in the next picture, whether anything has moved or not. */
    stir() { before = []; },
    /** The same atlas is sampled in the junction and the race. */
    setAtlas(img) { upload(gl, 7, img); },
    /** What the scenery of the paper theatre is cut out of. */
    async setPaper(img) { stage = createStage(gl, card, { t: await feed(gl, 19, img), unit: 19 }); },
    /** Forget what the rehearsal has left behind, and lay out the shadows for the sun at `dir`, bit by bit. */
    *ready(dir, fixed, greens) { painter.forget(); before = []; held = seen = null; if (!dir) return; opaque(); painter.size(W, H); for (const _ of painter.settling(along(dir), dir, fixed, greens, still)) { gl.bindVertexArray(null); yield; } gl.bindVertexArray(null); },
    /** The shadows for a house that is about to be opened, bit by bit on a sheet of their own; says at the end whether they can be used. */
    *opening(list, greens, which) { if (!held) return false; const dir = held, steps = painter.settling(along(dir), dir, list, greens, still, { ...which, ahead: true }); let q; while (!(q = steps.next()).done) { gl.bindVertexArray(null); yield; } gl.bindVertexArray(null); return q.value; },
    /** The finished model as a part of another picture, which it stands in the middle of: `settle` lays out its shadows for the light of that picture, before its sheet is begun, one step with every call, and tells whether they are done; `draw` paints the model onto that sheet, between the depths that are there already. */
    town: {
      settle({ mood, built, greens }) { opaque(); slow ??= painter.settling(along(mood.dir), mood.dir, built, greens, still); const { done, value } = slow.next(); if (done) { slow = null; if (moved([], mood.dir)) castShadows(sunMap, along(mood.dir), []); } opaque(); return !!(done && value); },
      draw(s) { const q = { ...s, scan: DONE, hot: 0, ratio }, sun = along(s.mood.dir), moving = s.moving ?? []; opaque(); now = s.time; gust = s.wind ?? 0; painter.lay(); painter.world(q, sun, s.built, moving, true); painter.leaves(q, sun, s.greens); opaque(); if (s.contour) contours({ ...q, fixed: s.built }, DONE); painter.panes(q, sun, s.built); opaque(); gl.bindVertexArray(null); },
      /** How it stands on its head in a wet street: only the large faces of it. */
      mirror(s) { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); painter.lay(); painter.world({ ...s, scan: DONE, hot: 0, ratio: ratio * 0.5, sketch: true, rain: null, far: true }, along(s.mood.dir), s.built, [], true); gl.bindVertexArray(null); },
    },
    /** `s`: view, eye, mood, signals, lamps, frame, fixed and moving meshes, `built` when the finished picture shows other ones than the wireframe, strokes, patches, colours, and what to show:
     *  `intro` controls the opening lens, ink and the chart behind the car; `scan` the plane crossing the model; `under`, `around` and `above` draw what lies around the model, what stands there and the light over all of it; `light` draws the fireworks; `gone` how much of the model has made way for that; `amid`: the painted model stands in the middle of all that and ends at the ground, `low`; `soon`: it will be painted before long, its shadows can be laid out already; `night` draws another picture altogether, `over` what comes over the toy in it, `much` how far it is gone over once more at the end; `toy` { view, eye, list, scan, hot, wires, outline } our own car once it is on its way, on top of everything; `ahead` makes the small pictures that some of this needs, before anything else; `mist` lays the clouds over it; `edge` where the picture ends. */
    draw(s) { const whole = [W, H, ratio], k = s.night ? 1 : s.rough ?? 1; if (k < 1) { W = Math.round(W * k); H = Math.round(H * k); ratio *= k; } canvasOf(s, whole); [W, H, ratio] = whole; },
  };
  function canvasOf(s, [W0, H0, full]) {
      now = s.time; gust = s.wind ?? 0; const dir = follow(s.mood.dir), sun = along(dir), live = !s.night && s.painted, amid = live && s.amid, old = m => m.doll || m.glass || m.plain, built = s.built ?? s.fixed, homes = s.homes?.length ? s.homes : null, casts = homes ? [...built, ...homes.map(h => h.m)] : built, greens = s.greens ?? [], tufts = homes ? [...greens, ...homes.map(h => h.leaves)] : greens, which = { base: `${built.length}:${greens.length}`, open: homes ? homes.map(h => h.no).join('') : '' };
      opaque(); painter.size(W, H, W0, H0); if (live) { if (!amid) painter.dye(s.heaven); painter.settle(sun, dir, casts, tufts, still, which); if (moved(s.moving, dir)) castShadows(sunMap, sun, s.moving.filter(m => !m.quiet)); } else if (s.soon && resting) painter.settle(sun, dir, casts, tufts, still, which); s.ahead?.();
      gl.clearColor(0, 0, 0, 0); const hot = s.hot, fade = (v = s.veil, behind = false) => { if (!v) return; over(behind); if (behind) gl.depthRange(1, 1); else gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); screen(veil, u => { gl.uniform2f(u.uPx, W, H); gl.uniform4fv(u.uVeil, v); gl.uniform1f(u.uCell, (s.cell ?? 2) * ratio); gl.uniform1f(u.uDry, behind ? 1 : 0); gl.uniform3fv(u.uPaper, s.paper); }, behind); gl.depthRange(0, 1); opaque(); };
      const sheet = (own = false) => { inside = own; painter.begin(); }, lay = (plain = false, bare = 0) => { inside = false; opaque(); painter.finish({ ratio: full, bare }, plain); opaque(); };      // everything is painted on a sheet and comes to the canvas last
      const finish = () => { if (s.toy) { const q = s.toy, t = { ...s, mood: q.mood ?? s.mood, view: q.view, eye: q.eye, fixed: [], moving: q.list, gone: 0, plain: true, outline: q.outline, thin: 1 }; opaque(); gl.clear(gl.DEPTH_BUFFER_BIT); solids(t, along(t.mood.dir), q.scan, q.hot); if (q.wires > 0) { over(); wires(t, q.scan, q.hot, q.wires); } } opaque(); s.mist?.(); opaque(); fade(s.edge ?? null); gl.bindVertexArray(null); };
      if (s.night) { const much = s.much ?? 0; sheet(); s.night(painter.onto); finish(); if (s.over) { s.over(); opaque(); } lay(much <= 0, 1 - much); return; }
      gl.bindBuffer(gl.ARRAY_BUFFER, patchBuf); gl.bufferData(gl.ARRAY_BUFFER, s.patches.data, gl.DYNAMIC_DRAW, 0, s.patches.end);
      const paper = (scan = s.scan, hot_ = hot) => { over(true); if (inside) gl.depthRange(1, 1); screen(back, u => { gl.uniform3fv(u.uEye, s.eye); gl.uniform3fv(u.uX, s.behind[0]); gl.uniform3fv(u.uY, s.behind[1]); gl.uniform3fv(u.uZ, s.behind[2]); gl.uniform3fv(u.uPaper, s.paper); gl.uniform3fv(u.uGold, s.gold); gl.uniform2f(u.uPx, W, H); gl.uniform4fv(u.uScan, scan); gl.uniform1f(u.uHot, hot_); }, inside); gl.depthRange(0, 1); opaque(); };
      /* the finished model, then the sky behind it, then what can be seen through */
      const scene = (scan, heat, cut) => {
        const q = { ...s, mood: dir === s.mood.dir ? s.mood : { ...s.mood, dir }, scan, hot: heat, ratio };
        const intro = s.intro, paperWeight = intro?.plate ?? 0, printed = paperWeight > 0 && intro.street > 0; let sofar = 0;
        painter.lay();
        if (paperWeight < 1 || printed) {
          if (s.within) painter.homes(q, sun, homes);
          painter.world(q, sun, built, s.moving.filter(m => !old(m)), cut);
          if (!s.within) painter.homes(q, sun, homes);
          painter.leaves(q, sun, s.greens);
          if (homes) painter.leaves({ ...q, dense: 1, away: -2, wind: 0 }, sun, homes.map(h => h.leaves), true);
          if (printed) sofar = painter.sofar();
          if (!amid && paperWeight < 1) {
            q.disc = alignSun(intro, q.behind, q.disc, W / H);
            painter.dome(q);
            if (cut) paper();
            // Glazing in the distant shop windows shares the sky's exposure.
            if (paperWeight > 0) painter.panes(q, sun, built);
          }
        }
        if (paperWeight > 0) {
          // The chart is always behind the car. The character is drawn only once.
          over();
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          screen(chart, u => {
            gl.uniform2f(u.uPx, W, H);
            gl.uniform3f(u.uChart, paperWeight, intro.drift, intro.depth);
            gl.uniform3fv(u.uMark, intro.disc);
            gl.uniform4fv(u.uDawn, intro.dawn);
            gl.uniform3fv(u.uGround, s.paper);
            gl.uniform2f(u.uRings, intro.rings, s.time);
          });
          if (printed) screen(print, u => {
            gl.uniform1i(u.uScene, sofar);
            gl.uniform2f(u.uPx, W, H);
            gl.uniform4fv(u.uDawn, intro.dawn);
            gl.uniform3fv(u.uGround, s.paper);
            gl.uniform4f(u.uTone, intro.street, ratio, 4.1 * ratio, 0);
          });
          if (stage && intro.stage) stage.behind(s, intro, [W, H], ratio);
          opaque();
        }
        solids({ ...s, mood: q.mood, fixed: [] }, sun, scan, heat, s.moving.filter(old), true);
        opaque();
        if (paperWeight < 1) {
          contours({ ...s, contour: s.contour * (intro?.late ?? 1), fixed: built }, scan);
          if (homes) { painter.glaze(q, sun, homes); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bakeTex); }
          if (!paperWeight) painter.panes(q, sun, built);
          opaque();
        }
        if (paperWeight > 0 && stage && intro.stage) { stage.before(s, intro, [W, H], ratio); opaque(); }
        if (intro?.stars > 0) {
          over();
          const u = comets.u;
          gl.useProgram(comets.p); gl.bindVertexArray(bare);
          gl.uniformMatrix4fv(u.uView, false, s.view);
          gl.uniform3fv(u.uCentre, intro.centre);
          gl.uniform4fv(u.uPath, intro.path);
          gl.uniform2f(u.uPx, W, H);
          gl.uniform1f(u.uFade, intro.stars);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 12 + 3 * 32);
          opaque();
        }
      };
      const whole = live && !amid; sheet(whole); if (whole) scene(s.scan, hot, s.cut);
      else { if (s.behind) paper(BARE, 0); if (s.under) { s.under(); opaque(); } if (amid) scene(s.scan, hot, true); else solids(s, sun, s.scan, hot); if (s.around) { s.around(); opaque(); } }
      over(); patches(s, 0, s.patches.low, s.scan); wires(s, s.scan, hot); ink(s, s.scan); patches(s, s.patches.low, s.patches.end, s.scan); if (s.above) s.above(); s.light?.(W, H, ratio); opaque(); fade(s.veil, !s.gone); finish(); lay(!whole);
  }
}

/* ---- light through the day: sun, sky average, sky gradient, glow on the sun's side ---- */
const LIGHT = [
  [0, [0.17, 0.22, 0.52], [0.070, 0.080, 0.235], [0.01, 0.02, 0.05], [0.02, 0.02, 0.05]], [4.4, [0.15, 0.19, 0.46], [0.075, 0.082, 0.235], [0.01, 0.02, 0.05], [0.05, 0.03, 0.06]],
  [5.3, [0.10, 0.09, 0.16], [0.21, 0.19, 0.40], [0.01, 0.03, 0.12], [0.22, 0.10, 0.12]], [6.1, [1.55, 0.86, 0.62], [0.42, 0.39, 0.62], [0.0, 0.04, 0.16], [0.42, 0.22, 0.16]], [7.4, [2.7, 2.1, 1.55], [0.55, 0.58, 0.82], [0.0, 0.06, 0.2], [0.26, 0.17, 0.1]],
  [10, [3.1, 2.8, 2.35], [0.56, 0.64, 0.92], [0.0, 0.07, 0.24], [0.1, 0.08, 0.05]], [14.8, [3.1, 2.75, 2.25], [0.56, 0.63, 0.90], [0.0, 0.07, 0.24], [0.14, 0.1, 0.06]], [16.6, [3.0, 2.2, 1.45], [0.54, 0.54, 0.78], [0.0, 0.05, 0.2], [0.3, 0.19, 0.1]],
  [17.8, [2.7, 1.42, 0.68], [0.46, 0.39, 0.62], [-0.02, 0.02, 0.17], [0.5, 0.25, 0.12]], [18.6, [1.75, 0.62, 0.26], [0.33, 0.26, 0.48], [-0.02, 0.01, 0.14], [0.5, 0.18, 0.12]], [19.2, [0.3, 0.12, 0.10], [0.2, 0.165, 0.37], [0.0, 0.01, 0.1], [0.28, 0.1, 0.1]],
  [20.2, [0.10, 0.12, 0.28], [0.095, 0.095, 0.26], [0.01, 0.02, 0.06], [0.06, 0.03, 0.06]], [21.6, [0.17, 0.22, 0.52], [0.070, 0.080, 0.235], [0.01, 0.02, 0.05], [0.02, 0.02, 0.05]], [24, [0.17, 0.22, 0.52], [0.070, 0.080, 0.235], [0.01, 0.02, 0.05], [0.02, 0.02, 0.05]],
];
/** Something between two moods: our car changes from the light of its scene to the light of the city. */
export const between = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : Object.fromEntries(Object.keys(b).map(n => [n, Array.isArray(b[n]) ? b[n].map((v, i) => a[n][i] + (v - a[n][i]) * k) : a[n] + (b[n] - a[n]) * k])));
export function mood(h) {
  let i = 0; while (i < LIGHT.length - 2 && LIGHT[i + 1][0] <= h) i++; const a = LIGHT[i], b = LIGHT[i + 1], k = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))), mix = j => a[j].map((v, q) => v + (b[j][q] - v) * k), ramp = (x, y) => { const t = Math.min(1, Math.max(0, (h - x) / (y - x))); return t * t * (3 - 2 * t); };
  const day = (h - 5.5) / 13.6, up = h > 5.35 && h < 19.35, f = up ? Math.min(1, Math.max(0, day)) : ((h - 18.2 + 24) % 24) / 11.6, az = f * Math.PI, el = Math.max(up ? 0.17 : 0.5, (up ? 1.02 : 0.9) * Math.sin(Math.min(1, Math.max(0, f)) * Math.PI));
  const dir = up ? [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * 0.9 + 0.05] : [Math.cos(az * 0.7 + 0.5) * Math.cos(el), Math.sin(el), -0.35 * Math.cos(el)], s0 = mix(2), sun = mix(1);
  const night = h > 12 ? ramp(17.9, 19.4) : 1 - ramp(5.0, 6.2), lit = h > 12 ? 0.68 * ramp(17.4, 20) - 0.24 * ramp(21.8, 24) : 0.44 - 0.34 * ramp(0, 2) + 0.12 * ramp(4.6, 5.6) - 0.22 * ramp(5.6, 7), d = unit(dir), flat = unit([d[0], 0, d[2]]);
  return { soft: { sun: sun.map(v => v * 0.68), s0: s0.map((v, q) => v * [1.46, 1.33, 1.50][q]), bounce: s0.map((v, q) => v * 0.42 + sun[q] * 0.30 * d[1]) }, dir: d, sun, s0, s1: mix(3), s2: mix(4), side: flat, bounce: s0.map((v, q) => v * 0.34 + sun[q] * 0.13 * d[1]), lamp: [1.0, 0.66, 0.34].map(v => v * night * 0.85), night, lit: Math.max(0, lit), expose: 1.28 + night * 0.62 };
}
