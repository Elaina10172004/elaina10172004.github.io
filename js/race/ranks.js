// Who came home how fast. There is no server behind this page, and it needs none: every time that has been handed in is an issue in the repository of the page itself, written by whoever drove, and
// anybody may read them. What is no trip at all is not counted (score.js), and whoever has handed in several keeps the best one. To strike somebody off, delete the issue.
import { pack, unpack, fair, CLOCK } from './score.js';

const HOME = 'Elaina10172004/elaina10172004.github.io', MINE = 'home-race-1', SEEN = 'home-ranks-1', FACES = 'https://avatars.githubusercontent.com/', FRESH = 4 * 60e3, MOST = 5;      // where they are kept, here and there; so long a list is good; pages of a hundred
const read = (where, k) => { try { return JSON.parse(globalThis[where].getItem(k)); } catch { return null; } }, write = (where, k, v) => { try { globalThis[where].setItem(k, JSON.stringify(v)); } catch { /* then it is forgotten */ } };

/** `route()`: the way of the first trip, once it is known. */
export function createRanks(route) {
  let rows = [], list = [], when = -1e12, busy = null, own = null, known = null, told = 0;
  { const q = read('localStorage', MINE), run = unpack(q?.text); if (run) own = { text: q.text, time: run.time, run, who: typeof q.who === 'string' ? q.who : null }; const s = read('sessionStorage', SEEN); if (Array.isArray(s?.rows)) { rows = s.rows; when = s.when; } }

  /** From what is written in the issues to a list of trips, the fastest first. */
  function sift() {
    const R = route(); if (!R) return; known = rows; const best = new Map(); for (const q of rows) { const run = unpack(q.text); if (!fair(run, R)) continue; const o = best.get(q.who); if (!o || run.time < o.time) best.set(q.who, { ...q, time: run.time, run }); }
    list = [...best.values()].sort((a, b) => a.time - b.time); const me = own && rows.find(q => q.text === own.text); if (me && own.who !== me.who) { own.who = me.who; save(); } told++; }
  const save = () => write('localStorage', MINE, { text: own.text, who: own.who }), face = v => typeof v === 'string' && v.startsWith(FACES) ? v : null;
  async function ask() {
    const got = []; for (let i = 1; i <= MOST; i++) {
      const c = new AbortController(), late = setTimeout(() => c.abort(), 9000); let l; try { const r = await fetch(`https://api.github.com/repos/${HOME}/issues?state=all&per_page=100&page=${i}`, { signal: c.signal, cache: 'no-cache', credentials: 'omit', headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(String(r.status)); l = await r.json(); } finally { clearTimeout(late); }
      for (const q of l) { const m = q.pull_request ? null : /<!-- race (\S+) -->/.exec(q.body ?? ''); if (m && typeof q.user?.login === 'string') got.push({ who: q.user.login, face: face(q.user.avatar_url), text: m[1] }); } if (l.length < 100) break; }
    rows = got; when = Date.now(); write('sessionStorage', SEEN, { rows, when }); sift(); }

  return {
    /** Fetches the list, unless it is still good. `now`: in any case. Without a connection there is only her own time. */
    load(now = false) { if (known !== rows) sift(); if (busy || !now && Date.now() - when < FRESH) return busy ?? Promise.resolve(); return busy = ask().catch(() => {}).finally(() => { busy = null; }); },
    /** Counts up whenever there is something new to be seen. */ get told() { return told; }, get own() { return own; }, get list() { return list; },
    /** She is home: { splits, path }. Whether it was her best trip. */
    home(trip) { const text = pack(trip), run = unpack(text); if (!run || own && run.time >= own.time) return false; own = { text, time: run.time, run, who: own?.who ?? null }; save(); told++; return true; },
    /** Whether her best time is on the board for everybody. */ get known() { return !!own && rows.some(q => q.text === own.text); },
    /** The first `n`, and she herself wherever she is: { no, who, face, time, me }. */
    table(n) { if (known !== rows) sift(); const there = this.known, l = list.filter(q => there || !own?.who || q.who !== own.who || q.time < own.time).map(q => ({ who: q.who, face: q.face, time: q.time, me: there && q.who === own.who })); if (own && !l.some(q => q.me)) { const i = l.findIndex(q => q.time > own.time), old = list.find(q => q.who === own.who); l.splice(i < 0 ? l.length : i, 0, { who: old?.who ?? own.who, face: old?.face ?? null, time: own.time, me: true }); } l.forEach((q, i) => { q.no = i + 1; }); const i = l.findIndex(q => q.me); return i < n ? l.slice(0, n) : [...l.slice(0, n - 1), l[i]]; },
    /** Where her best time can be handed in: the form is filled in, she only has to send it. */
    link(zh = true) { const t = CLOCK(own.time, 2), page = 'https://elaina10172004.github.io/#plan'; return `https://github.com/${HOME}/issues/new?title=${encodeURIComponent('🏁 ' + t)}&body=${encodeURIComponent(`${zh ? `从城市的左下角开回小镇，用了 ${t}。` : `From the far corner of the city back to the little town in ${t}.`}\n${page}\n\n<!-- race ${own.text} -->\n`)}`; },
    /** Who drives along like a ghost: the next one before her; if nobody is, she herself as she was then; and for a first trip the last of all. */
    rival() { if (known !== rows) sift(); const l = list.filter(q => !own || q.time < own.time && q.who !== own.who); return l.at(-1) ?? own; },
  };
}
