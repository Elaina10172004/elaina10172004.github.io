// The masons' yard: a worker that keeps the plan of the city and builds what is asked for, cell by cell.
import { survey, build } from './mason.js';
import { stock } from './stock.js';

let city = null;
const post = (m, list) => self.postMessage(m, list);
self.onmessage = ({ data: q }) => {
  if (q.plan) { const s = stock(); post({ stock: s }, s.flatMap(d => [d.pos.buffer, d.dir.buffer, d.col.buffer, d.uv.buffer, d.look.buffer, d.idx.buffer, d.dabs])); city = survey(); post({ cells: [...city.cells.keys()] }); return; }
  const made = build(city, q.key, q.level), list = []; for (const v of Object.values(made ?? {})) if (v?.buffer) list.push(v.buffer); else if (v instanceof ArrayBuffer) list.push(v); post({ key: q.key, level: q.level, made }, list);
};
