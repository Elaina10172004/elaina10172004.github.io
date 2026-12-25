// Paints the finished model. Light, shadow and colour are not worked out for every pixel but for every stroke of the brush: a sheet of
// strokes tells each pixel where the middle of the stroke lies that covers it, and there is looked. Leaves are dabs of one colour each.
import { programs, feed, frame } from '../gl.js';
import { createSwatches, METRES, CELLS } from './swatches.js';
import { paintings } from './pictures.js';
import { HALF, DEEP } from './town.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
`;
/* While it stands in the middle of the city, the model ends at the ground, `uLow`, sinks into the colours of the city by `uDeep`, only what is lit stays warm, and makes way for it pixel by pixel. */
const AMID = `uniform float uGone, uLow, uDeep; vec3 deepen(vec3 c){ float l = dot(c, vec3(.3, .55, .15)), warm = smoothstep(.12, .34, c.r - c.b) * smoothstep(.30, .62, l); vec3 n = mix(vec3(l), c, .55) * vec3(.34, .35, .82); return mix(c, mix(n, c, warm * .85), uDeep); } float bayer(ivec2 p){ int m = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; } return (float(m) + .5) / 64.; }`;
const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
/* The sun: what stands still has a large shadow map that is drawn once, what moves a small one of its own. */
const SUN = `uniform sampler2DShadow uStill, uFast; uniform mat4 uSunView; uniform vec3 uSunDir; uniform bool uFine;
const vec2 TAPS[8] = vec2[](vec2(-.84,.17), vec2(.52,.67), vec2(.18,-.89), vec2(.06,.08), vec2(-.33,-.41), vec2(-.20,.62), vec2(.62,-.39), vec2(.91,.21));      // the first four already lie well around the middle
float sunlit(vec3 P, float soft_, float moving){ vec3 p = (uSunView * vec4(P, 1)).xyz * .5 + .5; float s = 0., f = 0.; for (int i = 0; i < 4; i++) s += texture(uStill, vec3(p.xy + TAPS[i] * soft_, p.z - .00035)); if (uFine) { for (int i = 4; i < 8; i++) s += texture(uStill, vec3(p.xy + TAPS[i] * soft_, p.z - .00035)); s *= .5; } if (moving > 0.) for (int i = 0; i < 4; i++) f += texture(uFast, vec3(p.xy + TAPS[i] * soft_ * 1.2, p.z - .0006)); return s / 4. * (moving > 0. ? f / 4. : 1.); }`;
const HEAVEN = `uniform sampler2D uSky; uniform vec4 uSkyAt; uniform vec3 uSkyTint;
/* the painted sky in the direction d: uSkyAt holds azimuth and height of its lower left corner and its size, all in radians */
vec3 heaven(vec3 d, float blur){ vec2 a = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.))); a.x = mod(a.x - uSkyAt.x + 3.14159, 6.28318) - 3.14159; vec2 u = a / uSkyAt.zw - vec2(0., uSkyAt.y / uSkyAt.w); u.y = clamp(u.y, .012, .985); return pow(textureLod(uSky, vec2(u.x, 1. - u.y), blur).rgb, vec3(2.2)) * uSkyTint; }`;
const TONE = `uniform float uExpose; vec3 tone(vec3 c){ c = 1. - exp(-c * uExpose); c = pow(c, vec3(1. / 2.2)); c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.10); c = mix(c, c * c * (3. - 2. * c), .24); return c + vec3(.105, .085, .185) * pow(1. - c, vec3(4.)); }`;

/* `s`: cosine and sine of the heading, how hard it brakes, how far the nose is up. */
const TURN = `vec3 turnBy(vec3 v, vec4 s){ if (s.w != 0.) { float c = cos(s.w), n = sin(s.w); v = vec3(v.x * c - v.y * n, v.x * n + v.y * c, v.z); } return vec3(v.x * s.x + v.z * s.y, v.y, -v.x * s.y + v.z * s.x); }`;
const OUTSIDE_VERT = HEAD + `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 2) in vec4 aCol; layout(location = 6) in vec2 aUv; layout(location = 7) in vec4 aLook;
layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; layout(location = 5) in vec4 iTint;
invariant gl_Position; uniform mat4 uView; uniform sampler2D uBake; uniform bool uBaked; uniform vec3 uS0, uS1, uS2, uSide, uBounce, uLamp, uLamps[16];
out vec3 vP, vN, vC, vSky; out vec2 vU, vGlow; out float vOpen; flat out uvec2 vPack;
${TURN}
void main(){
  vec3 P = turnBy(aPos * iPlace.w, iSpin) + iPlace.xyz, N = turnBy(aDir.xyz / 127., iSpin); int mat = int(aDir.w + .5) & 15; vPack = uvec2(uint(mat) | uint(aLook.x + .5) << 8 | uint(aLook.y + .5) << 16 | uint(aCol.a * 255. + .5) << 24, floatBitsToUint(max(iSpin.z, 0.))); vP = P; vN = N; vU = aUv / 200.;
  vC = pow(aCol.rgb, vec3(2.2)); if (!uBaked && aLook.w > .5) vC *= iTint.rgb;
  vec4 sh; if (uBaked) sh = texelFetch(uBake, ivec2(gl_VertexID & 511, gl_VertexID >> 9), 0); else { float h = (.5 + .5 * N.y) * mix(.45, 1., smoothstep(0., .9, P.y)); sh = vec4(h, N.x * .3 * h, .33 * (h + N.y * h), N.z * .3 * h); }
  if (int(aLook.x + .5) == 12 && N.y > .25) sh = max(sh, vec4(.40, sh.y, .36, sh.w));      // thin cloth lets light through
  sh *= pow(max(sh.x, .03), -.26); vOpen = sh.x * aLook.z / 255.; sh *= aLook.z / 255.;      // shade is never dull in a painting
  vSky = uS0 * sh.x + uS1 * sh.z + uS2 * max(sh.y * uSide.x + sh.w * uSide.z, 0.) + uBounce * (1. - N.y) * .5 * mix(mix(.35, 1., sh.x), 1.9, smoothstep(-3.7, -7., P.y)); vGlow = vec2(uBaked ? aLook.w / 255. : 0., 0);
  if (iSpin.z < 0.) { vSky = -iSpin.z * (uS0 * (.40 + .16 * N.y) + uBounce * .15); vOpen *= .5; vGlow.x = -iSpin.z * (.46 + .26 * N.y); }      // somebody who stands in a room
  if (uLamp.r > .002) { float l = 0.; for (int i = 0; i < 16; i++) { vec3 d = uLamps[i] - P; float r = dot(d, d); d /= sqrt(r); l += (max(dot(N, d), 0.) * .85 + .15) * smoothstep(.0, .55, d.y) / (r + 7.); } vGlow.y = l * 34. * mix(.55, 1., vOpen); }
  gl_Position = uView * vec4(P, 1);
}`;
/* Inside a house every point knows what the day, the lamps and the fire give it; what the room does (row 2: lamps on, fire, sun on the floor, day), and where doors and other moving things are (rows 0 and 1: hinge and angle, axis and way), stands in a small texture. */
const INSIDE_VERT = HEAD + `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aDir; layout(location = 2) in vec4 aCol; layout(location = 6) in vec2 aUv; layout(location = 7) in vec4 aLook; layout(location = 8) in vec4 aMore;
invariant gl_Position; uniform mat4 uView; uniform sampler2D uState; uniform vec3 uS0, uBounce, uSun, uEye; uniform float uNight;
out vec3 vP, vN, vC, vSky; out vec2 vU, vGlow; out float vOpen; flat out uvec2 vPack;
vec3 about(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
void main(){
  ivec4 own = ivec4(aMore + .5); vec4 pin = texelFetch(uState, ivec2(own.z, 0), 0), axis = texelFetch(uState, ivec2(own.z, 1), 0), here = texelFetch(uState, ivec2(own.x, 2), 0);
  vec3 P = aPos, N = aDir.xyz / 127.; if (own.z > 0) { P = about(P - pin.xyz, axis.xyz, pin.w) + pin.xyz + axis.xyz * axis.w; N = about(N, axis.xyz, pin.w); }
  vec3 e = vec3(aLook.zw, aMore.y) / 255.; e *= e * vec3(1., 2., 2.);
  int mat = own.w > 0 ? 7 : int(aDir.w + .5) & 15; float shine_ = aMore.w / 255. * max(here.x, smoothstep(.35, 1.1, e.z) * here.y);
  vPack = uvec2(uint(mat) | uint(aLook.x + .5) << 8 | uint(aLook.y + .5) << 16 | uint(aCol.a * 255. + .5) << 24, floatBitsToUint(shine_)); vP = P; vN = N; vU = aUv / 200.; vC = pow(aCol.rgb, vec3(2.2));
  float day = 2.0 * pow(max(e.x, .0002), .66) * here.w; vOpen = clamp(day, 0., 1.);
  vSky = day * (uS0 * mix(.92, 1.10, .5 + .5 * N.y) + uBounce * .45) + uSun * here.z * (.30 + 1.1 * sqrt(e.x)) + uS0 * .035; vGlow = vec2(pow(max(e.y, .0001), .80) * 1.05 * here.x, pow(max(e.z, .0001), .85) * here.y);
  gl_Position = uView * vec4(P, 1);
}`;
/* `inside` is for the rooms of a house, `glass` for its windows once one can look into them. */
const WORLD_FRAG = (cut, inside = false, glass = false) => { let text = HEAD + `
in vec3 vP, vN, vC, vSky; in vec2 vU, vGlow; in float vOpen; flat in uvec2 vPack;
uniform sampler2D uStrokes, uPrint, uGround; uniform sampler2DArray uSwatch; uniform float uMetres[${METRES.length}]; uniform vec3 uSide; uniform bool uFloor;
uniform vec3 uSun, uS0, uS1, uS2, uEye, uGold, uPaper, uInk, uWarm, uLamp; uniform vec4 uScan; uniform float uNight, uLit, uTime, uHot, uStroke, uClock; uniform bool uClip; uniform int uSignal[12]; uniform vec4 uTune;
out vec4 color;
${NOISE}${SUN}${HEAVEN}${TONE}${cut ? AMID : ''}
${glass ? 'uniform float uClear, uWithin;' : ''}
float hand(vec2 q, float a, float l, float w){ vec2 d = vec2(sin(a), -cos(a)); float t = clamp(dot(q, d), -.14, l), r = length(q - d * t); return smoothstep(w + .012, w - .004, r * (1. + .5 * t)); }
${inside ? `vec3 about = vec3(0); vec3 air(vec3 d, float blur){ return about * mix(vec3(.30, .27, .29), vec3(.78, .70, .62), smoothstep(-.5, .8, d.y)); }` : `vec3 air(vec3 d, float blur){ return mix(heaven(vec3(d.x, abs(d.y) * .5 + .02, d.z), blur) * .95, uS0 * 1.1 + uS1 * d.y, .25) + uSun * .06 * pow(max(dot(d, uSunDir), 0.), 6.); }`}
void main(){
  vec2 dx = dFdx(vU), dy = dFdy(vU); vec3 px = dFdx(vP), py = dFdy(vP), sx = dFdx(vSky), sy = dFdy(vSky); float s = dot(vP, uScan.xyz) - uScan.w; vec3 N = normalize(vN), V = normalize(uEye - vP); ${glass ? 'if (dot(N, V) < 0.) N = -N;' : ''} ivec4 vWhat = ivec4(vPack.x & 255u, vPack.x >> 8 & 255u, vPack.x >> 16 & 255u, vPack.x >> 24); int mat = vWhat.x;      // material, sample, shine, seed
  ${cut ? `if (uClip && max(abs(vP.x), abs(vP.z)) > ${HALF.toFixed(1)}) discard; if (s > 0. && vP.y < uLow || uGone > 0. && bayer(ivec2(gl_FragCoord.xy)) < uGone) discard;` : ''}
  ${cut ? `if (s < 0. && vP.y < -${(DEEP + 0.03).toFixed(2)}) discard;                                       // the rock below is only there as long as this is a picture
  if (s < 0.) { vec3 c = mix(uPaper, uInk, .018 + .045 * (1. - abs(N.y)) * (.6 + .4 * N.x)); c = mix(c, uGold, (.55 * exp(s * 1.6) + .12 * exp(s * .22)) * uHot); if (s > -.12) c = mix(c, uGold, .9 * uHot); color = vec4(c, step(-9., uLow)); return; }` : ''}      // the plane has passed: blank paper with a hint of form
  /* the stroke that lies here: two sizes, the larger ones coming in one by one as the camera moves away */
  float D = dx.x * dy.y - dx.y * dy.x, foot = max(sqrt(abs(D)), .35 * max(length(dx), length(dy))), l = log2(max(foot * uStroke, 1e-4)), k = floor(l), f = l - k, cell = exp2(k);
  mat2 R = mat2(.92, .39, -.39, .92); vec2 long_ = vec2(1); if (abs(N.y) > .8) { R = mat2(.74, -.67, .67, .74); if (mat == 9 || mat == 10) { vec2 e = normalize(vec2(uSunDir.x, -uSunDir.z) + 1e-4); R = mat2(e.x, -e.y, e.y, e.x); long_ = vec2(2.7, .74); } } vec2 w = R * vU / long_; vec4 a = texture(uStrokes, w / cell / ${CELLS}. + k * .37), b = texture(uStrokes, w / cell / ${2 * CELLS}. + (k + 1.) * .37); if (b.z < f) { a = b; cell *= 2.; }
  vec2 way = ((a.xy - .5) * 4. * cell * long_) * R, step_ = vec2(way.x * dy.y - way.y * dy.x, way.y * dx.x - way.x * dx.y) / (abs(D) < 1e-12 ? 1e-12 : D); float far = length(step_), most = uStroke * 3.; if (far > most) step_ *= most / far;
  vec3 P = vP + px * step_.x + py * step_.y, sky = max(vSky + clamp(sx * step_.x + sy * step_.y, -.25 * vSky, .25 * vSky), 0.); float open = vOpen; if (uFloor && N.y > .9 && vP.y < .35) { vec4 g = texture(uGround, P.xz / 80. + .5); g *= pow(max(g.x, .03), -.26); open = g.x; sky = max(uS0 * g.x + uS1 * g.z + uS2 * max(g.y * uSide.x + g.w * uSide.z, 0.), 0.); } vec2 inner = max(vGlow + clamp(dFdx(vGlow) * step_.x + dFdy(vGlow) * step_.y, -.3 * vGlow, .3 * vGlow), 0.); sky += uWarm * inner.x + uLamp * inner.y;${inside ? ' about = sky;' : ''} float id = a.z, id2 = fract(id * 57.31), id3 = fract(id * 123.7);
  float m = uMetres[vWhat.y]; vec4 grain = textureGrad(uSwatch, vec3(vU / m, float(vWhat.y)), dx / m, dy / m); vec3 base = vC * mix(vec3(1), grain.rgb * 2., uTune.x);
  base *= 1. + (id - .5) * .17 * uTune.y; base *= mix(vec3(1.055, 1., .93), vec3(.95, 1., 1.075), id2 * uTune.y + .5 * (1. - uTune.y));
  float n = dot(N, uSunDir), d = max(n, 0.); if (abs(N.y) < .5) d *= mix(.50, 1.12, smoothstep(.20, .82, d)); float raw = d > 0. ? sunlit(mix(vP, P, .55) + N * .05 + uSunDir * .05, .00050 + .0003 * id3, 1.) : 0., lit = smoothstep(.10, .90, raw + (id3 - .5) * .14);
  vec3 L = uSunDir, H = normalize(L + V), M = reflect(-V, N); float F = pow(1. - max(dot(N, V), 0.), 4.), shine = float(vWhat.z) / 255.;
  if (mat == 9 || mat == 10) {                                              // what traffic does to a street: two smooth tracks in every lane, a dark line of oil between them
    bool ew = abs(P.x) > abs(P.z); vec2 q = ew ? P.zx : P.xz; float arm = smoothstep(13.5, 17., abs(q.y)), at = (abs(q.x) - .4) / 3.3, lane = fract(at) - .5 + (noise(vec2(q.y * .21, floor(at) + (q.x > 0. ? 9. : 2.) + (ew ? 31. : 0.))) - .5) * .10, tyre = exp(-pow((abs(lane) - .235) / .085, 2.)), oil = exp(-pow(lane / .06, 2.)) * noise(vec2(q.y * .7, at * 3.));
    if (mat == 9) { base *= 1. + arm * (.075 * tyre - .12 * oil) + (noise(P.xz * .11) - .5) * .10 + (noise(q * vec2(1.7, .16) + 5.) - .5) * .06 * arm; }
    else { float worn = smoothstep(.56, .92, noise(P.xz * 3.1) * .46 + noise(P.xz * 9.7) * .30 + id * .26 + .12 * tyre * arm); base = mix(base, vec3(.150, .138, .235) * grain.rgb * 2., .05 + .42 * worn); } }
  float gold = smoothstep(.15, .85, d) * lit * smoothstep(.75, .35, uSunDir.y); vec3 light = sky * mix(vec3(1), vec3(.98, .84, .58), gold) + uSun * d * lit * mix(1., .90, gold); if (uFloor && N.y > .9 && vP.y < .35) light += uSun * d * lit * .34 * smoothstep(.75, .30, uSunDir.y); light += uSun * vec3(1., .42, .20) * raw * (1. - raw) * 1.5 * d; vec3 c = base * light;      // the edge of a shadow glows
  if (mat == 9 || mat == 10) { float wet = smoothstep(.36, .78, noise(P.xz * vec2(.13, .34) + 3.) * .72 + noise(P.xz * vec2(.6, 1.1)) * .28 + (id - .5) * .10); vec3 g = air(normalize(M + vec3(0, .10, 0)), 4.5); c += g * (.03 + .62 * F) * wet * (.25 + .75 * open) * (mat == 9 ? 1. : .6) + uSun * lit * pow(max(dot(M, L), 0.), 5.) * .22 * (.5 + wet);
    vec2 e = normalize(uSunDir.xz + 1e-4), q = vec2(dot(P.xz, e), dot(P.xz, vec2(-e.y, e.x))); float near = smoothstep(.55, .10, V.y), ray = noise(q * vec2(.050, .40) + 3.) * .60 + noise(q * vec2(.13, 1.15) + 11.) * .40 + (noise(q * vec2(.42, 4.6) + 5.) - .5) * .30 * near, low = mix(.42, 1., near);      // the low sun rakes over the ground: long warm streaks
    c += uSun * vec3(.165, .126, .090) * smoothstep(mix(.30, .42, near), mix(.78, .66, near), ray + (id - .5) * .07) * lit * low * smoothstep(.75, .30, uSunDir.y) * (mat == 9 ? 1. : .55); }
  else if (mat == 3) {                                                        // print: letters on a board, ink on paper, a poster, the face of a clock
    vec4 t = textureGrad(uPrint, vU / 64., dx / 64., dy / 64.); int kind = vWhat.w;${inside ? ' if (kind == 4) t = vec4(textureGrad(uGround, vU / 64., dx / 64., dy / 64.).rgb, 1.);' : ''} if (kind < 2 && (vU.x < .1 || vU.x > 31.9)) t = vec4(0); vec3 ink = kind == 0 ? vec3(1., .86, .62) : vec3(.030, .022, .075); if (kind > 1) ink = pow(t.rgb / max(t.a, .01), vec3(2.2)); if (kind == 3) { vec2 q = (vU - vec2(50., 8.)) / 7.5; float h = max(hand(q, uClock * .5236, .46, .052), hand(q, uClock * 6.2832, .74, .036)); ink = mix(ink, vec3(.035, .025, .10), h); }
    c = mix(base, ink * (.94 + .12 * a.w), t.a) * light; if (kind == 0) c += ink * t.a * (.10 + uNight * .55); if (kind == 3) c += ink * vec3(1., .84, .56) * (.12 + uNight * 1.3); }
  else if (mat == 1) {                                                        // a window: what is behind it, and the sky on it
    float room = hash(vec2(float(vWhat.w) * .37, 3.1)), on = max(step(room, uLit), step(room, .21) * .8), v = vU.y; vec3 in_ = mix(vec3(.075, .07, .17), vec3(.17, .15, .30), v) * (1. + (id - .5) * .5); float cloth = step(.42, fract(room * 7.3)), side = smoothstep(.30, .27, abs(abs(vU.x - .5) - .5) * (1.25 + .5 * room)) * cloth; in_ = mix(in_, vec3(.42, .36, .40) * (.8 + .4 * sin(vU.x * 60.)), side * .75);
    vec3 q = air(M, 3.); c = in_ * (.5 + light * .55) + q * (.20 + .80 * F) * (.35 + .75 * smoothstep(.35, .7, noise(P.xy * 1.1 + P.zz * .8 + room * 9.)));
    c = mix(c, vec3(1., .56, .22) * (.62 + .5 * v) * (1. - .35 * side), on * (.42 + .5 * uNight)) + uSun * lit * pow(max(dot(N, H), 0.), 90.) * 1.6; }
  else if (mat == 15) { vec2 u = vU; float v = clamp(u.y, 0., 1.), plain = step(90.5, float(vWhat.w)), hang = .50 + .035 * cos(u.x * 25.1), lace = (1. - plain) * smoothstep(hang + .012, hang - .012, u.y), rail = (1. - plain) * smoothstep(.020, .010, abs(u.y - .545));
    vec3 deep = mix(vec3(.17, .065, .040), vec3(.66, .27, .075), smoothstep(-.05, 1., v)) * (.80 + .40 * noise(vec2(u.x * 3.2 + 4., v * 5. + float(vWhat.w)))); deep += vec3(.62, .30, .085) * exp(-dot((u - vec2(.5, 1.02)) * vec2(1.5, 2.1), (u - vec2(.5, 1.02)) * vec2(1.5, 2.1)) * 5.);
    vec3 cloth = vec3(.98, .50, .25) * (.50 + .11 * sin(u.x * 62.) + .42 * v) * (1. - .22 * smoothstep(.10, .03, abs(fract(u.x * 9.) - .5) + abs(fract(u.y * 9.) - .5))); c = mix(deep, cloth, lace); c = mix(c, vec3(.62, .40, .16), rail);
    c = c * (.90 + .25 * uNight) * (.92 + .16 * id) + air(M, 4.) * (.02 + .80 * F) * (.25 + .75 * smoothstep(.45, .75, noise(P.xy * .9 + P.zz * .7))); }
  ${inside ? 'else if (mat == 11 && vWhat.w == 7) { float z = fract((vU.x + vU.y * .75) * .58 + .11), slant = smoothstep(.09, .0, abs(z - .36) - .06) + .7 * smoothstep(.05, .0, abs(z - .55) - .015); c = about * mix(vec3(.40, .37, .46), vec3(.86, .84, .90), smoothstep(-.55, .55, M.y + .18 * sin(M.x * 2.3 + M.z * 3.1))) * .82 + about * .13 * slant; }' : ''}
  else if (mat == 11) { vec3 q = ${inside ? 'air(M, 4.)' : 'mix(heaven(vec3(M.x, abs(M.y) * .45 + .20, M.z), 4.5), uS0 * 1.15, .40)'}; float z = fract((vU.x + vU.y * .75) * .58 + .11), slant = smoothstep(.025, .0, abs(z - .36) - .085) + .8 * smoothstep(.02, .0, abs(z - .51) - .018); c = mix(vec3(.075, .065, .17), base * .9, .35 + .30 * id) * (.45 + light * .55) + q * (.16 + .80 * F) + q * .30 * slant + uSun * lit * pow(max(dot(N, H), 0.), 160.) * 3.; }
  else if (mat == 2) { c = c * (1. - .25 * shine) + air(M, 4.) * shine * (.10 + .75 * F) + uSun * lit * pow(max(dot(N, H), 0.), 40. + 90. * shine) * shine * 1.6; }
  else if (mat == 4) c = mix(base * light * .5 + vec3(1., .70, .36) * .75, mix(vec3(1., .60, .235) * 1.35, vec3(1., .80, .48) * 2.6, smoothstep(20., 70., distance(uEye, vP))), uNight);      // from near one sees that it is warm
  else if (mat == 5) { int i = vWhat.w; c = i > 250 || uSignal[min(i >> 2, 11)] == (i & 3) ? base * base * 2.3 + base * .22 + .015 : base * light * .13; }
  else if (mat == 6) c = mix(c, vec3(1., .94, .80) * 3., uNight * .95 + .08);
  else if (mat == 7) c = base * light * .6 + base * (uintBitsToFloat(vPack.y) * ${inside ? '2.6' : '1.9'} + uNight * .7);
  else if (mat == 12) c = c * mix(1., .55, uNight) + base * uNight * (vWhat.w > 0 ? 1.5 : .42);
  else if (mat == 14) { vec3 r = normalize(M + vec3(noise(P.xz * 2.1 + uTime * .12) - .5, 0., noise(P.xz * 2.1 + 7. - uTime * .1) - .5) * .22); c = vec3(.05, .09, .14) + base * light * .25 + air(r, 2.) * (.35 + .65 * F); }
  else if (shine > 0.) c += air(M, 5.) * shine * F * .8;
  c *= .97 + .07 * a.w * uTune.y; c += vC * uGold * uGold * (exp(-s * .8) * 1.5 + exp(-s * .16) * .16) * uHot;      // paint has a thickness, and the plane throws its own light
  c = tone(c); ${cut ? 'c = deepen(c); ' : ''}if (s < .12) c = mix(c, uGold, .95 * uHot); color = vec4(c, 1.);${glass ? `
  { float t = vP.x * .8 + vP.z * .8 + vP.y * .9, patch_ = smoothstep(.42, .62, noise(vP.xy * vec2(.8, .6) + vP.zz * vec2(.8, .1)) * .7 + noise(vec2(t * 3.1, 2.)) * .3), streak = smoothstep(.10, .03, abs(fract(t * .42) - .5)) * .5 + smoothstep(.03, .01, abs(fract(t * .42 + .13) - .5)) * .5; vec3 q = mix(heaven(vec3(M.x, abs(M.y) * .6 + .05, M.z), 3.), uS0 * 1.2 + uS1 * M.y, .3) * mix(1., .35, uWithin) + uSun * pow(max(dot(N, H), 0.), 60.) * .8;
    float a = clamp((.04 + .13 * patch_ + .11 * streak + .62 * F) * mix(1., .32, uWithin), 0., .9); color = mix(color, vec4(tone(q) * a, a), uClear); }` : ''}
}`; if (inside) text = text.replace('uniform float uNight, uLit', 'uniform float uLit').replaceAll('uNight', '0.'); return text; };

/* A pane one can look through: a breath of the evening sky in a few broad patches. */
const PANE_FRAG = HEAD + `
in vec3 vP, vN; uniform vec3 uSun, uS0, uS1, uEye; uniform vec4 uScan; out vec4 color;
${NOISE}${SUN}${HEAVEN}${TONE}${AMID}
void main(){ if (dot(vP, uScan.xyz) < uScan.w || vP.y < uLow || uGone > 0. && bayer(ivec2(gl_FragCoord.xy)) < uGone) discard; vec3 N = normalize(vN), V = normalize(uEye - vP); if (dot(N, V) < 0.) N = -N; vec3 M = reflect(-V, N), H = normalize(uSunDir + V); float F = pow(1. - max(dot(N, V), 0.), 4.), t = vP.x * .8 + vP.z * .8 + vP.y * .9, patch_ = smoothstep(.42, .62, noise(vP.xy * vec2(.8, .6) + vP.zz * vec2(.8, .1)) * .7 + noise(vec2(t * 3.1, 2.)) * .3), streak = smoothstep(.10, .03, abs(fract(t * .42) - .5)) * .5 + smoothstep(.03, .01, abs(fract(t * .42 + .13) - .5)) * .5; vec3 q = mix(heaven(vec3(M.x, abs(M.y) * .6 + .05, M.z), 3.), uS0 * 1.2 + uS1 * M.y, .3) + uSun * pow(max(dot(N, H), 0.), 60.) * .8; float a = clamp(.05 + .16 * patch_ + .13 * streak + .70 * F, 0., .9); color = vec4(deepen(tone(q)) * a, a); }`;

/* Leaves, blades and petals: every one a dab of a single colour, its tip pointing outwards. */
const LIT_VERT = HEAD + `
layout(location = 0) in vec3 aAt; layout(location = 1) in vec4 aLean; uniform float uRows; out float vLit;
${SUN}
void main(){ vec3 N = normalize(aLean.xyz); vLit = sunlit(aAt + N * .10 + uSunDir * .12, .0007, 0.); gl_Position = vec4((vec2(gl_VertexID & 511, gl_VertexID >> 9) + .5) / vec2(512., uRows) * 2. - 1., 0, 1); gl_PointSize = 1.; }`, LIT_FRAG = HEAD + `in float vLit; out vec4 o; void main(){ o = vec4(vLit); }`;
const SHUT = [0, 0, 1, 0];                                         // leaves that hang on nothing that turns
const DAB_VERT = (inside = false) => HEAD + `
${inside ? 'layout(location = 4) in vec4 aRoom; uniform sampler2D uState;' : ''}layout(location = 0) in vec3 aAt; layout(location = 1) in vec4 aLean; layout(location = 2) in vec4 aTint; layout(location = 3) in vec4 aForm;      // place; which way it looks and a number of its own; colour and kind; size, width, openness, how loose it hangs
uniform mat4 uView; uniform vec3 uRight, uUp, uEye, uSun, uS0, uS1, uS2, uSide, uBounce, uGold; uniform vec4 uScan; uniform float uTime, uWind, uGrow, uHot, uNight, uAway, uLow; uniform bool uCast; uniform vec3 uSunDir; uniform sampler2D uReach;
${inside ? '' : 'uniform vec4 uHung;      // the door it hangs on: where its hinge is, and how far it stands open (cosine and sine)\n'}out vec3 vT; flat out vec3 vC;
${TONE}
void main(){
  vec3 N = normalize(aLean.xyz), at = aAt; ${inside ? '' : 'vec2 arm = aAt.xz - uHung.xy; at.xz = uHung.xy + vec2(arm.x * uHung.z + arm.y * uHung.w, arm.y * uHung.z - arm.x * uHung.w); N.xz = vec2(N.x * uHung.z + N.z * uHung.w, N.z * uHung.z - N.x * uHung.w); '}float own = aLean.w * .5 + .5, s = dot(at, uScan.xyz) - uScan.w; float form = floor(aTint.a * 255. + .5); bool lies = form > 127.5; if (lies) form -= 128.; if (!uCast && (s < 0. || at.y < uLow || form < 3.5 && dot(N, normalize(uEye - at)) < uAway) || uCast && lies) { gl_Position = vec4(2, 2, 2, 1); return; }      // a tuft on the far side of its crown is hidden by it
  vec2 u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., tip = vec2(dot(N, uRight), dot(N, uUp)) * 1.35 + vec2(cos(own * 37.7), sin(own * 37.7)) * .55; float loose = aForm.w, swing = uTime * (1.1 + own) + aAt.x * .7 + aAt.z * .5 + own * 9.; tip += loose * vec2(sin(swing), cos(swing * .8)) * (.10 + .10 * uWind); vec3 right = uRight, up = uUp; if (lies) { right = vec3(1, 0, 0); up = vec3(0, 0, 1); tip = vec2(cos(own * 37.7), sin(own * 37.7)); right.y = -N.x; up.y = -N.z; } tip = normalize(tip + 1e-4); vec2 q = vec2(-tip.y, tip.x) * u.x * aForm.y + tip * u.y;
  float size = aForm.x * uGrow; vec3 P = at + (right * q.x + up * q.y) * size + vec3(sin(swing * .6), 0., cos(swing * .5)) * loose * .02; gl_Position = uView * vec4(P, 1); vT = vec3(u * .5 + .5, form); if (uCast) return;
  float n = dot(N, uSunDir), d = pow(clamp(n * .62 + .38, 0., 1.), 1.5), lit = texelFetch(uReach, ivec2(gl_InstanceID & 511, gl_InstanceID >> 9), 0).r * d, open = aForm.z; vec3 base = pow(aTint.rgb, vec3(2.2));
  vec3 sky = ${inside ? 'vec3(0); { vec4 here = texelFetch(uState, ivec2(int(aRoom.w + .5), 2), 0); vec3 e = aRoom.xyz / 255.; e *= e * vec3(1., 2., 2.); open = min(1., 2. * pow(max(e.x, .0002), .66) * here.w); sky = (uS0 * open * 1.05 + uSun * here.z * (.30 + 1.1 * sqrt(e.x)) + vec3(1.30, .80, .40) * pow(max(e.y, .0001), .80) * here.x + vec3(1.60, .62, .20) * e.z * here.y + uS0 * .035) * (.82 + .18 * N.y); }' : '(uS0 * (.55 + .45 * N.y) + uS1 * N.y * .5 + uS2 * max(dot(N, uSide), 0.) * .8 + uBounce * (1. - N.y) * .4) * open;'} float sun = smoothstep(.05, .42, lit); base = mix(${inside ? 'base * vec3(.94, 1., 1.06)' : 'base * vec3(.70, .92, 1.45) + vec3(.004, .010, .022)'}, base * vec3(1.42, 1.16, .74), sun); base *= .88 + .24 * own;
  vec3 c = base * (max(sky, vec3(.002)) + uSun * lit * 1.06 * mix(.55, 1., open)); c += base * uGold * uGold * (exp(-s * .8) * 1.5 + exp(-s * .16) * .16) * uHot; vC = tone(c);
}`;
const DAB_FRAG = HEAD + `in vec3 vT; flat in vec3 vC; uniform sampler2DArray uDabs; out vec4 color; ${AMID} void main(){ if (uGone > 0. && bayer(ivec2(gl_FragCoord.xy)) < uGone) discard; vec4 t = texture(uDabs, vT); float a = clamp((t.a - .5) / max(fwidth(t.a), .02) + .5, 0., 1.); if (a < .3) discard; color = vec4(deepen(vC * (.90 + .20 * t.r)), a); }`;
const CAST_VERT = HEAD + `layout(location = 0) in vec3 aPos; layout(location = 3) in vec4 iPlace; layout(location = 4) in vec4 iSpin; uniform mat4 uView; ${TURN} void main(){ gl_Position = uView * vec4(turnBy(aPos * iPlace.w, iSpin) + iPlace.xyz, 1); }`, CAST_FRAG = HEAD + `void main(){}`;
const LEAF_CAST = HEAD + `in vec3 vT; flat in vec3 vC; uniform sampler2DArray uDabs; void main(){ if (texture(uDabs, vT).a < .5) discard; }`;
/* The dabs themselves: a tuft of leaves, a single leaf, a blade of grass, a blossom … */
const FULL = HEAD + `void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const FORM_FRAG = HEAD + `uniform int uKind; out vec4 o;
${NOISE}
float leaf(vec2 p, vec2 at, float turn, float l, float w){ p -= at; p = vec2(p.x * cos(turn) + p.y * sin(turn), -p.x * sin(turn) + p.y * cos(turn)); float t = p.y / l; if (t < 0. || t > 1.) return -1.; float half_ = w * pow(sin(3.14159 * pow(t, .8)), .8); return half_ - abs(p.x) + (noise(p * 40.) - .5) * .02; }
float egg(vec2 p, vec2 at, float turn, vec2 r){ p -= at; p = vec2(p.x * cos(turn) + p.y * sin(turn), -p.x * sin(turn) + p.y * cos(turn)) / r; return (1. - length(p)) * min(r.x, r.y); }
void main(){ vec2 p = gl_FragCoord.xy / 128. * 2. - 1.; float d = -1., v = .5; int k = uKind;
  if (k < 4) { d = egg(p, vec2(0, -.18), 0., vec2(.46, .50)); v = .42; int n = 6 + k / 2; for (int i = 0; i < n; i++) { float f = float(i), h = hash(vec2(f, float(k) + 2.)), h2 = hash(vec2(f + 7., float(k) + 5.)), t = (f / float(n - 1) - .5) * 4.2 + (h - .5) * .35; float q = egg(p, vec2(sin(t), cos(t)) * (.46 + .12 * h2) + vec2(0, -.12), -t, vec2(.20 + .06 * h, .32 + .10 * h2)); if (q > 0. && q > d * .35) v = .30 + .55 * h2 + .15 * p.y; d = max(d, q); } }                                     // tufts of round leaves
  else if (k < -4) { int n = 5 + k; for (int i = 0; i < n; i++) { float f = float(i), h = hash(vec2(f, float(k) + 2.)), t = (f / float(n - 1) - .5) * 2.5 + (h - .5) * .5; float q = leaf(p, vec2((h - .5) * .5, -.92 + .62 * hash(vec2(f, 9. + float(k)))), t, .95 + .45 * h, .17 + .10 * h); if (q > 0.) v = .25 + .6 * hash(vec2(f, 4.)) + .25 * p.y; d = max(d, q); } }                                     // tufts
  else if (k == 4) { d = leaf(p, vec2(0, -.95), 0., 1.9, .52); v = .5 + .3 * p.x; }
  else if (k == 5) { for (int i = 0; i < 6; i++) { float f = float(i), h = hash(vec2(f, 5.)); float bend = (h - .5) * 1.1 * (p.y + 1.) * .5, q = .085 * (1. - (p.y + 1.) * .5 / (.55 + .45 * h)) - abs(p.x - (f - 2.5) * .19 - bend); if (q > 0.) v = .3 + .5 * h + .2 * p.y; d = max(d, q); } }                      // grass
  else if (k == 6) { for (int i = 0; i < 5; i++) { float t = float(i) * 1.2566; vec2 q = p - vec2(cos(t), sin(t)) * .48; float e = .44 - length(q); if (e > d) { d = e; v = .55 + .35 * hash(vec2(t, 1.)); } } if (length(p) < .24) v = 0.; }                                                                                            // blossom
  else { float r = length(p * vec2(1., 1.1)), e = .80 + .16 * noise(vec2(atan(p.y, p.x) * 2.2, 3.)) - r; d = e; v = .5 + .4 * (noise(p * vec2(3., 14.)) - .5) + .2 * p.y; }                                                                                                                                                                     // a round dab
  o = vec4(vec3(v), clamp(d * 9. + .5, 0., 1.)); }`;

/* What lies behind the model: the painted sky, by direction while the camera is low, as a backdrop once it looks down. */
/* The sky is painted at sunset. By day (uHour.x) and at night (.y) every stroke stays where it is and gets another colour: what is warm there is cloud, the rest is the sky behind. */
const DYE_FRAG = HEAD + `uniform sampler2D uPic; uniform vec2 uHour; out vec4 o; void main(){ vec3 t = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0).rgb; float l = dot(t, vec3(.30, .59, .11)), m = smoothstep(-.10, .26, t.r - t.b), a = smoothstep(.34, .80, l), b = smoothstep(.50, .90, l);
  vec3 day = mix(mix(vec3(.31, .55, .90), vec3(.64, .82, .98), a), mix(vec3(.78, .86, .97), vec3(1., .99, .96), b), m), night = mix(mix(vec3(.060, .065, .21), vec3(.13, .15, .40), a), mix(vec3(.17, .18, .43), vec3(.42, .46, .76), b), m);
  o = vec4(mix(mix(t, day, uHour.x), night, uHour.y), 1); }`;
const DOME_FRAG = HEAD + `uniform vec3 uX, uY, uZ, uDisc; uniform vec2 uPx, uHour, uDrift; uniform vec4 uStage, uPale; uniform float uStroke; uniform vec2 uAfoot; uniform sampler2D uStrokes; out vec4 o;
${NOISE}${HEAVEN}
/* The same picture as a whole sky, for somebody who stands in it and can look anywhere (uAfoot: 1, and where the sun is): it goes from the sun to a quarter turn beside it, and mirrored on; overhead its streaks lie on
   a ceiling and run towards the horizon, below there is a sea of clouds. */
vec3 leaf(vec2 u, float b){ return pow(textureLod(uSky, vec2(u.x, 1. - u.y), b).rgb, vec3(2.2)); }
float fold(float v){ return abs(fract(v * .5 + .5) * 2. - 1.); }
vec3 vault(vec3 d){
  float az = atan(d.z, d.x) - uAfoot.y, h = asin(clamp(d.y, -1., 1.)), away = .5 - .5 * cos(az), ca = cos(uAfoot.y), sa = sin(uAfoot.y); vec2 q = vec2(d.x * ca + d.z * sa, d.z * ca - d.x * sa);      // q.x: towards the sun
  vec3 low = leaf(vec2(az / 1.5708, clamp((h + .055) / 1.0472, .010, .975)), 0.); float gold = smoothstep(.02, .42, low.r - low.b); low = mix(low, low * vec3(.90, .71, 1.08) + vec3(.02, .02, .06), gold * smoothstep(.30, .95, away) * .85);
  vec2 p = q / max(d.y, .24); vec3 high = leaf(vec2(p.y * .30 + p.x * .06 + .35, .62 + .34 * fold(p.x * .36 + .2)), 0.); high = mix(high, high * vec3(.80, .74, 1.02), .35);
  float k = smoothstep(.60, .98, h + .30 * (noise(p * vec2(2.2, 5.)) - .5)); vec3 c = mix(low, high, k);
  if (d.y < .0) { float t = 1. / max(-d.y, .035); vec2 s = q * t; vec3 sea = leaf(vec2(s.y * .085 + s.x * .02 + .1, .07 + .30 * fold(s.x * .10)), clamp(log2(t) - 2.6, 0., 4.)); sea = mix(sea * vec3(.80, .70, .98), vec3(.42, .27, .52), .22); c = mix(c, sea, smoothstep(.015, .20, -d.y)); }
  return c * uSkyTint; }
/* Stars, a few in every row of the sky; edge: how wide a pixel is there. */
vec3 stars(vec3 d, float edge){ float h = asin(clamp(d.y, -1., 1.)) * 17., row = floor(h), many = max(floor(cos(row / 17.) * 74.), 1.), x = (atan(d.z, d.x) / 6.28319 + .5) * many, cell = floor(x), a = hash(vec2(cell + 3., row * 1.7 + 9.)), b = hash(vec2(row * 2.3 + 1., cell * 1.3 + 5.)); if (a < .42) return vec3(0);
  vec2 v = (vec2(x - cell, h - row) - vec2(.25 + .5 * b, .25 + .5 * fract(a * 7.3))) * vec2(cos(row / 17.) * 6.28319 / many, 1. / 17.); float size = mix(.0016, .0046, pow(fract(b * 9.7), 5.)) + edge * .6, r = pow(pow(abs(v.x) / size, .72) + pow(abs(v.y) / size, .72), 1.39); return mix(vec3(.80, .88, 1.), vec3(1., .90, .72), fract(a * 23.)) * (smoothstep(1.15, .55, r) + .20 * exp(-length(v) / size * .9)) * (.55 + .45 * fract(b * 31.)); }
void main(){ vec2 g = gl_FragCoord.xy, e = mix(vec2(3.1, .92), vec2(5.6, 2.0), uStage.w) * uStroke; const mat2 M = mat2(.906, -.423, .423, .906); vec4 a = texture(uStrokes, (M * (g + uDrift * uPx)) / e / ${CELLS}.); vec2 g0 = g; g += ((a.xy - .5) * 4. * e * vec2(.42, .50)) * M;      // long strokes, all of them rising to the right
  vec2 n = g / uPx * 2. - 1.; vec3 r = normalize(uX * n.x + uY * n.y + uZ), c = uAfoot.x > 0. ? vault(r) : heaven(r, 0.);
  vec2 n0 = g0 / uPx * 2. - 1.; float sun = acos(clamp(dot(normalize(uX * n0.x + uY * n0.y + uZ), normalize(uDisc)), -1., 1.)) + (a.z - .5) * .0008; c = mix(c, mix(mix(vec3(1., .72, .36), vec3(1., .95, .78), uHour.x), vec3(.30, .36, .80), uHour.y), .55 * exp(-sun * 13.)); c = mix(c, mix(vec3(1., .93, .66), vec3(.90, .93, 1.), uHour.y), smoothstep(.0315, .0295, sun)); if (uAfoot.x > 0. && uHour.y > .25) { vec3 d = normalize(uX * n0.x + uY * n0.y + uZ); if (d.y > .02) c += stars(d, length(uY) / uPx.y) * smoothstep(.25, 1., uHour.y) * smoothstep(.02, .22, d.y) * smoothstep(.115, .030, dot(c, vec3(.3, .59, .11))) * smoothstep(.05, .12, sun); }      // only where no cloud is
  if (uStage.w > 0.) { vec2 u = (g / uPx - .5) * uStage.xy + .5 + uDrift; vec3 b = pow(textureLod(uSky, vec2(u.x, 1. - u.y), 0.).rgb, vec3(2.2)) * uSkyTint; float left = smoothstep(.62, .16, g.x / uPx.x) * uStage.z, k = uPale.a * mix(.44, .97, left); float bare = smoothstep(.30, .10, dot(b, vec3(.3, .59, .11))); b = mix(b, pow(uPale.rgb, vec3(2.2)) * (1. + .10 * (a.z - .5)), k); if (uHour.y > .25) b += stars(normalize(vec3((n0.x + uDrift.x * 2.) * .62 * uPx.x / uPx.y, .50 + n0.y * .46 + uDrift.y, 1.)), .9 / uPx.y) * smoothstep(.35, 1., uHour.y) * bare * .85; c = mix(c, b, uStage.w); }
  c = pow(c, vec3(1. / 2.2)); c *= 1. + (a.z - .5) * mix(.045, .030, uStage.w); o = vec4(c, 1); }`;

/* The last hand: a glow around what is bright, large areas set off against each other, and the tooth of the paper. */
const SOFT_FRAG = HEAD + `uniform sampler2D uPic; uniform vec2 uStep, uMost; uniform float uCut; out vec4 o; void main(){ vec2 u = gl_FragCoord.xy * uStep, h = uStep * .25; vec4 c = vec4(0); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec4 q = texture(uPic, min(u + (vec2(x, y) * 2. - 1.) * h, uMost)); q.rgb *= mix(1., smoothstep(uCut, 1., max(q.r, max(q.g, q.b))), step(.001, uCut)); c += q * .25; } o = c; }`;
const COPY_FRAG = HEAD + `uniform sampler2D uPic; out vec4 o; void main(){ o = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); }`;
const BLUR_FRAG = HEAD + `uniform sampler2D uPic; uniform vec2 uStep, uPx; out vec4 o; void main(){ vec2 u = gl_FragCoord.xy / uPx; vec4 c = texture(uPic, u) * .1964; for (int i = 0; i < 2; i++) { vec2 d = uStep * (i == 0 ? 1.4118 : 3.2941); c += (texture(uPic, u + d) + texture(uPic, u - d)) * (i == 0 ? .2969 : .0945); } o = c; }`;
const LAST_FRAG = HEAD + `uniform sampler2D uPic, uGlow, uWide; uniform vec2 uPx, uMost; uniform float uGrain, uPart, uBare; uniform vec4 uTune; out vec4 o;
${NOISE}
/* the sheet was painted a little smaller: enlarged without going soft (Catmull and Rom, in five looks) */
vec4 larger(vec2 g){ vec2 s = 1. / uPx, m = floor(g - .5) + .5, f = g - m, a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), k = b + c; vec2 M = m + c / k, A = m - 1., D = m + 2.;
  #define LOOK(x, y) texture(uPic, min(vec2(x, y) * s, uMost))
  float e = k.x * a.y, l = a.x * k.y, z = k.x * k.y, r = d.x * k.y, h = k.x * d.y; vec4 q = LOOK(M.x, A.y) * e + LOOK(A.x, M.y) * l + LOOK(M.x, M.y) * z + LOOK(D.x, M.y) * r + LOOK(M.x, D.y) * h; return clamp(q / (e + l + z + r + h), 0., 1.); }
void main(){ vec4 c0 = uPart < 1. ? larger(gl_FragCoord.xy * uPart) : texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); vec3 c = c0.rgb; float on = c0.a; vec2 u = gl_FragCoord.xy / uPx;
  vec3 g = texture(uGlow, u).rgb, w = texture(uWide, u).rgb; float much = smoothstep(.0, .5, on); c += (c - w) * .10 * much; c = 1. - (1. - clamp(c, 0., 1.)) * (1. - g * .34 * much);
  float tooth = noise(gl_FragCoord.xy / uGrain * vec2(.9, 1.1)) * .6 + noise(gl_FragCoord.xy / uGrain * 2.3) * .4 - .5; c *= 1. + tooth * .050 * much * uTune.w; o = vec4(mix(c, c0.rgb, uBare), 1); }`;

const FORMS = 8;

export async function createPainter(gl, { sky, signs, early = false }) {
  /* what is indoors has programs of its own; where houses are furnished in advance they are compiled along with the others, so that the rehearsal can use them once */
  let rooms = null, asked = null, ready = null, whole = false; const inner = () => asked ??= programs(gl, [[INSIDE_VERT, WORLD_FRAG(false, true)], [OUTSIDE_VERT, WORLD_FRAG(false, false, true)], [INSIDE_VERT, PANE_FRAG], [DAB_VERT(true), DAB_FRAG]]).then(([solid, glass, clear, dab]) => { rooms = { solid, glass, clear, dab }; }); if (early) inner().catch(() => {});
  const [world, piece, pane, dab, reach, cast, leafCast, forms, dome, soft, blur, last, copy, dye] = await programs(gl, [[OUTSIDE_VERT, WORLD_FRAG(false)], [OUTSIDE_VERT, WORLD_FRAG(true)], [OUTSIDE_VERT, PANE_FRAG], [DAB_VERT(), DAB_FRAG], [LIT_VERT, LIT_FRAG], [CAST_VERT, CAST_FRAG], [DAB_VERT(), LEAF_CAST], [FULL, FORM_FRAG], [FULL, DOME_FRAG], [FULL, SOFT_FRAG], [FULL, BLUR_FRAG], [FULL, LAST_FRAG], [FULL, COPY_FRAG], [FULL, DYE_FRAG]]), bare = gl.createVertexArray();
  const { strokes, samples, fill, rest } = await createSwatches(gl, early), UNIT = { print: 2, strokes: 3, samples: 4, still: 5, sky: 6, dabs: 8, pic: 9, glow: 10, wide: 13, ground: 14, reach: 16, state: 17, wall: 18 }, bind = (unit, target, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); };
  const dabs = gl.createTexture(); { bind(UNIT.dabs, gl.TEXTURE_2D_ARRAY, dabs); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, gl.RGBA8, 128, 128, FORMS); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 128, 128); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(forms.p); gl.bindVertexArray(bare); for (let i = 0; i < FORMS; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, dabs, 0, i); gl.uniform1i(forms.u.uKind, i); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(forms.p); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); }
  await frame(); const wide = [sky.width, sky.height], heavens = await feed(gl, UNIT.sky, sky); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT); let air = heavens, dyed = null; await frame(); const prints = await feed(gl, UNIT.print, signs), sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4); let floor = null;
  let still = null, stillAt = '', order = 0, W = 0, H = 0, W0 = 0, H0 = 0, easel = null; const pic = {}, tune = { v: [1, 1, 1, 1], stroke: 5.5, glow: 1 };
  let next = null, opened = '', hung = null;                       // shadows laid out in advance for a house that is about to be opened; the paintings for the walls
  const room = size => { const t = gl.createTexture(); bind(UNIT.still, gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, size }; };
  const sheet = (name, w, h, filter = gl.LINEAR) => { let p = pic[name]; if (p && p.w === w && p.h === h) return p; if (!p) p = pic[name] = { t: gl.createTexture(), f: gl.createFramebuffer() }; p.w = w; p.h = h; bind(UNIT.pic, gl.TEXTURE_2D, p.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return p; };
  const screen = () => { gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); }, put = (u, list) => { for (const [n, v] of list) if (u[n]) (v.length === 4 ? gl.uniform4fv(u[n], v) : v.length === 2 ? gl.uniform2fv(u[n], v) : gl.uniform3fv(u[n], v)); }, num = (u, list) => { for (const [n, v] of list) if (u[n]) gl.uniform1f(u[n], v); };

  const SPAN = 0.746, LEFT = 0.66;                       // the sky's picture covers this much of the way round and begins here (radians)
  const skies = (u, s) => { gl.uniform1i(u.uSky, UNIT.sky); gl.uniform4f(u.uSkyAt, LEFT, -0.062, SPAN, SPAN / 1.5); gl.uniform3fv(u.uSkyTint, s.tint); };
  function lights(p, s, sun) {
    const { u } = p, m = s.mood.soft ? { ...s.mood, ...s.mood.soft } : s.mood; gl.uniformMatrix4fv(u.uView, false, s.view); gl.uniformMatrix4fv(u.uSunView, false, sun); gl.uniform1i(u.uStill, UNIT.still); gl.uniform1i(u.uFast, 0); gl.uniform1i(u.uFine, s.far ? 0 : 1);
    put(u, [['uSunDir', m.dir], ['uSun', m.sun], ['uS0', m.s0], ['uS1', m.s1], ['uS2', m.s2], ['uSide', m.side], ['uBounce', m.bounce], ['uLamp', m.lamp], ['uEye', s.eye], ['uGold', s.gold], ['uPaper', s.paper], ['uInk', s.ink], ['uScan', s.scan]]); if (u.uWarm) gl.uniform3f(u.uWarm, 1.30, 0.80, 0.40); num(u, [['uNight', m.night], ['uLit', m.lit], ['uExpose', m.expose], ['uTime', s.time], ['uHot', s.hot]]); if (u.uTune) gl.uniform4fv(u.uTune, tune.v);
  }
  const POSE = () => { gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 1, 1, 1, 0); };
  const run = m => { gl.bindVertexArray(m.vao); if (m.inst) { if (m.n) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.n); } else { POSE(); for (const [at, n] of m.runs ?? [[0, m.count]]) if (n) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); } };

  /** The small paintings for the walls indoors: painted a few at a time, and handed over in strips. */
  async function gallery() {
    const size = Math.min(innerWidth, innerHeight) < 600 ? 1024 : 2048, work = paintings(size); let sheet_; for (let i = 1; !(sheet_ = work.next()).done; i++) if (i % 6 === 0) await frame();
    const c = sheet_.value, t = gl.createTexture(), on = () => bind(UNIT.wall, gl.TEXTURE_2D, t), n = size / 8, strip = Object.assign(document.createElement('canvas'), { width: size, height: n }), g = strip.getContext('2d'); on(); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.log2(size), gl.RGBA8, size, size);
    for (let y = 0; y < size; y += n) { await frame(); g.drawImage(c, 0, -y); on(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip); }
    await frame(); on(); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4); hung = t; c.width = strip.width = 1;
  }

  let blank = true;
  return {
    tune, UNIT,
    /** Paint the samples, once. */
    prime() { if (!blank) return; blank = false; fill(); },
    /** Dabs, 28 bytes each: place, lean, tint and form. */
    greens(d) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.data, gl.STATIC_DRAW); const S = 28; for (const [i, n, type, norm, at] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20], ...(d.inside ? [[4, 4, gl.UNSIGNED_BYTE, false, 24]] : [])]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, S, at); gl.vertexAttribDivisor(i, 1); }
      const dots = gl.createVertexArray(); gl.bindVertexArray(dots); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, S, 12); gl.bindVertexArray(null);
      const rows = Math.ceil(d.n / 512), lit = gl.createTexture(), f = gl.createFramebuffer(); bind(UNIT.reach, gl.TEXTURE_2D, lit); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 512, rows); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { vao, dots, lit, f, rows, n: d.n, buffers: [b] }; },
    /** Give back what a plant list or a mesh has taken. */
    drop(...what) { for (const g of what) { if (!g) continue; for (const v of [g.vao, g.dots, g.wire]) if (v) gl.deleteVertexArray(v); for (const b of g.buffers ?? []) gl.deleteBuffer(b); if (g.lit) gl.deleteTexture(g.lit); if (g.f) gl.deleteFramebuffer(g.f); } },
    /** Programs and samples for what is indoors: made once, when somebody is about to look there. */
    get furnished() { return whole; }, furnish() { return ready ??= Promise.all([inner(), rest(), gallery()]).then(() => { whole = true; }); },
    /** Everything the programs read from has to be in its place again: others use the same slots. */
    lay() { bind(UNIT.strokes, gl.TEXTURE_2D, strokes); bind(UNIT.samples, gl.TEXTURE_2D_ARRAY, samples); bind(UNIT.dabs, gl.TEXTURE_2D_ARRAY, dabs); bind(UNIT.sky, gl.TEXTURE_2D, air); bind(UNIT.print, gl.TEXTURE_2D, prints); if (hung) bind(UNIT.wall, gl.TEXTURE_2D, hung); if (floor) bind(UNIT.ground, gl.TEXTURE_2D, floor); if (still) bind(UNIT.still, gl.TEXTURE_2D, still.t); },
    /** The light on the ground, measured from above: a texture over the whole slab. */
    set floor(t) { gl.deleteTexture(floor); floor = t; },
    /** The shadows of leaves, seen from `dir`; with `part` below 1 only so many of them, each that much larger. */
    shade(view, dir, greens, part = 1) {
      if (!greens.length) return; bind(UNIT.dabs, gl.TEXTURE_2D_ARRAY, dabs); gl.useProgram(leafCast.p); const u = leafCast.u; gl.uniformMatrix4fv(u.uView, false, view); gl.uniform1i(u.uDabs, UNIT.dabs); gl.uniform1i(u.uReach, UNIT.reach); gl.uniform1i(u.uCast, 1); const l = Math.hypot(dir[0], dir[2]) || 1, x = [dir[2] / l, 0, -dir[0] / l], y = [dir[1] * x[2] - dir[2] * x[1], dir[2] * x[0] - dir[0] * x[2], dir[0] * x[1] - dir[1] * x[0]];
      put(u, [['uRight', x], ['uUp', y]]); num(u, [['uGrow', 1 / Math.sqrt(part)], ['uTime', 0], ['uWind', 0]]); gl.uniform4fv(u.uHung, SHUT); for (const g of greens) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(g.n * part)); }
    },
    /** The sky in the colours of the hour; painted over again only when the hour has moved on. At sunset it is the picture itself. */
    dye([day, night] = [0, 0]) {
      if (day + night < 0.004) { air = heavens; return; }
      if (!dyed) { dyed = { t: gl.createTexture(), f: gl.createFramebuffer(), day: -9, night: -9 }; bind(UNIT.sky, gl.TEXTURE_2D, dyed.t); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(...wide))), gl.RGBA8, ...wide); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, dyed.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dyed.t, 0); }
      air = dyed.t; if (Math.abs(day - dyed.day) + Math.abs(night - dyed.night) < 0.004) return; dyed.day = day; dyed.night = night;
      gl.bindFramebuffer(gl.FRAMEBUFFER, dyed.f); gl.viewport(0, 0, ...wide); gl.disable(gl.DEPTH_TEST); gl.useProgram(dye.p); bind(UNIT.pic, gl.TEXTURE_2D, heavens); gl.uniform1i(dye.u.uPic, UNIT.pic); gl.uniform2f(dye.u.uHour, day, night); screen(); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(UNIT.sky, gl.TEXTURE_2D, dyed.t); gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** The shadows of what stands still; drawn again only when the sun has moved or a house (`open`: their numbers) has been opened; when one is closed they can stay. */
    settle(...what) { for (const _ of this.settling(...what)); },
    /** The same bit by bit, for a time when nobody waits for it: a picture that needs them in the meantime settles them itself, and the rest is not needed any more. */
    *settling(sun, dir, list, greens, size, { base = `${list.length}:${greens.length}`, open = '', ahead = false, fresh = greens } = {}) {
      const key = `${dir.map(v => v.toFixed(4))}/${base}`; if (key === stillAt && still?.size === size && [...open].every(h => opened.includes(h))) return true; const mine = ++order; let map; if (ahead) { if (next && next.size !== size) { gl.deleteTexture(next.t); gl.deleteFramebuffer(next.f); next = null; } map = next ??= room(size); } else { stillAt = ''; if (still && still.size !== size) { gl.deleteTexture(still.t); gl.deleteFramebuffer(still.f); still = null; } map = still ??= room(size); } this.lay();
      const on = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, map.f); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); }, off = () => { gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }, MOST = 693000, stop = () => mine !== order;
      on(); gl.clear(gl.DEPTH_BUFFER_BIT); for (const m of list) for (const [from, n] of m.casts ?? m.runs ?? [[0, m.count]]) for (let a = 0; a < n; a += MOST) { on(); gl.useProgram(cast.p); gl.uniformMatrix4fv(cast.u.uView, false, sun); gl.bindVertexArray(m.vao); POSE(); gl.drawElements(gl.TRIANGLES, Math.min(MOST, n - a), gl.UNSIGNED_INT, (from + a) * 4); off(); if (n > 9000) { yield; if (stop()) return false; } }
      on(); this.shade(sun, dir, greens); off(); yield; if (stop()) return false; if (ahead) [still, next] = [next, still]; stillAt = key; opened = open; bind(UNIT.still, gl.TEXTURE_2D, still.t);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(reach.p); const u = reach.u; gl.uniformMatrix4fv(u.uSunView, false, sun); gl.uniform3fv(u.uSunDir, dir); gl.uniform1i(u.uStill, UNIT.still); gl.uniform1i(u.uFine, 1); for (const g of fresh) { gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, 512, g.rows); gl.uniform1f(u.uRows, g.rows); gl.bindVertexArray(g.dots); gl.drawArrays(gl.POINTS, 0, g.n); } gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true;
    },
    /** The sky, wherever nothing stands in front of it. */
    dome(s) { gl.useProgram(dome.p); const u = dome.u; skies(u, s); gl.uniform1i(u.uStrokes, UNIT.strokes); put(u, [['uX', s.behind[0]], ['uY', s.behind[1]], ['uZ', s.behind[2]], ['uDisc', s.disc], ['uPx', [W, H]], ['uStage', s.stage], ['uPale', s.pale ?? [1, 1, 1, 0]], ['uHour', s.heaven ?? [0, 0]], ['uDrift', s.drift ?? [0, 0]], ['uAfoot', s.afoot ?? [0, 0]]]); num(u, [['uStroke', tune.stroke * s.ratio]]); gl.depthRange(1, 1); screen(); gl.depthRange(0, 1); },
    /** What has a surface: `fixed` stands still and has its own measured light in `uBake`, `moving` does not. */
    world(s, sun, fixed, moving, cut) {
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
      for (const [p, list, own] of [[cut ? piece : world, fixed, 1], [piece, moving, 0]]) { if (!list.length) continue; gl.useProgram(p.p); const { u } = p; lights(p, s, sun); skies(u, s); gl.uniform1i(u.uStrokes, UNIT.strokes); gl.uniform1i(u.uSwatch, UNIT.samples); gl.uniform1i(u.uPrint, UNIT.print); gl.uniform1i(u.uGround, floor ? UNIT.ground : UNIT.print); gl.uniform1i(u.uFloor, own && floor ? 1 : 0); gl.uniform1i(u.uBake, 1); gl.uniform1fv(u.uMetres, METRES); gl.uniform3fv(u.uLamps, s.lamps); gl.uniform1iv(u.uSignal, s.signals); num(u, [['uStroke', tune.stroke * s.ratio], ['uClock', s.hour], ['uLow', s.low ?? -99], ['uGone', s.gone ?? 0], ['uDeep', s.deep ?? 0]]); gl.uniform1i(u.uBaked, own); if (u.uClip) gl.uniform1i(u.uClip, own ? 0 : 1); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); for (const m of list) { if (own && m.light) bind(1, gl.TEXTURE_2D, m.light); if (!own && u.uClip) gl.uniform1i(u.uClip, m.free ? 0 : 1); run(m); } if (own && list[0].light) bind(1, gl.TEXTURE_2D, list[0].light); gl.disable(gl.CULL_FACE); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    },
    /** The insides of houses: `homes` [{ m, runs, state }], each with its own lamps and doors. */
    homes(s, sun, homes) {
      if (!homes?.length || !rooms) return; const p = rooms.solid, { u } = p; gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.useProgram(p.p); lights(p, s, sun); gl.uniform3f(u.uLamp, 1.60, 0.62, 0.20); gl.uniform1i(u.uStrokes, UNIT.strokes); gl.uniform1i(u.uSwatch, UNIT.samples); gl.uniform1i(u.uPrint, UNIT.print); gl.uniform1i(u.uGround, hung ? UNIT.wall : UNIT.print); gl.uniform1i(u.uFloor, 0); gl.uniform1i(u.uState, UNIT.state); gl.uniform1fv(u.uMetres, METRES); gl.uniform1iv(u.uSignal, s.signals); num(u, [['uStroke', tune.stroke * s.ratio], ['uClock', s.hour]]);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); for (const h of homes) { bind(UNIT.state, gl.TEXTURE_2D, h.state); gl.bindVertexArray(h.m.vao); for (const [at, n] of h.runs) if (n) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); } gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
    },
    /** The windows of the houses one can look into, `homes` [{ panes: [[vao, at, n, light]], clear, within, glass }]: painted as before from afar, clear from near. And the glass of their doors. */
    glaze(s, sun, homes) {
      if (!homes?.length || !rooms) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); { const p = rooms.clear, { u } = p; gl.useProgram(p.p); lights(p, s, sun); skies(u, s); gl.uniform1i(u.uState, UNIT.state); num(u, [['uLow', -99], ['uGone', 0], ['uDeep', 0]]); for (const h of homes) { bind(UNIT.state, gl.TEXTURE_2D, h.state); gl.bindVertexArray(h.m.vao); for (const [at, n] of h.glass) if (n) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); } }
      const p = rooms.glass, { u } = p; gl.useProgram(p.p); lights(p, s, sun); skies(u, s); gl.uniform1i(u.uStrokes, UNIT.strokes); gl.uniform1i(u.uSwatch, UNIT.samples); gl.uniform1i(u.uPrint, UNIT.print); gl.uniform1i(u.uGround, UNIT.print); gl.uniform1i(u.uFloor, 0); gl.uniform1i(u.uBake, 1); gl.uniform1i(u.uBaked, 1); gl.uniform1fv(u.uMetres, METRES); gl.uniform3fv(u.uLamps, s.lamps); gl.uniform1iv(u.uSignal, s.signals); num(u, [['uStroke', tune.stroke * s.ratio], ['uClock', s.hour]]);
      for (const h of homes) { gl.uniform1f(u.uClear, h.clear); gl.uniform1f(u.uWithin, h.within ? 1 : 0); if (!h.within) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } for (const [vao, at, n, light] of h.panes) if (n) { bind(1, gl.TEXTURE_2D, light); gl.bindVertexArray(vao); POSE(); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); } gl.disable(gl.CULL_FACE); } gl.depthMask(true); gl.disable(gl.BLEND);
    },
    /** Glass in front of what has been drawn. */
    panes(s, sun, list) { gl.useProgram(pane.p); const { u } = pane; lights(pane, s, sun); skies(u, s); gl.uniform1i(u.uBake, 1); gl.uniform1i(u.uBaked, 0); num(u, [['uLow', s.low ?? -99], ['uGone', s.gone ?? 0], ['uDeep', s.deep ?? 0]]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const m of list) if (m.panes) { gl.bindVertexArray(m.vao); POSE(); gl.drawElements(gl.TRIANGLES, m.panes, gl.UNSIGNED_INT, m.after); } gl.depthMask(true); gl.disable(gl.BLEND); },
    leaves(s, sun, greens, homes = null) {
      const p = homes ? rooms?.dab : dab; if (!greens.length || !p) return; gl.useProgram(p.p); const u = p.u; lights(p, s, sun); if (homes) gl.uniform1i(u.uState, UNIT.state); gl.uniform1i(u.uDabs, UNIT.dabs); gl.uniform1i(u.uReach, UNIT.reach); gl.uniform1i(u.uCast, 0); put(u, [['uRight', s.right], ['uUp', s.up]]); const part = s.dense ?? 1; num(u, [['uGrow', 1 / Math.sqrt(part)], ['uWind', s.wind ?? 0], ['uAway', s.away ?? -2], ['uLow', s.low ?? -99], ['uGone', s.gone ?? 0], ['uDeep', s.deep ?? 0]]); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const g of greens) { if (g.state) bind(UNIT.state, gl.TEXTURE_2D, g.state); bind(UNIT.reach, gl.TEXTURE_2D, g.lit); if (!homes) gl.uniform4fv(u.uHung, g.turn ?? SHUT); gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(g.n * part)); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    },
    /** How large it is painted, and how large the sheet and the canvas are. */
    size(w, h, w0 = w, h0 = h) { W = w; H = h; W0 = w0; H0 = h0; }, forget() { stillAt = ''; }, /** The sky has to be dyed anew. */ undye() { if (dyed) dyed.day = -9; },
    /** From here on everything goes onto a sheet of its own; `onto` is its framebuffer. While the model is painted its opacity tells where there is paint and not bare paper. */
    get onto() { return easel?.f ?? null; },
    begin() {
      if (!easel || easel.w !== W0 || easel.h !== H0) { if (easel) { gl.deleteFramebuffer(easel.f); gl.deleteRenderbuffer(easel.c); gl.deleteRenderbuffer(easel.d); } easel = { w: W0, h: H0, f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() }; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, easel.f); for (const [r, form, at] of [[easel.c, gl.RGBA8, gl.COLOR_ATTACHMENT0], [easel.d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, form, W0, H0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); } gl.bindRenderbuffer(gl.RENDERBUFFER, null); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, easel.f); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    /** The sheet is finished: go over it once more, unless it should stay as it is, and lay it on the canvas. `s.bare`: how far it is to stay as it is, 0 to 1. */
    finish(s, plain = false) {
      const p = sheet('pic', W0, H0), w = Math.ceil(W0 / 4), h = Math.ceil(H0 / 4), part = W / W0, most = [(W - 0.5) / W0, (H - 0.5) / H0], a = sheet('a', w, h), b = sheet('b', w, h), w2 = Math.ceil(w / 4), h2 = Math.ceil(h / 4), c = sheet('c', w2, h2), d = sheet('d', w2, h2); const cut = gl.isEnabled(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, easel.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); if (cut) { gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easel.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (plain) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); bind(UNIT.pic, gl.TEXTURE_2D, p.t); gl.useProgram(copy.p); gl.uniform1i(copy.u.uPic, UNIT.pic); screen(); return; } if (cut) gl.disable(gl.SCISSOR_TEST);
      const into = q => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); }, small = (from, to, k, limit) => { into(to); bind(UNIT.pic, gl.TEXTURE_2D, from.t); gl.useProgram(soft.p); gl.uniform1i(soft.u.uPic, UNIT.pic); gl.uniform2f(soft.u.uStep, (from === p ? W / W0 : 1) / to.w, (from === p ? H / H0 : 1) / to.h); gl.uniform2fv(soft.u.uMost, from === p ? most : [1, 1]); gl.uniform1f(soft.u.uCut, limit); screen(); }, spread = (x, y, k) => { gl.useProgram(blur.p); gl.uniform1i(blur.u.uPic, UNIT.pic); gl.uniform2f(blur.u.uPx, x.w, x.h); into(y); bind(UNIT.pic, gl.TEXTURE_2D, x.t); gl.uniform2f(blur.u.uStep, k / x.w, 0); screen(); into(x); bind(UNIT.pic, gl.TEXTURE_2D, y.t); gl.uniform2f(blur.u.uStep, 0, k / x.h); screen(); };
      small(p, a, 4, 0); small(a, c, 4, 0.62); spread(c, d, 1); spread(c, d, 2); spread(a, b, 1.5);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W0, H0); gl.clear(gl.COLOR_BUFFER_BIT); if (cut) gl.enable(gl.SCISSOR_TEST); bind(UNIT.pic, gl.TEXTURE_2D, p.t); bind(UNIT.glow, gl.TEXTURE_2D, c.t); bind(UNIT.wide, gl.TEXTURE_2D, a.t); gl.useProgram(last.p); const u = last.u; gl.uniform1i(u.uPic, UNIT.pic); gl.uniform1i(u.uGlow, UNIT.glow); gl.uniform1i(u.uWide, UNIT.wide); gl.uniform2f(u.uPx, W0, H0); gl.uniform1f(u.uPart, part); gl.uniform2fv(u.uMost, most); gl.uniform1f(u.uGrain, 1.15 * s.ratio); gl.uniform1f(u.uBare, s.bare ?? 0); gl.uniform4fv(u.uTune, tune.v); screen(); gl.enable(gl.DEPTH_TEST);
    },
  };
}
