import { NODES, BASE } from '../data/upgrades.js';
import { ALL_REPAIRS } from '../data/club.js';
import { SPECIALS, SPECIAL_AT } from '../data/specials.js';
import { dayOf } from '../data/golf.js';
import { COMBOS } from '../data/combos.js';

export const byId = new Map(NODES.map((n) => [n.id, n]));

/** Price of the next rank when `rank` are owned. */
export const cost = (node, rank) => Math.round(node.cost * (node.growth ?? 1) ** rank);

/** The pairs you own both halves of. */
export const combosOf = (owned) => COMBOS.filter((c) => c.of.every(([id, r]) => (owned[id] ?? 0) >= r));

/** What everything adds up to. `built` is the finished building jobs, `courses` how many whole courses came before this one, `legacy` what was put in the tin on them. */
/** How much each stamp in the album adds to everything you earn. */
export const STAMP = 0.02;
export function deriveStats(owned, built = {}, courses = 0, specials = {}, legacy = 0, stamps = 0) {
  const s = { ...BASE };
  for (const n of NODES) if (owned[n.id]) n.fx(s, owned[n.id]);
  for (const r of ALL_REPAIRS) if (built[r.id]) r.fx(s);
  for (const c of combosOf(owned)) c.fx(s);
  s.kevins += s.kevins ? s.interns + s.factory : 0;
  s.goats += s.goats ? s.interns : 0;
  s.drones += s.drones ? s.interns : 0;
  for (const limb in SPECIALS) SPECIALS[limb].find((g) => g.id === specials[limb])?.fx(s);
  if (s.golf) dayOf(specials).fx(s);
  // Each course already restored makes the next one a little quicker.
  s.walk *= 1 + courses * 0.08; s.income *= 1 + courses * 0.25 + legacy * 0.1; s.income *= 1 + stamps * STAMP;
  return s;
}

/**
 * full   every rank owned
 * past   something better has made it pointless
 * ready  can be bought now
 * poor   could be bought with more cash
 * gated  needs more finished holes, or a building job
 * bud    the upgrade before it is not owned yet
 */
export function nodeState(game, node, cash = game.cash) {
  const r = game.owned[node.id] ?? 0;
  if (r >= node.ranks) return 'full';
  if (node.past && game.stats && node.past(game.stats)) return 'past';
  if (node.req && !game.owned[node.req]) return 'bud';
  if ((node.needs ?? 0) > game.done || (node.repair && !game.built[node.repair])) return 'gated';
  return cash >= cost(node, r) ? 'ready' : 'poor';
}

/** The cheapest working upgrade open to the player, whatever they have in hand. Ornaments do not count. */
export function nextPrice(game) {
  let low = Infinity;
  for (const n of NODES) if (!n.cosmetic && nodeState(game, n, Infinity) === 'ready') low = Math.min(low, cost(n, game.owned[n.id] ?? 0));
  return low;
}

/** Seconds of work a new machine or tool pays half as much again for. Nobody buys a scythe to go indoors. */
export const TOY = 40;
/** @returns {boolean} whether it was bought */
export function buy(game, id) {
  const node = byId.get(id);
  if (!node || nodeState(game, node) !== 'ready') return false;
  const r = game.owned[id] ?? 0, price = cost(node, r), had = combosOf(game.owned).length;
  game.cash -= price; game.owned[id] = r + 1; game.refresh();
  if (node.big && !r && !node.silly) game.toy = { id, left: TOY };
  game.events.push({ type: 'buy', id, limb: node.limb, rank: r + 1, price, big: !!node.big && !r }); game.grubb?.sold(node, node.limb);
  const now = combosOf(game.owned); if (now.length > had) game.events.push({ type: 'combo', combo: now.find((c) => c.of.some(([q, k]) => q === id && k === r + 1)) });
  return true;
}

/** Levels bought at a station, and how many there are. */
export const levels = (game, limb) => NODES.reduce((a, n) => a + (n.limb === limb ? game.owned[n.id] ?? 0 : 0), 0);
export const total = (game, limb) => NODES.reduce((a, n) => a + (n.limb !== limb ? 0 : nodeState(game, n) === 'past' ? game.owned[n.id] ?? 0 : n.ranks), 0);
/** How done up a station is: 0 a wreck, 1 patched, 2 tidy, 3 the pride of the yard. */
export function polish(game, limb) { const n = levels(game, limb), k = n / total(game, limb); return !n ? 0 : k < 0.3 ? 1 : k < 0.75 ? 2 : 3; }
export const specialOpen = (game, limb) => !!SPECIALS[limb] && levels(game, limb) >= SPECIAL_AT;

/** Fit one of a station's two specials, in place of the other. @returns {boolean} */
export function fitSpecial(game, limb, id) {
  if (!specialOpen(game, limb) || game.specials[limb] === id || !SPECIALS[limb].some((g) => g.id === id)) return false;
  game.specials[limb] = id; game.refresh(); game.events.push({ type: 'buy', id: `special:${id}`, limb, rank: 1, price: 0, big: true }); game.grubb?.sold(null, limb); return true;
}
/** How many things you could buy this minute, by station, with one more for a special waiting to be chosen. */
export function wants(game) {
  const out = {}; for (const n of NODES) if (nodeState(game, n) === 'ready') out[n.limb] = (out[n.limb] ?? 0) + 1;
  for (const l in SPECIALS) if (!game.specials[l] && specialOpen(game, l)) out[l] = (out[l] ?? 0) + 1; return out;
}
