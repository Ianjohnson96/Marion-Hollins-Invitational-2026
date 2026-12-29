import { byId, deriveStats } from './upgrades.js';
import { COMBOS } from '../data/combos.js';
import { CHOPPERS, CUTTERS, LEAFERS, ON_WHEELS } from '../data/ladders.js';
import { OBJECTS } from './hole.js';

const n1 = (v) => String(+v.toFixed(v < 10 ? 1 : 0)), m = (v) => `${+v.toFixed(2)} m`, pct = (v) => `${Math.round(v * 100)}%`, whole = (v) => String(Math.round(v)), times = (v) => `x${+v.toFixed(2)}`;
const byHand = (s) => (s.cutter < ON_WHEELS ? CUTTERS[s.cutter] : null), hits = (hp, a) => String(Math.max(1, Math.ceil(hp / a)));
/** Every number worth quoting, read off the real stats. Each gives null when it does not apply. @type {[string, (s: any) => string | null][]} */
const READ = [
  ['Blades a snip', (s) => { const c = byHand(s); if (!c?.rate) return null; const r = c.r * s.handWide; return whole((c.long ? r * 2 * c.long : Math.PI * r * r) * 16); }],
  ['Snips a second', (s) => { const c = byHand(s); return c?.rate ? n1(c.rate * s.handRate * s.rate) : null; }],
  ['You can lean', (s) => (byHand(s) ? m(s.arm) : null)],
  ['Cut width', (s) => { const c = byHand(s); return !c ? m(s.cutWidth) : c.rate ? null : m(c.r * 2 * s.handWide); }],
  ['Mowing speed', (s) => (byHand(s) ? null : pct(s.mowSpeed))],
  ['Carries', (s) => (s.pipe ? null : `${whole(s.bag * 10)} clippings`)],
  ['A straight line pays', (s) => (s.straight ? `+${pct(s.straight)}` : '+0%')],
  ['Leaves at a time', (s) => (s.blower || s.leafer > 1 ? null : whole(LEAFERS[s.leafer].grab * s.grab))],
  ['Each leaf pays', (s) => times(s.leafPay)], ['Rake reach', (s) => (s.leafer > 1 && !s.blower ? m(s.rakeReach) : null)], ['Blows', (s) => (s.blower ? m(s.blowReach) : null)], ['Blowing force', (s) => (s.blower ? n1(s.blowForce) : null)], ['Sucks from', (s) => (s.vac ? m(s.vacReach) : null)],
  ['Chops to clear a bush', (s) => (CHOPPERS[s.chop].rate ? hits(OBJECTS.bush.hp, CHOPPERS[s.chop].hit * s.chopHit) : null)], ['Snipping reach', (s) => m(CHOPPERS[s.chop].r * s.snipReach)],
  ['Rakes sand', (s) => (s.sander ? m(s.sandWidth) : null)], ['Scoops', (s) => (s.net ? m(s.scoop * 2) : null)], ['Scoops a second', (s) => (s.net ? n1(s.scoopRate * s.rate) : null)], ['Washes', (s) => (s.washer ? m(s.washWidth) : null)],
  ['Hits to flatten a fridge', (s) => (s.smasher ? hits(OBJECTS.fridge.hp, s.hammer) : null)], ['Swings a second', (s) => (s.smasher ? n1(s.hammerRate * s.rate) : null)], ['Blast', (s) => (s.dynamite ? m(s.blast) : null)],
  ['A full load sells for', (s) => times(s.price)], ['Everything pays', (s) => times(s.income)], ['Golfers pay', (s) => times(s.fees)], ['Letters pay', (s) => times(s.letters)], ['Hire carts pay', (s) => (s.hire ? times(s.fares) : null)],
  ['Best streak', (s) => times(s.comboMax)], ['Walking', (s) => `${n1(s.walk)} m/s`], ['Kevins', (s) => whole(s.kevins)], ['Kevins mow', (s) => (s.kevins ? m(s.kevinWidth) : null)], ['Kevins roll', (s) => (s.kevins ? `${n1(s.kevinSpeed)} m/s` : null)],
  ['Goats', (s) => whole(s.goats)], ['Drones', (s) => whole(s.drones)], ['Interns', (s) => whole(s.interns)], ['Hire carts', (s) => whole(s.hire)], ['Helpers earn', (s) => (s.kevins || s.goats || s.drones ? pct(s.staff) : null)], ['Mending speed', (s) => times(s.mend)], ['Turf rolls', (s) => m(s.turf)], ['Building speed', (s) => times(s.build)], ['Finds things from', (s) => m(s.findRange)],
  ['Clippings squash to', (s) => (byHand(s) ? null : pct(s.mulch))], ['Wading', (s) => pct(s.wade)], ['Each blow shakes', (s) => (s.quake ? m(s.quake) : null)], ['Magnet pulls from', (s) => m(s.magnet)], ['Throws a bag', (s) => m(s.throwRange)], ['Gerald trots', (s) => (s.gerald ? `${n1(s.geraldSpeed)} m/s` : null)], ['Chance of double', (s) => pct(s.secret)],
  ['Rake strokes a second', (s) => (s.leafer > 1 && !s.blower ? n1(s.rakeRate * s.rate) : null)], ['Bins catch leaves from', (s) => m(s.netReach)], ['Goats bite', (s) => (s.goats ? m(s.goatBite) : null)], ['Drones fly', (s) => (s.drones ? `${n1(s.droneSpeed)} m/s` : null)], ['Hire carts drive', (s) => (s.hire ? `${n1(s.hireSpeed)} m/s` : null)], ['A whole loop pays', (s) => times(s.tour)],
  ['Streak builds', (s) => times(s.comboRate)], ['Streak waits', (s) => `${n1(s.comboHold)} s`], ['Golfers to a hole', (s) => whole(s.party)],
];

/** What buying one more level of something would really change. @returns {{ name: string, from: string, to: string }[]} the three that matter most */
export function gains(game, id) {
  const next = { ...game.owned, [id]: (game.owned[id] ?? 0) + 1 }, a = game.stats, b = deriveStats(next, game.built, game.courses, game.specials, game.legacy, game.album.count), out = [];
  for (const [name, read] of READ) { const from = read(a), to = read(b); if (from !== null && to !== null && from !== to) out.push({ name, from, to }); if (out.length === 3) break; }
  return out;
}

/** What this could be put together with, once you own a part of it. The name stays a secret until it happens. @returns {{ found: boolean, name?: string, text?: string, with: string[] }[]} */
export function comboHints(game, id) {
  const own = (q, r) => (game.owned[q] ?? 0) >= r, title = (q, r) => `${byId.get(q).name}${r > 1 ? ` ${r}` : ''}`;
  return COMBOS.filter((c) => c.of.some(([q]) => q === id)).map((c) => (c.of.every(([q, r]) => own(q, r)) ? { found: true, name: c.name, text: c.text, with: c.of.filter(([q]) => q !== id).map(([q, r]) => title(q, r)) } : { found: false, with: c.of.filter(([q]) => q !== id).map(([q, r]) => title(q, r)) }));
}
