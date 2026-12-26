// The view at the stop line. Both lenses map the plane through the eyes to the
// same scale. The car, face and folds get different amounts of parallax as
// the camera starts moving. All cues use film time, including a backwards seek.
import { ortho, unit } from './kit.js';

const mix = (a, b, k) => a + (b - a) * k;
const ease = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const rad = Math.PI / 180;

export function opening(t, aspect, stop, end) {
  const hold = ease(0, 2.60, t);
  const turn = ease(2.42, 5.94, t);
  const pull = ease(2.94, 5.77, t);
  const relax = ease(4.70, end, t);
  const lift = ease(2.63, 4.38, t);
  const depth = ease(2.60, 4.65, t);
  const release = ease(2.90, 5.00, t);
  // Work in the car's frame, so the head stays fixed through the lens change.
  const [x, y, z, scale, c, s] = stop;
  const centre = -.954 + .17 * pull, h = 1.576 + .009 * hold - .275 * pull;
  const lateral = -.012 + .026 * turn;
  const portrait = 1 - ease(.58, 1.23, aspect);
  const close = Math.max(1.19 - .075 * hold, 1.11 / aspect);
  const height = mix(close, Math.max(2.31, 2.21 / aspect), pull);
  const distance = 3.95 - .79 * lift + 1.98 * ease(3.91, 5.94, t);
  const orbit = Math.atan2(s, c) - Math.PI + (17.5 - 3.3 * hold + 30 * turn) * rad;
  const framing = {
    az: orbit,
    el: (-2.3 + 1.5 * hold + 8.3 * lift - 3.3 * turn) * rad,
    at: [x + (centre * c + lateral * s) * scale, y + h * scale, z + (lateral * c - centre * s) * scale],
    dist: distance, wide: height * scale * .5 / distance,
    sx: (-.065 + .133 * turn) * (1 - portrait), sy: .026 - .02 * pull,
  };
  const drift = hold * .24 + turn * .76;
  // The disc contracts to the angular radius of the sun in the sky shader.
  const disc = [Math.min(.068, aspect * .083) + depth * Math.min(.34, aspect * .206),
    .032 + .285 * depth, mix(Math.min(.397, aspect * .394) * (1 - .071 * drift),
      .0305 / (2 * framing.wide), ease(3.12, 4.74, t))];
  return {
    framing, relax, depth, drift, disc, sunset: ease(4.86, 5.90, t),
    // A few points leave the printed orbit and take real positions in space.
    centre: [x - .954 * c * scale, y + 1.53 * scale, z + .954 * s * scale],
    path: [c, s, scale * (.84 + .77 * ease(2.82, 5.48, t)), ease(2.38, 5.96, t)],
    stars: ease(2.49, 3.28, t) * (1 - ease(4.34, 5.71, t)),
    // The paper, cel colours and metal highlights have separate exposures.
    plate: 1 - release,
    ink: 1 - ease(2.53, 4.53, t),
    gleam: ease(2.55, 3.30, t) * (1 - ease(3.30, 4.69, t)),
  };
}

// Unproject the centre of the printed sun along the same ray as the sky.
// Let the sun resume its usual direction after the city comes into view.
export function alignSun(shot, sky, direction, aspect) {
  if (!shot || shot.sunset >= 1) return direction;
  const [x, y, z] = sky, [cx, cy] = shot.disc;
  const ray = unit(z.map((v, i) => v + 2 * (cx * x[i] / aspect + cy * y[i])));
  return unit(unit(direction).map((v, i) => mix(ray[i], v, shot.sunset)));
}

export function openLens(matrix, shot, near, far, dist, wide, aspect, sx, sy) {
  if (!shot || shot.depth >= 1) return matrix;
  const flat = ortho(dist * wide * aspect, dist * wide, near, far);
  flat[12] = sx; flat[13] = sy;
  // Match homogeneous W at the focal plane, with the same clip depths.
  for (let i = 0; i < 16; i++) matrix[i] = mix(flat[i] * dist, matrix[i], shot.depth);
  return matrix;
}

// A small celestial chart behind the solid geometry. The sun and the path of
// the little stars are analytic curves, antialiased in physical pixels.
export const CARD = `
uniform vec2 uPx;
uniform vec3 uChart, uMark;
out vec4 color;
float lineAt(float x, float r, float px) {
  return 1. - smoothstep(max(0., r - px), r + px, abs(x));
}
float glint(vec2 p, float w) {
  vec2 q = abs(p) / w;
  float d = sqrt(q.x * 1.26) + sqrt(q.y * .86);
  return 1. - smoothstep(.90, 1.05, d);
}
float stamp(vec2 p, float r) {
  vec2 q = fract(p) - .5;
  return 1. - smoothstep(r - .10, r + .10, length(q));
}
void main() {
  float opacity = uChart.x, flight = uChart.y, depth = uChart.z;
  float px = 1. / uPx.y, a = uPx.x * px;
  vec2 p = (gl_FragCoord.xy - uPx * .5) * px;
  float R = uMark.z;
  vec2 q = p - uMark.xy;
  float l = length(q), angle = atan(q.y, abs(q.x) < 1.e-7 ? 1.e-7 : q.x);
  vec3 cream = vec3(1., .969, .885), plum = vec3(.284, .197, .322);
  vec3 gold = vec3(.83,.445,.166), rust = vec3(.75,.369,.316);
  vec3 paper = mix(cream, vec3(.934,.850,.795), smoothstep(.08, 1.31, length(p * vec2(.85,1.6))));
  vec2 halftone = mat2(.94,.342,-.342,.94) * p * min(135.,uPx.y*.21);
  paper -= vec3(.068,.095,.109) * stamp(halftone,.208) * smoothstep(.17,.73,length(p - vec2(-.08,.12)));
  float disk = 1. - smoothstep(R - px, R + px, l);
  float gradient = smoothstep(-1.14, .72, q.y / R + .21 * q.x);
  vec3 sun = mix(vec3(.937,.475,.376), vec3(1.,.817,.445),gradient);
  sun = mix(sun, vec3(1.,.916,.614),depth*.99);
  sun += .048 * (stamp(halftone,.24)-.27) * (1.-gradient);
  vec3 c = mix(paper,sun,disk);
  // Concentric ruling and the fine marks on the outer ring.
  float rim = l / R;
  float ring = lineAt(l-R*1.036, .00062, px) + .48 * lineAt(l-R*1.156,.00032,px);
  float notch = abs(fract((angle + flight * .23) * 15.278875 + .5) - .5) * l;
  float major = 1. - smoothstep(.03,.07,abs(fract((angle + flight * .23) * 1.909859 + .5) - .5));
  ring += lineAt(notch,.007,px*15.) * smoothstep(1.064,1.073,rim) * (1.-smoothstep(1.088+major*.04,1.095+major*.04,rim));
  c = mix(c, gold, clamp(ring * .76,0.,1.));
  // Two tilted orbital paths separate as the camera leaves the flat view.
  float tilt = -.31-.28*flight, cs=cos(tilt), sn=sin(tilt);
  vec2 e=mat2(cs,sn,-sn,cs)*(p-vec2(.015,.006));
  vec2 radii=vec2(.711+.38*depth,.201+.18*depth)*min(1., a);
  vec2 v=e/radii;
  float path = length(v)-1.;
  float hairline=1.-smoothstep(.24,1.35,abs(path)/max(1.e-5,fwidth(path)));
  c=mix(c,mix(rust,cream,disk),hairline*.79);
  float second=length((p-vec2(-.023+flight*.044,-.011))*vec2(.81,1.32)) - (.578+.28*depth);
  c=mix(c,rust,.38*lineAt(second,.00040,px));
  // Only the nearest eighth of the ellipse can contain a bright star here.
  float a0 = .088 + flight * .81;
  float n = mod(floor((atan(v.y,abs(v.x)<1.e-7 ? 1.e-7 : v.x) - a0) * 1.27323954 + .5), 8.);
  float theta = n * .78539816 + a0, big = 1. - step(.5,mod(n,3.));
  vec2 delta = e - vec2(cos(theta),sin(theta)) * radii;
  float gem = glint(delta,(.016+.016*big)*(.77+.54*flight));
  c=mix(c,mix(gold,cream,disk),max(gem,lineAt(length(delta),.0028+big*.0011,px)));
  // The small stars use a grid in orbit space. A star always fits in its
  // cell, so even a large screen needs just one sample per fragment.
  vec2 field = mat2(cs,sn,-sn,cs) * p / (.191 + .078 * depth) + .27;
  vec2 cell = floor(field);
  vec2 offset = vec2(hash(cell + 3.7), hash(cell - 1.6)) - .5;
  vec2 d = (fract(field) - .5 - offset * .53) * (.191 + .078 * depth);
  float k = smoothstep(.57,1.,hash(cell + 11.));
  float spark = max(glint(d,.008+.025*k),lineAt(length(d),.00135,px));
  float visible = smoothstep(.32, .52, length(p)) * (1.-smoothstep(.90,1.32,length(p)));
  c=mix(c,mix(mix(plum,gold,k),cream,disk),spark*(.48+.42*k)*visible);
  // Keep a single solid sun until the two radii meet.
  float fill = mix(opacity, 1., disk * smoothstep(.025, .23, opacity));
  color = vec4(c,1.) * fill;
}`;

// Use the original skin, fabric and glass materials, with a print treatment
// that lets the metal pick up the sunset before the fabric does.
export const PRINT = `
uniform vec3 uPrint;
vec3 printColor(vec3 c, vec3 base, vec3 normal, vec3 ray, int mat, vec2 uv) {
  float weight = uPrint.x;
  vec3 raw = pow(max(base, vec3(0.)),vec3(.454545));
  float l = dot(raw,vec3(.266,.593,.141));
  float light = dot(normal,vec3(-.54,.76,-.36));
  vec3 ink = vec3(.142,.112,.222), violet = vec3(.385,.305,.498);
  vec3 paper = vec3(1.,.958,.861);
  bool face = mat==13 && uv.x>0.;
  bool silver = mat==14 && uv.x>.5 && uv.y<.5;
  float value = clamp(l*.88+.12*dot(c,vec3(.3,.6,.1)),0.,1.);
  float mid = smoothstep(.26,.39,value), high=smoothstep(.54,.72,value);
  vec3 tone = mix(ink,violet,mid);
  tone = mix(tone,mix(vec3(.865,.789,.865),paper,smoothstep(.73,.92,value)),high);
  float shade = 1.-smoothstep(-.225,-.18,light);
  vec2 screen = mat2(.89,.456,-.456,.89)*gl_FragCoord.xy / uPrint.z;
  float dot_ = 1.-smoothstep(.15,.32,length(fract(screen)-.5));
  float spec = smoothstep(.066,.213,raw.r-raw.b)*smoothstep(.3,.58,raw.r);
  if(face) {
    tone=mix(ink,mix(vec3(.98,.817,.74),paper,smoothstep(.69,.96,value)),smoothstep(.29,.68,value));
    tone=mix(tone,raw,.22);
    shade*=.32;
    spec*=.10;
  }
  if(silver) {
    tone=mix(mix(ink,violet,mid),mix(vec3(.86,.814,.886),paper,smoothstep(.67,.9,value)),smoothstep(.46,.74,value));
    spec=0.;
  }
  tone=mix(tone,ink,shade*(.139+.21*dot_));
  tone=mix(tone,mix(vec3(.862,.419,.195),vec3(1.,.825,.438),smoothstep(.2,.89,value)),spec*.95);
  float edge=pow(1.-clamp(abs(dot(normal,ray)),0.,1.),3.)*smoothstep(-.14,.62,light);
  float tint = weight*(1.-.47*uPrint.y*spec);
  return mix(c,tone,tint)+vec3(1.,.693,.32)*uPrint.y*(edge*.68+spec*.115);
}`;

// Tiny camera-facing stars and the tapered tails of the three brightest.
// Their vertices use the car's local axes and the same depth buffer as the hat.
export const COMETS = [`
uniform mat4 uView;
uniform vec3 uCentre;
uniform vec4 uPath;
uniform vec2 uPx;
out vec2 vLocal;
out float vLight;
flat out int vTail;
vec4 orbit(float a, float id) {
  float k = cos(a), m = sin(a);
  vec3 right = vec3(-uPath.y, 0., -uPath.x);
  vec3 front = vec3(uPath.x, 0., -uPath.y);
  float h = (.29 * k - .22 * m + .062 * sin(id * 3.6)) * uPath.z;
  vec3 v = (k * right + m * front) * uPath.z * (.96 + .14 * sin(5.42 * id));
  return uView * vec4(uCentre + vec3(v.x, h, v.z), 1.);
}
void main() {
  const int parts = 32;
  int index = gl_InstanceID;
  bool tail = index >= 12;
  float id = float(tail ? (index - 12) / parts : index);
  float a = -1.78 + id * 2.399963 + uPath.w * (5.87 + .17 * sin(id * 5.));
  vec2 pt = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vLocal = pt * 2. - 1.;
  vTail = tail ? 1 : 0;
  float scale = 1. - .40 * step(2.5,id);
  if (tail) {
    float t = (float((index - 12) % parts) + pt.x) / float(parts);
    a -= t * 1.03;
    vec4 h = orbit(a, id), b = orbit(a + .008, id);
    vec2 d = normalize((b.xy / b.w - h.xy / h.w) * uPx);
    float width = max(1.2, .0021 * uPx.y);
    h.xy += vec2(-d.y, d.x) * (2. * width * vLocal.y * h.w) / uPx;
    vLight = (1. - t) * (1. - t) * .91;
    gl_Position = h;
  } else {
    vec4 h = orbit(a, id);
    float size = (.032 + .011 * sin(id * 2.21 + 9. * uPath.w)) * scale;
    h.xy += 2. * vLocal * vec2(.82, 1.) * uPx.y / uPx * size * mix(3.5, h.w, .33);
    vLight = scale;
    gl_Position = h;
  }
}
`, `
uniform float uFade;
in vec2 vLocal;
in float vLight;
flat in int vTail;
out vec4 color;
void main() {
  vec2 p = abs(vLocal);
  float d = vTail == 1 ? p.y : sqrt(p.x) + sqrt(p.y);
  float light = 1. - smoothstep(.08, .89, d);
  float glow = vTail == 1 ? light : exp(-6. * dot(p,p)) * .41;
  float alpha = clamp(light + glow * .56, 0., 1.) * vLight * uFade;
  vec3 c = mix(vec3(1.,.57,.115),vec3(1.,.974,.774),smoothstep(.02,.50,light));
  color = vec4(c + .29 * glow, 1.) * alpha;
}
`];
