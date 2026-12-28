import { NODES, BASE } from '../data/tree.js';

export const byId = new Map(NODES.map((n) => [n.id, n]));

/** Price of the next rank when `rank` are owned. */
export const cost = (node, rank) => Math.round(node.cost * (node.growth ?? 1) ** rank);

export function deriveStats(owned) {
  const s = { ...BASE };
  for (const n of NODES) if (owned[n.id]) n.fx(s, owned[n.id]);
  s.kevins += s.kevins ? s.interns : 0;
  s.goats += s.goats ? s.interns : 0;
  s.drones += s.drones ? s.interns : 0;
  return s;
}

/**
 * full   every rank owned
 * ready  can be bought now
 * poor   could be bought with more cash
 * gated  needs a later hole
 * bud    the upgrade before it is not owned yet
 */
export function nodeState(owned, node, open, cash = Infinity) {
  const r = owned[node.id] ?? 0;
  if (r >= node.ranks) return 'full';
  if (node.req && !owned[node.req]) return 'bud';
  if ((node.hole ?? 1) > open) return 'gated';
  return cash >= cost(node, r) ? 'ready' : 'poor';
}

/** The cheapest working upgrade open to the player, whatever they have in hand. Ornaments do not count. */
export function nextPrice(game) {
  let low = Infinity;
  for (const n of NODES) if (!n.cosmetic && nodeState(game.owned, n, game.open) === 'ready') low = Math.min(low, cost(n, game.owned[n.id] ?? 0));
  return low;
}

/** @returns {boolean} whether it was bought */
export function buy(game, id) {
  const node = byId.get(id);
  if (!node || nodeState(game.owned, node, game.open, game.cash) !== 'ready') return false;
  const r = game.owned[id] ?? 0;
  const price = cost(node, r);
  game.cash -= price;
  game.owned[id] = r + 1;
  game.stats = deriveStats(game.owned);
  game.events.push({ type: 'buy', id, rank: r + 1, price });
  return true;
}
