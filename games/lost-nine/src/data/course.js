import { HOLES } from './holes.js';
import { edgeDistance } from '../sim/hole.js';

/**
 * A course is a set of holes and where each one sits. More courses go in COURSES.
 *
 * Holes are placed by their tee and the bearing they play along (degrees, 0 is north, which is -z), and can be flipped.
 * The lawn in the middle is the hub: the oak and the club's buildings stand on it.
 */
const PLACES = {
  // Out and back to the north, east and south; three round the west side.
  1: { tee: [-13, -34], to: [-20, -112] }, 2: { tee: [12, -158], to: [22, -39], flip: true },
  3: { tee: [36, -15], to: [133, -27] }, 4: { tee: [158, 20], to: [40, 17] },
  5: { tee: [22.5, 36], to: [36, 170] }, 6: { tee: [-6, 160], to: [-13, 42] },
  7: { tee: [-37, 22], to: [-174, 58] }, 8: { tee: [-196, 34], to: [-176, -98] }, 9: { tee: [-164, -118], to: [-43, -21] },
};
export const HUB = { x: 0, z: 0, r: 28 };
export const OAK = [5, 3];
/** Buildings on the lawn, between the ways out to the holes: centre, half width, half depth, and which way the front faces (quarter turns from south). */
export const BUILDINGS = {
  club: { x: 1.5, z: -18.5, hw: 6.2, hd: 3.4, face: 0 }, barn: { x: 20.6, z: 0, hw: 3.4, hd: 4.8, face: 3 },
  workshop: { x: -21, z: 1, hw: 2.9, hd: 3.7, face: 1 }, shop: { x: 2.3, z: 21, hw: 3.4, hd: 2.4, face: 2 }, fountain: { x: -7, z: 3, hw: 1.7, hd: 1.7, face: 0, round: true },
};
/** Where you stand to work on a building: a step out from its front. */
export const frontOf = (b, d = 1.6) => { const a = b.face * Math.PI / 2, out = (b.face % 2 ? b.hw : b.hd) + d; return [b.x + Math.sin(a) * out, b.z + Math.cos(a) * out]; };

const f = Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, frontOf(b, 1)]));
/** The lawn itself is a tenth job, with no tee and no green. */
export const GROUNDS = {
  id: 10, grounds: true, name: 'The Clubhouse', par: 0, yards: 0, seed: 101, pay: 2.2, tough: 1, flower: 'daisy', landmark: 'club', tee: [0, 0], turn: 0,
  note: 'Closed for a fortnight. That was 1987.', sign: '', spine: [[0, 0, 28], [0.5, 0, 28]], mark: [0, 400],
  tall: 0.34, leaves: 520, leafPay: 0.16, trailer: [11, 9], footprints: Object.values(BUILDINGS).map((b) => [b.x, b.z, b.hw, b.hd, !!b.round]).concat([[OAK[0], OAK[1], 1.1, 1.1, true]]),
  paths: [[f.club, [0, -7], [-3, -1], f.fountain], [[0, -7], [9, -3], f.barn], [f.workshop, [-13, 2.4], [-9, 3]], [f.fountain, [-3, 11], f.shop]], pathWidth: 1.25, plazas: [[-7, 3, 3.6], [f.club[0], f.club[1] + 0.6, 2.6], [f.barn[0] - 0.8, f.barn[1], 2.4]],
  brambles: [[-15, -15, 3.4], [-17, 13, 3.2], [22, 9.5, 2.8], [14, -15, 3]],
  objects: [['fridge', 11.5, -14, 0.4], ['tyres', 14, -4, 0], ['bath', -15, -3, 1], ['trolley', 10, 13, 0.7], ['gnome', -4.6, -11.6, 0], ['sofa', 8.5, -9, 2.6], ['tv', -14, 7.5, 1], ['log', 12, 20, 0.4], ['log', -20, -9, 1.4]],
  finds: [[-13, 20], [20, 13], [-23, -7], [11, -22], [14.5, 3.5]],
};
/** Ways through the woods: from, to, with a bend in the middle. */
const TRAILS = [
  ['hub', 'tee1'], ['green1', 'tee2', 5], ['green2', 'hub'], ['hub', 'tee3'], ['green3', 'tee4', 6], ['green4', 'hub'], ['hub', 'tee5'], ['green5', 'tee6', 5], ['green6', 'hub'],
  ['hub', 'tee7'], ['green7', 'tee8', 4], ['green8', 'tee9', 4], ['green9', 'hub'],
];

/** Move one sheet into the world. Everything after this works in world metres. */
export function place(def, { tee, to, flip = false }) {
  const g = def.spine[def.spine.length - 1], f = flip ? -1 : 1;
  // Turn the sheet so that its green points at `to`; the length is the hole's own.
  const a = Math.atan2(to[0] - tee[0], -(to[1] - tee[1])) - Math.atan2(g[0] * f, -g[1]), c = Math.cos(a), s = Math.sin(a);
  const at = ([x, z, ...rest]) => { const X = x * f; return [tee[0] + X * c - z * s, tee[1] + X * s + z * c, ...rest]; };
  const all = (l) => l?.map(at);
  return {
    ...def, turn: -a, tee, spine: all(def.spine), brambles: all(def.brambles), bunkers: all(def.bunkers), plazas: all(def.plazas), finds: all(def.finds),
    pond: def.pond && at(def.pond), paths: def.paths?.map(all), trailer: at(def.trailer), mark: at(def.mark),
    objects: def.objects?.map(([t, x, z, r]) => { const [X, Z] = at([x, z]); return [t, X, Z, r - a]; }),
  };
}

/** The edges wobble with where a hole is put, so nudge anything left outside back towards the middle. */
function tidy(def) {
  const pull = (q, i, j, room) => {
    for (let k = 0; k < 40 && edgeDistance(def, q[i], q[j]) < room; k++) {
      let best = def.spine[0], bd = 1e9; for (const s of def.spine) { const d = Math.hypot(s[0] - q[i], s[1] - q[j]); if (d < bd) { bd = d; best = s; } }
      q[i] += (best[0] - q[i]) * 0.06; q[j] += (best[1] - q[j]) * 0.06;
    }
  };
  for (const q of def.finds) pull(q, 0, 1, 0.9); for (const q of def.objects ?? []) pull(q, 1, 2, 1.2); pull(def.trailer, 0, 1, 1.5);
  return def;
}
const holes = HOLES.map((h) => tidy(place(h, PLACES[h.id])));
tidy(GROUNDS);
const end = (name) => {
  if (name === 'hub') return null;
  const h = holes[+name.slice(-1) - 1];
  return name.startsWith('tee') ? h.spine[0].slice(0, 2) : h.spine[h.spine.length - 1].slice(0, 2);
};
/** Trails as point lists. Those from the lawn start at its middle, so they always join up. */
const trails = TRAILS.map(([a, b, bend = 0]) => {
  let p = end(a), q = end(b);
  const lawn = ([x, z]) => { const l = Math.hypot(x, z); return [x / l * 20, z / l * 20]; }; if (!p) p = lawn(q); if (!q) q = lawn(p);
  const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, o = Math.sin(t * Math.PI) * bend + Math.sin(t * 9) * Math.min(1.2, l * 0.02) * Math.sin(t * Math.PI); pts.push([p[0] + dx * t - dz / l * o, p[1] + dz * t + dx / l * o]); }
  return pts;
});

export const COURSES = [{ id: 'fernhollow', name: 'Fernhollow', holes, areas: [...holes, GROUNDS], trails, trailWidth: 1.9, hub: HUB, oak: OAK, buildings: BUILDINGS, start: [3, 11.5], seed: 5 }];
