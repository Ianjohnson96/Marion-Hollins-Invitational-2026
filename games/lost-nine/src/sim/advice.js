import { NODES } from '../data/upgrades.js';
import { REPAIRS } from '../data/club.js';
import { golfOffers } from './golf.js';
import { cost, nodeState } from './upgrades.js';

/** What each upgrade or building job would add to golf, dollars a minute, by upgrade id or `building:` and its name. */
export const golfGains = (game) => Object.fromEntries(golfOffers(game).map((o) => [o.building ? `building:${o.building}` : o.id, o.gain]));

/**
 * What to spend on next, out of everything there is: `now` for what you can afford, the most telling first, with no more than
 * two of a kind so that nothing is hidden, and `soon` for what is worth saving for, cheapest first.
 */
export function bestBuys(game, gains = golfGains(game)) {
  const now = [], soon = [], per = {};
  for (const n of NODES) {
    if (n.cosmetic) continue; const s = nodeState(game, n); if (s !== 'ready' && s !== 'poor') continue;
    const o = { id: n.id, limb: n.limb, price: cost(n, game.owned[n.id] ?? 0), big: !!n.big, gain: gains[n.id] ?? 0 }; (s === 'ready' ? now : soon).push(o);
  }
  for (const b in REPAIRS) {
    const j = game.nextRepair(b); if (!j || j.needs > game.done || game.sites[j.id] !== undefined) continue;
    (game.cash >= j.cost ? now : soon).push({ building: b, job: j, price: j.cost, big: true, gain: gains[`building:${b}`] ?? 0, first: j.id === 'proshop' || (!game.stats.golf && b === 'club' && game.done > 0) });
  }
  now.sort((a, b) => Number(!!b.first) - Number(!!a.first) || Number(b.big) - Number(a.big) || b.price - a.price); soon.sort((a, b) => Number(!!b.first) - Number(!!a.first) || a.price - b.price);
  const few = (o) => !o.limb || (per[o.limb] = (per[o.limb] ?? 0) + 1) <= 2; return { now: now.filter(few).slice(0, 7), soon: soon.filter((o) => o.big || o.gain).slice(0, 4) };
}
