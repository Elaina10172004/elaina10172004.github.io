// Everything about the drive that is only numbers: the junction, the cars, Elaina, and the city around them. It takes a moment, so a
// worker does it while the page goes on; where there are no workers the page does it itself.
import { buildTown } from './town.js';
import { buildBacks } from './backs.js';
import { buildCar, buildBus } from './cars.js';
import { buildFolk } from './folk.js';
import { buildYard } from './yard.js';
import { loadDolls } from './dolls.js';
import { buildCity, furnish } from './city.js';
import { relief } from './relief.js';

export async function make(dollsUrl) {
  const dolls = await loadDolls(dollsUrl), town = buildTown(); town.relief = relief(town.mesh);
  const net = buildCity(); return { town, dolls, cars: { ...Object.fromEntries(['sedan', 'mini', 'suv', 'van', 'truck'].map(k => [k, buildCar(k)])), bus: buildBus() }, folk: buildFolk(), yard: buildYard(), net, city: furnish(net) };
}
/** What is still missing of the town, to be made when there is time for it. */
const back = ({ rock, relief: { high, low } }) => { const map = { high: high.slice(), low: low.slice() }; return () => { const b = buildBacks(rock); b.relief = relief(b.mesh, map); return b; }; };
/** What somebody on foot can stand on or run into: a copy, since the models themselves go to the page. */
const solid = m => { const wet = new Uint8Array(m.n); for (let i = 0; i < m.n; i++) wet[i] = m.dir[i * 4 + 3] === 14 ? 1 : 0; return { pos: m.pos.slice(), idx: m.idx.slice(0, m.front), shuts: m.shuts, end: m.front, wet }; };
/** The same as a part for tread(); house number `no` is open: what closes it is left out. */
const shape = (m, no) => { const s = no && m.shuts[no]; return { pos: m.pos, idx: m.idx, wet: i => m.wet[i] === 1, runs: s ? [[0, s[0], 2], [s[0] + s[1], s[2], 2], [s[2] + s[3], m.end, 2]] : [[0, m.end, 2]] }; };
/** The rooms of house number `no`; `holes` are the openings in all the walls outside, `parts` what stands there. */
const inside = async (no, holes, parts) => { const [{ buildRooms }, { tread }] = await Promise.all([import('./rooms.js'), import('./tread.js')]); return { no, ...buildRooms(no, holes, (n, [x0, , z0, x1, , z1], own) => tread({ x: x0, z: z0, w: x1 - x0, d: z1 - z0, c: 0.0625 }, [...parts.map(m => shape(m, n)), own])) }; };
/** The ground of the whole island, with every door shut. */
const outside = async parts => (await import('./tread.js')).tread({ x: -46, z: -46, w: 92, d: 92, c: 0.1 }, parts.map(m => shape(m)), { tidy: 0.12 });
let known, all = new Promise(f => { known = f; });
if (typeof document === 'undefined') onmessage = async e => {
  const send = (name, r) => { const seen = new Set(), dig = v => { if (ArrayBuffer.isView(v)) seen.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(dig); }; dig(r); postMessage({ [name]: r }, [...seen]); };
  if (e.data.know) { known(e.data.know); return; }                                          // a second pair of hands, which only furnishes: this is all it has to know
  if (e.data.tell) { const { holes, parts } = await all; send('know', { holes, parts: parts.map(p => ({ ...p, pos: p.pos.slice(), idx: p.idx.slice(), wet: p.wet.slice() })) }); return; }
  if (e.data.rooms) { try { const { holes, parts } = await all; send('rooms', await inside(e.data.rooms, holes, parts)); } catch (x) { postMessage({ rooms: { no: e.data.rooms, wrong: String(x?.stack ?? x) } }); } return; }
  if (e.data.ground) { try { send('ground', await outside((await all).parts)); } catch (x) { postMessage({ ground: { wrong: String(x?.stack ?? x) } }); } return; }
  try { const r = await make(e.data), b = back(r.town), front = r.town.holes, first = solid(r.town.mesh); send('r', r); const rest = b(); known({ holes: [...front, ...rest.holes], parts: [first, solid(rest.mesh)] }); send('backs', rest); } catch (x) { postMessage({ wrong: String(x) }); }
};

/** The same, but on the side. What the film never shows comes a little later, as a promise: `backs`; `rooms(no)` furnishes a house, `tread()` gives the ground for somebody on foot. */
export function order(dollsUrl, hands = 1) {
  return new Promise((done, fail) => {
    let w, hand, second = null /* where there is room for it, two houses are furnished at a time */, called = false, rest = 0, here = false, own = null, floor = null; const wait = new Map(), backs = new Promise(f => { hand = f; });
    const alone = async () => { const b = await backs; return b && own ? { holes: [...own.holes, ...b.holes], parts: [own.part, solid(b.mesh)] } : null; };
    const rooms = no => new Promise(f => { if (own) return void alone().then(async q => f(q ? await inside(no, q.holes, q.parts) : null)).catch(() => f(null)); if (!w) return f(null); wait.set(no, f); if (hands > 1 && !called) { called = true; w.postMessage({ tell: true }); } if (second && first.size && !others.size) { others.add(no); second.postMessage({ rooms: no }); } else { first.add(no); w.postMessage({ rooms: no }); } }), first = new Set(), others = new Set();
    const tread = () => (floor ??= new Promise(f => { if (own) return void alone().then(async q => f(q ? await outside(q.parts) : null)).catch(() => f(null)); if (!w) return f(null); wait.set('ground', f); w.postMessage({ ground: true }); }));
    const give = r => { here = true; done({ ...r, backs, rooms, tread }); }, answer = (key, v) => { wait.get(key)?.(v); wait.delete(key); first.delete(key); others.delete(key); };
    const alone_ = () => { second?.terminate(); second = null; for (const no of others) { first.add(no); w?.postMessage({ rooms: no }); } others.clear(); };
    const help = know => { try { second = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' }); } catch { return; } second.onmessage = e => { const q = e.data.rooms; if (!q?.mesh) { alone_(); return; } answer(q.no, q); clearTimeout(rest); rest = setTimeout(() => { if (!others.size) { alone_(); called = false; } }, 20000); }; second.onerror = e => { e.preventDefault?.(); alone_(); }; second.postMessage({ know }, know.parts.flatMap(p => [p.pos.buffer, p.idx.buffer, p.wet.buffer])); };
    /* without a worker, or if it fails: on the page itself */
    const self_ = () => { w?.terminate(); w = null; alone_(); for (const f of wait.values()) f(null); wait.clear(); if (here) hand(null); else make(dollsUrl).then(r => { own = { holes: r.town.holes, part: solid(r.town.mesh) }; give(r); setTimeout(() => hand(back(r.town)()), 5000); }, fail); };
    try { w = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' }); } catch { self_(); return; }
    w.onmessage = e => { const { r, backs: b, rooms: q, ground: g, know } = e.data; if (know) help(know); else if (r) give(r); else if (b) hand(b); else if (q) { if (q.wrong) console.warn(q.wrong); answer(q.no, q.mesh ? q : null); } else if (g) { if (g.wrong) console.warn(g.wrong); answer('ground', g.start ? g : null); } else self_(); };
    w.onerror = e => { e.preventDefault?.(); self_(); }; w.postMessage(dollsUrl);
  });
}
