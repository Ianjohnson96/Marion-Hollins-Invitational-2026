import { byId } from './upgrades.js';
/** Saves are JSON. Grids are run-length packed so a whole course stays small. */
export const VERSION = 5;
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
  const { cash, owned, built, specials, sites, at, bag, totals, seen, ended, courses, legacy, player: p } = game, job = game.board.save(), album = game.album.save();
  return JSON.stringify({ v: VERSION, cash, owned, built, specials, sites, at, bag, totals, seen, ended, courses, legacy, job, album, spot: [+p.x.toFixed(1), +p.z.toFixed(1)], yaw: +p.yaw.toFixed(2), log });
}

/** How many levels things used to have, when there were more of them and each did less. */
const BEFORE = { sharp: 6, quick: 6, lean: 3, string: 3, deck: 5, grease: 4, stripes: 4, throttle: 4, mulch: 3, wings: 4, turbo: 3, reels: 3, gears: 4, annexe: 3, grip: 5, mould: 6, rake: 4, wrists: 4, nozzle: 4, backpack: 3, netting: 3, hose: 4, file: 5, gloves: 4, heavier: 5, swing: 3, sandwide: 4, bignet: 5, lance: 4, toolbelt: 4, quake: 3, permit: 3, magnet: 3, bag: 10, boots: 5, compost: 8, arm: 3, oats: 4, secret: 4, kevin: 5, brakes: 5, grin: 4, appetite: 3, batteries: 3, lunch: 3, night: 3, factory: 5, hirecarts: 5, seats: 7, tuning: 4, tour: 4, trolley: 3, streak: 6, whistle: 4, memory: 3, coffee: 5, biscuits: 5, fees: 6, gifts: 5, tin: 20 };
/** Turn those levels into the bigger ones, rounding up, except that a couple of Kevins stay a couple. */
function grown(d) {
  for (const id in d.owned) { const n = byId.get(id); if (!n) { delete d.owned[id]; continue; } const had = d.owned[id], was = BEFORE[id]; d.owned[id] = Math.min(n.ranks, !was || id === 'kevin' ? had : Math.ceil(had * n.ranks / was)); }
  d.legacy = Math.ceil((d.legacy ?? 0) / 4);
}
export function restore(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object' || !(d.v >= 4)) throw new Error('not a save');
    if (!Number.isFinite(d.cash) || !d.owned || !d.log) throw new Error('not a save');
  if (d.v < 5) grown(d);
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
