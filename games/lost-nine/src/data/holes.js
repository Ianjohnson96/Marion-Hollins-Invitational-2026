/**
 * Every hole of Fernhollow, each drawn on its own sheet: tee at 0,0 and playing towards -z.
 * `course.js` lays the sheets out in the world. Adding a hole means adding an entry here and a place there.
 *
 * `spine` is the playable ribbon: [x, z, radius] points joined together. Blobs are [x, z, radius].
 * `objects` are things to break: [type, x, z, turn]. `pay` scales what everything on the hole is worth.
 * `tough` is the mower grade needed to cut there, 1 to 4.
 */
export const HOLES = [
  {
    id: 1, name: 'First Light', par: 3, yards: 98, seed: 11, pay: 2.2, tough: 1, flower: 'daisy', landmark: 'gatehouse', mark: [13.5, -62],
    note: 'It was mown last in 1987. It shows.', sign: 'Please keep off the grass',
    spine: [[0, 3, 5], [0, -12, 5.6], [5, -34, 6.6], [3, -58, 6.4], [-3, -80, 8.6]],
    tall: 0.4, leaves: 800, leafPay: 0.16, trailer: [4.2, -14],
    finds: [[-3.4, -16], [8.6, -31], [-1, -50], [6.6, -64], [-8, -84]],
  },
  {
    id: 2, name: 'The Sands', par: 4, yards: 164, seed: 22, pay: 3.1, tough: 1, flower: 'poppy', landmark: 'boat', mark: [-13.5, -76],
    note: 'There are four bunkers out here. Mind your step until you find them.', sign: 'Beach closed. No lifeguard. No sea.',
    spine: [[0, 3, 5], [0, -20, 6.8], [-2, -52, 7.6], [6, -82, 8], [19, -104, 8], [30, -118, 9.4]],
    tall: 0.3, leaves: 650, leafPay: 0.2,
    brambles: [[-4, -24, 3.2], [3.5, -46, 3.4], [-6, -60, 3], [9, -88, 3.4], [17, -100, 3], [22, -108, 3.2]],
    bunkers: [[4.4, -30, 3], [-6.5, -70, 3.2], [13, -103, 3], [25, -122, 3.2]],
    trailer: [3, -56], finds: [[4.6, -31], [-6.4, -61], [10, -89], [24, -106], [35, -121]],
  },
  {
    id: 3, name: 'Mirror Pond', par: 3, yards: 131, seed: 33, pay: 4.2, tough: 2, flower: 'iris', landmark: 'boathouse', mark: [16.5, -40],
    note: 'The mirror is under there somewhere.', sign: 'No diving. No golfing. No comment.',
    spine: [[0, 3, 5], [0, -16, 7], [0, -46, 17.5], [4, -76, 7.6], [0, -98, 9]],
    tall: 0.38, leaves: 700, leafPay: 0.22, pond: [0, -46, 12.4],
    brambles: [[-4, -20, 2.8], [6, -72, 3.2], [-13, -58, 2.6]],
    objects: [['log', 3, -14, 0.5], ['log', -13, -36, 1.2], ['log', 14.5, -52, 1.9], ['log', 2, -80, 0.2], ['log', -3.6, -90, 2.4]],
    trailer: [4.6, -26], finds: [[-5, -20], [0, -46], [-15, -44], [8, -76], [6, -100]],
  },
  {
    id: 4, name: 'The Tip', par: 4, yards: 158, seed: 44, pay: 5.6, tough: 2, flower: 'buddleia', landmark: 'junktower', mark: [2, -66],
    note: 'The village has been using this one for storage.', sign: 'NO TIPPING (this means you, Derek)',
    spine: [[0, 3, 5], [3, -22, 7], [-8, -48, 8.4], [-14, -72, 8], [-10, -98, 7.6], [0, -120, 9]],
    tall: 0.35, leaves: 550, leafPay: 0.26,
    brambles: [[6, -26, 2.8], [-12, -56, 3], [-18, -80, 3]],
    bunkers: [[-2, -40, 2.8], [-7, -112, 2.8]],
    objects: [
      ['fridge', 2, -12, 0.3], ['tyres', -3, -20, 0], ['trolley', 6, -24, 1], ['sofa', -4, -34, 0.6], ['tv', -11, -40, 0.2],
      ['tyres', -8, -50, 0], ['bath', -13, -57, 1.4], ['trolley', -15, -63, 2.2], ['fridge', -10, -68, 0.8], ['gnome', -18, -70, 0],
      ['sofa', -18, -77, 2], ['tv', -11, -84, 0.5], ['tyres', -15, -92, 0], ['bath', -7, -96, 0.1], ['trolley', -6, -106, 1.2], ['gnome', 5, -118, 0],
    ],
    trailer: [-9, -46], finds: [[6.6, -28], [-1.6, -41], [-19, -73], [-15, -96], [5, -124]],
  },
  {
    id: 5, name: 'Molehill Moor', par: 5, yards: 187, seed: 55, pay: 7.8, tough: 2, flower: 'heather', landmark: 'stones', mark: [-8, -84],
    note: 'He was here first. He has made that clear.', sign: 'Please do not feed the gopher',
    spine: [[0, 3, 5], [-4, -26, 7], [4, -56, 9], [12, -80, 8], [10, -112, 8.4], [0, -134, 9]],
    tall: 0.3, leaves: 550, leafPay: 0.3,
    brambles: [[-7, -32, 2.6], [10, -62, 3], [16, -96, 3]],
    bunkers: [[-1, -52, 2.8], [15, -84, 2.8], [6, -128, 3]],
    moles: 34, trailer: [9, -66], finds: [[-8, -30], [10, -50], [18, -84], [5, -108], [-5, -138]],
  },
  {
    id: 6, name: 'Old Stone', par: 4, yards: 153, seed: 66, pay: 12, tough: 3, flower: 'foxglove', landmark: 'chapel', mark: [23, -78],
    note: 'Somewhere under the muck is a very nice path.', sign: 'Ruins. They were like that when we got here.',
    spine: [[0, 3, 5], [0, -24, 7.4], [8, -50, 9], [8, -80, 8.4], [-2, -104, 8], [-5, -118, 9]],
    tall: 0.32, leaves: 550, leafPay: 0.36,
    paths: [[[2.4, 4], [3, -22], [10, -46], [11, -80], [3, -98], [0, -111]], [[3, -22], [-3, -34], [2, -52], [11, -62]]], pathWidth: 1.5,
    plazas: [[11, -64, 4], [3, -22, 2.6]],
    brambles: [[-5, -26, 2.8], [4, -76, 3], [-6, -98, 3]],
    objects: [['log', 4, -40, 0.4], ['log', 6, -92, 1.4]],
    trailer: [5, -56], finds: [[-6, -20], [15, -50], [15, -82], [-8, -106], [-10, -122]],
  },
  {
    id: 7, name: 'The Beeches', par: 4, yards: 178, seed: 77, pay: 18, tough: 3, flower: 'bluebell', landmark: 'treehouse', mark: [14, -56],
    note: 'We counted the leaves. We stopped.', sign: 'Mind the leaf',
    spine: [[0, 3, 5], [-4, -24, 9.4], [-3, -56, 12.4], [6, -84, 12], [3, -118, 11.4], [-4, -143, 12]],
    tall: 0.36, leaves: 4200, leafPay: 0.26, moles: 8,
    brambles: [[-8, -30, 2.6], [2, -66, 3]],
    objects: [['log', -4, -40, 0.7], ['log', 7, -88, 2], ['log', -1, -104, 1.2]],
    trailer: [-1, -46], finds: [[-9, -28], [3, -50], [-9, -60], [12, -86], [-8, -146]],
  },
  {
    id: 8, name: 'The Mill', par: 4, yards: 168, seed: 88, pay: 32, tough: 4, flower: 'sunflower', landmark: 'windmill', mark: [18, -70],
    note: 'It has not turned since the war. Nobody will say which.', sign: 'Danger: wind (if any)',
    spine: [[0, 3, 5], [2, -20, 9], [-3, -48, 12], [-2, -76, 12], [3, -106, 11.4], [6, -132, 12]],
    tall: 0.8, leaves: 500, leafPay: 0.6,
    brambles: [[7, -24, 2.8], [-9, -54, 3], [3, -72, 3], [-6, -96, 3.2]],
    objects: [['log', -2, -34, 0.6], ['log', 0, -84, 2], ['log', 5, -126, 1], ['trolley', 6, -58, 0.4], ['gnome', 9, -128, 0]],
    trailer: [-1, -40], finds: [[8, -18], [-10, -44], [2, -56], [-9, -80], [8, -138]],
  },
  {
    id: 9, name: 'The Last Green', par: 5, yards: 207, seed: 99, pay: 52, tough: 4, flower: 'rose', landmark: 'arch', mark: [0, -134],
    note: 'The clubhouse is at the end. The kettle may still be on.', sign: 'Members only. We have one. He is asleep.',
    spine: [[0, 3, 5], [4, -26, 8], [-2, -58, 10], [-11, -86, 14], [-7, -122, 9], [0, -148, 11]],
    tall: 0.45, leaves: 1200, leafPay: 0.5, pond: [-13, -86, 8.4],
    paths: [[[2.4, 4], [8, -28], [3, -58], [0, -82], [-1, -118], [6, -146]]], pathWidth: 1.4,
    brambles: [[-1, -28, 3.4], [-7, -62, 3.6], [-20, -98, 3], [-11, -118, 3.4], [-6, -138, 3.4], [6, -154, 3]],
    bunkers: [[8, -36, 2.8], [6, -66, 2.8], [-12, -128, 2.8], [-7, -150, 3]],
    objects: [['log', 2, -44, 0.6], ['log', -4, -74, 1.8], ['log', -3, -130, 0.3], ['sofa', 9, -24, 0.4], ['trolley', -9, -54, 1], ['bath', -22, -80, 0.2], ['fridge', -4, -112, 0.4], ['gnome', 8, -154, 0], ['gnome', 4, -140, 1]],
    moles: 12, trailer: [-1, -66], finds: [[11, -28], [-11, -56], [-13, -86], [-13, -120], [-8, -154]],
  },
];
