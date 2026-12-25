// A sea of clouds, ray-marched at low resolution and reduced to a small palette
// with ordered dithering so that it reads as pixel art.

import { tone } from './palette.js';
import { programs } from './gl.js';

export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

// Fills one slice of a tiling 3D texture with three octaves of round puffs.
const PUFFS = `#version 300 es
precision highp float;
uniform float uSlice; uniform float uSize;
out vec4 color;
vec3 hash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float puffs(vec3 p, float n){
  p *= n; vec3 i = floor(p), f = fract(p); float m = -1.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(x, y, z), h = hash3(mod(i + g, n) + n * 7.), r = g + .5 + (h - .5) * .8 - f;
    float s = .56 + .46 * h.x - length(r), k = clamp(.5 + .5 * (s - m) / .10, 0., 1.);
    m = mix(m, s, k) + .10 * k * (1. - k);     // smooth union keeps the seams soft
  }
  return m;
}
void main(){ vec3 p = vec3(gl_FragCoord.xy, uSlice + .5) / uSize; color = vec4(puffs(p, 4.), puffs(p + .31, 9.), puffs(p + .57, 18.), 1.) * .5 + .5; }`;

/** The program that makes the puffs, and the place where they are kept: one tile of 64³, bound to texture unit `unit`. */
export const puffs = [VERT, PUFFS];
export function bakePuffs(gl, maker, unit) {
  const N = 64, half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, tex); gl.texStorage3D(gl.TEXTURE_3D, 1, half ? gl.RGBA16F : gl.RGBA8, N, N, N); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, N); gl.useProgram(maker.p); gl.uniform1f(maker.u.uSize, N);
  for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, z); gl.uniform1f(maker.u.uSlice, z); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); return tex;
}

const FRAG = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uPuffs;
uniform vec2 uRes, uLook;
uniform float uTime, uAspect, uShift;
uniform vec4 uSun, uMoon;                    // place, radius, how much of it shows
uniform vec4 uKey;                           // where the light comes from, and how strongly
uniform vec3 uAir;                           // stars, glow around a low sun, cloud shade nearest the page
uniform vec4 uEdge;                          // page below: level, band; page above: level, band
uniform vec3 uSide;                          // page on the left: level, band; how much of the whole picture is there yet
uniform vec4 uCam;                           // a free camera: focal length (0 = the fixed view), pitch, height, picture offset
uniform mat2 uTurn;                          // and its heading
uniform vec4 uWake[6];                       // where she has just been: place, reach, how far the clouds have parted
uniform vec4 uRing;                          // a ring of light: centre, radius, strength
uniform vec3 uSky[7], uCloud[6], uGround;
out vec4 color;

float hash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }

float gap = 0.;                              // how far the clouds have parted for this pixel
// Height of the cloud surface above p; positive inside the cloud.
const mat2 TURN = mat2(.80, .60, -.60, .80);
vec3 drift(vec3 p){ p.xz = TURN * (uTurn * p.xz + uTime * vec2(.07, .10)); return p; }
float surface(vec3 p, bool fine){
  vec3 w = drift(p);
  vec3 a = texture(uPuffs, w * .098).rgb * 2. - 1.;
  float roll = .5 + .5 * sin(w.x * .37 + 1.7 * sin(w.z * .23 + .8)) * cos(w.z * .29 - .4);
  float side = smoothstep(.40, 1.10, abs(p.x + .3) / ((1.3 + p.z * .60) * max(1., uAspect / 1.62)));      // they pile up towards the sides of the picture, however wide it is
  float far = smoothstep(5., 26., p.z);
  float base = -2.42 + side * (.15 + roll * 2.05) + far * (.25 + roll * 1.75);
  float f = a.r * 1.80 + a.g * .98 + a.b * .44 - .56 - .68 * (p.y - base) - .60 * max(p.y - .15, 0.);   // nothing floats high
  if (fine) f += (texture(uPuffs, w * .245).g * 2. - 1.) * .22;
  f -= gap;
  return f * .60;
}

float bayer(ivec2 p){
  int m = 0;
  for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; }
  return (float(m) + .5) / 64.;
}

vec3 skyRamp(float v, float d){ return uSky[int(clamp(floor(v * 6. + d), 0., 6.))]; }
vec3 cloudRamp(float v, float d){ return uCloud[int(clamp(floor(v * 5. + d), 0., 5.))]; }

void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec2 v = (px + .5) / uRes;                 // 0..1, y up
  float d = bayer(ivec2(px));
  vec2 uv = vec2((v.x - .5) * uAspect, v.y - .5 - uShift);
  float mist = texture(uPuffs, vec3(v.x * uAspect * .34 + uTime * .003, .37, uTime * .002)).r + .5 * texture(uPuffs, vec3(v.x * uAspect * .71 - uTime * .004, .11, .6)).g - .98;
  float low = smoothstep(uEdge.x + uEdge.y, uEdge.x, v.y - mist * uEdge.y * .55), high = smoothstep(uEdge.z - uEdge.w, uEdge.z, v.y - mist * uEdge.w * .5);
  float page = max(max(low, high), max(smoothstep(uSide.x + uSide.y, uSide.x, v.x - mist * uSide.y * .4), 1. - uSide.z));
  if (page >= 1.) { color = vec4(uGround, 1.); return; }
  vec3 ro = vec3(uLook.x * .5, uCam.z, 0.);
  vec3 rd = normalize(vec3(uv.x + uLook.x * .04, uv.y + .125 + uLook.y * .03, 1.15)); float rise = uv.y + .125, zoom = uCam.x > 0. ? 1.15 / uCam.x : 1.; vec2 flat_ = uv;
  if (uCam.x > 0.) { vec3 q = normalize(vec3(uv.x - uCam.w * uAspect, uv.y, uCam.x)); float a = cos(uCam.y), b = sin(uCam.y); rd = vec3(q.x, q.y * a + q.z * b, q.z * a - q.y * b); rise = 1.15 * rd.y / max(length(rd.xz), .001); uv.y = rise - .125; }

  for (int i = 0; i < 6; i++) { vec2 q = flat_ - uWake[i].xy; gap += uWake[i].w * exp(-dot(q, q) / (uWake[i].z * uWake[i].z)); } gap = min(gap, 1.) * 1.25;
  float ring = uRing.w > 0. ? uRing.w * exp(-pow((length(flat_ - uRing.xy) - uRing.z) / .05, 2.)) : 0.;

  // sky
  float up = clamp(rise / .625, 0., 1.);
  vec2 to = (flat_ - uSun.xy) * zoom;
  float near = uAir.y * exp(-dot(to, to) * 3.4);
  vec3 c = skyRamp(1. - pow(up, .58) + near * .30 + ring * .42, d);

  // the sun, a flat disc that swells as it sinks
  if (uSun.w > 0.) {
    float R = uSun.z * uRes.y, r = length(to) * uRes.y;
    if (r < R) c = r < R * .80 || d > (r / R - .80) * 5. ? vec3(1., .985, .90) : mix(vec3(1., .93, .74), uSky[6], .35);
    else c = mix(c, mix(uSky[6], vec3(1., .96, .82), .5), step(d, .62 * exp(-(r - R) / (R * .85))));
  }

  // stars and a crescent moon
  float night = uAir.x;
  if (night > 0. && up > .02) {
    vec2 cell = floor(px / 7.), at = floor(vec2(hash(vec3(cell, 1.)), hash(vec3(cell, 2.))) * 7.);
    float s = hash(vec3(cell, 5.));
    if (all(equal(px - cell * 7., at)) && s > .72 && night > d) {
      float tw = .5 + .5 * sin(uTime * (1. + s * 3.) + s * 80.);
      c = mix(c, s > .955 ? vec3(1., .93, .72) : vec3(.80, .84, 1.), (.25 + .75 * tw) * (s > .955 ? 1. : .62));
    }
  }
  if (uMoon.w > 0.) {
    vec2 m = (flat_ - uMoon.xy) * zoom * uRes.y;
    float R0 = uRes.y * uMoon.z, r = length(m), r2 = length(m - vec2(-.42, .30) * R0);
    if (r < R0 && r2 > R0 * .92) c = mix(c, vec3(1., .95, .80), step(d, uMoon.w));
    else c = mix(c, uSky[5], .55 * step(d, uMoon.w * .55 * exp(-max(r - R0, 0.) / (R0 * 1.3))));
  }

  // clouds
  vec3 sun = uKey.xyz;
  float t = .7 + .2 * d, hit = -1., last = .7;
  for (int i = 0; i < 110; i++) {
    vec3 p = ro + rd * t;
    if (p.y > 2.6 && rd.y > 0.) break;
    float s = surface(p, false);
    if (s > 0.) { hit = t; break; }
    last = t;
    t += clamp(-s * .72, .02 + t * .003, 1.2 + t * .05);
    if (t > 60.) break;
  }
  if (hit > 0.) {
    float a = last, b = hit;
    for (int i = 0; i < 5; i++) { float m = .5 * (a + b); if (surface(ro + rd * m, false) > 0.) b = m; else a = m; }
    t = b;
    vec3 p = ro + rd * t;
    float e = .07 + t * .012, s0 = surface(p, true);
    vec3 n = -normalize(vec3(surface(p + vec3(e, 0, 0), true), surface(p + vec3(0, e, 0), true), surface(p + vec3(0, 0, e), true)) - s0);
    float dif = mix(.60, clamp(dot(n, sun) * .58 + .42, 0., 1.), uKey.w);
    float shade = 0.;
    for (int i = 1; i <= 5; i++) { float k = float(i) * float(i) * .10 + .10; shade += clamp(surface(p + sun * k, false) * 1.5 + .10, 0., 1.) / float(i); }
    vec3 q = texture(uPuffs, drift(p) * .098).rgb * 2. - 1.;
    float crease = smoothstep(-.10, .34, q.g) * .6 + smoothstep(-.10, .34, q.b) * .4;
    float tone = dif * mix(1., .34, uKey.w * clamp(shade * .62, 0., 1.)) * mix(.62, 1.05, crease);
    tone += .10 * n.y + smoothstep(-2., 1.4, p.y) * .10;
    tone += near * .16 + ring * .45;
    tone = smoothstep(.08, .92, tone);
    tone = mix(tone, uAir.z, .92 * smoothstep(uEdge.x + uEdge.y * 1.12, uEdge.x + uEdge.y * .45, v.y));
    float haze = 1. - exp(-max(t - 4. - ro.y * 1.2, 0.) * .050);
    tone = mix(tone, .78, haze * .42);
    c = mix(cloudRamp(tone, d), uSky[4], haze * .50);
  }

  // dissolve into the page above and below
  if (page > d) c = uGround;
  color = vec4(c, 1.);
}`;

export function createSky(canvas, { pixel = 3 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const NAMES = ['uRes', 'uLook', 'uTime', 'uAspect', 'uShift', 'uEdge', 'uSide', 'uCam', 'uTurn', 'uWake', 'uRing', 'uSky', 'uCloud', 'uGround', 'uSun', 'uMoon', 'uKey', 'uAir'];
  const CALM = new Float32Array(24).fill(1).map((v, i) => (i % 4 === 2 ? 1 : 0)), QUIET = [0, 0, 0, 0]; let aspect = 1, loc = null;
  const up = programs(gl, [[VERT, PUFFS], [VERT, FRAG]]).then(([maker, view]) => {
    gl.bindVertexArray(gl.createVertexArray()); bakePuffs(gl, maker, 0); gl.useProgram(view.p); gl.viewport(0, 0, canvas.width, canvas.height); loc = Object.fromEntries(NAMES.map(n => [n, view.u[n] ?? null]));
  }).catch(e => { console.warn(e); });
  return {
    up, get ready() { return !!loc; },
    resize(w, h) {
      canvas.width = Math.max(2, Math.ceil(w / pixel)); canvas.height = Math.max(2, Math.ceil(h / pixel));
      aspect = w / h; gl.viewport(0, 0, canvas.width, canvas.height);
    },
    /** `side`: page on the left and how much of the picture has appeared; `cam`: { focal, pitch, height, offset, yaw } for a view that moves; `light`: direction in view space; `disc`, `orb`: where the sun and the moon are drawn; `wake`, `ring`: see the shader, in units of the height from the middle, y up. */
    draw(time, { x = 0, y = 0, shift = 0, edge = [0.02, 0.22, 2, 0.1], side = [-9, 0.1, 1], cam = null, light = null, disc = null, orb = null, wake = null, ring = null } = {}) {
      const { power, stars, glow, sink } = tone, sun = disc ? { ...tone.sun, ...disc } : tone.sun, moon = orb ? { ...tone.moon, ...orb } : tone.moon, key = light ?? tone.key, l = Math.hypot(...key), a = cam?.yaw ?? 0;
      gl.uniform3fv(loc.uSide, side); gl.uniform4f(loc.uCam, cam?.focal ?? 0, cam?.pitch ?? 0, cam?.height ?? 0, cam?.offset ?? 0); gl.uniformMatrix2fv(loc.uTurn, false, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)]);
      gl.uniform4fv(loc.uWake, wake ?? CALM); gl.uniform4fv(loc.uRing, ring ?? QUIET);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform2f(loc.uLook, x, y); gl.uniform1f(loc.uShift, shift); gl.uniform4fv(loc.uEdge, edge);
      gl.uniform1f(loc.uTime, time); gl.uniform1f(loc.uAspect, aspect);
      gl.uniform4f(loc.uSun, (sun.x - 0.5) * aspect, sun.y, 0.036 + 0.016 * Math.max(0, 1 - sun.up * 2), sun.seen);
      gl.uniform4f(loc.uMoon, (moon.x - 0.5) * aspect, moon.y, 0.04, moon.seen);
      gl.uniform4f(loc.uKey, key[0] / l, key[1] / l, key[2] / l, power); gl.uniform3f(loc.uAir, stars, glow, sink);
      gl.uniform3fv(loc.uSky, tone.sky); gl.uniform3fv(loc.uCloud, tone.cloud); gl.uniform3fv(loc.uGround, tone.ground);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    finish() { gl.finish(); },
  };
}
