/** Saves are JSON. Grids are run-length packed so a whole course stays small. */
export const VERSION = 1;
export const KEY = 'lost-nine.save', BROKEN = 'lost-nine.save.broken';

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

export function serialize(game) {
  game.stash();
  const log = {};
  for (const n in game.log) {
    const { grid, leaves, ...rest } = game.log[n];
    log[n] = { ...rest };
    // A finished hole needs no grid: it is rebuilt clean.
    if (grid && !(rest.finished)) {
      log[n].grid = { stage: pack(grid.stage), dir: pack(grid.dir.map((v) => v & 0xe0)), hp: grid.hp, moles: grid.moles };
      log[n].leaves = leaves.map((v) => Math.round(v * 10) / 10);
    } else if (grid) log[n].grid = { dir: pack(grid.dir.map((v) => v & 0xe0)) };
  }
  const { cash, owned, open, at, bag, totals, seen, ended } = game;
  return JSON.stringify({ v: VERSION, cash, owned, open, at, bag, totals, seen, ended, log });
}

export function restore(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object' || !(d.v >= 1) || !Number.isFinite(d.cash) || !d.owned || !d.log) throw new Error('not a save');
  for (const n in d.log) {
    const r = d.log[n];
    if (!r.grid) continue;
    const dir = unpack(r.grid.dir);
    if (r.grid.stage) r.grid = { ...r.grid, stage: unpack(r.grid.stage), dir };
    else { r.grid = { stage: new Uint8Array(dir.length), dir, hp: new Array(400).fill(0) }; r.leaves = []; }
  }
  return d;
}

/** @returns {{data:any, notice:string|null}} */
export function loadFrom(storage) {
  let text = null;
  try { text = storage.getItem(KEY); } catch { return { data: null, notice: 'This browser is not letting the game save. You can play, but progress will not be kept.' }; }
  if (!text) return { data: null, notice: null };
  try { return { data: restore(text), notice: null }; } catch {
    try { storage.setItem(BROKEN, text); storage.removeItem(KEY); } catch { /* nothing more to try */ }
    return { data: null, notice: 'Your saved game could not be read, so this is a new one. The old file has been kept aside.' };
  }
}
export function saveTo(storage, game) {
  try { storage.setItem(KEY, serialize(game)); return true; } catch { return false; }
}
