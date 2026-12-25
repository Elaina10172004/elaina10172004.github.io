// The layer of clouds between the junction and the city. The camera rises right through it: first veils of mist run past the lens, then
// the clouds stand all around, with an opening in the middle through which the junction can always be seen, and then they lie below, lit
// from underneath by the city, and draw apart. The layer is a real one, with a height and a thickness, marched through ray by ray in a
// space of its own: its camera has a wider lens than the one that looks at the city, or nothing would seem to rush past.
import { programs } from '../gl.js';
import { VERT, puffs, bakePuffs } from '../sky.js';

const STEPS = 34, WISPS = 9;
const FRAG = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uPuffs;
uniform vec2 uRes; uniform float uSlide, uTime;
uniform vec3 uEye, uX, uY, uZ, uKey, uCloud[6];
uniform vec3 uRush;                          // which way everything streams
uniform vec4 uOpen;                          // the channel between the clouds that the camera rises in: its radius, how far its walls are from being firm; how deep the layer reaches, and how quickly the clouds thin out downwards
uniform vec4 uStay;                          // the place on the picture where clouds stay: middle, reach, how many
uniform vec4 uMuch;                          // how much of the sky is clouded, how dense the veils are, how clean the opening is, how much there is of all of it
uniform vec4 uLamp;                          // the light of the city: where its middle is (x, z), how far it reaches, how strong it is
uniform float uVeil, uThick, uFine;          // how light the veils are; how dense the clouds are, and how finely they are worked
uniform vec2 uHub;                           // where the junction is on the picture
out vec4 color;

float bayer(ivec2 p){ int m = 0; for (int i = 0; i < 2; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; m = (m << 2) | ((x ^ y) << 1) | y; } return (float(m) + .5) / 16.; }
const mat2 TURN = mat2(.80, .60, -.60, .80);
vec3 own(vec3 p){ p.xz = TURN * p.xz + uTime * vec2(.013, .009); return p; }
/** How deep inside a cloud p is. */
float cloud(vec3 p, float cut){
  vec3 q = own(p); float far = texture(uPuffs, vec3(q.x * .115, .37, q.z * .115)).r * 2. - 1.; vec3 a = texture(uPuffs, q * vec3(.40, .52, .40)).rgb * 2. - 1.;
  vec3 v = p - uEye; v -= uRush * dot(v, uRush); float side = length(v * vec3(.74, 1., 1.)) - far * (.34 + .30 * uOpen.x), y = p.y;
  return a.r * 1.0 + (a.g * .62 + a.b * .42 * uFine) * uFine + far * 1.05 - .08 - (y > 0. ? 1.0 : uOpen.w) * y * y + cut - uMuch.z * smoothstep(uOpen.x + uOpen.y, uOpen.x, side);
}
/** Veils, drawn out along the way everything streams. */
float veil(vec3 p){ vec3 q = own(p), g = uRush; g.xz = TURN * g.xz; q -= g * dot(q, g) * .84; float a = texture(uPuffs, q * .66 + .13).r * 2. - 1., b = texture(uPuffs, q * 1.2 + .61).g * 2. - 1.; return smoothstep(.66, 1.42, a + b * .62); }
vec3 warm(vec3 c, float g){ return 1. - (1. - c) * (1. - g * vec3(1., .60, .32)); }
vec3 shade(float l){ float x = clamp(l, 0., 1.) * 5., i = floor(x), f = smoothstep(.12, .88, x - i); return mix(uCloud[int(i)], uCloud[min(int(i) + 1, 5)], f); }

void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); vec2 n = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(uRes.x / uRes.y, 1.); n.y += uSlide; vec3 r = normalize(uZ + uX * n.x + uY * n.y);
  if (r.y > -.03) r = normalize(vec3(r.x, -.03, r.z)); float d = bayer(px), A = 0.; vec3 C = vec3(0);
  // the veils between the lens and the clouds
  if (uMuch.y > .001) for (int j = 0; j < ${WISPS}; j++) { float u = (float(j) + d) / ${WISPS}., t = .10 + 2.7 * u * u; float m = veil(uEye + r * t) * uMuch.y * smoothstep(.08, .45, t) * smoothstep(3., 1.6, t), x = 1. - exp(-m * (.15 + 5.4 * u) / ${WISPS}.); vec3 c = warm(shade(uVeil), uLamp.w * .60 * smoothstep(1.1, .2, length(n - uHub) - .25 * u)); C += (1. - A) * x * c; A += (1. - A) * x; }
  // the clouds: from the wall of the channel to where the layer ends
  vec3 v = r - uRush * dot(r, uRush); float wall = max(uOpen.x * .70 - .34, 0.) / max(length(v * vec3(.74, 1., 1.)), 1e-3), from = max(max((1.25 - uEye.y) / r.y, 0.), wall), to = min((uOpen.z - uEye.y) / r.y, from + 6.);
  if (to > from) {
    float cut = uMuch.x + uStay.w * smoothstep(1., .1, length((n - uStay.xy) / uStay.z * vec2(.8, 1.25))), close = smoothstep(.8, 0., from);
    for (int j = 0; j < ${STEPS}; j++) {
      float u = (float(j) + d) / ${STEPS}., k = mix(u, u * u, close * .7), t = from + (to - from) * k, st = (to - from) * mix(1., 2. * u * .7 + .3, close) / ${STEPS}.; vec3 p = uEye + r * t; float f = cloud(p, cut); if (f <= 0.) continue;
      float x = 1. - exp(-smoothstep(0., .62, f) * uThick * smoothstep(.10, .60, t) * st), up = cloud(p + uKey * .24, cut), l = .57 + clamp((f - up) * .74, -.42, .43) - .24 * clamp(up * .7, 0., 1.) + .12 * clamp(p.y, -1., 1.);
      vec3 c = shade(l); vec2 w = p.xz - uLamp.xy; float glow = uLamp.w * exp(-dot(w, w) / (uLamp.z * uLamp.z)) * smoothstep(1.1, -1., p.y); c = warm(c * (1. - .25 * glow), glow * (.68 - .46 * l));
      C += (1. - A) * x * c; A += (1. - A) * x; if (A > .985) break; } }
  color = vec4(C, A) * uMuch.w;
}`;
/** Four by four points of the small picture make one: over just as many the starts of the rays are spread. */
const SMOOTH = `#version 300 es
precision highp float; uniform sampler2D uPic; out vec4 o; void main(){ vec2 s = 1. / vec2(textureSize(uPic, 0)), v = floor(gl_FragCoord.xy); o = .25 * (texture(uPic, (v + vec2(-1, -1)) * s) + texture(uPic, (v + vec2(1, -1)) * s) + texture(uPic, (v + vec2(-1, 1)) * s) + texture(uPic, (v + vec2(1, 1)) * s)); }`;
const BLIT = `#version 300 es
precision highp float; uniform sampler2D uPic; uniform float uCell, uMuch; out vec4 o;
void main(){ o = texture(uPic, (gl_FragCoord.xy / uCell + .5) / vec2(textureSize(uPic, 0))) * uMuch; float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; o = clamp(o + vec4(g / 255. * step(.004, o.a)), 0., 1.); }`;

export async function createMist(gl) {
  const [maker, view, smooth, blit] = await programs(gl, [puffs, [VERT, FRAG], [VERT, SMOOTH], [VERT, BLIT]]), bare = gl.createVertexArray(); gl.bindVertexArray(bare); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); const tile = bakePuffs(gl, maker, 12); gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_3D, tile); gl.bindVertexArray(null);
  const image = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, f: gl.createFramebuffer() }; }, raw = image(), pic = image(), on = p => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, p.t); }; let w = 0, h = 0, last = null;
  return {
    /** `s`: W, H, cell (device pixels), eye, x, y, z (the directions through the picture), hub, rush, open, stay, much, lamp, shades (18 numbers), key, time, slide, veil, thick, fine; with `same` the last picture is laid on again. This makes the small picture; `lay` puts it over what is there. */
    paint(s) {
      last = s; const nw = Math.ceil(s.W / s.cell), nh = Math.ceil(s.H / s.cell); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(bare);
      if (!s.same || nw !== w || nh !== h) {
        if (nw !== w || nh !== h) { w = nw; h = nh; for (const p of [raw, pic]) { on(p); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.t, 0); } }
        gl.bindFramebuffer(gl.FRAMEBUFFER, raw.f); gl.viewport(0, 0, w, h); gl.useProgram(view.p); const u = view.u; gl.uniform1i(u.uPuffs, 12); gl.uniform2f(u.uRes, w, h);
        for (const [n, v] of [['uEye', s.eye], ['uX', s.x], ['uY', s.y], ['uZ', s.z], ['uKey', s.key], ['uCloud', s.shades], ['uRush', s.rush]]) gl.uniform3fv(u[n], v); for (const [n, v] of [['uOpen', s.open], ['uStay', s.stay], ['uMuch', s.much], ['uLamp', s.lamp]]) gl.uniform4fv(u[n], v); for (const [n, v] of [['uSlide', s.slide], ['uTime', s.time], ['uVeil', s.veil], ['uThick', s.thick], ['uFine', s.fine]]) gl.uniform1f(u[n], v); gl.uniform2fv(u.uHub, s.hub);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, pic.f); gl.useProgram(smooth.p); gl.uniform1i(smooth.u.uPic, 15); on(raw); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    },
    /** `much`: how much of it, 0 to 1. */
    lay(much = 1) {
      const s = last; gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(bare); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(blit.p); gl.uniform1i(blit.u.uPic, 15); on(pic); gl.uniform1f(blit.u.uCell, s.cell); gl.uniform1f(blit.u.uMuch, much); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    },
  };
}
