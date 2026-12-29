import { K, OBJECTS } from './hole.js';
import { toolsOwned } from './tools.js';

const FOR = { [K.WEED]: 1, [K.TALL]: 1, [K.MOSS]: 1, [K.BRAMBLE]: 3, [K.SAND]: 4, [K.ALGAE]: 5, [K.DIRT]: 6 }, BY = { cut: 3, hammer: 7 }, WIDE = 1.3;
/**
 * The tool for whatever you are looking at, or 0 if there is nothing there you can do anything about.
 * Something standing beats leaves, leaves beat the ground they lie on, and nearer beats further.
 * @param {number} aim how far off the spot you are looking at is, in metres
 * @param {number} [held] a tool to stay with for as long as it has anything to do there
 */
export function pickTool(game, aim, held = 0) {
  const own = toolsOwned(game), [x, z] = game.ahead(Math.max(0.9, Math.min(aim, 2.6))); let best = 0, bd = 9, busy = false; const see = (tool, d) => { if (tool === held) busy = true; if (d < bd && own.includes(tool)) { bd = d; best = tool; } };
  for (const h of game.near(x, z, WIDE)) {
    for (const o of h.objects) if (o.hp > 0) { const d = Math.hypot(o.x - x, o.z - z) - (OBJECTS[o.type]?.r ?? 0); if (d < WIDE) see(BY[OBJECTS[o.type]?.tool], d - 1.2); }
    const L = h.leaves; if (L) { let n = 0; for (let i = 0; i < L.n; i++) if (L.state[i] === 0 && Math.abs(L.x[i] - x) < 0.9 && Math.abs(L.z[i] - z) < 0.9) n++; if (n) see(2, 0.75 - Math.min(n, 12) * 0.1); }
    for (let b = -WIDE; b <= WIDE; b += 0.25) for (let a = -WIDE; a <= WIDE; a += 0.25) { const d = Math.hypot(a, b); if (d > WIDE) continue; const c = h.idx(x + a, z + b); if (c >= 0 && h.stage[c]) see(FOR[h.kind[c]], d); }
  }
  return busy && held ? held : best;
}
