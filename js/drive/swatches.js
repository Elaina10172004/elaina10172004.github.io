// What the painter needs before he starts, made on the graphics card in a moment instead of being downloaded: a sheet of brush strokes, and
// a stack of small samples (plaster, brick, tiles, asphalt …) that can be repeated without a seam.
import { programs } from '../gl.js';

/** How many metres each sample covers, in the order in which they lie in the stack: plaster 0, brick 1, stone 2, tiles 3, slate 4, planks 5, paving 6, setts 7, asphalt 8, grass 9, gravel 10, smooth 11, cloth 12, concrete 13, earth 14, bark 15. */
export const METRES = [4, 2, 2.4, 2, 1.8, 1.8, 2.4, 1.6, 6, 2.4, 1.6, 2, 1, 4, 5, 1.2];
export const CELLS = 64;                                       // strokes along one side of the sheet

const FULL = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int;
uint mixed(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v.x ^ v.y ^ v.z; }
vec4 dice(vec2 c, float s){ uvec3 v = uvec3(ivec3(c, s) + 4096); uint a = mixed(v), b = mixed(v + 77u); return vec4(a & 0xffffu, a >> 16u, b & 0xffffu, b >> 16u) / 65535.; }
/* noise that repeats after n cells */
float soft(vec2 p, vec2 n, float s){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(mod(i, n), s).x, dice(mod(i + vec2(1, 0), n), s).x, f.x), mix(dice(mod(i + vec2(0, 1), n), s).x, dice(mod(i + vec2(1, 1), n), s).x, f.x), f.y); }
float cloud(vec2 u, float n, float s){ return soft(u * n, vec2(n), s) * .5 + soft(u * n * 2., vec2(n * 2.), s + 1.) * .3 + soft(u * n * 4., vec2(n * 4.), s + 2.) * .2; }
`;

/* For every texel the stroke that lies on top there: the way to its middle, a number of its own, and how thick the paint is. */
const STROKES = HEAD + `out vec4 o;
void main(){ const float N = ${CELLS}.; vec2 p = gl_FragCoord.xy / 1024. * N; float top = -1.; vec2 way = vec2(0); float id = .5, thick = .5;
  for (int l = 0; l < 3; l++) { vec2 q = p + float(l) * vec2(.37, .61), c0 = floor(q); for (int y = -1; y <= 1; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = c0 + vec2(x, y); vec4 h = dice(mod(c, N), float(l)), g = dice(mod(c, N), float(l) + 9.); vec2 m = c + h.xy, v = q - m; float a = (h.z - .5) * 1.3, ca = cos(a), sa = sin(a); v = vec2(v.x * ca + v.y * sa, -v.x * sa + v.y * ca) / vec2(.78 + .60 * h.w, .36 + .22 * g.x);
    float hair = soft(vec2(v.y * 3.2 + h.z * 40., v.x * .8 + 4.), vec2(97.), 3.), edge = pow(pow(abs(v.y), 2.6) + pow(abs(v.x), 2.6), 1. / 2.6) + (hair - .5) * .26; if (edge < 1. && g.y + float(l) * .35 > top) { top = g.y + float(l) * .35; way = m - q; id = g.z; thick = hair * (1. - .5 * edge * edge); } } }
  o = vec4(way / 4. + .5, id, thick); }`;

/* The samples. Colour is a factor around the middle grey; opacity tells how high the surface is. */
const SAMPLES = HEAD + `uniform int uKind; out vec4 o;
vec2 U; vec4 row(vec2 n, float shift, float s, out vec2 f){ vec2 q = U * n; float r = floor(q.y); q.x += r * shift + (dice(vec2(mod(r, n.y), 5.), s).x - .5) * .16; vec2 c = floor(q); f = q - c; return dice(vec2(mod(c.x, n.x), mod(c.y, n.y)), s); }
float box(vec2 f, vec2 w){ vec2 d = min(f, 1. - f) / w; return clamp(min(d.x, d.y), 0., 1.); }
/* near and next-nearest middle of a random scatter */
vec3 cells(vec2 p, float n, float s){ vec2 c0 = floor(p); vec3 r = vec3(9, 9, 0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = c0 + vec2(x, y); vec4 h = dice(mod(c, n), s); float d = length(c + .12 + .76 * h.xy - p); if (d < r.x) r = vec3(d, r.x, h.z); else if (d < r.y) r.y = d; } return r; }
vec3 warm(float t){ return mix(vec3(.93, .99, 1.09), vec3(1.07, 1., .92), t); }
void main(){ U = gl_FragCoord.xy / 512.; vec3 c = vec3(.5); float h = .5; vec2 f; vec4 r; float m = cloud(U, 4., 1.), fine = cloud(U, 32., 4.);
  float streak = soft(U * vec2(90., 7.), vec2(90, 7), 2.) * .6 + soft(U * vec2(170., 13.), vec2(170, 13), 3.) * .4, along = soft(U * vec2(6., 80.), vec2(6, 80), 8.) * .6 + soft(U * vec2(12., 170.), vec2(12, 170), 9.) * .4;
  if (uKind == 0) { float worn = smoothstep(.56, .74, cloud(U, 6., 21.)); c = vec3(.5 + (m - .5) * .15 + (fine - .5) * .06) * mix(vec3(1), warm(cloud(U, 3., 11.)), .7); c *= 1. - worn * .10; float k = abs(cloud(U, 5., 31.) - .5); c *= 1. - .22 * smoothstep(.0045, .0, k) * smoothstep(.5, .62, cloud(U, 4., 41.)); h = m; }
  else if (uKind == 1) { r = row(vec2(8, 26), .5, 1., f); float b = box(f + (fine - .5) * .06, vec2(.05, .16)), k = smoothstep(.15, .75, b); vec3 q = vec3(.5 + (r.x - .5) * .26 + (along - .5) * .14) * warm(r.y) * (r.z > .90 ? .74 : r.z < .07 ? 1.20 : 1.); q *= 1. + .12 * smoothstep(.5, .95, f.y) - .10 * smoothstep(.35, .02, f.y); c = mix(vec3(.60, .58, .56) * (.9 + .2 * fine), q, k); h = k; }
  else if (uKind == 2) { r = row(vec2(3, 6), .5, 2., f); float b = box(f, vec2(.012, .03)), k = smoothstep(.2, .8, b); vec3 q = vec3(.5 + (r.x - .5) * .15 + (m - .5) * .14 + (fine - .5) * .08) * warm(r.y); q *= 1. + .16 * smoothstep(.90, .985, f.y) - .15 * smoothstep(.10, .015, f.y); c = mix(vec3(.33, .31, .36), q, k); h = k; }
  else if (uKind == 3) { r = row(vec2(9, 6), .0, 3., f); float w = sin(f.x * 3.14159), lip = smoothstep(.0, .11, f.y); vec3 q = vec3(.5 + (r.x - .5) * .26 + (streak - .5) * .10) * warm(r.y) * (r.z > .9 ? .76 : 1.); q *= mix(.66, 1.12, pow(w, .6)) * (1. - .16 * smoothstep(.55, 1., f.y)); c = q * mix(.42, 1., lip); h = w * lip; }
  else if (uKind == 4) { r = row(vec2(9, 9), .5, 4., f); float d = 1. - f.y, round_ = f.y - .34 * (1. - sqrt(max(1. - pow(abs(f.x * 2. - 1.), 2.2), 0.))); vec2 g; if (round_ < 0.) { U.y -= 1. / 9.; r = row(vec2(9, 9), .5, 4., g); } vec3 q = vec3(.5 + (r.x - .5) * .24 + (streak - .5) * .16) * mix(vec3(1), warm(r.y), 1.5); float e = abs(round_); c = q * (round_ < 0. ? .74 : 1.) * mix(.48, 1., smoothstep(.0, .07, e)) * (1. + .16 * smoothstep(.16, .05, round_) * step(0., round_)); h = d; }
  else if (uKind == 5) { vec2 n = vec2(12, 1); r = row(n, 0., 5., f); float g = soft(vec2(U.x * 12. * 6., U.y * 5. + r.x * 40.), vec2(72, 5), 7.), k = smoothstep(.0, .05, min(f.x, 1. - f.x)); c = vec3(.5 + (r.x - .5) * .22 + (g - .5) * .18 + (streak - .5) * .12) * warm(r.y); float cut = abs(fract(U.y + r.z) - .5); k *= smoothstep(.002, .006, cut); c *= mix(.42, 1., k) * (1. + .10 * smoothstep(.75, .95, f.x)); h = k; }
  else if (uKind == 6) { r = row(vec2(4, 8), .5, 6., f); float k = smoothstep(.15, .85, box(f + (fine - .5) * .02, vec2(.018, .036))); vec3 q = vec3(.5 + (r.x - .5) * .16 + (m - .5) * .10 + (fine - .5) * .08) * mix(vec3(1), warm(r.y), .8); q *= 1. + .07 * smoothstep(.88, .97, f.y); c = mix(vec3(.36, .35, .37) * (.9 + .3 * fine), q, k); h = k; }
  else if (uKind == 7) { vec2 q = U; q.y += .018 * sin(q.x * 6.28318 * 2.); vec2 k0 = U; U = q; r = row(vec2(14, 14), .5, 7., f); U = k0; float d = length((f - .5) * vec2(1.02, 1.08)), k = smoothstep(.56, .40, d + (fine - .5) * .10); c = mix(vec3(.31, .30, .34), vec3(.5 + (r.x - .5) * .24 + (fine - .5) * .10) * warm(r.y) * (1.08 - .4 * d * d + .25 * (f.y - .5)), k); h = k; }
  else if (uKind == 8) { float lane = soft(U * vec2(9., 5.), vec2(9, 5), 6.), grit = dice(floor(U * 512.), 3.).x; c = vec3(.5 + (m - .5) * .035 + (lane - .5) * .03 + (grit - .5) * .13 + (fine - .5) * .085) * mix(vec3(1), warm(fine), .35); vec3 v = cells(U * 40., 40., 5.); c *= 1. + .10 * smoothstep(.30, .10, v.x) * step(.72, v.z); h = fine; }
  else if (uKind == 9) { float best = -1.; c = vec3(.40, .43, .40); for (int l = 0; l < 3; l++) { float n = 26. + float(l) * 7.; vec2 p = U * n, c0 = floor(p); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = c0 + vec2(x, y); vec4 a = dice(mod(g, n), float(l) + 3.), b = dice(mod(g, n), float(l) + 13.); vec2 v = p - g - a.xy; float t = 1.57 + (a.z - .5) * 1.5; v = vec2(v.x * cos(t) + v.y * sin(t), -v.x * sin(t) + v.y * cos(t)); float d = abs(v.y) / (.16 * (1. - v.x * .75)) , z = b.x + float(l) * .4; if (abs(v.x) < 1. && d < 1. && z > best) { best = z; c = vec3(.38 + .20 * b.y + .11 * v.x) * mix(vec3(.90, 1., 1.02), vec3(1.14, 1.04, .82), b.z * b.z); h = z; } } } c *= .86 + .28 * m; }
  else if (uKind == 10) { vec3 v = cells(U * 30., 30., 1.); float k = smoothstep(.02, .20, v.y - v.x); c = mix(vec3(.33, .31, .32), vec3(.40 + .24 * v.z) * (1.15 - .5 * v.x) * warm(fract(v.z * 7.)), k); c *= .9 + .2 * m; h = k; }
  else if (uKind == 11) { c = vec3(.5 + (streak - .5) * .11 + (m - .5) * .07); h = streak; }
  else if (uKind == 12) { float w = sin(U.x * 6.28318 * 60.) * sin(U.y * 6.28318 * 60.), fold = sin(U.x * 6.28318 * 3. + (m - .5) * 5.); c = vec3(.5 + .012 * w + .035 * fold + (fine - .5) * .06); h = fold * .5 + .5; }
  else if (uKind == 13) { vec2 g = abs(fract(U * vec2(2, 4)) - .5); float seam = smoothstep(.495, .500, max(g.x, g.y)); c = vec3(.5 + (m - .5) * .16 + (fine - .5) * .07 - .06 * smoothstep(.55, .75, soft(U * vec2(40., 3.), vec2(40, 3), 5.))) * mix(vec3(1), warm(cloud(U, 3., 12.)), .6); c *= 1. - .16 * seam; h = m; }
  else if (uKind == 14) { float w = U.y + (m - .5) * .16, k = soft(vec2(w * 14., 3.), vec2(14, 97), 2.), v = soft(vec2(w * 37., 5.), vec2(37, 97), 4.); vec3 p = cells(U * vec2(9., 9.), 9., 3.); c = vec3(.5 + (k - .5) * .34 + (v - .5) * .16 + (fine - .5) * .14) * warm(k); float s = smoothstep(.30, .24, p.x + (fine - .5) * .08) * step(.62, p.z); c = mix(c, vec3(.60 + .1 * fine - p.x * .5) * vec3(.98, 1., 1.05), s); h = k; }
  else { float w = soft(U * vec2(24., 5.), vec2(24, 5), 6.), g = soft(U * vec2(46., 7.) + vec2(0, 2.), vec2(46, 7), 16.), cut = smoothstep(.62, .74, soft(U * vec2(34., 3.), vec2(34, 3), 26.)); c = vec3(.50 + (w - .5) * .22 + (g - .5) * .20 + (fine - .5) * .10) * warm(m); c *= 1. - .34 * cut; h = g; }
  o = vec4(clamp(c, 0., 1.), h); }`;

/** Paints the strokes and lays out the samples: `{ strokes, samples }` are textures. `fill()` paints the samples; the card needs a tenth of a second to get ready for that, so it is left to a moment when nobody minds. */
export async function createSwatches(gl) {
  const [strokes, samples] = await programs(gl, [[FULL, STROKES], [FULL, SAMPLES]]), bare = gl.createVertexArray(), f = gl.createFramebuffer(), n = METRES.length;
  const make = (target, filter, wrap = gl.REPEAT) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(target, k, v); return t; };
  const run = (p, size, set) => { gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); set?.(p.u); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const a = make(gl.TEXTURE_2D, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); run(strokes, 1024); gl.deleteProgram(strokes.p);
  const b = make(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, n); const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
  const fill = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let i = 0; i < n; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, b, 0, i); run(samples, 512, u => gl.uniform1i(u.uKind, i)); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, b); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.bindVertexArray(null); gl.deleteProgram(samples.p);
  };
  return { strokes: a, samples: b, fill };
}
