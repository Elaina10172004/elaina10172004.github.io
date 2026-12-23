// Everything about the drive that is only numbers: the junction, the cars, Elaina, and the city around them. It takes a moment, so a
// worker does it while the page goes on; where there are no workers the page does it itself.
import { buildTown } from './town.js';
import { buildBacks } from './backs.js';
import { buildCar, buildBus, buildWalker } from './cars.js';
import { loadDolls } from './dolls.js';
import { buildCity, furnish } from './city.js';
import { relief } from './relief.js';

export async function make(dollsUrl) {
  const dolls = await loadDolls(dollsUrl), town = buildTown(); town.relief = relief(town.mesh);
  const net = buildCity(); return { town, dolls, cars: { ...Object.fromEntries(['sedan', 'mini', 'suv', 'van', 'truck'].map(k => [k, buildCar(k)])), bus: buildBus(), man: buildWalker() }, net, city: furnish(net) };
}
/** What is still missing of the town, to be made when there is time for it. */
const back = ({ rock, relief: { high, low } }) => { const map = { high: high.slice(), low: low.slice() }; return () => { const b = buildBacks(rock); b.relief = relief(b.mesh, map); return b; }; };
if (typeof document === 'undefined') onmessage = async e => {
  const send = (name, r) => { const seen = new Set(), dig = v => { if (ArrayBuffer.isView(v)) seen.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(dig); }; dig(r); postMessage({ [name]: r }, [...seen]); };
  try { const r = await make(e.data), b = back(r.town); send('r', r); send('backs', b()); } catch (x) { postMessage({ wrong: String(x) }); }
};

/** The same, but on the side. What the film never shows comes a little later, as a promise: `backs`. */
export function order(dollsUrl) {
  return new Promise((done, fail) => {
    let w, hand, here = false; const backs = new Promise(f => { hand = f; }), give = r => { here = true; done({ ...r, backs }); }, self_ = () => { w?.terminate(); if (here) hand(null); else make(dollsUrl).then(r => { give(r); setTimeout(() => hand(back(r.town)()), 5000); }, fail); }; try { w = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' }); } catch { self_(); return; }
    w.onmessage = e => { if (e.data.r) give(e.data.r); else if (e.data.backs) { hand(e.data.backs); w.terminate(); } else self_(); }; w.onerror = e => { e.preventDefault?.(); self_(); }; w.postMessage(dollsUrl);
  });
}
