import { STEPS } from '../data/golf.js';
import { NODES } from '../data/upgrades.js';
import { REPAIRS } from '../data/club.js';
import { cost, deriveStats, nodeState } from './upgrades.js';

/** How much each further open hole adds to what every one of them earns. */
const CROWD = 0.04;
export const stepUp = (done) => STEPS.reduce((a, s) => (done >= s.at ? a * s.by : a), 1);
/** The next number of holes that is worth a jump, if there is one. */
export const nextStep = (done) => STEPS.find((s) => s.at > done) ?? null;
/** Everybody after the first in a group pays half. What golf is worth with these stats and this many open holes, against one plain hole. Nothing without a pro shop. */
export const worth = (s, done) => (s.golf && done ? s.fees * s.income * (1 + s.party) / 2 * (1 + CROWD * s.crowd * (done - 1)) * stepUp(done) : 0);

/** What golf would bring in a minute if the pro shop were open now, with at least one hole to play. */
export const golfPreview = (game) => { const s = game.stats.golf ? game.stats : deriveStats(game.owned, { ...game.built, proshop: true }, game.courses, game.specials, game.legacy, game.album.count), n = Math.max(1, game.done), w = worth(s, n), H = game.course.holes; return H.filter((d, i) => (game.done ? game.logOf(d.id).finished : !i)).reduce((a, d) => a + game.guests.basic(d) * w, 0); };

/** Golf in one line: nothing before the first finished hole, then golfers waiting for a pro shop, then what comes in a minute. Carts count. */
export function golfLine(game) { const rate = game.guests.rate() + game.hire.rate() * 60; return rate >= 1 ? { rate, waiting: !!game.done && !game.stats.golf } : game.done && !game.stats.golf ? { rate: 0, waiting: true } : null; }

/** Whatever you could buy or build next that makes golf pay more, cheapest first, with what each would add a minute. */
export function golfOffers(game) {
  const now = worth(game.stats, game.done), rate = game.guests.rate(), out = [], add = (id, name, limb, building, price, s) => { const v = worth(s, game.done) / now; if (v > 1.001) out.push({ id, name, limb, building, price, gain: rate * (v - 1) }); }; if (!now) return out;
  for (const n of NODES) if (!n.cosmetic && ['ready', 'poor'].includes(nodeState(game, n))) add(n.id, n.name, n.limb, null, cost(n, game.owned[n.id] ?? 0), deriveStats({ ...game.owned, [n.id]: (game.owned[n.id] ?? 0) + 1 }, game.built, game.courses, game.specials, game.legacy, game.album.count));
  for (const b in REPAIRS) { const j = game.nextRepair(b); if (j && j.needs <= game.done && game.sites[j.id] === undefined) add(j.id, j.name, null, b, j.cost, deriveStats(game.owned, { ...game.built, [j.id]: true }, game.courses, game.specials, game.legacy, game.album.count)); }
  return out.sort((a, b) => a.price - b.price);
}
