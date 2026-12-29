import { ODD, away, far } from '../data/oddjobs.js';
import { BOARD } from '../data/course.js';

const KEYS = ['cells', 'bags', 'leaves', 'felled', 'mended', 'finds'], /** seconds of your usual earnings a job is worth */ WORTH = 32, LEAST = 3, /** seconds a note stays up before he thinks of something else */ STALE = 240;
/** 7 stays 7, 137 becomes 140, 2345 becomes 2300. */
const round = (v) => { if (v < 20) return Math.max(1, Math.round(v)); const k = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / k) * k; };

/** The board by the yard gate. Three notes, one job at a time, no clock, and nothing lost by changing your mind. */
export function createBoard(game, data = null) {
  const T = game.totals, last = {}, flow = {}, best = { ...(data?.best ?? {}) }; for (const k of [...KEYS, 'earned']) { last[k] = T[k] ?? 0; flow[k] = 0; } flow.earned = data?.wages ?? 0; let tick = 0, look = 0, wages = data?.wages ?? 0;
  const count = (n) => (n.id === 'hole' ? game.percent(n.hole) : n.id === 'visit' ? (game.at === n.hole ? 1 : 0) : (T[ODD[n.id].key] ?? 0) / ODD[n.id].per);
  const worth = (n) => Math.max(LEAST, wages * WORTH) * (ODD[n.id].less ?? 1) * (n.kind ?? 1);
  const B = {
    notes: /** @type {any[]} */ (data?.notes ?? []), now: /** @type {any} */ (data?.now ?? null), done: data?.done ?? 0,
    make(id) {
      const J = ODD[id], h = /** @type {any} */ ( J.needs === 'hole' ? far(game) : J.needs === 'visit' ? away(game) : null), size = h?.jobs.weeds?.total || 4000, want = J.key ? (best[J.key] ?? 0) * 55 / J.per : J.needs === 'hole' ? (best.cells ?? 0) * 5000 / size : 0, n = Math.min(J.cap ?? 1e9, Math.max(J.floor, round(want)));
      const note = { id, n, from: 0, hole: h?.def.id ?? 0, text: J.title(n, h?.def), says: J.says[Math.floor(Math.random() * J.says.length)], at: T.time, kind: 0.9 + Math.random() * 0.25, pay: 0 }; note.pay = worth(note); return note;
    },
    /** Fill the empty pins with something you could do now and that is not up there already. */
    refill() { const stale = !B.near() ? STALE : Infinity; B.notes = B.notes.filter((n) => ODD[n.id]?.can(game) && T.time - (n.at ?? 0) < stale && !(n.hole && n.id === 'hole' && game.percent(n.hole) > 88)); while (B.notes.length < 3) { const up = new Set([...B.notes, B.now].filter(Boolean).map((n) => n.id)), free = Object.keys(ODD).filter((id) => !up.has(id) && ODD[id].can(game)), id = free[Math.floor(Math.random() * free.length)]; if (!id) break; B.notes.push(B.make(id)); } },
    reshuffle() { B.notes = []; B.refill(); },
    /** Take a note down. The one you had goes back up in its place. */
    take(i) { const n = B.notes[i]; if (!n) return null; if (B.now) { B.now.got = B.got(); B.now.at = T.time; } if (B.now) B.notes[i] = B.now; else B.notes.splice(i, 1); n.from = count(n) - (n.got ?? 0); B.now = n; B.refill(); return n; },
    drop() { if (!B.now) return; B.now.got = B.got(); B.now.at = T.time; B.notes = [B.now, ...B.notes].slice(0, 3); B.now = null; },
    got: () => (B.now ? Math.max(0, count(B.now) - B.now.from) : 0),
    progress: () => (B.now ? Math.min(1, B.got() / B.now.n) : 0),
    step(dt) {
      if ((tick += dt) < 0.25) return; const secs = tick; tick = 0;
      for (const k in flow) { const v = T[k] ?? 0, a = 1 - Math.exp(-secs / (k === 'earned' ? 150 : 25)); flow[k] += ((v - last[k]) / secs - flow[k]) * a; last[k] = v; if (k !== 'earned') best[k] = Math.max((best[k] ?? 0) * Math.exp(-secs / 900), flow[k]); }
      wages += (flow.earned - wages) * (1 - Math.exp(-secs / 90));
      if ((look -= secs) < 0) { look = 5; B.refill(); }
      const n = B.now; if (!n) return; n.pay = Math.max(n.pay, worth(n));
      if (n.id !== 'visit' && n.id !== 'hole' && !B.got() && !ODD[n.id].can(game)) { B.now = null; B.refill(); game.events.push({ type: 'oddgone', text: n.text }); return; } // Somebody else got there first
      const gone = !ODD[n.id].can(game) && n.id !== 'visit' && B.got() > 0 || (n.id === 'hole' && game.logOf(n.hole).finished); // There is no more of it to be had. That will do.
      if (B.got() < n.n - 1e-6 && !gone) return; B.now = null; B.done++; game.earnCash(n.pay, 'oddjob', game.player.x, game.player.z); last.earned = T.earned; game.events.push({ type: 'oddjob', v: n.pay, text: n.text }); B.refill();
    },
    near: () => Math.hypot(game.player.x - (BOARD.x - 1.2), game.player.z - BOARD.z) < 1.9,
    save: () => ({ now: B.now, notes: B.notes, done: B.done, best, wages }),
  };
  B.refill(); return B;
}
