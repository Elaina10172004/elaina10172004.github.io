// Fireworks that the graphics card works out by itself. A spark is written down once, when it is lit: where and when, how fast it flies, how long it
// lives; from then on the card knows where it is, so that many thousands cost no more than a few. Whatever moves in a way of its own (a bird, the
// heads of the rockets) is written down anew for every picture. Magic circles are light, too: rings, signs and stars that an unseen pen draws.
import { programs } from '../gl.js';

const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';

/* uPx: width and height in pixels, how many of them a metre is at a distance of one metre, and the smallest radius a spark may have. uNow: the moment, and how bright everything is. uFree: written down for this picture only. */
const SPARK_VERT = HEAD + `layout(location = 0) in vec4 aLit; layout(location = 1) in vec4 aGo; layout(location = 2) in vec4 aWay; layout(location = 3) in vec4 aHot; layout(location = 4) in vec4 aCool; layout(location = 5) in vec4 aTurn;
uniform mat4 uView; uniform vec3 uAxis; uniform vec4 uPx; uniform vec2 uNow; uniform bool uFree; out vec2 vQ; flat out vec4 vC; flat out vec4 vD; flat out float vE;
/* Where it is t seconds after it was lit. aWay: drag, fall, seconds of its trail, radius in metres. aTurn.x: how far it swirls about the line of sight; aTurn.y > 0: time runs backwards for it, and after so many seconds it is where it came from; < 0: it sways like a petal. */
vec3 way(float t){
  if (!uFree) t = max(t, 0.); float k = max(aWay.x, .001), e = 1. - exp(-k * t), g = e / k; vec3 d = aGo.xyz * g;
  if (aTurn.y > 0.) { float D = aTurn.y, h = D * .66; d = aGo.xyz * (t < h ? e : (1. - exp(-k * h)) * (1. - pow(clamp((t - h) / (D - h), 0., 1.), 2.6))) / k; }
  if (aTurn.x != 0.) { float a = aTurn.x * e, c = cos(a), s = sin(a); d = d * c + cross(uAxis, d) * s + uAxis * dot(uAxis, d) * (1. - c); }
  if (aTurn.y <= 0.) d.y -= aWay.y * (t - g) / k;
  if (aTurn.y < 0.) { float w = fract(aGo.x * 7.31 + aGo.z * 3.17 + aLit.x) * 6.28319; d += -aTurn.y * min(t, 1.) * vec3(sin(t * 1.9 + w) - sin(w), .25 * sin(t * 3.1 + w), cos(t * 1.6 + w * 1.7) - cos(w * 1.7)); }
  return aLit.xyz + d; }
void main(){
  float t = uNow.x - aLit.w, u = uFree ? 0. : t / aGo.w; vQ = vec2(0); vC = vD = vec4(0); vE = aTurn.w; gl_Position = vec4(2, 2, 2, 1); if (!(u >= 0. && u < 1.)) return;
  vec4 h = uView * vec4(way(uFree ? 0. : t), 1), b = uView * vec4(way((uFree ? 0. : t) - aWay.z * (1. - .35 * u)), 1); if (h.w < .4) return; if (b.w < .4) b = h;
  vec2 H = h.xy / h.w * uPx.xy * .5, B = b.xy / b.w * uPx.xy * .5, v = H - B; float l = min(length(v), uPx.y), real = aWay.w * uPx.z / h.w, r = clamp(real, uPx.w, uPx.y * .11); vec2 x = l > .01 ? v / length(v) : vec2(1, 0), y = vec2(-x.y, x.x);
  float seed = fract(sin(dot(aLit.xyz + aGo.xyz, vec3(12.989, 78.233, 37.719))) * 43758.5453), wide = 1.5 + 1.7 * aCool.a, s = mix(-l - r * 1.6, r * wide, float(gl_VertexID & 1)), q = (float(gl_VertexID >> 1) * 2. - 1.) * r * wide; s = gl_VertexID % 2 == 0 ? min(s, -r * wide) : s;
  vec2 p = H + x * s + y * q; gl_Position = vec4(p / uPx.xy * 2., mix(b.z / b.w, h.z / h.w, step(.5, float(gl_VertexID & 1))), 1);
  if (uFree) { vC = vec4(aHot.rgb, aHot.a * uNow.y); vD = vec4(l / r, .75, aTurn.z, aCool.a); }
  else { float blink = 1. - aHot.a * (.5 + .5 * sin(uNow.x * (17. + 25. * seed) + seed * 60.)) * smoothstep(.12, .55, u), late = smoothstep(.28, .82, u), white = 1. - clamp(t * 3., 0., 1.); vC = vec4(mix(mix(aHot.rgb, aCool.rgb, late), vec3(1., .97, .90), white * .85), (1. - u * u * u) * blink * uNow.y); vD = vec4(l / r, .80 - .35 * u, aTurn.z * (.4 + .6 * blink), aCool.a); }
  vC.a *= clamp(pow(real / r, 1.3), .10, 1.); vQ = vec2(s, q) / r; }`;
/* vQ: along the trail and across it, in radii, from the head of the spark. vD: how long the trail is, how white it glows, how far its rays go, its halo. */
const SPARK_FRAG = HEAD + `in vec2 vQ; flat in vec4 vC; flat in vec4 vD; flat in float vE; out vec4 color;
void main(){
  float x = vQ.x, y = vQ.y, d = x * x + y * y, wide = 1.5 + 1.7 * vD.w, s = clamp(1. + x / max(vD.x, .001), 0., 1.), w = mix(.20, .82, s), soft = smoothstep(wide * wide, wide * wide * .25, d);
  if (vE > 0.) { float e = max(max(x, 0.), -x - vD.x), D = y * y + e * e, a = (exp(-D * 3.4) * 1.25 + vD.w * .34 / (1. + D * 1.6) * smoothstep(wide * wide, wide * wide * .2, D)) * step(x, 0.) * step(-vD.x, x) * vC.a; if (a < .003) discard; vec3 q = min(mix(vC.rgb, vec3(1), exp(-D * 9.) * vE) * a, 1.); color = vec4(q, max(q.r, max(q.g, q.b))); return; }
  float body = x < 0. ? exp(-y * y / (w * w) * 2.4) * s * s : 0., head = exp(-d * 2.0), halo = vD.w * .30 / (1. + d * 1.3) * soft, ray = vD.z * (exp(-abs(y) * 7. - abs(x) * 1.3) + exp(-abs(x) * 7. - abs(y) * 1.3)) * soft;
  float a = body * .78 + head + halo + ray; if (a * vC.a < .003) discard; vec3 q = min(mix(vC.rgb, vec3(1), clamp((head + ray * .5) * vD.y + body * .22, 0., 1.)) * a * vC.a, 1.); color = vec4(q, max(q.r, max(q.g, q.b))); }`;

/* A circle lies in space: uAt its middle, uX and uY its two radii. */
const RING_VERT = HEAD + `uniform mat4 uView; uniform vec3 uAt, uX, uY; out vec2 vU; void main(){ vU = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 1.10; gl_Position = uView * vec4(uAt + uX * vU.x + uY * vU.y, 1); gl_Position.z -= .00012 * gl_Position.w; }`;
/* uHow: how far it is drawn, how far it has gone out again, how far it has turned, and which one it is. uWave: a ring that runs outwards, 0…1. uStar: how many points its star has, and how many of them each line leaps over. */
const RING_FRAG = HEAD + `in vec2 vU; uniform vec3 uInk, uTint; uniform vec4 uHow; uniform vec3 uStar; uniform float uWave, uPower, uTime; out vec4 color;
const float TAU = 6.2831853; float ink = 0., tint = 0., haze = 0., er = 0., ep = 0.;
float hash(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float grain(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float n = i.x + i.y * 57.; return mix(mix(hash(n), hash(n + 1.), f.x), mix(hash(n + 57.), hash(n + 58.), f.x), f.y); }
float seg(vec2 p, vec2 a, vec2 b){ p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
float part(float a, float b){ return clamp((uHow.x - a) / (b - a), 0., 1.); }
/* a line of the width w whose middle is d away, seen through pixels of the size e */
float line(float d, float w, float e){ float v = max(w, e * .7); return smoothstep(v + e * .8, v - e * .5, abs(d)) * min(1., .25 + w / v); }
float glow(float d, float e){ return exp(-abs(d) / (.014 + e)); }
/* a pen goes round from the angle b, one way or the other; k: how far it has got. It is brightest where it is just now. */
float pen(float a, float b, float way, float k){ if (k >= 1.) return 1.; float f = fract(way * (a - b) / TAU); return k <= 0. ? 0. : smoothstep(k + .003, k, f) * (1. + 2.5 * exp((f - k) * 26.)); }
float tri(vec2 p){ p.x = abs(p.x); return max(p.x * .866 + p.y * .5, -p.y) - .38; }
/* sun, moon and stars, fire, air, water and earth, and a wave */
float sign_(float i, vec2 p){ float h = floor(hash(i + uHow.w * 13.) * 9.), l = length(p);
  if (h < 1.) return min(abs(l - .60), l - .08); if (h < 2.) return abs(max(l - .68, .54 - length(p - vec2(.34, .08)))); if (h < 3.) return abs(pow(pow(abs(p.x), .62) + pow(abs(p.y), .62), 1.61) - .80) * .55;
  if (h < 4.) return abs(tri(p)); if (h < 5.) return min(abs(tri(p)), seg(p, vec2(-.42, .12), vec2(.42, .12))); if (h < 6.) return abs(tri(-p)); if (h < 7.) return min(abs(tri(-p)), seg(p, vec2(-.42, -.12), vec2(.42, -.12)));
  if (h < 8.) return min(abs(p.y - .22 - .16 * sin(p.x * 5.)), abs(p.y + .22 - .16 * sin(p.x * 5.))) * .8; return min(min(l - .12, length(vec2(abs(p.x) - .5, p.y)) - .12), length(vec2(p.x, abs(p.y) - .5)) - .12); }
void main(){
  vec2 p = vU; float r = length(p), a = atan(p.y, p.x), turn = uHow.z, n = uStar.x, m = uStar.y, big = uStar.z; er = fwidth(r); ep = max(length(dFdx(p)), length(dFdy(p))) * .8; if (r > 1.095) discard;
  float o = pen(a, .4, 1., part(0., .45)); ink += line(r - .985, .0040, er) * o; haze += glow(r - .985, er) * o; o = pen(a, 3.5, -1., part(.06, .52)); ink += line(r - .950, .0095, er) * o; haze += glow(r - .950, er) * o; o = pen(a, 1.9, 1., part(.16, .60)); ink += line(r - .815, .0055, er) * o; haze += glow(r - .815, er) * o;
  { float N = 28., q = (a + turn) / TAU * N, i = mod(floor(q), N), s = 1. / .040; vec2 g = vec2((fract(q) - .5) * TAU / N * .8825, r - .8825); float on = smoothstep(0., .08, part(.34, .92) - .92 * i / N), d = sign_(i, g * s) / s, box = smoothstep(.050, .046, abs(g.y)); ink += line(d, .0034, ep) * on * box; haze += .5 * glow(d, ep) * on * box; vec2 c = vec2((fract(q + .5) - .5) * TAU / N * .8825, g.y); ink += smoothstep(.0052 + ep, .0052, length(c)) * on * .8; }
  float b = a - turn * .62, R = .815, D = cos(3.14159265 * m / n) * R, in_ = smoothstep(R, R - er, r), half_ = sqrt(R * R - D * D), sharp = 0., soft = 0.;
  for (float j = 0.; j < n; j++) { float f = b - (j + m * .5) * TAU / n, c = cos(f) * r - D, l = (sin(f) * r / half_ + 1.) * .5, k = part(.22 + .03 * j, .52 + .03 * j), on = k >= 1. ? 1. : smoothstep(k + .01, k, l) * (1. + 2.5 * exp((l - k) * 18.)) * step(.001, k); sharp += line(c, .0052, ep) * on; soft += glow(c, ep) * on; }
  tint += sharp * in_; haze += soft * in_ * .8;
  { float v = (fract(b / TAU * n + .5) - .5) * TAU / n, k = part(.55, .80); vec2 q = vec2(r * cos(v) - R, r * sin(v)); float R1 = .066, d = length(q) - R1, hole = mix(1., smoothstep(0., ep * 1.5, d), k); ink *= hole; tint *= hole; haze *= mix(.35, 1., hole); ink += line(d, .0060, ep) * k; haze += glow(d, ep) * k; float s = pow(pow(abs(q.x), .60) + pow(abs(q.y), .60), 1.667); ink += smoothstep(.040 + ep, .040 - ep, s) * k; }
  { float w = D * .90, k = part(.50, .85), on = pen(a, 5., -1., k); ink += line(r - w, .0050, er) * on; haze += glow(r - w, er) * on; if (big > .5) { float N = 60., q = (a + turn * 1.7) / TAU * N, t = abs(fract(q) - .5) / N * TAU * r, tall = mod(floor(q), 5.) < 1. ? .055 : .028; ink += line(t, .0020, ep) * smoothstep(w + .006, w + .012, r) * smoothstep(w + tall + ep, w + tall, r) * k * .9; float w1 = D * .62; ink += line(r - w1, .0035, er) * on; float M = 16., z = (a - turn * 1.3) / TAU * M, i = mod(floor(z), M), h = (w - w1) * .36, mid = (w + w1) * .5; vec2 g = vec2((fract(z) - .5) * TAU / M * mid, r - mid) / h; if (abs(g.y) < 1.25 && D > .3) { float d = sign_(i + 40., g) * h; ink += line(d, .0028, ep) * smoothstep(0., .1, k - i / M * .9); } } }
  { float k = part(.70, 1.), c = cos(turn * .5), s = sin(turn * .5), R2 = D * (big > .5 ? .52 : .74); vec2 q = mat2(c, s, -s, c) * p / R2; float e = ep / R2, S = pow(pow(abs(q.x), .55) + pow(abs(q.y), .55), 1.818), q1 = pow(pow(abs(q.x + q.y) * .7071, .5) + pow(abs(q.x - q.y) * .7071, .5), 2.) / .62; ink += (smoothstep(1. + e, 1. - e, S) * (.55 + .45 * smoothstep(.2, .9, S)) + .5 * smoothstep(1. + e, 1. - e, q1)) * k; haze += .8 * exp(-length(q) * 2.2) * k; }
  if (uWave > 0. && uWave < 1.) { float w = sqrt(uWave) * 1.05, k = (1. - uWave) * (1. - uWave); ink += line(r - w, .010, er) * k; haze += 1.6 * exp(-abs(r - w) * 16.) * k; }
  float rays = pow(.5 + .5 * cos(a * 14. + turn * 5.), 6.) * smoothstep(1., .25, r) * smoothstep(.02, .3, r), all = part(.3, 1.), disc = (.050 * smoothstep(1., .2, r) + .085 * rays) * all;
  float n1 = grain(p * 26. + uHow.w * 5.) * .55 + grain(p * 71.) * .45, z = uHow.y * 1.3 - .3, keep = smoothstep(z, z + .10, n1) * (1. - .75 * uHow.y), rim = uHow.y > 0. ? 1. - smoothstep(z + .1, z + .3, n1) : 0.;
  vec3 c = uInk * (ink * .95 + haze * .24 + disc) + uTint * (tint * .95 + soft * in_ * .05); c = mix(c, vec3(max(c.r, max(c.g, c.b))), clamp(ink * .42 + tint * .30, 0., .7)); c *= keep * (1. + rim) * uPower * (.92 + .08 * sin(uTime * 5. + r * 9.)); vec3 q = min(c, 1.); color = vec4(q, max(q.r, max(q.g, q.b))); }`;

const WORDS = 18, STARS = { 7: [7, 3], 8: [8, 3], 9: [9, 4], 12: [12, 5] };

/** `few`: for a small card. Nobody has to wait for its programs: until they are there, nothing is painted. */
export function createBlaze(gl, few = false) {
  let spark = null, ring = null; programs(gl, [[SPARK_VERT, SPARK_FRAG], [RING_VERT, RING_FRAG]]).then(l => { [spark, ring] = l; }, e => console.warn(e));
  const MOST = few ? 11000 : 24000, LOOSE = few ? 900 : 1800;
  const room = n => { const raw = new ArrayBuffer(n * WORDS * 4), f = new Float32Array(raw), b = new Uint8Array(raw), buf = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, raw.byteLength, gl.DYNAMIC_DRAW); [[4, gl.FLOAT, 0], [4, gl.FLOAT, 16], [4, gl.FLOAT, 32], [4, gl.UNSIGNED_BYTE, 48], [4, gl.UNSIGNED_BYTE, 52], [4, gl.FLOAT, 56]].forEach(([size, type, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, type !== gl.FLOAT, WORDS * 4, at); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); return { f, b, buf, vao }; };
  const pool = room(MOST), loose = room(LOOSE), bare = gl.createVertexArray(); let next = 0, first = 0, fresh = 0, last = -1, n = 0;      // the sparks lie in a ring, one behind the other: where the next one goes, and how many the card has not heard of yet
  const byte = v => (v <= 0 ? 0 : v >= 1 ? 255 : v * 255);
  const put = (q, i, x, y, z, t, vx, vy, vz, long, drag, fall, trail, r, hot, sparkle, cool, glow, swirl, back, rays, even = 0) => {
    const f = q.f, b = q.b, o = i * WORDS, e = o * 4 + 48; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = t; f[o + 4] = vx; f[o + 5] = vy; f[o + 6] = vz; f[o + 7] = long; f[o + 8] = drag; f[o + 9] = fall; f[o + 10] = trail; f[o + 11] = r;
    b[e] = byte(hot[0]); b[e + 1] = byte(hot[1]); b[e + 2] = byte(hot[2]); b[e + 3] = byte(sparkle); b[e + 4] = byte(cool[0]); b[e + 5] = byte(cool[1]); b[e + 6] = byte(cool[2]); b[e + 7] = byte(glow); f[o + 14] = swirl; f[o + 15] = back; f[o + 16] = rays; f[o + 17] = even;
  };
  const tell = () => { if (!fresh) return; gl.bindBuffer(gl.ARRAY_BUFFER, pool.buf); const a = Math.min(fresh, MOST - first), W = WORDS * 4; gl.bufferSubData(gl.ARRAY_BUFFER, first * W, pool.f, first * WORDS, a * WORDS); if (fresh > a) gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.f, 0, (fresh - a) * WORDS); first = next; fresh = 0; };
  return {
    few, get ready() { return !!spark; },
    /** A spark is lit at (x, y, z) at the moment t, which may be still to come. `fall` in m/s², `trail` in seconds, `r` its radius in metres; colours at first and later; `sparkle`, `glow` 0…1. `swirl`, `back` and `rays`: see the program. */
    light(x, y, z, t, vx, vy, vz, long, { drag = 2.1, fall = 1.5, trail = 0.2, r = 0.15, hot, cool = hot, sparkle = 0.5, glow = 0.6, swirl = 0, back = 0, rays = 0 }) {
      if (fresh >= MOST) return; put(pool, next, x, y, z, t, vx, vy, vz, long, drag, fall, trail, r, hot, sparkle, cool, glow, swirl, back, rays); next = (next + 1) % MOST; fresh++; last = Math.max(last, t + long);
    },
    /** Something that glows in this picture only, at (x, y, z), with a trail that comes from (dx, dy, dz) behind it. */
    loose(x, y, z, dx, dy, dz, r, c, a, glow = 0.6, rays = 0) { if (n >= LOOSE) return; put(loose, n++, x, y, z, 0, -dx, -dy, -dz, 1, 0.001, 0, 1, r, c, a, c, glow, 0, 0, rays); },
    /** A line of light from p to q, `r` half as wide as it glows; `core`: how white it is in the middle, 0…1. */
    stroke(p, q, r, c, a, glow = 0.4, core = 0.5) { if (n >= LOOSE) return; put(loose, n++, q[0], q[1], q[2], 0, q[0] - p[0], q[1] - p[1], q[2] - p[2], 1, 0.001, 0, 1, r, c, a, c, glow, 0, 0, 0, Math.max(0.01, core)); },
    /** Whether any spark is still alive at that moment. */ alive: now => now < last, /** All of them go out. */ clear() { pool.f.fill(0); first = 0; next = 0; fresh = MOST; tell(); next = first = 0; last = -1; n = 0; },
    /** `view`: the matrix; `size`: width and height in pixels; `lens`: how many of them a metre is at a distance of one metre; `axis`: the line of sight; `least`: the smallest radius of a spark, in pixels; `gain`: how bright; `circles`: { at, x, y, drawn, gone, turn, which, star, big, wave, power, ink, tint }. `dry`: once with nothing to be seen, so that the card gets to know the programs. */
    draw({ view, size: [W, H], lens, axis, now, least, gain = 1, circles, dry = false }) {
      if (!spark) { fresh = Math.min(fresh, MOST); return; }
      if (circles.length || dry) { gl.useProgram(ring.p); const u = ring.u; gl.uniformMatrix4fv(u.uView, false, view); gl.uniform1f(u.uTime, now); gl.bindVertexArray(bare); for (const c of dry ? [{ at: [0, 0, 0], x: [1, 0, 0], y: [0, 0, 1], drawn: 0, gone: 0, turn: 0, which: 0, star: 7, big: 0, wave: 0, power: 0, ink: [0, 0, 0], tint: [0, 0, 0] }] : circles) { const s = STARS[c.star] ?? STARS[8]; gl.uniform3fv(u.uAt, c.at); gl.uniform3fv(u.uX, c.x); gl.uniform3fv(u.uY, c.y); gl.uniform4f(u.uHow, c.drawn, c.gone, c.turn, c.which); gl.uniform3f(u.uStar, s[0], s[1], c.big ? 1 : 0); gl.uniform1f(u.uWave, c.wave); gl.uniform1f(u.uPower, c.power * gain); gl.uniform3fv(u.uInk, c.ink); gl.uniform3fv(u.uTint, c.tint); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      tell(); const sparks = now < last || dry; if (sparks || n) {
        gl.useProgram(spark.p); const u = spark.u; gl.uniformMatrix4fv(u.uView, false, view); gl.uniform3fv(u.uAxis, axis); gl.uniform4f(u.uPx, W, H, lens, least); gl.uniform2f(u.uNow, now, gain);
        if (sparks) { gl.uniform1i(u.uFree, 0); gl.bindVertexArray(pool.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dry ? 1 : MOST); }
        if (n) { gl.uniform1i(u.uFree, 1); gl.bindVertexArray(loose.vao); gl.bindBuffer(gl.ARRAY_BUFFER, loose.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, loose.f, 0, n * WORDS); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      }
      gl.bindVertexArray(null);
    },
    /** Before the next picture is written down. */ begin() { n = 0; },
  };
}
