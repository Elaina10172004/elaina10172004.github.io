// Small helpers for everything that draws with WebGL, all of them made so that the page never has to stand still.

export const frame = () => new Promise(r => { requestAnimationFrame(r); setTimeout(r, 90); });

/** On a bad line now and then a file gets lost. So it is asked for up to three times; an error that is left after that says `lost`: then only opening the page anew helps, see `again` in index.html. */
async function insist(f, gone) { for (let n = 0; ; n++) try { return await f(); } catch (e) { if (!gone(e)) throw e; if (n > 1) throw Object.assign(new Error('lost: ' + (e?.message ?? e)), { lost: true }); await new Promise(r => { setTimeout(r, 500 * 4 ** n); }); } }
/** A module and all it needs: `f` says import(…). Safari remembers what it has not found, there the second time is as bad as the first. */
export const bring = f => insist(f, e => /import/i.test(e?.message));
/** A file, read to its end: `as` is 'arrayBuffer', 'blob' and so on. */
export const get = (url, as) => insist(async () => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r[as](); }, () => true);

/** What the canvases of the later pages are drawn with. Making a drawing context takes a moment, so the page asks for them at its very start, before anything moves. */
export const SHEET = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true }, MODEL = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' };

/** Compile a program without waiting for it. `heavy`: its first use holds the card up for longer than its length would tell. */
export function ask(gl, [v, f, heavy]) {
  const p = gl.createProgram(); p.heavy = heavy || v.length + f.length > 9000; p.parts = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return p;
}
/** Wait, a frame at a time, until the browser has finished `p` on the side; then { p, u } with the places of its uniforms. */
export async function made(gl, p) {
  const side = gl.getExtension('KHR_parallel_shader_compile'); if (side) while (!gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await frame(); else await frame();
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.parts.map(h => gl.getShaderInfoLog(h)).join('') + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u };
}
/** Ask for all of them at once, so that they are compiled next to each other. */
export const programs = (gl, list) => Promise.all(list.map(s => ask(gl, s)).map(p => made(gl, p)));

/** A picture, decoded on the side and ready to be uploaded; colours are multiplied by their opacity already. */
export async function picture(src) {
  try { return await createImageBitmap(await get(src, 'blob'), { premultiplyAlpha: 'premultiply' }); } catch { const i = new Image(); i.src = src; await i.decode(); return i; }
}
/** Large pictures as plain numbers, read on the side by a worker: one promise for each. In one piece a picture can hold up the page for 50 ms on its way to the graphics card, numbers can go in strips, see `feed`. Where that does not work they come the usual way. */
export function numbers(srcs) {
  let worker = null; const open = new Map(), all = srcs.map((_, i) => new Promise(done => open.set(i, done))), end = (i, img) => { const done = open.get(i); if (!done) return; open.delete(i); done(img ?? picture(srcs[i])); if (!open.size) worker?.terminate(); }, give = () => [...open.keys()].forEach(i => end(i));
  try { worker = new Worker(new URL('./reader.js', import.meta.url)); worker.onmessage = e => end(e.data.i, e.data.img); worker.onerror = e => { e.preventDefault?.(); give(); }; srcs.forEach((s, i) => worker.postMessage([i, new URL(s, document.baseURI).href])); } catch { give(); }
  return all;
}
/** Bind a new texture to `unit` and fill it with a picture. */
export function upload(gl, unit, img, { mips = true } = {}) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); img.close?.(); return t;
}
/** The same for a picture that came as numbers: a strip in every frame. */
export async function feed(gl, unit, img) {
  if (!img.data) return upload(gl, unit, img);
  const { width: w, height: h, data } = img, t = gl.createTexture(), on = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }, STRIP = 256; on(); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA8, w, h);
  for (let y = 0; y < h; y += STRIP) { const n = Math.min(STRIP, h - y); await frame(); on(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, y * w * 4, n * w * 4)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  await frame(); on(); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
}

const DRAWS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'], WATCHED = ['useProgram', 'bindFramebuffer', 'bindVertexArray', 'enable', 'disable', 'blendFunc', 'blendFuncSeparate', ...DRAWS];
/** A graphics card gets a way of drawing ready when it is used for the first time, and that takes a moment. So every way that some functions, the `shows`, draw
 *  with is used once beforehand, on a single pixel, while nobody sees it. A mesh whose numbers are laid out in a way of their own says so (`vao.form`): that counts as another way. What has been done is remembered: it can be broken off and taken up again. */
export function rehearsal(gl) {
  const seen = new Set(), ids = new Map(), id = p => { if (!ids.has(p)) ids.set(p, ids.size); return ids.get(p); }; let large = false, program = 0, target = 0, form = 0, blends = false, how = '', left = 0, cost = 0;
  const step = (show, most, chief) => {
    const was = WATCHED.map(n => [n, gl[n], Object.hasOwn(gl, n)]), call = Object.fromEntries(was); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); left = most;
    const watch = (n, note) => { gl[n] = (...a) => { note(...a); return call[n].apply(gl, a); }; };
    watch('useProgram', p => { program = id(p); large = p?.heavy; }); watch('bindFramebuffer', (_, f) => { target = f ? id(f) : 0; }); watch('bindVertexArray', v => { form = v?.form ?? 0; }); watch('enable', k => { if (k === gl.BLEND) blends = true; }); watch('disable', k => { if (k === gl.BLEND) blends = false; }); for (const n of ['blendFunc', 'blendFuncSeparate']) watch(n, (...a) => { how = a.join(); });
    for (const n of DRAWS) gl[n] = (...a) => { const key = `${program} ${target} ${form} ${blends ? how : ''}`; if (left && !seen.has(key) && (large || !chief)) { seen.add(key); left--; call[n].apply(gl, a); } };
    try { show(); } finally { for (const [n, f, own] of was) if (own) gl[n] = f; else delete gl[n]; gl.disable(gl.SCISSOR_TEST); }
  };
  /* go on only when the card has finished: whoever asks it something before that has to stand and wait */
  const idle = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; f && i < 90; i++) { await frame(); if (gl.isContextLost() || gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(f); };
  return {
    /** One a frame, and every time only when `wait()` has resolved, as long as `go()` is true; says whether it has got to the end. `chief`: just the large programs, which hold the card up for so long that it can be seen unless nothing moves; `hurry()`: somebody is waiting, everything at once; `many`: so many instead of one, for a moment in which hardly anything moves. */
    async walk(shows, go = () => true, wait = null, chief = false, hurry = () => false, many = 1) { for (const show of shows) for (let n = -1; n < seen.size;) { await wait?.(); await frame(); if (!go()) return false; n = seen.size; const t = performance.now(); step(show, hurry() ? 1e9 : many, chief); await idle(); cost += (performance.now() - t - cost) * 0.3; } return true; },
    /** How long a step has taken of late, in ms: one or two pictures if the browser remembers these programs from an earlier visit. */ get cost() { return cost; },
    /** All that is new in `show` at once, for a moment in which the picture stands still anyway. */
    rush(show) { step(show, 1e9, false); }, /** Resolves when the card has finished all of it. */ idle,
  };
}
