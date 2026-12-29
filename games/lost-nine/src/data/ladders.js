/**
 * Every chore starts with something silly and ends with something enormous. One list for each, in the order they come.
 * `id` is the upgrade that hands it over (see upgrades.js); the first of each is yours from the start.
 *
 * r: how big a bite it takes, in metres. rate: strokes a second, or 0 if it runs as long as you hold it.
 * deep: extra layers one stroke takes. walk: how fast you can go while using it, against plain walking.
 */
export const CUTTERS = [
  { id: 'scissors', name: 'Kitchen scissors', icon: 'scissors', r: 0.4, rate: 3.2, deep: 0, walk: 0.55 },
  { id: 'shears', name: 'Garden shears', icon: 'shears', r: 0.7, rate: 2.6, deep: 0, walk: 0.6 },
  { id: 'scythe', name: 'Scythe', icon: 'scythe', r: 1.4, long: 0.9, rate: 1.7, deep: 1, walk: 0.7 },
  { id: 'trimmer', name: 'String trimmer', icon: 'trimmer', r: 0.84, rate: 0, deep: 1, walk: 0.8 },
  { id: 'mower', name: 'Rusty push mower', icon: 'mower' },
];
/** Once these run out you are on wheels, and tool 1 is a mower. */
export const ON_WHEELS = CUTTERS.length - 1;

export const LEAFERS = [
  { id: 'hands', name: 'Bare hands', icon: 'hand', r: 0.5, rate: 1.8, grab: 3 },
  { id: 'dustpan', name: 'Dustpan', icon: 'dustpan', r: 0.95, rate: 2, grab: 9 },
  { id: 'raker', name: 'Rake', icon: 'rake', key: 'rake' },
];
export const CHOPPERS = [
  { id: 'clippers', name: 'Nail clippers', icon: 'clippers', r: 0.3, rate: 3, deep: 0, hit: 0.45 },
  { id: 'loppers', name: 'Loppers', icon: 'loppers', r: 0.75, rate: 2.3, deep: 0, hit: 1 },
  { id: 'handsaw', name: 'Handsaw', icon: 'handsaw', r: 0.85, rate: 2.6, deep: 1, hit: 1.8 },
  { id: 'axe', name: 'Woodman\'s axe', icon: 'axe', r: 1.05, rate: 1.7, deep: 2, hit: 5 },
  { id: 'chainsaw', name: 'Chainsaw', icon: 'chainsaw', r: 1.1, rate: 0, deep: 3, hit: 15 },
];
/** What you carry the stuff in, and how much goes in it. */
export const CARRY = [
  { id: 'handfuls', name: 'Two handfuls', icon: 'hand', holds: 3 }, { id: 'pockets', name: 'Pockets', icon: 'pocket', holds: 8 }, { id: 'bucket', name: 'Bucket', icon: 'bucket', holds: 18 }, { id: 'sack', name: 'Sack', icon: 'bag', holds: 40 },
  { id: 'barrow', name: 'Wheelbarrow', icon: 'barrow', holds: 90 }, { id: 'handcart', name: 'Garden cart', icon: 'handcart', holds: 200 }, { id: 'trailer', name: 'Trailer', icon: 'trailer', holds: 450 }, { id: 'lorry', name: 'Tipper lorry', icon: 'lorry', holds: 1000 },
];
/** The other jobs have shorter ladders. The number is what the upgrades set. */
const SAND = [null, ['fork', 'Dinner fork', 'dinner'], ['sandrake', 'Sand rake', 'sandrake']];
const POND = [null, ['teacup', 'Teacup', 'cup'], ['net', 'Pond net', 'net']];
const WASH = [null, ['toothbrush', 'Toothbrush', 'toothbrush'], ['mop', 'Mop', 'mop'], ['garden', 'Garden hose', 'hose'], ['washer', 'Pressure washer', 'spray']];
const SMASH = [null, ['shoe', 'Left shoe', 'boot'], ['hammer', 'Sledgehammer', 'hammer']];
const WHEELS = ['', 'Ride-on', 'Gang reels', 'Combine', 'The Colossus'];

/** Is tool 1 being used by hand? Before there is a mower it always is; later the gold scissors can come back out. */
export const byHand = (game) => game.stats.cutter < ON_WHEELS || (game.player.snip && game.stats.gilt > 0);
export const leafMode = (s, mode) => (mode && s.vac ? 'vac' : s.blower ? (s.jet ? 'jet' : 'blower') : LEAFERS[s.leafer].key ?? LEAFERS[s.leafer].id);

/** What tool `n` is at the moment: the thing in your hand (`key`, '' for a mower), its name, and its icon. */
export function look(game, n) {
  const s = game.stats, of = (q) => (q ? { key: q[0], name: q[1], icon: q[2] } : { key: '', name: '', icon: 'hand' });
  if (n === 1) {
    if (s.cutter >= ON_WHEELS && byHand(game)) return { key: 'gilt', name: 'Gold scissors', icon: 'scissors' };
    if (byHand(game)) { const c = CUTTERS[s.cutter]; return { key: c.id, name: c.name, icon: c.icon }; }
    return s.ride ? { key: '', name: WHEELS[s.ride], icon: s.ride > 2 ? 'combine' : 'tractor' } : { key: '', name: s.engine ? 'Petrol mower' : 'Push mower', icon: 'mower' };
  }
  if (n === 2) { const k = leafMode(s, game.player.leafMode); return { key: k, name: { hands: 'Hands', dustpan: 'Dustpan', rake: 'Rake', blower: 'Blower', jet: 'Jet engine', vac: 'Vacuum' }[k], icon: { hands: 'hand', vac: 'vacuum' }[k] ?? k }; }
  if (n === 3) { const c = CHOPPERS[s.chop]; return { key: c.id, name: c.name, icon: c.icon }; }
  if (n === 8) return { key: 'dynamite', name: 'Dynamite', icon: 'dynamite' };
  return of({ 4: SAND[s.sander], 5: POND[s.net], 6: WASH[s.washer], 7: SMASH[s.smasher] }[n]);
}
