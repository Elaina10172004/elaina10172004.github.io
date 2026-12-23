// One transparent sheet over the whole window for everything drawn by hand: the witch, her broom, and the name she writes.
// The pictures are bent while they are drawn, so hair, cape and bristles keep moving in the wind.

import { programs, picture, upload, frame } from './gl.js';

/* Where each trimmed picture sat in its drawing, how much smaller it was packed, and the point it is held by. */
const PICTURES = {
  rider: { at: [160, 0], k: 0.8435, hold: [800, 640], kind: 0 }, broom: { at: [10, 180], k: 0.697, hold: [30, 361], kind: 1 }, oops: { at: [0, 0], k: 0.7212, hold: [643, 806], kind: 2 },
  dive: { at: [127, 26], k: 0.9472, hold: [520, 1020], kind: 3 }, wave: { at: [20, 2], k: 0.7703, hold: [800, 620], kind: 4 },
};
/** The broom under the riding witch: its size and slope in her drawing, and where its bristles end there. */
export const SEAT = { size: 0.668, slope: -5.09 * Math.PI / 180, tip: [41.5, 740.6], hold: PICTURES.rider.hold };

const HEAD = `#version 300 es
precision highp float; precision highp int;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;
const FIGURE_VERT = HEAD + `
layout(location = 0) in vec2 aUv; uniform vec4 uBox, uPut; uniform vec2 uHold, uPx; uniform float uFlip, uTime, uAir, uBend; uniform int uKind; out vec2 vUv, vP, vS;
void main(){
  vec2 p = uBox.xy + aUv * uBox.zw, d = vec2(0); float t = uTime; vUv = aUv; vP = p;
  if (uKind == 0 || uKind == 4) {                              // riding: hair, hat tip and hem trail behind her, the feet swing
    float w = clamp((800. - p.x) / 800., 0., 1.); w *= w; d += uAir * w * vec2(12. * sin(t * 3.7 + p.y * .012), 36. * sin(t * 5.1 + p.x * .0105) + 13. * sin(t * 7.9 + p.x * .019 + p.y * .012));
    float leg = smoothstep(680., 1010., p.y) * smoothstep(620., 720., p.x); d += leg * vec2(13. * sin(t * 1.9), 5. * sin(t * 2.3));
    if (uKind == 4) { float a = (.13 * sin(t * 7.2) + .03) * smoothstep(1050., 1140., p.x) * smoothstep(330., 150., p.y); vec2 q = p - vec2(1100., 330.); d += vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)) - q; } }
  else if (uKind == 1) {                                       // the broom: bristles give way, the little star swings
    float w = clamp((760. - p.x) / 760., 0., 1.); w *= w; d.y += w * (uBend * 170. + uAir * (9. * sin(t * 8.3 - p.x * .012) + 5. * sin(t * 13. + p.y * .03))); d.x += w * abs(uBend) * 60. + 7. * sin(t * 3.1) * smoothstep(410., 540., p.y); }
  else if (uKind == 2) { float w = clamp((620. - p.x) / 620., 0., 1.); w *= w; d += uAir * w * vec2(8. * sin(t * 4.1 + p.y * .01), 30. * sin(t * 4.6 + p.x * .011)); d.y += 9. * sin(t * 6.) * smoothstep(400., 220., p.y); }
  else { float w = clamp((700. - p.y) / 700., 0., 1.); w *= w; d += uAir * w * vec2(40. * sin(t * 7.5 + p.y * .0105 + p.x * .004) + 14. * sin(t * 11. + p.y * .021), 14. * sin(t * 5. + p.x * .01)); float cape = smoothstep(190., 330., abs(p.x - 520.)) * smoothstep(1000., 760., p.y) * smoothstep(640., 760., p.y); d.y += uAir * cape * 20. * sin(t * 9. + p.x * .01); }
  vec2 q = (p + d - uHold) * uPut.z; q.x *= uFlip; float c = cos(uPut.w), s = sin(uPut.w); vS = uPut.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = vec4(vS.x / uPx.x * 2. - 1., 1. - vS.y / uPx.y * 2., 0, 1);
}`;
const FIGURE_FRAG = HEAD + `
in vec2 vUv, vP, vS; uniform sampler2D uPic; uniform vec3 uLight; uniform vec4 uWet; uniform vec2 uCut; uniform float uAlpha; out vec4 color;
void main(){
  vec4 c = texture(uPic, vUv); c.rgb *= uLight;
  if (uWet.a > 0.) { float w = smoothstep(430., 90., vP.x + (noise(vP * vec2(.02, .11)) - .5) * 190.) * uWet.a, l = dot(c.rgb, vec3(.35, .5, .15)) / max(c.a, .01); c.rgb = mix(c.rgb, uWet.rgb * c.a * (.30 + .95 * l), w); }     // paint on the bristles
  if (uCut.y > 0.) c *= smoothstep(0., uCut.y, uCut.x - vS.y + (noise(vS * .035) - .5) * uCut.y * 1.5);                                  // sinking into a cloud
  color = vec4(min(c.rgb, c.a), c.a) * uAlpha;
}`;

const WORD_VERT = HEAD + `uniform vec4 uPlace; uniform vec2 uPx, uSize; out vec2 vQ, vS; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vQ = q * (uSize + 280.) - 140.; vS = uPlace.xy + vQ * uPlace.z; gl_Position = vec4(vS.x / uPx.x * 2. - 1., 1. - vS.y / uPx.y * 2., 0, 1); }`;
/* Ink that comes out behind a brush passing once from left to right, gives way to whoever flies through it, and can be swept off the page. */
const WORD_FRAG = HEAD + `
in vec2 vQ, vS; uniform sampler2D uInk; uniform vec4 uPlace, uSweep, uWay, uWake[6]; uniform vec2 uSize; uniform vec3 uColor, uHot; uniform vec4 uHalo; uniform float uTip, uSwash, uTime; out vec4 color;
float ink(vec2 q){ vec2 e = step(vec2(0), q) * step(q, uSize); return texture(uInk, clamp(q / uSize, 0., 1.)).r * e.x * e.y; }
void main(){
  vec2 off = vec2(0); float stir = 0.; for (int i = 0; i < 6; i++) { vec2 d = vS - uWake[i].xy; float e = exp(-dot(d, d) / (uWake[i].z * uWake[i].z)) * uWake[i].w; off -= d * e * .85; off += vec2(-d.y, d.x) * e * .35; stir += e; }
  float gone = 0.; if (uSweep.y > 0.) { float f = (vS.x - uSweep.x) * uSweep.z / uSweep.y + (noise(vS * .021) - .5) * .7; gone = smoothstep(0., 1., f); vec2 drift = vec2(uSweep.z * 70., 46.) * gone * gone; off += drift + (vec2(noise(vS * .02 + 7.), noise(vS * .02 + 31.)) - .5) * 120. * gone; }
  vec2 q = vQ + off / uPlace.z, at = clamp(q / uSize, 0., 1.); float k = uPlace.z, away = vS.y - uWay.x + uWay.y * sin(uWay.z * vS.x + uWay.w), slope = -uWay.y * uWay.z * cos(uWay.z * vS.x + uWay.w), ahead = uTip - vS.x, skew = away * slope / (1. + slope * slope), v = ink(q);
  float t = ahead - clamp(skew, -60. * k, 60. * k) - abs(away) * .30, on = smoothstep(-16. * k, 40. * k, t + (noise(vec2(vS.x * .006, away / k * .034)) * .62 + noise(vec2(vS.x * .012, away / k * .11 + 9.)) * .38 - .5) * 150. * k);          // how far the brush has gone on since it was here; ink runs from its line outwards
  float fine = .5 + .5 * smoothstep(.35, .75, noise(vS * .5) + .55 - gone); v *= on * (1. - gone) * mix(1., fine, step(.01, gone)); v *= 1. - .30 * min(stir, 1.) * noise(q * .045 + uTime * .7);
  float glow = uHalo.a > 0. ? textureLod(uInk, at, 5.).r * exp(-length(q - at * uSize) / 34.) * smoothstep(0., 190. * k, t) * uHalo.a * (1. - gone) : 0., fresh = exp(-max(t, 0.) / (62. * k));
  vec3 c = mix(uColor, uHot, fresh); color = vec4(c * v, v) + vec4(uHalo.rgb * glow, glow) * (1. - v);
  if (uSwash > 0.) {                                           // the one stroke itself: a dry streak of light along the brush's way, gone again a moment later
    float d = away / sqrt(1. + slope * slope) / uSwash, past = ahead - skew - d * d * uSwash * 1.2, hair = smoothstep(.22, .74, noise(vec2(vS.x * .011, d * 7. + 40.)) * .7 + noise(vec2(vS.x * .03, d * 19.)) * .3 + .14 * exp(-max(past, 0.) / (90. * k)));
    float w = smoothstep(1., .55, abs(d)) * hair * smoothstep(0., 10. * k, past) * exp(-max(past, 0.) / (520. * k)) * smoothstep(-130., 60., vQ.x) * smoothstep(uSize.x + 130., uSize.x - 60., vQ.x) * .82 * (1. - v); color += vec4(uHot * w, w) * (1. - color.a); }
}`;

export async function createCast(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true }); if (!gl) return null;
  const waiting = programs(gl, [[FIGURE_VERT, FIGURE_FRAG], [WORD_VERT, WORD_FRAG]]), COLS = 36, ROWS = 24;
  const uv = new Float32Array((COLS + 1) * (ROWS + 1) * 2), idx = new Uint16Array(COLS * ROWS * 6); for (let y = 0, i = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) { uv[i++] = x / COLS; uv[i++] = y / ROWS; } for (let y = 0, i = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const a = y * (COLS + 1) + x, b = a + COLS + 1; idx.set([a, a + 1, b, b, a + 1, b + 1], i); i += 6; }
  const vao = gl.createVertexArray(), bare = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const pics = {}, words = {}, get = (n, src) => picture(src).then(i => { const p = PICTURES[n], box = [p.at[0], p.at[1], i.width / p.k, i.height / p.k]; pics[n] = { ...p, box, t: upload(gl, 0, i) }; });
  const [[figure, word]] = await Promise.all([waiting, get('rider', 'assets/witch-rider.webp'), get('broom', 'assets/witch-broom.webp'), ...['han', 'round'].map(n => picture(`assets/name-${n}.webp`).then(i => { const size = [i.width, i.height]; words[n] = { size, ink: upload(gl, 0, i) }; }))]);
  const later = (async () => { for (const n of ['oops', 'dive', 'wave']) { await get(n, `assets/witch-${n}.webp`).catch(() => {}); await frame(); } })();
  let W = 1, H = 1, ratio = 1, dirty = false; const CALM = new Float32Array(24).fill(1).map((_, i) => (i % 4 === 2 ? 1 : 0)), NONE = [0, 0, 0, 0];

  return {
    later, gl, has: n => !!pics[n],
    resize(w, h) { W = w; H = h; ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (w * h))); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); dirty = true; },
    /** Start a new frame. */
    clear() { if (!dirty) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); dirty = false; },
    /** Draw a figure held at (x, y): `s` screen pixels per pixel of the drawing, `a` turned by, `flip` −1 … 1, `air` wind, `bend` of the bristles, `wet` paint on them, `cut` [height, softness] of a surface it sinks into. */
    put(name, { x, y, s, a = 0, flip = 1, air = 1, bend = 0, alpha = 1, light = [1, 1, 1], wet = null, cut = null, time = 0 }) {
      const p = pics[name]; if (!p || alpha <= 0) return; dirty = true; const u = figure.u; gl.useProgram(figure.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.t); gl.uniform1i(u.uPic, 0); gl.uniform4fv(u.uBox, p.box); gl.uniform2fv(u.uHold, p.hold); gl.uniform4f(u.uPut, x, y, s, a); gl.uniform2f(u.uPx, W, H); gl.uniform1f(u.uFlip, flip); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uAir, air); gl.uniform1f(u.uBend, bend); gl.uniform1i(u.uKind, p.kind);
      gl.uniform3fv(u.uLight, light); gl.uniform4fv(u.uWet, wet ?? NONE); gl.uniform2f(u.uCut, cut?.[0] ?? 0, cut?.[1] ?? 0); gl.uniform1f(u.uAlpha, alpha); gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
    },
    /** Draw a name whose top left corner lies at (x, y). The brush has come as far as `tip` along the line y = a − b · sin(c · x + d), `way` = [a, b, c, d]; `swash` is the width of the light it leaves. `sweep` [x, width, side]: what has been swept away, `wakes`: who has just flown through it. */
    write(name, { x, y, s, tip = 1e5, way, swash = 0, color, hot, halo = null, sweep = null, wakes = null, time = 0 }) {
      const w = words[name]; if (!w || tip < x - 40) return; dirty = true; const u = word.u; gl.useProgram(word.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, w.ink); gl.uniform1i(u.uInk, 0); gl.uniform4f(u.uPlace, x, y, s, 0); gl.uniform2f(u.uPx, W, H); gl.uniform2fv(u.uSize, w.size); gl.uniform1f(u.uTip, tip); gl.uniform4fv(u.uWay, way); gl.uniform1f(u.uSwash, swash); gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.uColor, color); gl.uniform3fv(u.uHot, hot ?? color); gl.uniform4fv(u.uHalo, halo ?? NONE); gl.uniform4fv(u.uSweep, sweep ? [...sweep, 0] : NONE); gl.uniform4fv(u.uWake, wakes ?? CALM); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    },
  };
}
