/**
 * Building work on the lawn. Each building is repaired in order: pay for the job, then stand in front and work.
 * needs: finished holes first. work: seconds of hammering for one person. fx changes the same stats as the tree.
 * Every job also changes how the building looks (see render/buildings.js, which draws by how many jobs are done).
 */
export const REPAIRS = {
  club: { name: 'Clubhouse', jobs: [
    { id: 'windows', name: 'Take the boards off', did: 'The boards are off', cost: 280, work: 9, needs: 0, gives: 'Committee cheques pay 25% more', note: 'Eleven faces were pressed against the glass. They waved. One held up an empty biscuit tin.', fx: (s) => { s.letters *= 1.25; } },
    { id: 'proshop', name: 'Open the pro shop', did: 'The pro shop is open', cost: 900, work: 12, needs: 1, gives: 'Golfers pay to play every hole you finish', note: 'One counter, one till, nine left-handed gloves. We are a golf club again.', fx: (s) => { s.golf = true; } },
    { id: 'roof', name: 'Mend the roof', did: 'The roof is mended', cost: 5500, work: 14, needs: 1, gives: 'Everything pays 10% more', note: 'The Captain has moved his bucket. He says he will miss it.', fx: (s) => { s.income *= 1.1; } },
    { id: 'paint', name: 'Paint the walls', did: 'The walls are painted', cost: 61000, work: 18, needs: 3, gives: 'Golfers pay 25% more', note: 'The colour is called "Heritage Mint". There was a vote. There was a second vote.', fx: (s) => { s.fees *= 1.25; } },
    { id: 'lockers', name: 'Open the locker room', did: 'The locker room is open', cost: 160000, work: 20, needs: 4, gives: 'Every open hole draws half as many people again', note: 'Forty lockers. One of them was humming. It has been given its own room.', fx: (s) => { s.crowd *= 1.5; } },
    { id: 'veranda', name: 'Rebuild the veranda', did: 'The veranda is back', cost: 650000, work: 22, needs: 6, gives: 'One more golfer on each finished hole', note: 'Somewhere to sit and disagree.', fx: (s) => { s.party += 1; } },
    { id: 'terrace', name: 'Lay out the terrace', did: 'The terrace is out', cost: 5400000, work: 22, needs: 8, gives: 'Golfers stay for tea: they pay 20% more', note: 'Three tables, two parasols, and a waiting list for the parasols.', fx: (s) => { s.fees *= 1.2; } },
    { id: 'clock', name: 'Restart the clock', did: 'The clock is going', cost: 34000000, work: 24, needs: 11, gives: 'Streaks build twice as fast', note: 'It says ten past four. It is wrong, but it is going.', fx: (s) => { s.comboRate *= 2; } },
    { id: 'door', name: 'Do the hinges', did: 'The door opens', cost: 51000000, work: 30, needs: 18, gives: 'The front door opens. So does the course.', note: 'It was a pull door.', fx: () => {} },
  ] },
  barn: { name: 'Cart barn', jobs: [
    { id: 'doors', name: 'Hang the doors', did: 'The doors are up', cost: 1000, work: 10, needs: 0, gives: 'A golf cart. Hold Shift to drive it', note: 'One cart still goes. It has opinions about left.', fx: (s) => { s.cart = 1; } },
    { id: 'barnroof', name: 'Patch the roof', did: 'The barn is dry', cost: 13000, work: 13, needs: 2, gives: 'The cart goes 35% faster', note: 'The barn owl has been consulted. The barn owl is staying.', fx: (s) => { s.cart = 2; } },
    { id: 'dorm', name: 'Kevin dormitory', did: 'The Kevins have bunks', cost: 97000, work: 17, needs: 4, gives: 'Two more Kevins, and room for a factory', note: 'Bunk beds. They argued about who gets the top. It was Kevin.', fx: (s) => { s.kevins += s.kevins ? 2 : 0; } },
    { id: 'fleet', name: 'A fleet of carts', did: 'The carts are in', cost: 8000000, work: 20, needs: 9, gives: 'Golfers get round faster, and pay 25% more', note: 'Eight carts. Two brakes. It averages out.', fx: (s) => { s.fees *= 1.25; s.fleet = true; } },
  ] },
  workshop: { name: 'Workshop', jobs: [
    { id: 'bench', name: 'Clear the bench', did: 'The bench is clear', cost: 1600, work: 10, needs: 0, gives: 'Hand tools 15% faster', note: 'Under the rubbish: more rubbish. Under that: a bench.', fx: (s) => { s.rate *= 1.15; } },
    { id: 'forge', name: 'Light the forge', did: 'The forge is lit', cost: 44000, work: 15, needs: 3, gives: 'Mowers 10% faster', note: 'It is a barbecue. It is a very serious barbecue.', fx: (s) => { s.mowSpeed *= 1.1; } },
    { id: 'lift', name: 'Dig the pit and lift', did: 'The pit is dug', cost: 20000000, work: 22, needs: 10, gives: 'Room to build something enormous', note: 'We have raised the ceiling. We have also raised concerns.', fx: () => {} },
  ] },
  shop: { name: 'Halfway house', jobs: [
    { id: 'shutter', name: 'Unstick the shutter', did: 'The shutter is up', cost: 3100, work: 11, needs: 1, gives: 'Golfers buy snacks: they pay 15% more', note: 'Menu: tea, or no tea.', fx: (s) => { s.fees *= 1.15; } },
    { id: 'kitchen', name: 'Fix the kitchen', did: 'The kitchen works', cost: 270000, work: 16, needs: 5, gives: 'All staff work 20% harder', note: 'The pie is from 1986. It has been given a plaque.', fx: (s) => { s.staff *= 1.2; } },
    { id: 'gift', name: 'Open a gift shop', did: 'The gift shop is open', cost: 4100000, work: 20, needs: 8, gives: 'Everything pays 20% more', note: 'Best seller: a mug that says "I found the seventeenth".', fx: (s) => { s.income *= 1.2; } },
  ] },
  stand: { name: 'Buggy stand', jobs: [
    { id: 'hire', name: 'Reopen cart hire', did: 'Cart hire is open', cost: 460, work: 8, needs: 0, gives: 'Two hire carts. They pay for every leg of cart path you clear from here', note: 'Two carts, one helmet. They have agreed to take turns being frightened.', fx: (s) => { s.hire += 2; } },
    { id: 'chargers', name: 'Plug in the chargers', did: 'The chargers hum', cost: 32000, work: 14, needs: 3, gives: 'Two more hire carts, and they all go 20% faster', note: 'It is one extension lead. It goes into the clubhouse, under the door. They have not noticed.', fx: (s) => { s.hire += 2; s.hireSpeed *= 1.2; } },
    { id: 'awning', name: 'Put up an awning', did: 'The awning is up', cost: 3200000, work: 18, needs: 8, gives: 'Hire carts pay 50% more', note: 'Customers will now queue in the shade, and in the correct order. The Secretary is watching.', fx: (s) => { s.fares *= 1.5; } },
  ] },
  fountain: { name: 'Fountain', jobs: [
    { id: 'pipes', name: 'Unblock the pipes', did: 'The fountain runs', cost: 4000, work: 12, needs: 1, gives: 'You walk 10% faster', note: 'It was a sock. It is always a sock.', fx: (s) => { s.walk *= 1.1; } },
    { id: 'statue', name: 'Commission a statue', did: 'The statue is up', cost: 1600000, work: 20, needs: 7, gives: 'Lost things and lost balls pay double', note: 'It was meant to be the founder. The sculptor had only met Gerald.', fx: (s) => { s.findPay *= 2; s.balls *= 2; } },
  ] },
};
export const ALL_REPAIRS = Object.entries(REPAIRS).flatMap(([b, d]) => d.jobs.map((j, i) => ({ ...j, building: b, step: i })));
