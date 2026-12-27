// The paper theatre behind the portrait at the stop line: clouds, the roofs of the town, a balloon, a moon on a thread, all cut out of card and printed with the colours of the
// print. The pieces stand in the world around her, one behind the other, so that the camera moves them against each other as soon as it turns; the light takes them away together
// with the paper. Where a piece is follows from `t`, the film; `air`, the seconds somebody has been looking on, only lets them breathe.
import { opening, DOTS } from './opening.js';

const SIZE = 2048, AT = {
  homes: [8, 8, 1503, 486], dome: [8, 502, 1495, 453], bank: [8, 963, 1500, 280], left: [8, 1251, 736, 308], right: [752, 1251, 733, 301], silk: [8, 1567, 705, 214], veil: [721, 1567, 761, 172],
  balloon: [1519, 8, 395, 697], moon: [1519, 713, 405, 463], ship: [1519, 1184, 445, 263], bird0: [1519, 1455, 151, 92], bird1: [1678, 1455, 151, 68], bird2: [1837, 1455, 150, 69], bird3: [1519, 1555, 122, 68], bird4: [1649, 1555, 136, 84], bird5: [1793, 1555, 144, 92],
  petal0: [1519, 1655, 56, 54], petal1: [1583, 1655, 53, 50], petal2: [1644, 1655, 56, 50], petal3: [1708, 1655, 49, 54], petal4: [1765, 1655, 58, 50], leaf0: [1831, 1655, 86, 98], leaf1: [1925, 1655, 84, 92], star0: [1519, 1761, 81, 125], star1: [1608, 1761, 61, 97],
  swan: [8, 1789, 254, 244], bear: [270, 1789, 316, 155], lyre: [594, 1789, 84, 234], queen: [686, 1789, 262, 119], ink: [956, 1789, 12, 12], gold: [976, 1789, 12, 12],
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = u => { const x = clamp(u); return x * x * (3 - 2 * x); }, out = u => 1 - (1 - clamp(u)) ** 3, TAU = Math.PI * 2;
/** Something that is put up, goes a little too far and comes to rest. */
const settle = u => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-5.2 * u) * Math.cos(u * 8.2) * (1 - u ** 4));

export const PAPER = [`layout(location = 0) in vec3 iO; layout(location = 1) in vec3 iX; layout(location = 2) in vec3 iY; layout(location = 3) in vec4 iBox; layout(location = 4) in vec4 iLook; uniform mat4 uView; out vec2 vUV; flat out vec4 vBox, vLook;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUV = mix(iBox.xy, iBox.zw, vec2(c.x, 1. - c.y)); vBox = vec4(min(iBox.xy, iBox.zw), max(iBox.xy, iBox.zw)); vLook = iLook; gl_Position = uView * vec4(iO + iX * c.x + iY * c.y, 1); gl_Position.z = 0.; }`,
/* `iLook`: how much air lies before the piece, how far it can be seen, how many windows are lit; the last one is below nought for the shadow it throws on what stands behind it, otherwise how soft it is, near the eye. */
`in vec2 vUV; flat in vec4 vBox, vLook; uniform sampler2D uSheet; uniform vec3 uGround; uniform float uCell; out vec4 color; ${DOTS}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec2 p = (gl_FragCoord.xy - uPx * .5) / uPx.y; float keep = paperLeft(p) * vLook.y; if (keep <= 0.) discard;
  float day = dot(uGround, vec3(.3, .6, .1)); vec3 paper = mix(uGround, vec3(1., .969, .885), smoothstep(.80, .93, day)); float light = smoothstep(.35, .80, day);
  if (vLook.w < 0.) { vec2 e = vec2(5.) / ${SIZE}.; float a = 0.; for (int i = 0; i < 5; i++) { vec2 d = i == 0 ? vec2(0) : i == 1 ? vec2(1, .4) : i == 2 ? vec2(-.4, 1) : i == 3 ? vec2(-1, -.4) : vec2(.4, -1); a += textureLod(uSheet, clamp(vUV + d * e, vBox.xy, vBox.zw), 2.6).a * .2; } color = vec4(vec3(.23, .15, .30) * mix(.35, 1., light), 1) * a * -vLook.w * keep; return; }
  vec4 t = texture(uSheet, vUV, vLook.w), s = texture(uSheet, vUV, vLook.w + 1.4); if (t.a < .004) discard; if (vLook.w == 0.) t.rgb = clamp(t.rgb + (t.rgb - s.rgb * t.a / max(s.a, .05)) * .55, vec3(0), vec3(t.a));      // drawn finer than the sheet is
  vec3 c = t.rgb / t.a; float yellow = smoothstep(.22, .42, c.r - c.b) * smoothstep(.62, .76, c.g) * step(vLook.z, 1.5), v = dot(c, vec3(.3, .6, .1));
  if (vLook.z >= 0. && yellow > 0.) { vec2 w = floor(vUV * ${SIZE}. / vec2(19., 34.)); float on = smoothstep(0., .08, vLook.z * 1.08 - hash(w)); c = mix(c, mix(vec3(.43, .35, .56), mix(vec3(1., .86, .50), vec3(1., .90, .62), light), on), yellow); }
  c = mix(c * vec3(.50, .50, .86) + vec3(.02, .02, .10), c, mix(light, 1., yellow * .8));
  float dot_ = 1. - smoothstep(.15, .32, length(fract(mat2(.89, .456, -.456, .89) * gl_FragCoord.xy / uCell) - .5)); c = mix(c, vec3(.142, .112, .222), dot_ * .12 * smoothstep(.74, .42, v) * step(vLook.w, .01));
  c = mix(c, paper, min(.9, vLook.x + .42 * smoothstep(-.30, -.50, p.y))); float glow = dawnLight(p); c = mix(c, vec3(1., .90, .62), glow * .5); color = vec4(c, 1) * t.a * keep; }`];

const REF = 1.6, STEP = 17;
/** Everything on the stage at `t`, as the card needs it: { data, back, front } — how many pieces stand behind her and how many fly before her. */
export function scenery(t, air, aspect, stop, box) {
  const { framing: f, disc } = box.key === aspect + stop.join() ? box.ref : (box.key = aspect + stop.join(), box.ref = opening(REF, aspect, stop, 9)), tall = 1 - soft((aspect - 0.62) / 0.7), data = box.data ??= new Float32Array(STEP * 160), high = 2 * f.wide * f.dist;
  const ce = Math.cos(f.el), se = Math.sin(f.el), ca = Math.cos(f.az), sa = Math.sin(f.az), R = [sa, 0, ca], U = [ca * se, ce, -sa * se], B = [-ca * ce, se, sa * ce], half = aspect / 2, x0 = f.sx * half, y0 = f.sy / 2; let n = 0;
  /* a piece: its middle on the picture and its width in heights of the picture, how far behind her it stands, how it is turned; `rise`: how far it has been put up, from its lower edge */
  const put = (name, x, y, w, d, { turn = 0, rise = 1, haze = 0, show = 1, lamps = -1, shade = 0, blur = 0, flip = false, h = null, pivot = null } = {}) => {
    if (show <= 0.002 || rise <= 0.002) return; const [u, v, pw, ph] = AT[name], tallness = (h ?? w * ph / pw), c = Math.cos(turn), s = Math.sin(turn), hy = tallness * rise, px = pivot?.[0] ?? x, py = pivot?.[1] ?? y;
    let X = x - px, Y = y - tallness / 2 + hy / 2 - py; const mx = px + X * c - Y * s, my = py + X * s + Y * c, ex = [w * c, w * s], ey = [-hy * s, hy * c], u0 = u / SIZE, u1 = (u + pw) / SIZE, v0 = v / SIZE, v1 = (v + ph) / SIZE;
    for (const cast of shade > 0 ? [1, 0] : [0]) { const ox = mx - (ex[0] + ey[0]) / 2 - x0 + cast * 0.008, oy = my - (ex[1] + ey[1]) / 2 - y0 - cast * 0.013, at = n++ * STEP; for (let i = 0; i < 3; i++) { data[at + i] = f.at[i] + (R[i] * ox + U[i] * oy - B[i] * d) * high; data[at + 3 + i] = (R[i] * ex[0] + U[i] * ex[1]) * high; data[at + 6 + i] = (R[i] * ey[0] + U[i] * ey[1]) * high; } data.set([flip ? u1 : u0, v0, flip ? u0 : u1, v1, haze, show, lamps, cast ? -shade : blur], at + 9); }
  };
  /* a thread from beyond the upper edge down to something that hangs on it and swings */
  const hang = (name, x, y, w, d, when, { swing = 0.03, pace = 1, ...how } = {}) => { const down = settle((t - when) / 1.5), [, , pw, ph] = AT[name], h = w * ph / pw, top = 0.62, py = mix(top + h, y, down), a = swing * Math.sin(air * pace + x * 9) + 0.10 * Math.exp(-Math.max(0, t - when) * 1.5) * Math.sin((t - when) * 5), o = { ...how, turn: a, pivot: [x, top + 0.05] }; if (down <= 0) return; const from = py + h / 2 - 0.004, l = top + 0.05 - from; if (l > 0) put('ink', x, from + l / 2, 0.0013, d, { ...o, h: l, shade: 0, haze: Math.min(0.75, (how.haze ?? 0) + 0.25) }); put(name, x, py, w, d, o); };
  const S = Math.sin, k = mix(1, 0.62, tall), low = mix(0, 0.235, tall) /* on a sheet that stands upright the car takes the lower part */, side = x => Math.sign(x) * (half - 0.889 * k + Math.abs(x) * k);      // the sides stand at the edges of the picture, however wide it is

  /* far away: the constellations, on the way round the sun */
  { const [sx, sy] = [disc[0], disc[1]], q = soft((t - 0.9) / 1.3); for (const [name, a, r, w, tilt] of [['swan', 2.62, 0.80, 0.22, 0.3], ['bear', 0.46, 0.80, 0.25, -0.25], ['lyre', 3.36, 0.86, 0.075, 0.1], ['queen', -0.20, 0.80, 0.20, 0.2], ['queen', 1.72, 0.66, 0.18, 0.1], ['bear', 4.4, 0.72, 0.24, 0.6]]) { const b = a + 0.012 * air - 0.10 * (1 - q), z = mix(1, 0.86, tall); put(name, sx + Math.cos(b) * r * z, sy + S(b) * r * z, w * mix(1, 0.8, tall), 2.1, { turn: tilt + 0.012 * air, haze: 0.18, show: q * 0.95 }); } }
  /* clouds behind the town, the town, and the clouds it stands in */
  { const q = settle((t - 0.35) / 1.25); put('bank', 0.02 + 0.006 * S(air * 0.5), -0.225 + low, Math.max(1.98 * k, aspect * 1.12), 1.75, { rise: q, haze: 0.56, shade: 0.10 }); }
  put('silk', side(-0.60) - 0.030 * air - 0.35 * (1 - out((t - 0.2) / 1.5)), 0.225, 0.44 * k, 1.55, { haze: 0.40, show: soft((t - 0.2) / 0.7), shade: 0.10 });
  put('veil', side(0.70) - 0.022 * air + 0.35 * (1 - out((t - 0.35) / 1.5)), 0.075, 0.46 * k, 1.5, { haze: 0.40, show: soft((t - 0.35) / 0.7), shade: 0.10 });
  { const w = 0.90, lit = t => clamp((t - 1.1) / 1.2); put('homes', side(-0.47 - 0.422 * w), -0.365 + low + w * k * 0.1617, w * k, 1.15, { flip: true, rise: settle((t - 0.60) / 1.25), haze: 0.16, lamps: lit(t), shade: 0.16 }); put('dome', side(0.415 + 0.434 * w), -0.365 + low + w * k * 0.1515, w * k, 1.05, { flip: true, rise: settle((t - 0.78) / 1.25), haze: 0.16, lamps: lit(t - 0.2), shade: 0.16 }); }
  /* what hangs and flies above the roofs */
  hang('moon', side(0.70), 0.325, 0.205 * k, 1.3, 1.02, { swing: 0.026, pace: 0.9, haze: 0.06, shade: 0.14 });
  hang('star0', side(-0.33), 0.405, 0.034 * k, 1.25, 1.10, { pace: 1.3, haze: 0.04, shade: 0.12 }); hang('star1', side(-0.46), 0.325, 0.026 * k, 1.5, 1.24, { pace: 1.1, haze: 0.14, shade: 0.12 }); hang('star0', side(0.50), 0.43, 0.030 * k, 1.5, 1.32, { pace: 1.2, haze: 0.12, shade: 0.12 }); hang('star1', side(0.86), 0.20, 0.028 * k, 1.1, 1.18, { pace: 1.4, haze: 0.04, shade: 0.12 });
  { const q = out((t - 0.15) / 2.3); put('balloon', side(-0.665) + 0.006 * S(air * 0.7), mix(-0.60, 0.135, q) + 0.007 * S(air * 0.9) + 0.004 * air, 0.170 * k, 0.95, { turn: 0.022 * S(air * 0.8), haze: 0.06, shade: 0.14 }); }
  { const q = out((t - 0.4) / 2.0); put('ship', side(mix(1.25, 0.655, q)) - 0.012 * air, 0.045 + 0.005 * S(air * 0.8), 0.155 * k, 1.35, { turn: 0.012 * S(air * 0.6), haze: 0.24, shade: 0.12 }); }
  /* swallows cross the sun; every one beats its wings a few pictures at a time, like paper that is moved by hand */
  { const FLAP = [0, 1, 3, 4, 2, 1]; for (const [dx, dy, w, p] of [[0, 0, 0.066, 0], [0.085, 0.040, 0.054, 2], [0.115, -0.028, 0.058, 4], [0.20, 0.066, 0.046, 1], [0.225, 0.012, 0.050, 3], [0.30, 0.045, 0.040, 5]]) { const go = air * 0.46 - 0.30, x = half + 0.06 + dx - go; if (go > 0 && x > -half - 0.15) put('bird' + FLAP[(Math.floor(air * 11) + p) % 6], x, 0.185 + dy + 0.05 * S(go * 1.5 + dx * 5) + 0.004 * S(air * 9 + p), w * mix(1, 0.8, tall), 1.2, { turn: 0.10 * Math.cos(go * 1.5 + dx * 5), haze: 0.03, shade: 0.12 }); } }
  /* the clouds before the houses, at the sides, nearest to her */
  { const w = 0.86 * k, a = out((t - 0.25) / 1.45), b = out((t - 0.40) / 1.45); put('right', side(-1.42), -0.44 + low + w * 0.17, w * 0.84, 0.85, { flip: true, haze: 0.10, shade: 0.18 }); put('left', side(-0.889 + w / 2 - 0.10) - 0.55 * (1 - a) + 0.008 * S(air * 0.6), -0.515 + low + w * 0.209, w, 0.62, { haze: 0.05, shade: 0.20 }); put('right', side(0.889 - w / 2 + 0.10) + 0.55 * (1 - b) + 0.008 * S(air * 0.55 + 2), -0.515 + low + w * 0.205, w, 0.52, { haze: 0.05, shade: 0.20 }); }
  const loose = (list, shade, d) => { const q = soft((t - 0.7) / 0.6); list.forEach(([name, w, y, fall, pace, p, spin], i) => { const u = (air * pace + p) % 1, x = mix(half + 0.12, -half - 0.12, u); put(name, x, y - fall * u + 0.045 * S(u * 9 + i * 2.1), w * mix(1, 0.85, tall), d, { turn: i * 1.7 + u * spin, show: q * soft(u * 9) * soft((1 - u) * 9), shade }); }); };
  /* petals on the wind: most of them pass behind her, a few leaves before her, low down */
  loose([['petal0', 0.022, 0.40, 0.30, 0.20, 0.13, 7], ['petal2', 0.021, 0.12, 0.20, 0.23, 0.37, 9], ['petal1', 0.020, 0.46, 0.22, 0.16, 0.86, -8], ['petal3', 0.020, -0.06, 0.16, 0.22, 0.55, -9], ['petal4', 0.022, 0.33, 0.28, 0.17, 0.72, 8], ['leaf0', 0.030, 0.22, 0.24, 0.18, 0.02, 6]], 0.12, 0.3);
  const back = n;
  loose([['leaf1', 0.036, -0.18, 0.16, 0.24, 0.20, 6], ['petal2', 0.026, -0.27, 0.10, 0.28, 0.66, -9], ['leaf0', 0.034, -0.22, 0.20, 0.21, 0.92, -5]], 0, -0.35);
  return { data, back, front: n - back };
}

/** The card's part: the sheet with all pieces, and two calls that lay them on the picture, behind her and before her. */
export function createStage(gl, program, sheet) {
  const vao = gl.createVertexArray(), buffer = gl.createBuffer(), point = from => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); let at = from * STEP * 4; [3, 3, 3, 4, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STEP * 4, at); gl.vertexAttribDivisor(i, 1); at += n * 4; }); };
  const draw = (from, many, s, intro, px, ratio) => { if (!many) return; const u = program.u; gl.useProgram(program.p); gl.bindVertexArray(vao); point(from); gl.activeTexture(gl.TEXTURE0 + sheet.unit); gl.bindTexture(gl.TEXTURE_2D, sheet.t); gl.uniform1i(u.uSheet, sheet.unit); gl.uniformMatrix4fv(u.uView, false, s.view); gl.uniform2f(u.uPx, ...px); gl.uniform4fv(u.uDawn, intro.dawn); gl.uniform3fv(u.uGround, s.paper); gl.uniform1f(u.uCell, 4.1 * ratio); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many); gl.bindVertexArray(null); };
  return { behind(s, intro, px, ratio) { const q = intro.stage; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, q.data.subarray(0, (q.back + q.front) * STEP), gl.DYNAMIC_DRAW); draw(0, q.back, s, intro, px, ratio); }, before(s, intro, px, ratio) { const q = intro.stage; draw(q.back, q.front, s, intro, px, ratio); } };
}
