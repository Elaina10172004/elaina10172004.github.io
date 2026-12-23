// The car and the girl on it, modelled in Blender and packed into one file: positions and lines in 16 bits, a normal, a
// material and how far it moves in the wind in four bytes, a colour and how much sky it sees in four more.
export async function loadDolls(url) {
  const raw = await (await fetch(url)).arrayBuffer(), size = new DataView(raw).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size))), base = 4 + size, k = info.scale / 32767, out = { face: info.face, seat: info.seat, neck: info.neck, size: info.size };
  for (const p of info.parts) {
    const at = new Int16Array(raw, base + p.p, p.n * 4), pos = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = at[i * 4 + j] * k;
    const ends = new Int16Array(raw, base + p.l, p.e * 6), lin = new Float32Array(p.e * 7); for (let i = 0; i < p.e; i++) { for (let j = 0; j < 6; j++) lin[i * 7 + j] = ends[i * 6 + j] * k; lin[i * 7 + 6] = 1; }
    out[p.name] = { pos, dir: new Int8Array(raw, base + p.d, p.n * 4), col: new Uint8Array(raw, base + p.c, p.n * 4), idx: new Uint32Array(new Uint16Array(raw, base + p.i, p.t)), lin, n: p.n, t: p.t, edges: p.e };
  }
  return out;
}
