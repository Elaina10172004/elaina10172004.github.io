// Everything about the drive that is only numbers: the junction, the cars, Elaina, and the city around them. It takes a moment, so a
// worker does it while the page goes on; where there are no workers the page does it itself.
import { buildTown } from './town.js';
import { buildCar, buildBus, buildWalker } from './cars.js';
import { loadDolls } from './dolls.js';
import { buildCity, furnish } from './city.js';
import { relief } from './relief.js';

export async function make(dollsUrl) {
  const dolls = await loadDolls(dollsUrl), town = buildTown(); town.relief = relief(town.mesh);
  const net = buildCity(); return { town, dolls, cars: { ...Object.fromEntries(['sedan', 'mini', 'suv', 'van', 'truck'].map(k => [k, buildCar(k)])), bus: buildBus(), man: buildWalker() }, net, city: furnish(net) };
}
if (typeof document === 'undefined') onmessage = async e => {
  const seen = new Set(), dig = v => { if (ArrayBuffer.isView(v)) seen.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(dig); };
  try { const r = await make(e.data); dig(r); postMessage({ r }, [...seen]); } catch (x) { postMessage({ wrong: String(x) }); }
};

/** The same, but on the side. */
export function order(dollsUrl) {
  return new Promise((done, fail) => {
    let w; const self_ = () => { w?.terminate(); make(dollsUrl).then(done, fail); }; try { w = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' }); } catch { self_(); return; }
    w.onmessage = e => { if (e.data.r) { done(e.data.r); w.terminate(); } else self_(); }; w.onerror = e => { e.preventDefault?.(); self_(); }; w.postMessage(dollsUrl);
  });
}
