/**
 * The second course: Saltmarram Links, on a lump of sand with the sea all round it. Same sheets as holes.js: tee at 0,0, playing towards -z.
 * `drifts` are sand blown over the short grass: x, z, radius.
 */
const ring = (type, n, x, z, r, turn = 0.8) => Array.from({ length: n }, (_, i) => [type, x + Math.cos(i / n * 6.283 + 0.3) * (r + (i % 2) * 0.7), z + Math.sin(i / n * 6.283 + 0.3) * (r + (i % 3) * 0.5), i * turn]);
const row = (type, n, x, z, dx, dz) => Array.from({ length: n }, (_, i) => [type, x + (i % 2 ? dx : -dx), z + i * dz, (i % 5) * 0.7]);

export const LINKS = [
  {
    id: 1, name: 'The Lighthouse', par: 4, yards: 121, seed: 211, pay: 2.2, tough: 1, flower: 'thrift', landmark: 'lighthouse',
    note: 'The light went out in 1962. So did the keeper. He said he was only popping out.', sign: 'Please do not wave at the light. It waves back',
    spine: [[0, 3, 5], [0, -18, 7.4], [-3, -44, 8.6], [1, -66, 8.2], [0, -86, 9]],
    tall: 0.3, leaves: 420, leafPay: 0.2, brambles: [[5, -26, 2.4]], drifts: [[-4, -34, 2.6], [3, -58, 3]],
    objects: [['pot', 3, -14, 0.4], ['log', -4, -50, 0.8]], trailer: [1, -40], finds: [[-4, -16], [5, -36], [-8, -48], [6, -64], [-4, -90]],
  },
  {
    id: 2, name: 'The Dunes', par: 4, yards: 132, seed: 222, pay: 3.1, tough: 1, flower: 'marram', landmark: 'castle',
    note: 'The dunes move eleven inches a year. The green was a different colour when we left it. It was green.', sign: 'Dunes. Kindly stay where you are, both of you',
    spine: [[0, 3, 5], [-2, -22, 7.8], [3, -48, 9], [-1, -74, 8.6], [0, -95, 9]],
    tall: 0.26, leaves: 260, leafPay: 0.22, drifts: [[-3, -14, 2.8], [2, -30, 3.8], [-3, -46, 4.2], [4, -60, 3.6], [-3, -76, 3.8], [1, -94, 4.2]], bunkers: [[6, -40, 2.4], [-5, -62, 2.4], [5, -84, 2.4]],
    objects: [['bucket', 3, -20, 1], ['bucket', -5, -54, 2], ['deckchair', 6, -70, 0.6]], trailer: [0, -54], finds: [[4, -16], [-7, -36], [9, -50], [-7, -72], [6, -98]],
  },
  {
    id: 3, name: 'The Wreckers', par: 4, yards: 151, seed: 233, pay: 4.2, tough: 2, flower: 'poppy', landmark: 'wreck',
    note: 'She ran aground on the third green in 1924. The captain was given a free drop.', sign: 'All treasure to be handed in at the bar',
    spine: [[0, 3, 5], [2, -24, 8], [-3, -52, 9.6], [2, -82, 9], [0, -109, 9]],
    tall: 0.36, leaves: 380, leafPay: 0.28, brambles: [[-5, -28, 2.6]], drifts: [[3, -44, 2.8], [-3, -92, 3]],
    objects: [['crate', 3, -14, 0.2], ['barrel', -3, -22, 1], ['crate', 5, -32, 0.9], ['anchor', -2, -38, 0.4], ['barrel', 5, -48, 0.3], ['crate', -1, -60, 1.4], ['crate', 0.6, -61.4, 0.2], ['log', 4, -72, 0.5], ['barrel', -4, -78, 2], ['crate', 4, -90, 0.8], ['anchor', -5, -100, 2]],
    trailer: [1, -52], finds: [[-4, -18], [7, -40], [-9, -62], [6, -82], [-4, -113]],
  },
  {
    id: 4, name: 'The Burrows', par: 5, yards: 173, seed: 244, pay: 5.6, tough: 2, flower: 'clover', landmark: 'helter',
    note: 'The gopher came with you. He has bought a bucket.', sign: 'No sandcastles. No, not even that one, it is very good, but no',
    spine: [[0, 3, 5], [-2, -26, 8], [3, -58, 9.4], [-2, -92, 9], [0, -125, 9]],
    tall: 0.34, leaves: 320, leafPay: 0.26, moles: 24, drifts: [[2, -36, 3], [-3, -70, 3.2], [2, -108, 3]], bunkers: [[-5, -48, 2.6], [5, -100, 2.6]],
    objects: [['bucket', 3, -18, 0], ['bucket', -4, -62, 2], ['ring', 5, -80, 0.6]], trailer: [0, -46], finds: [[4, -20], [-7, -44], [8, -64], [-7, -96], [5, -129]],
  },
  {
    id: 5, name: 'The Harbour', par: 4, yards: 187, seed: 255, pay: 7.8, tough: 2, flower: 'thrift', landmark: 'crane',
    note: 'Eleven boats went out. Eleven boats came back. The harbour has put on weed since then and does not like to discuss it.', sign: 'Harbour. Mind the gap between the land and the not land',
    spine: [[0, 3, 5], [1, -24, 8], [-3, -56, 14.4], [-1, -92, 9], [0, -136, 9.4]],
    tall: 0.36, leaves: 420, leafPay: 0.32, pond: [-5, -57, 9], brambles: [[5, -100, 2.8]], drifts: [[-2, -112, 3.2]],
    objects: [['dinghy', 6, -40, 0.4], ['pot', 5, -46, 0.2], ['pot', 5.8, -47.4, 1], ['buoy', 6, -68, 0], ['buoy', -3, -76, 2], ['anchor', 3, -84, 1], ['pot', -4, -118, 1.4]],
    trailer: [4, -78], finds: [[-4, -20], [-5, -57], [8, -58], [-6, -98], [5, -140]],
  },
  {
    id: 6, name: 'The Promenade', par: 5, yards: 206, seed: 266, pay: 12, tough: 3, flower: 'geranium', landmark: 'pier',
    note: 'You can see the other committee from here. They are rowing. They are rowing very well.', sign: 'Promenading only. No strolling',
    spine: [[0, 3, 5], [0, -30, 8.4], [2, -68, 10.4], [-1, -108, 9.6], [0, -150, 9.6]],
    tall: 0.32, leaves: 600, leafPay: 0.36, paths: [[[2.4, 3], [4, -30], [5, -68], [3, -108], [1, -138]], [[4, -40], [-3, -50], [-2, -84], [3, -96]]], pathWidth: 1.6, plazas: [[5, -68, 3.4], [-3, -52, 2.4]],
    drifts: [[-3, -26, 3], [-4, -112, 3.4]], brambles: [[-5, -34, 2.6]],
    objects: [['deckchair', 8, -58, 0.4], ['deckchair', 9, -60, 0.6], ['cone', 7, -80, 0], ['deckchair', -5, -74, 2], ['bucket', 5, -118, 0]], trailer: [5, -90], finds: [[-5, -20], [9, -50], [-6, -92], [8, -112], [-6, -154]],
  },
  {
    id: 7, name: 'The Rock Pools', par: 4, yards: 157, seed: 277, pay: 18, tough: 3, flower: 'samphire', landmark: 'octopus',
    note: 'Something in the pool has been returning golf balls. Sorted, by colour.', sign: 'Do not feed your hand to the pool',
    spine: [[0, 3, 5], [0, -24, 8.6], [-5, -58, 15], [0, -90, 9], [0, -114, 9.6]],
    tall: 0.38, leaves: 700, leafPay: 0.34, pond: [-7, -58, 9.4], brambles: [[4, -26, 2.6], [5, -84, 2.8]], bunkers: [[-4, -100, 2.6]], drifts: [[3, -98, 2.8]],
    objects: [['bucket', 5, -44, 0], ['ring', -4, -38, 1], ['pot', 5, -72, 0.6], ['crate', -6, -78, 1]], moles: 8, trailer: [5, -56], finds: [[-5, -20], [-7, -58], [8, -66], [-6, -90], [5, -118]],
  },
  {
    id: 8, name: 'The Strandline', par: 4, yards: 132, seed: 288, pay: 32, tough: 3, flower: 'seakale', landmark: 'whale',
    note: 'Every tide since 1962 has left something here, and it has mostly been seaweed.', sign: 'Seaweed. Take one',
    spine: [[0, 3, 5], [-1, -20, 8.4], [3, -46, 10.2], [-1, -72, 9.8], [0, -95, 10]],
    tall: 0.3, leaves: 4200, leafPay: 0.24, drifts: [[-3, -36, 3], [3, -80, 3.2]],
    objects: [['log', -3, -24, 0.4], ['log', 4, -40, 1.8], ['log', -4, -60, 2.4], ['ring', 6, -56, 0], ['log', 3, -84, 0.9]], trailer: [0, -48], finds: [[-6, -18], [8, -38], [-6, -52], [7, -72], [-5, -99]],
  },
  {
    id: 9, name: 'The Last Cornet', par: 4, yards: 143, seed: 299, pay: 52, tough: 4, flower: 'daisy', landmark: 'icecream',
    note: 'The van has been playing its tune since 1962. It is on its last note. It has been for some time.', sign: 'No ices left. One wafer. Offers',
    spine: [[0, 3, 5], [2, -22, 8.4], [-3, -50, 10], [2, -78, 9.4], [0, -103, 10]],
    tall: 0.42, leaves: 900, leafPay: 0.42, brambles: [[-5, -22, 2.8], [5, -56, 3], [-5, -84, 2.8]], bunkers: [[-6, -40, 2.6], [5, -70, 2.6], [-6, -98, 2.6]], drifts: [[3, -34, 3], [-2, -64, 3.2]],
    objects: [['cone', 3, -14, 0], ['cone', -5, -32, 1], ['cone', 5, -44, 0], ['cone', -3, -58, 2], ['cone', 5, -86, 0], ['deckchair', -6, -72, 0.3], ['fridge', 0, -76, 0.4]], moles: 10, trailer: [0, -46], finds: [[5, -18], [-9, -50], [8, -62], [-6, -78], [6, -106]],
  },
  {
    id: 10, name: 'The Beach Huts', par: 4, yards: 121, seed: 310, pay: 66, tough: 4, flower: 'thrift', landmark: 'huts',
    note: 'Six huts. Five are full of deckchairs. Nobody has asked what is in the sixth, because it asked us not to.', sign: 'Changing. Come back when we have changed',
    spine: [[0, 3, 5], [-1, -20, 8.4], [3, -44, 9.6], [-2, -68, 9], [0, -87, 9.6]],
    tall: 0.4, leaves: 700, leafPay: 0.36, paths: [[[2, -6], [4, -24], [4, -50], [1, -72]]], pathWidth: 1.2, plazas: [[4, -44, 2.6]], brambles: [[-5, -30, 2.8]], drifts: [[-3, -56, 3.2], [3, -82, 3]],
    objects: [...row('deckchair', 6, 0, -14, 4, -9), ['bucket', 7, -36, 0], ['ring', -5, -70, 0]], trailer: [0, -34], finds: [[-5, -18], [8, -40], [-7, -46], [6, -66], [-5, -91]],
  },
  {
    id: 11, name: 'The Lobster Pots', par: 4, yards: 132, seed: 321, pay: 82, tough: 4, flower: 'marigold', landmark: 'lobster',
    note: 'Forty pots, one lobster. He is not trapped. He has a key.', sign: 'Lobster on duty',
    spine: [[0, 3, 5], [0, -22, 8.4], [-3, -48, 9.8], [2, -74, 9], [0, -95, 9.6]],
    tall: 0.45, leaves: 500, leafPay: 0.4, brambles: [[-5, -24, 2.8], [5, -62, 3]], drifts: [[2, -36, 2.8]],
    objects: [...row('pot', 9, 0.6, -12, 3.4, -9), ...row('pot', 6, -1, -20, 5.6, -11), ['buoy', 6, -30, 0], ['buoy', -7, -50, 1], ['crate', 4, -52, 0.5], ['buoy', 6, -82, 2]], trailer: [0, -44], finds: [[4, -20], [-8, -38], [7, -48], [-6, -70], [5, -99]],
  },
  {
    id: 12, name: 'The Battery', par: 4, yards: 151, seed: 332, pay: 100, tough: 4, flower: 'poppy', landmark: 'fort',
    note: 'Built in 1804 to keep out the French, who have asked if they can book for Tuesday.', sign: 'Cannon fired daily at one. At one what, we never established',
    spine: [[0, 3, 5], [1, -24, 8.4], [-3, -54, 10], [2, -84, 9.4], [0, -109, 9.8]],
    tall: 0.4, leaves: 450, leafPay: 0.45, bunkers: [[4, -18, 2.6], [-4, -32, 2.8], [5, -44, 2.8], [-3, -62, 3], [6, -74, 2.8], [-5, -90, 2.8], [5, -102, 2.6]], drifts: [[-3, -46, 3], [1, -88, 3.2]], brambles: [[-7, -72, 2.6]],
    objects: [...ring('cannonball', 7, 2, -54, 5), ['barrel', -4, -20, 0], ['barrel', 4, -92, 1], ['crate', 0, -72, 0.4]], trailer: [0, -36], finds: [[-5, -20], [7, -34], [-9, -56], [7, -84], [-5, -113]],
  },
  {
    id: 13, name: 'The Kite Field', par: 5, yards: 173, seed: 343, pay: 125, tough: 5, flower: 'cornflower', landmark: 'kite',
    note: 'The kite went up in 1962. The string is still down here, holding on to a boy\'s hat.', sign: 'Warning: wind, and what it did to the last sign',
    spine: [[0, 3, 5], [2, -28, 9], [-3, -60, 10.4], [2, -94, 9.8], [0, -125, 9.8]],
    tall: 0.86, leaves: 500, leafPay: 0.5, brambles: [[-5, -34, 3], [6, -80, 3], [-5, -108, 2.8]], drifts: [[3, -48, 3]],
    objects: [['log', 2, -20, 0.6], ['log', -4, -70, 1.4], ['cone', 5, -58, 0], ['ring', -6, -88, 0], ['trolley', 4, -104, 1]], moles: 10, trailer: [0, -52], finds: [[6, -18], [-8, -46], [8, -66], [-6, -98], [5, -129]],
  },
  {
    id: 14, name: 'Deckchair Bay', par: 4, yards: 187, seed: 354, pay: 155, tough: 5, flower: 'geranium', landmark: 'bigchair',
    note: 'One deckchair was ordered in size "large". The factory had been waiting for that order for years.', sign: 'Chairs 4d. Sitting extra',
    spine: [[0, 3, 5], [0, -26, 8.6], [-4, -62, 15], [0, -98, 9.4], [0, -136, 10]],
    tall: 0.42, leaves: 700, leafPay: 0.5, pond: [-6, -62, 9.4], brambles: [[4, -100, 3], [-5, -122, 2.8]], bunkers: [[5, -112, 2.8]], drifts: [[2, -22, 3], [-2, -108, 3]],
    objects: [...ring('deckchair', 13, -6, -62, 12.2), ['deckchair', 3, -30, 1], ['deckchair', -3, -88, 2], ['cone', 6, -44, 0], ['bucket', 6, -80, 1]], trailer: [5, -92], finds: [[-5, -22], [-6, -62], [8, -66], [6, -106], [-6, -140]],
  },
  {
    id: 15, name: 'The Submarine', par: 5, yards: 206, seed: 365, pay: 190, tough: 5, flower: 'seakale', landmark: 'submarine',
    note: 'It surfaced here in 1974 and asked if this was the sea. It has been thinking about our answer.', sign: 'You have not seen a submarine',
    spine: [[0, 3, 5], [2, -32, 9], [-3, -72, 10.6], [2, -112, 10], [0, -150, 10]],
    tall: 0.7, leaves: 800, leafPay: 0.6, brambles: [[-5, -26, 3], [5, -48, 3.2], [-6, -64, 3], [5, -90, 3.4], [-5, -104, 3], [5, -128, 3]], drifts: [[-2, -44, 3.2], [2, -118, 3.4]],
    objects: [['buoy', 3, -18, 0], ['buoy', -4, -40, 1], ['anchor', 5, -58, 1], ['crate', -4, -84, 0.6], ['dinghy', 4, -78, 1.2], ['buoy', -5, -120, 2], ['log', 3, -138, 0.4]], trailer: [0, -60], finds: [[6, -22], [-7, -50], [8, -76], [-7, -110], [6, -154]],
  },
  {
    id: 16, name: 'The Mermaid', par: 4, yards: 157, seed: 376, pay: 240, tough: 6, flower: 'samphire', landmark: 'mermaid',
    note: 'She sings to golfers and lures them on to the rocks. It is a two shot penalty.', sign: 'Singing between six and seven. Bring wax',
    spine: [[0, 3, 5], [0, -24, 9], [-5, -58, 15.4], [1, -90, 10], [0, -114, 10.4]],
    tall: 0.6, leaves: 1000, leafPay: 0.7, pond: [-7, -58, 9.6], brambles: [[4, -24, 3], [6, -78, 3], [-5, -98, 3]], drifts: [[3, -92, 3.2]],
    objects: [['pot', 5, -42, 0], ['ring', 6, -66, 1], ['log', -5, -84, 1], ['bath', 5, -52, 0.4], ['tv', 3, -104, 1]], moles: 22, trailer: [5, -34], finds: [[-6, -20], [-7, -58], [8, -72], [-6, -90], [6, -118]],
  },
  {
    id: 17, name: 'The Funfair', par: 4, yards: 132, seed: 387, pay: 300, tough: 6, flower: 'sweetpea', landmark: 'wheel',
    note: 'The big wheel stopped with two people at the top. They were getting on so well that nobody liked to say.', sign: 'You must be this tall to be this tall',
    spine: [[0, 3, 5], [-1, -20, 9], [3, -46, 11], [-2, -72, 10], [0, -95, 10.4]],
    tall: 0.5, leaves: 1500, leafPay: 0.6, paths: [[[2.4, 3], [2, -22], [4, -46], [0, -72], [2, -84]], [[4, -46], [-5, -44]]], pathWidth: 1.4, plazas: [[4, -46, 3.8], [0, -72, 2.6]], brambles: [[-6, -26, 3], [6, -64, 3]], bunkers: [[-6, -58, 2.8]], drifts: [[-3, -82, 3.2]],
    objects: [['cone', 6, -28, 0], ['barrel', 7, -54, 0], ['barrel', 8, -55.4, 1], ['ring', -4, -34, 0], ['ring', 5, -76, 2], ['cone', -6, -68, 1], ['deckchair', 8, -40, 0.6], ['trolley', -6, -90, 2]], trailer: [-2, -32], finds: [[-6, -16], [9, -36], [-7, -50], [7, -72], [-6, -99]],
  },
  {
    id: 18, name: 'The Slipway', par: 4, yards: 143, seed: 398, pay: 380, tough: 6, flower: 'rose', landmark: 'bell',
    note: 'Ring the bell and a committee will come. It may take them a while. They are nearly at the buoy.', sign: 'Welcome ashore. Wipe your boat',
    spine: [[0, 3, 5], [2, -22, 9], [-3, -50, 10.8], [2, -78, 10.4], [0, -103, 10.8]],
    tall: 0.55, leaves: 1600, leafPay: 0.8, paths: [[[2.4, 3], [6, -24], [5, -50], [6, -76], [3, -90]]], pathWidth: 1.3, brambles: [[-5, -20, 3], [-8, -44, 2.8], [-4, -72, 3], [7, -64, 2.8]], bunkers: [[-6, -32, 2.8], [-6, -88, 2.8], [6, -98, 2.8]], drifts: [[1, -40, 3.2], [-1, -100, 4]],
    objects: [['dinghy', 1, -18, 0.6], ['dinghy', -4, -60, 1.8], ['anchor', 2, -66, 0.3], ['buoy', 2, -34, 0], ['pot', -6, -52, 1], ['crate', 0, -80, 0], ['cannonball', -4, -84, 0], ['cone', 7, -106, 0], ['bucket', -7, -108, 1]], moles: 16, trailer: [1, -56], finds: [[-5, -26], [9, -40], [-9, -54], [8, -84], [-6, -107]],
  },
];

/** Rows running inland from the sea, five one side and three the other, with one long hole down each shore. The second nine is the first turned half round. */
const NINE = [
  { tee: [42, -15], to: [130, -15], side: 1 }, { tee: [142, -41], to: [46, -42], side: 1 }, { tee: [36, -68], to: [146, -67], side: -1 }, { tee: [148, -95], to: [22, -96], side: 1 }, { tee: [14, -123], to: [150, -122], side: -1 },
  { tee: [177, -116], to: [177, 34], side: 1 }, { tee: [172, 64], to: [58, 65], side: -1 }, { tee: [52, 38], to: [148, 38], side: 1 }, { tee: [150, 12], to: [46, 12], side: -1 },
];
/** The second nine is wider, so its rows stand a little further apart. */
const APART = { 3: 2.5, 4: 3.5, 6: -8, 7: -3.5 };
export const LINKS_PLACES = [...NINE, ...NINE.map(({ tee, to, side }, i) => ({ tee: [-tee[0], -tee[1] + (APART[i] ?? 0)], to: [-to[0], -to[1] + (APART[i] ?? 0)], side }))];
export const LINKS_BROKEN = {
  1: { fence: 1, bench: 1 }, 2: { sprinkler: 2, fence: 1 }, 3: { bench: 1, turf: 1 }, 4: { fence: 2, sprinkler: 1 }, 5: { bridge: 1, sprinkler: 1 }, 6: { bench: 3, fence: 1 }, 7: { bridge: 1, turf: 2 }, 8: { fence: 2, sprinkler: 1 }, 9: { sprinkler: 3, bench: 1, turf: 1 },
  10: { fence: 2, bench: 1 }, 11: { sprinkler: 2, turf: 1 }, 12: { turf: 3, fence: 1 }, 13: { fence: 3, sprinkler: 1 }, 14: { bridge: 1, bench: 2 }, 15: { fence: 2, sprinkler: 2 }, 16: { bridge: 1, turf: 4 }, 17: { bench: 3, sprinkler: 2 }, 18: { sprinkler: 3, fence: 1, turf: 2 },
};
/** Few trees, and all of them leaning. See WOOD_MIX in world.js. */
export const LINKS_WOODS = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, [0, 0, 3, i === 18 ? 1 : 2, i === 18 ? 0.55 : 0.16]]));
/** The clubhouse and its lawn, which every club seems to have built from the same drawing. */
export const LINKS_LAWN = { name: 'The Clubhouse', flower: 'thrift', note: 'Back when the tide goes out. That was 1962.', leaves: 420 };
/** What a chore is called here. */
export const LINKS_JOBS = { leaves: 'Seaweed', moles: 'Sandcastles', brambles: 'Gorse', junk: 'Wreckage', paths: 'Boardwalks', pond: 'Pools' };
