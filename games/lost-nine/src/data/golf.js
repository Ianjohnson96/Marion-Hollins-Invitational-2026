/**
 * Golf at Fernhollow. Nobody can play until there is a finished hole and a pro shop to pay in (see club.js). After that
 * every open hole brings more people to all of the others, with a jump in what they pay at certain numbers of holes.
 */
export const STEPS = [
  { at: 3, by: 1.1, name: 'A short loop' }, { at: 6, by: 1.1, name: 'Half a morning' }, { at: 9, by: 1.15, name: 'A proper nine' },
  { at: 12, by: 1.1, name: 'A long lunch' }, { at: 18, by: 1.15, name: 'All eighteen' },
];
/** Who plays today: one at a time, chosen at the pro shop counter, changed for nothing. fx works on the finished stats. */
export const DAYS = [
  { id: 'welcome', name: 'Everybody welcome', needs: 1, icon: 'people', text: 'Golfers pay 15% more', joke: 'Within reason. The reason is on a laminated sheet.', fx: (s) => { s.fees *= 1.15; } },
  { id: 'riders', name: 'Carts only', needs: 2, icon: 'cart', text: 'Hire carts pay 40% more', joke: 'Nobody has walked since Tuesday.', fx: (s) => { s.fares *= 1.4; } },
  { id: 'beginners', name: 'Beginners\' day', needs: 3, icon: 'ball', text: 'Lost balls to pick up, and what they pay, both double', joke: 'Please stand behind something.', fx: (s) => { s.balls *= 2; } },
  { id: 'helpers', name: 'Volunteers\' day', needs: 5, icon: 'lunch', text: 'Your staff work 15% harder', joke: 'They came to help. The Kevins have given them hats.', fx: (s) => { s.staff *= 1.15; } },
  { id: 'captain', name: 'Captain\'s day', needs: 9, icon: 'trophy', text: 'Everything pays 6% more', joke: 'There is a speech. There is always a speech.', fx: (s) => { s.income *= 1.06; } },
];
export const dayOf = (specials) => DAYS.find((d) => d.id === specials.day) ?? DAYS[0];
