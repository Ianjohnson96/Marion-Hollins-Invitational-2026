import { NODES } from '../data/upgrades.js';
import { REPAIRS } from '../data/club.js';
import { byHand } from '../data/ladders.js';
import { cost, nodeState } from '../sim/upgrades.js';
import { golfOffers } from '../sim/golf.js';
import { money } from './format.js';

/** The few things nobody could guess, one at a time, each gone for good once you have done it. */
export function lesson(game, { moved, ready, shop, canLock }) {
  const s = game.seen, hand = byHand(game), q = (key, html) => ({ key, html });
  if (moved < 2 && !s.cut) return q('walk', '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to walk, mouse or arrow keys to look');
  if (!s.cut) return q('cut', `${canLock ? 'Hold the <b>left button</b> or <kbd>Space</kbd>' : 'Hold <kbd>Space</kbd>'} to ${hand ? 'snip the grass in front of you' : 'mow'}`);
  if (!s.empty && game.bagFull()) return q('bag', `${game.stats.carry ? 'The bag is' : 'Your hands are'} full. Follow the red arrow to a compost bin.`);
  if (!s.shop && ready) return q('shop', shop.d > 0 ? 'That buys an upgrade. Grubb sells them in the yard, west of the clubhouse.' : 'Press <kbd>E</kbd> to see what Grubb has for sale.');
  return null;
}

/** One line saying what is worth doing next. It stays small, never blocks anything, and can be turned off. */
export function suggest(game, { ready, shop }) {
  const s = game.seen, T = game.totals.time, h = game.hole, q = (key, html, part = -1) => ({ key, html, part });
  if (game.ready() && !game.ended) return q('open', 'Walk up to the clubhouse. It is <b>opening day</b>.');
  if (game.bagWorth && !game.bagFull()) return q('worth', `There is <b>${money(game.bag.value)}</b> in the bag. That buys an upgrade.`);
  for (const id in REPAIRS) { const j = game.nextRepair(id); if (j && game.sites[j.id] !== undefined) return q('build', `Finish the job at the <b>${REPAIRS[id].name.toLowerCase()}</b>`, game.sites[j.id] / j.work); }
  if (game.done && !game.stats.golf) { const j = game.nextRepair('club'), club = REPAIRS.club.jobs.find((q) => q.id === 'proshop'); return q('golf', j === club ? `Golfers want to play. <b>Open the pro shop</b> at the clubhouse, ${money(j.cost)}` : `Golfers want to play. The clubhouse needs <b>its boards off</b>, then a pro shop`, game.cash / j.cost); }
  if (game.stats.golf && game.done && game.done < game.course.holes.length && !s.golf) return q('golfpage', `Golfers now pay <b>${money(game.guests.rate())} a minute</b>. Press <kbd>G</kbd> to see how to earn more.`);
  if (T > 60 && !s.rake && h.jobs.leaves && !h.jobs.leaves.done) return q('rake', 'Press <kbd>2</kbd> and pick up some leaves. They pay too.');
  if (T > 60 && !s.chop && h.objects.some((o) => o.hp > 0 && o.type === 'bush')) return q('chop', 'Press <kbd>3</kbd> and have a go at a bush');
  if (T > 60 && !s.auto) return q('auto', 'Tired finger? <kbd>F</kbd> keeps the tool going.');
  if (T > 150 && !s.board) return q('board', 'Grubb has <b>odd jobs</b> pinned up by the yard gate');
  if (T > 200 && !s.pick && game.stats.sander + game.stats.net + game.stats.washer + game.stats.smasher > 0) return q('pick', '<kbd>Q</kbd> picks the right tool for what is in front of you');
  if (T > 260 && !s.map) return q('map', 'Eighteen holes lie round this lawn. <kbd>M</kbd> for the map.');
  const more = golfOffers(game).filter((o) => o.price <= game.cash).sort((a, b) => b.gain - a.gain)[0]; if (more) return q('golfmore', `<b>${more.name}</b>, ${money(more.price)}: golfers pay ${money(more.gain)} a minute more`);
  let fix = null; for (const id in REPAIRS) { const j = game.nextRepair(id); if (j && j.needs <= game.done && game.cash >= j.cost && (!fix || j.cost > fix.j.cost)) fix = { j, id }; }
  if (fix) return q('repair', `${REPAIRS[fix.id].name}: <b>${fix.j.name.toLowerCase()}</b>, ${money(fix.j.cost)}`);
  if (game.ended) return q('rest', 'Nothing needs doing. Have a walk round. It is yours.');
  const last = game.done >= game.course.holes.length ? Object.keys(REPAIRS).map((id) => game.nextRepair(id)).find((j) => j?.id === 'door') : null; if (last) return q('door', `Saving for: <b>the clubhouse front door</b>, ${money(last.cost)}`, game.cash / last.cost);
  const n = game.percent(game.at); if (n >= 90 && n < 100) return q('nearly', `${h.def.grounds ? 'The lawn' : h.def.path ? 'This path' : h.def.name} is <b>${n}%</b> done. Nearly there.`, n / 100);
  let big = null; for (const m of NODES) if (m.big && !m.cosmetic && nodeState(game, m) === 'poor') { const c = cost(m, game.owned[m.id] ?? 0); if (!big || c < big.c) big = { m, c }; }
  if (big && (!ready || big.c < game.cash * 4)) return q('goal', `Saving for: <b>${big.m.name}</b>, ${money(big.c)}`, game.cash / big.c);
  if (ready) return q('buy', shop.d > 0 ? `You can afford <b>${ready} upgrade${ready > 1 ? 's' : ''}</b>` : 'Press <kbd>E</kbd> to buy');
  return big ? q('goal', `Saving for: <b>${big.m.name}</b>, ${money(big.c)}`, game.cash / big.c) : q('keep', n >= 100 ? 'This one is done. Pick another hole.' : `${h.def.grounds ? 'The lawn' : h.def.name} is <b>${n}%</b> done`, n / 100);
}
