import { NODES, BASE } from '../data/tree.js';
import { ALL_REPAIRS } from '../data/club.js';
import { GRAFTS, GRAFT_AT } from '../data/grafts.js';

export const byId = new Map(NODES.map((n) => [n.id, n]));

/** Price of the next rank when `rank` are owned. */
export const cost = (node, rank) => Math.round(node.cost * (node.growth ?? 1) ** rank);

/** What everything adds up to. `built` is the finished building jobs, `courses` how many whole courses came before this one. */
export function deriveStats(owned, built = {}, courses = 0, grafts = {}) {
  const s = { ...BASE };
  for (const n of NODES) if (owned[n.id]) n.fx(s, owned[n.id]);
  for (const r of ALL_REPAIRS) if (built[r.id]) r.fx(s);
  s.kevins += s.kevins ? s.interns + s.factory : 0;
  s.goats += s.goats ? s.interns : 0;
  s.drones += s.drones ? s.interns : 0;
  for (const limb in GRAFTS) GRAFTS[limb].find((g) => g.id === grafts[limb])?.fx(s);
  // Each course already restored makes the next one a little quicker.
  s.walk *= 1 + courses * 0.08; s.income *= 1 + courses * 0.25;
  return s;
}

/**
 * full   every rank owned
 * ready  can be bought now
 * poor   could be bought with more cash
 * gated  needs more finished holes, or a building job
 * bud    the upgrade before it is not owned yet
 */
export function nodeState(game, node, cash = game.cash) {
  const r = game.owned[node.id] ?? 0;
  if (r >= node.ranks) return 'full';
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

/** @returns {boolean} whether it was bought */
export function buy(game, id) {
  const node = byId.get(id);
  if (!node || nodeState(game, node) !== 'ready') return false;
  const r = game.owned[id] ?? 0, price = cost(node, r);
  game.cash -= price; game.owned[id] = r + 1; game.refresh();
  game.events.push({ type: 'buy', id, rank: r + 1, price, big: !!node.big && !r });
  return true;
}

/** Levels owned on a limb. */
export const limbLevels = (game, limb) => NODES.reduce((a, n) => a + (n.limb === limb ? game.owned[n.id] ?? 0 : 0), 0);
export const graftOpen = (game, limb) => !!GRAFTS[limb] && limbLevels(game, limb) >= GRAFT_AT;

/** Tie one of a limb's two cuttings on, in place of the other. @returns {boolean} */
export function graft(game, limb, id) {
  if (!graftOpen(game, limb) || game.grafts[limb] === id || !GRAFTS[limb].some((g) => g.id === id)) return false;
  game.grafts[limb] = id; game.refresh(); game.events.push({ type: 'buy', id: `graft:${id}`, rank: 1, price: 0, big: true, graft: true }); return true;
}
