// The masons' yard: a worker that keeps the plan of the city and builds what is asked for, cell by cell.
import { survey, build } from './mason.js';
import { stock } from './stock.js';
import { afar } from './afar.js';

let city = null;
const post = (m, list) => self.postMessage(m, list);
/** The people for across the street, a few at a time: streets that are asked for meanwhile come first. */
async function people() { const l = []; for (const d of afar()) { l.push(d); if (l.length % 4 === 0) await new Promise(r => setTimeout(r)); } post({ folk: l }, l.flatMap(d => [d.pos.buffer, d.dir.buffer, d.col.buffer, d.uv.buffer, d.look.buffer, d.idx.buffer])); }
self.onmessage = ({ data: q }) => {
  if (q.plan) { const s = stock(); post({ stock: s }, s.flatMap(d => [d.pos.buffer, d.dir.buffer, d.col.buffer, d.uv.buffer, d.look.buffer, d.idx.buffer, d.dabs])); city = survey(); post({ cells: [...city.cells.keys()] }); return; }
  if (q.folk) { people(); return; }
  const made = build(city, q.key, q.level), list = []; for (const v of Object.values(made ?? {})) if (v?.buffer) list.push(v.buffer); else if (v instanceof ArrayBuffer) list.push(v); post({ key: q.key, level: q.level, made }, list);
};
