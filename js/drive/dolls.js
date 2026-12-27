import { unfold } from './unfold.js';

// Car and passenger share a coordinate system. The car stores separate ink
// lines, the passenger stores pairs of vertex indices so the lines can move.
export function trace(lin, wire, pos) {
  for (let i = 0; i < wire.length; i += 2) {
    const at = i / 2 * 7, a = wire[i] * 3, b = wire[i + 1] * 3;
    for (let j = 0; j < 3; j++) { lin[at + j] = pos[a + j]; lin[at + j + 3] = pos[b + j]; }
    lin[at + 6] = 1;
  }
}

export async function loadDolls(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the car and passenger (' + response.status + ')');
  const raw = unfold(await response.arrayBuffer()), size = new DataView(raw).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size)));
  const base = 4 + size, scale = info.scale / 32767, out = { seat: info.seat, neck: info.neck, yaw: info.yaw };
  const unpack = (offset, count, stride) => {
    const at = new Int16Array(raw, base + offset, count * stride), pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = at[i * stride + j] * scale;
    return pos;
  };
  for (const p of info.parts) {
    const { n, t, e: edges } = p, pos = unpack(p.p, n, 4), lin = new Float32Array(edges * 7);
    const mesh = out[p.name] = {
      pos, lin, n, t, edges, dir: new Int8Array(raw, base + p.d, n * 4),
      col: new Uint8Array(raw, base + p.c, n * 4), idx: new Uint32Array(new Uint16Array(raw, base + p.i, t))
    };
    if (p.wire != null) {
      mesh.wire = new Uint16Array(raw, base + p.wire, edges * 2);
      mesh.uv = new Int16Array(raw, base + p.uv, n * 2);
      trace(lin, mesh.wire, pos);
    } else {
      const ends = new Int16Array(raw, base + p.l, edges * 6);
      for (let i = 0; i < edges; i++) {
        for (let j = 0; j < 6; j++) lin[i * 7 + j] = ends[i * 6 + j] * scale;
        lin[i * 7 + 6] = 1;
      }
    }
    if (p.target != null) {
      mesh.rig = {
        target: unpack(p.target, n, 3), normal: new Int8Array(raw, base + p.normal, n * 3),
        phase: new Uint8Array(raw, base + p.phase, n), grip: new Uint8Array(raw, base + p.grip, n),
        arm: new Uint8Array(raw, base + p.arm, n)
      };
      if (p.palm) {
        const { first, count, at } = p.palm;
        mesh.rig.palm = { first, delta: new Int8Array(raw, base + at, count * 3) };
      }
    }
  }
  return out;
}

// A transparent pixel occupies unit 7 until the atlas is ready. The baked
// colours also cover the untextured map and its printed details (UV 0,0).
export const PASSENGER = `
uniform sampler2D uAtlas;
vec3 passenger(vec3 fallback, vec2 uv) {
  if (uv.x <= 0.) return fallback;
  vec4 texel = texture(uAtlas, uv);
  return mix(fallback, pow(texel.rgb, vec3(2.2)), texel.a);
}
`;
