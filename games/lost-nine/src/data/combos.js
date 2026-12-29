/**
 * Two things that work better together. Own both, at the levels asked, and the bonus is yours for nothing.
 * `of` is a list of [upgrade, level]. fx works on the stats after every upgrade and before the specials.
 */
export const COMBOS = [
  { id: 'salon', name: 'A proper haircut', of: [['sharp', 2], ['quick', 2]], icon: 'scissors', text: 'Hand cutters go 25% faster', joke: 'Something for the weekend? A hedge, usually.', fx: (s) => { s.handRate *= 1.25; } },
  { id: 'march', name: 'Hands in pockets', of: [['pockets', 1], ['boots', 1]], icon: 'pocket', text: 'You walk 8% faster', joke: 'And whistling. It is the whistling that does it.', fx: (s) => { s.walk *= 1.08; } },
  { id: 'blackgold', name: 'Black gold', of: [['compost', 2], ['mould', 2]], icon: 'coin', text: 'Everything you clear pays 15% more', joke: 'It is still mud. It is just better at being mud.', fx: (s) => { s.price *= 1.15; } },
  { id: 'reaper', name: 'Grim, but cheerful', of: [['scythe', 1], ['streak', 2]], icon: 'scythe', text: 'Your streak builds half as fast again', joke: 'You have stopped wearing the hood. It was a trial.', fx: (s) => { s.comboRate *= 1.5; } },
  { id: 'lumber', name: 'Lumberjack breakfast', of: [['axe', 1], ['gloves', 2]], icon: 'axe', text: 'Saws and axes hit 40% harder', joke: 'Eleven sausages. You sleep all night and you work all day.', fx: (s) => { s.chopHit *= 1.4; } },
  { id: 'grassbox', name: 'A bigger grass box', of: [['mower', 1], ['bag', 4]], icon: 'mower', text: 'Clippings take 15% less space', joke: 'You sat on it. That was the whole engineering programme.', fx: (s) => { s.mulch *= 0.85; } },
  { id: 'nerves', name: 'Nervous energy', of: [['hammer', 1], ['coffee', 2]], icon: 'cup', text: 'The hammer swings a third faster', joke: 'You have hit things that were not on the list.', fx: (s) => { s.hammerRate *= 1.33; } },
  { id: 'setpiece', name: 'A set piece', of: [['blower', 1], ['netting', 1]], icon: 'goal', text: 'Leaves in a bin net pay 40% more', joke: 'Straight off the training ground. The training ground is a car park.', fx: (s) => { s.netPay *= 1.4; } },
  { id: 'twostroke', name: 'Two-stroke breakfast', of: [['engine', 1], ['coffee', 3]], icon: 'engine', text: 'Mowers go 8% faster', joke: 'One of the cups had petrol in it. You are both fine.', fx: (s) => { s.mowSpeed *= 1.08; } },
  { id: 'teabreak', name: 'Tea on the move', of: [['ride', 1], ['cup', 1]], icon: 'cup', text: 'Everything pays 5% more', joke: 'So it did do something. Nobody is more surprised than the cup holder.', fx: (s) => { s.income *= 1.05; } },
  { id: 'goatunion', name: 'Family discount', of: [['susan', 1], ['oats', 2]], icon: 'goat', text: 'Goats eat a quarter more, and Gerald trots', joke: 'Susan is his sister. Neither of them will talk about it.', fx: (s) => { s.goatBite *= 1.25; s.geraldSpeed *= 1.2; } },
  { id: 'bifocal', name: 'Bifocals', of: [['eyes', 1], ['grin', 2]], icon: 'eyes', text: 'Kevins cut 15% wider', joke: 'He can see the grass and the horizon. He prefers the horizon.', fx: (s) => { s.kevinWidth *= 1.15; } },
  { id: 'waterproof', name: 'Fully waterproof', of: [['garden', 1], ['waders', 1]], icon: 'hose', text: 'Hoses and nets reach 25% wider', joke: 'From the outside. Inside, it is a swimming pool.', fx: (s) => { s.washWidth *= 1.25; s.scoop *= 1.25; } },
  { id: 'airtraffic', name: 'Air traffic control', of: [['drone', 1], ['nozzle', 2]], icon: 'drone', text: 'Drones fly 30% faster', joke: 'With a tail wind. You are the tail wind.', fx: (s) => { s.droneSpeed *= 1.3; } },
  { id: 'hightea', name: 'High tea', of: [['fees', 2], ['biscuits', 3]], icon: 'biscuit', text: 'Golfers pay a quarter more', joke: 'They came for the golf. They are all indoors.', fx: (s) => { s.fees *= 1.25; } },
  { id: 'pitstop', name: 'Pit crew', of: [['tuning', 2], ['throttle', 2]], icon: 'gauge', text: 'Hire carts go 20% faster', joke: 'Four tyres in nine minutes. A new record.', fx: (s) => { s.hireSpeed *= 1.2; } },
  { id: 'whatcould', name: 'What could go wrong', of: [['dynamite', 1], ['chainsaw', 1]], icon: 'dynamite', text: 'Blasts reach 30% further', joke: 'We have moved the first aid box. Further away.', fx: (s) => { s.blast *= 1.3; } },
  { id: 'weather', name: 'Weather department', of: [['tornado', 1], ['jet', 1]], icon: 'tornado', text: 'One more tornado', joke: 'Clive has a brother. He is louder.', fx: (s) => { s.tornado += 1; } },
];
