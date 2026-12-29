/** Saves are JSON. Grids are run-length packed so a whole course stays small. */
export const VERSION = 4;
/** The game that began with a mower kept its save under the old key. It is left alone, in case anybody wants it back. */
export const OLD_KEY = 'lost-nine.save', KEY = 'lost-nine.scissors', BROKEN = 'lost-nine.scissors.broken';

const toB64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

export function pack(a) {
  const out = [];
  for (let i = 0; i < a.length;) { let n = 1; while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++; out.push(n, a[i]); i += n; }
  return toB64(Uint8Array.from(out));
}
export function unpack(t) {
  const b = fromB64(t); let n = 0;
  for (let i = 0; i < b.length; i += 2) n += b[i];
  const out = new Uint8Array(n);
  for (let i = 0, o = 0; i < b.length; i += 2) { out.fill(b[i + 1], o, o + b[i]); o += b[i]; }
  return out;
}

/** Write a hole down only if it has changed since last time; most of the course is asleep. */
function grid(h, rec, old) {
  const left = h.jobs.leaves?.left ?? 0;
  if (rec.finished) { const key = `f${h.dirs}`; return old?.key === key ? old : { key, grid: { dir: pack(h.dir.map((v) => v & 0xe0)) } }; }
  const hurt = h.objects.reduce((a, o) => a + Math.max(0, o.hp), 0) + h.mends.filter((o) => o.done).length / 100, key = `${h.changes}/${left}/${hurt}`;
  if (old?.key === key) return old;
  if (!h.touched && left === (h.jobs.leaves?.total ?? 0) && h.objects.every((o) => !o.shake && o.hp > 0)) return { key };
  const L = h.leaves, leaves = [], base = (h.def.objects?.length ?? 0) + (h.def.moles ?? 0);
  for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) leaves.push(Math.round(L.x[i] * 10) / 10, Math.round(L.z[i] * 10) / 10);
  return { key, leaves, grid: { stage: pack(h.stage), dir: pack(h.dir.map((v, c) => (h.stage[c] === h.full[c] ? 0 : v & 0xe0))), hp: h.objects.map((o) => o.hp), moles: h.objects.slice(base).map((o) => [o.x, o.z]), mends: h.mends.map((o) => (o.done ? 1 : 0)) } };
}

const packed = new WeakMap();
export function serialize(game) {
  const log = {}, memo = packed.get(game) ?? {}; packed.set(game, memo);
  for (const h of game.holes) {
    const n = h.def.id, { grid: _g, leaves: _l, ...rest } = game.logOf(n), g = memo[n] = grid(h, rest, memo[n]);
    log[n] = { ...rest, jobsDone: Object.keys(h.jobs).filter((id) => h.jobs[id].done), ...(g.grid ? { grid: g.grid } : {}), ...(g.leaves ? { leaves: g.leaves } : {}) };
  }
  const { cash, owned, built, specials, sites, at, bag, totals, seen, ended, courses, legacy, player: p } = game, job = game.board.save();
  return JSON.stringify({ v: VERSION, cash, owned, built, specials, sites, at, bag, totals, seen, ended, courses, legacy, job, spot: [+p.x.toFixed(1), +p.z.toFixed(1)], yaw: +p.yaw.toFixed(2), log });
}

export function restore(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object' || !(d.v >= 4)) throw new Error('not a save');
    if (!Number.isFinite(d.cash) || !d.owned || !d.log) throw new Error('not a save');
  if (d.built?.roof && !d.built.proshop) d.built.proshop = true; // From before there was a pro shop
  for (const n in d.log) {
    const r = d.log[n]; if (!r.grid) continue;
    const dir = unpack(r.grid.dir);
    if (r.grid.stage) r.grid = { ...r.grid, stage: unpack(r.grid.stage), dir };
    else { r.grid = { stage: new Uint8Array(dir.length), dir, hp: new Array(400).fill(0), mends: new Array(40).fill(1) }; r.leaves = []; }
  }
  return d;
}

/** @returns {{data:any, notice:string|null}} */
export function loadFrom(storage) {
  let text = null;
  let old = false; try { text = storage.getItem(KEY); old = !!storage.getItem(OLD_KEY); } catch { return { data: null, notice: 'This browser is not letting the game save. You can play, but progress will not be kept.' }; }
  if (!text) return { data: null, notice: old ? 'Everybody starts again, with a pair of scissors. Your old game has been kept aside.' : null };
  try { return { data: restore(text), notice: null }; } catch {
    try { storage.setItem(BROKEN, text); storage.removeItem(KEY); } catch { /* nothing more to try */ }
    return { data: null, notice: 'Your saved game could not be read, so this is a new one. The old file has been kept aside.' };
  }
}
export function saveTo(storage, game) {
  try { storage.setItem(KEY, serialize(game)); return true; } catch { return false; }
}
