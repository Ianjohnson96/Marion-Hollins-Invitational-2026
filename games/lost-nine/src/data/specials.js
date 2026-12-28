/**
 * Specials: the one thing in the yard you cannot have all of. Once a station has enough levels fitted, Grubb will build
 * one of two for it. Swapping costs nothing, but it has to be done at the station (or by whatever way you can buy there).
 */
export const SPECIAL_AT = 10;

/** Two for every station. fx works on the finished stats, after every upgrade and repair. */
export const SPECIALS = {
  mowing: [
    { id: 'hare', name: 'The hare', icon: 'gauge', joke: 'It has places to be. All of them are grass.', text: 'Hand cutters and mowers all go 20% faster', fx: (s) => { s.mowSpeed *= 1.2; s.handRate *= 1.2; } },
    { id: 'ruler', name: 'The ruler', icon: 'stripes', joke: 'Other lines have been told about these lines.', text: 'Straight mowing pays 30% more, and hand cuts are 10% wider', fx: (s) => { s.straight += 0.3; s.handWide *= 1.1; } },
  ],
  leaves: [
    { id: 'gale', name: 'A stiff breeze', icon: 'cone', joke: 'Hold on to your hat. Then hold on to his.', text: 'Rake, blower and vacuum reach 25% further', fx: (s) => { s.grab *= 1.25; s.rakeReach *= 1.25; s.blowReach *= 1.25; s.vacReach *= 1.25; } },
    { id: 'goalie', name: 'A keen goalkeeper', icon: 'goal', joke: 'Dives for leaves that were already going in.', text: 'Bin nets catch from 2 m further and pay 40% more', fx: (s) => { s.netReach += 2; s.netPay *= 1.4; } },
  ],
  clearing: [
    { id: 'heavy', name: 'Heavy hands', icon: 'hammer', joke: 'Has never once closed a door quietly.', text: 'Hammer hits 50% harder, snips and blasts reach 20% further', fx: (s) => { s.hammer *= 1.5; s.snipReach *= 1.2; s.blast *= 1.2; } },
    { id: 'light', name: 'Light fingers', icon: 'eye', joke: 'Found your keys. You had not lost them yet.', text: 'Lost things pay double and glitter from 6 m further', fx: (s) => { s.findPay *= 2; s.findRange += 6; } },
  ],
  hauling: [
    { id: 'deep', name: 'Deep pockets', icon: 'bag', joke: 'There is a smaller bag in there. It is also full.', text: 'Your bag holds 60% more', fx: (s) => { s.bag *= 1.6; } },
    { id: 'vintage', name: 'A good vintage', icon: 'flask', joke: 'Notes of oak, blackberry, and glove.', text: 'All compost sells for 12% more', fx: (s) => { s.price *= 1.12; } },
  ],
  staff: [
    { id: 'whip', name: 'A strict timetable', icon: 'clock', joke: 'The Kevins have asked what a weekend is.', text: 'Kevins, drones and Gerald move 25% faster', fx: (s) => { s.kevinSpeed *= 1.25; s.droneSpeed *= 1.25; s.geraldSpeed *= 1.25; } },
    { id: 'wide', name: 'Second helpings', icon: 'lunch', joke: 'Everyone is a little broader and much happier.', text: 'Kevins cut 30% wider and goats eat 30% more at once', fx: (s) => { s.kevinWidth *= 1.3; s.goatBite *= 1.3; } },
  ],
  carts: [
    { id: 'rank', name: 'A taxi rank', icon: 'cart', joke: 'The drivers all have opinions about the gopher.', text: 'Three more hire carts', fx: (s) => { s.hire += s.hire ? 3 : 0; } },
    { id: 'scenic', name: 'The scenic route', icon: 'signpost', joke: 'It is the same route. We point at things.', text: 'Every fare pays 35% more', fx: (s) => { s.fares *= 1.35; } },
  ],
  club: [
    { id: 'crowd', name: 'Pull a crowd', icon: 'people', joke: 'Word got out. We are trying to get it back in.', text: 'Green fees pay 35% more', fx: (s) => { s.fees *= 1.35; } },
    { id: 'zone', name: 'Stay in the zone', icon: 'flame', joke: 'Please do not talk to the groundskeeper.', text: 'Your streak adds up to 0.5 more and holds 2 s longer', fx: (s) => { s.comboMax += 0.5; s.comboHold += 2; } },
  ],
};
