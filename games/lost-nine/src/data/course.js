import { TILL } from './clubhouse.js';
import { HOLES } from './holes.js';
import { WORDS } from './letters.js';
import { LINKS, LINKS_BROKEN, LINKS_JOBS, LINKS_LAWN, LINKS_PLACES, LINKS_WOODS } from './links.js';
import { LINKS_WORDS } from './linkswords.js';
import { edgeDistance, segDist } from '../sim/hole.js';
import { layPaths } from '../sim/paths.js';
import { plantBushes, spotsFor } from '../sim/spots.js';
import { BROKEN } from './mends.js';

/**
 * A course is a set of holes and where each one sits. More courses go in COURSES.
 *
 * It is one open park with the clubhouse lawn in the middle. Nine holes lie side by side to the north, and nine more to
 * the south, turned half round. Every green stops beside the next tee, and nothing but rough lies between neighbours.
 *
 * Each hole is given its tee and the middle of its green; the sheet is stretched to fit between them.
 * `side` is where the cart path runs, 1 for the right as you play and -1 for the left; the landmark stands on the other side.
 */
const NINE = [
  { tee: [11, -42], to: [11, -124], side: 1 }, { tee: [33, -128], to: [33, -46], side: -1 }, { tee: [78, -36], to: [77, -128], side: 1 },
  { tee: [78, -158], to: [-70, -158], side: 1 },
  { tee: [-76, -132], to: [-76, -46], side: 1 }, { tee: [-68, -20], to: [-162, -19], side: 1 }, { tee: [-166, 10], to: [-64, 9], side: -1 },
  { tee: [-46, -8], to: [-47, -124], side: -1 }, { tee: [-17, -124], to: [-17, -47], side: 1 },
];
const half = ([x, z]) => [-x, -z];
/** Nudges for the second nine, whose holes are a little wider in other places. */
const BACK = { 1: [-4, 0], 2: [-6, 7] };
const PLACES = [...NINE, ...NINE.map((p, i) => { const [x, z] = BACK[i] ?? [0, 0], t = half(p.tee), g = half(p.to); return { ...p, tee: [t[0] + x, t[1] + z], to: [g[0] + x, g[1]] }; })];

export const HUB = { x: 0, z: 0, r: 28 };
/** The lawn is the last area, after the holes. */
export const LAWN = HOLES.length + 1;
/** Buildings on the lawn, between the ways out to the holes: centre, half width, half depth, and which way the front faces (quarter turns from south). The buggy stand is just off it, where the cart paths begin. */
export const BUILDINGS = {
  club: { x: 2.5, z: -20.6, hw: 7.2, hd: 5.5, face: 0 }, barn: { x: 20.6, z: 0, hw: 3.4, hd: 4.8, face: 3 },
  workshop: { x: -8.4, z: -12.4, hw: 3.7, hd: 2.9, face: 0 }, shop: { x: 2.3, z: 21, hw: 3.4, hd: 2.4, face: 2 }, fountain: { x: 5, z: 3, hw: 1.7, hd: 1.7, face: 0, round: true },
  stand: { x: 31.5, z: 0, hw: 1.5, hd: 2.6, face: 1 },
};
/** Where you stand to work on a building: a step out from its front. */
export const frontOf = (b, d = 1.6) => { const a = b.face * Math.PI / 2, out = (b.face % 2 ? b.hw : b.hd) + d; return [b.x + Math.sin(a) * out, b.z + Math.cos(a) * out]; };

/**
 * The maintenance yard, on the west of the lawn: where every upgrade is bought. One station for each kind, round an open
 * court, all facing in. Each is a box like the buildings. They start as wrecks and do themselves up as you spend.
 */
export const YARD = { x: -12, z: 0.8, hw: 7.3, hd: 9.7 };
export const STATIONS = {
  mowing: { x: -21.3, z: 1, hw: 1.9, hd: 3.9, face: 1 }, leaves: { x: -21.2, z: -6.7, hw: 1.7, hd: 2.4, face: 1 }, clearing: { x: -21.2, z: 9, hw: 1, hd: 2.9, face: 1 },
  staff: { x: -15.6, z: -11.4, hw: 2.6, hd: 1.5, face: 0 }, hauling: { x: -14.8, z: 13, hw: 2.8, hd: 1.7, face: 2 }, carts: { x: -7.9, z: 13.2, hw: 2.7, hd: 2.1, face: 2 }, club: { x: -2.6, z: 7, hw: 1.5, hd: 2.2, face: 3 },
};
/** Where you stand to talk to the pro shop, at the end of the clubhouse porch. */
export const COUNTER = [BUILDINGS.club.x + TILL[0], BUILDINGS.club.z + TILL[1]];
/** The jobs board, just inside the gate, facing the yard. */
export const BOARD = { x: -5.4, z: -4.1 };
/**
 * Where each mower lives when you are not using it, oldest first: x, z, which way it points, how much room it takes up, and how
 * far ahead of its back wheels the middle of it is. The small ones go under the roof. The big ones have a park of their own behind the sheds.
 */
export const BAYS = [[-20.2, -1.6, -1.5], [-20.2, 0.3, -1.6], [-20.3, 2.7, -1.5], [-5.6, 22.4, Math.PI, 1.5, 0.9], [-5.6, 20.2, 0, 1.9, 1.7], [-14.2, 23.6, 0, 3.4, 3]];
/** The ground one of the big ones covers: x, z, radius. */
export const spotOf = ([x, z, yaw, r, on]) => [x - Math.sin(yaw) * on, z - Math.cos(yaw) * on, r];

const f = Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, frontOf(b, 1)]));
/** The lawn itself is one more job, with no tee and no green. */
export const GROUNDS = {
  id: LAWN, grounds: true, name: 'The Clubhouse', par: 0, yards: 0, seed: 101, pay: 2.2, tough: 1, flower: 'daisy', landmark: 'club', tee: [0, 0], turn: 0,
  note: 'Closed for a fortnight. That was 1987.', sign: '', spine: [[0, 0, 28], [0.5, 0, 28]], mark: [0, 400],
  tall: 0.34, leaves: 520, leafPay: 0.16, trailer: [11, 9], footprints: Object.values(BUILDINGS).map((b) => [b.x, b.z, b.hw, b.hd, !!b.round]).concat(Object.values(STATIONS).map((b) => [b.x, b.z, b.hw, b.hd, false])), yard: YARD, /** bare ground where the big machines stand */ stands: BAYS.filter((b) => b[3]).map(spotOf),
  paths: [[f.club, [0, -7], [3.6, -2], f.fountain], [[0, -7], [9, -3], f.barn], [[0, -7], [-4.8, -4.6]], [f.fountain, [3.4, 11], f.shop]], pathWidth: 1.25, plazas: [[5, 3, 3.6], [f.club[0], f.club[1] + 0.6, 2.6], [f.barn[0] - 0.8, f.barn[1], 2.4]],
  brambles: [[-18.5, -16.5, 3.4], [-20.5, 15.8, 2.9], [22, 9.5, 2.8], [14, -15, 3]],
  objects: [['fridge', 11.5, -14, 0.4], ['tyres', 14, -4, 0], ['bath', -22.6, 13.4, 1], ['trolley', 10, 13, 0.7], ['gnome', -2.6, -10.4, 0], ['sofa', 8.5, -9, 2.6], ['tv', -7.6, 7.4, 1], ['log', 12, 20, 0.4], ['log', -23.4, -12, 1.4]],
  finds: [[-24.8, 6.5], [20, 13], [-12.5, -17.5], [11, -22], [14.5, 3.5]],
};

/** Room each landmark takes up, as a radius. Nothing grows under it. The rose arch stands over the way in instead. */
export const FOOT = { gatehouse: 2.7, boat: 2.9, boathouse: 2.7, junktower: 2.5, stones: 4.6, chapel: 4, treehouse: 1.9, windmill: 3, arch: 0, cider: 2.6, greenhouse: 2.8, flamingo: 1.6, bus: 3.4, volcano: 3.8, dinosaur: 2.8, saucer: 3.2, bandstand: 3.3, bigball: 2.4,
  lighthouse: 2.6, castle: 3.2, wreck: 3.8, helter: 2.6, crane: 2.4, pier: 2.4, octopus: 3, whale: 3.6, icecream: 2.6, huts: 3.8, lobster: 3, fort: 3.4, kite: 1.8, bigchair: 3, submarine: 4, mermaid: 2.6, wheel: 3.2, bell: 2.2 };
/** How far down the hole each stands, 0 at the tee to 1 at the green, where the middle will not do. */
const ALONG = { gatehouse: 0.34, boathouse: 0.26, flamingo: 0.72, arch: 0.88, bigball: 0.8, junktower: 0.62, chapel: 0.56, cider: 0.42, crane: 0.72, octopus: 0.76, bigchair: 0.72, mermaid: 0.24, bell: 0.76 };

/** Move one sheet into the world. Everything after this works in world metres. */
export function place(def, { tee, to, side = 1 }) {
  const g = def.spine[def.spine.length - 1], far = Math.hypot(to[0] - tee[0], to[1] - tee[1]), k = Math.sqrt(far * far - g[0] * g[0]) / -g[1];
  const a = Math.atan2(to[0] - tee[0], -(to[1] - tee[1])) - Math.atan2(g[0], -g[1] * k), c = Math.cos(a), s = Math.sin(a);
  const at = ([x, z, ...rest]) => { const Z = z < 0 ? z * k : z; return [tee[0] + x * c - Z * s, tee[1] + x * s + Z * c, ...rest]; };
  const all = (l) => l?.map(at);
  // The landmark hugs the edge on the far side from the cart path.
  const foot = FOOT[def.landmark], t = ALONG[def.landmark] ?? 0.5, sp = def.spine; let j = 1; while (j < sp.length - 1 && sp[j][1] > g[1] * t) j++;
  const u = (g[1] * t - sp[j - 1][1]) / (sp[j][1] - sp[j - 1][1]), mid = [0, 1, 2].map((q) => sp[j - 1][q] + (sp[j][q] - sp[j - 1][q]) * u), mark = at([mid[0] - (foot ? side * (mid[2] - foot + 0.4) : 0), mid[1]]);
  return {
    ...def, turn: -a, tee, side, mark, foot, spine: all(def.spine), brambles: all(def.brambles), bunkers: all(def.bunkers), drifts: all(def.drifts), plazas: all(def.plazas), finds: all(def.finds),
    footprints: foot ? [[mark[0], mark[1], foot, foot, true]] : [], pond: def.pond && at(def.pond), paths: def.paths?.map(all), trailer: at(def.trailer),
    objects: def.objects?.map(([type, x, z, r]) => { const [X, Z] = at([x, z]); return [type, X, Z, r - a]; }),
  };
}

/** The edges wobble with where a hole is put, so nudge anything left outside back towards the middle, and off the landmark. */
function tidy(def) {
  const pull = (q, i, j, room) => {
    for (let k = 0; k < 60; k++) {
      const m = def.foot ? Math.hypot(q[i] - def.mark[0], q[j] - def.mark[1]) - def.foot - room : 1; if (m > 0 && edgeDistance(def, q[i], q[j]) >= room) break;
      let best = null, bd = 1e9; for (let n = 1; n < def.spine.length; n++) { const [ax, az] = def.spine[n - 1], [bx, bz] = def.spine[n], [d, t] = segDist(q[i], q[j], ax, az, bx, bz); if (d < bd) { bd = d; best = [ax + (bx - ax) * t, az + (bz - az) * t]; } }
      if (bd < 0.4) { q[i] += Math.sin(def.turn) * 0.5; q[j] += Math.cos(def.turn) * 0.5; continue; } // In the middle already: step back towards the tee
      q[i] += (best[0] - q[i]) * 0.08; q[j] += (best[1] - q[j]) * 0.08;
    }
  };
  for (const q of def.finds) pull(q, 0, 1, 0.9); for (const q of def.objects ?? []) pull(q, 1, 2, 1.2); pull(def.trailer, 0, 1, 1.5);
  return def;
}
/** Put a course together: every hole in its place, tidied, with what is broken on it and what has grown there. */
function build({ sheets, places, broken, lawn, jobs = null, ...rest }) {
  const holes = sheets.map((h) => tidy(place(h, places[h.id - 1]))).map((d) => { const q = { ...d, jobNames: jobs, ...spotsFor(d, broken[d.id] ?? {}) }; return { ...q, objects: [...(q.objects ?? []), ...plantBushes(q)] }; });
  const course = { ...rest, holes, areas: [...holes, lawn], lawn: LAWN, hub: HUB, yard: YARD, stations: STATIONS, bays: BAYS, buildings: BUILDINGS, counter: COUNTER, start: [3, 11.5], /** legs of the cart paths, one a hole */ legs: /** @type {any[]} */ ([]), loops: [[1, 9], [10, 18]] };
  layPaths(course); return course;
}
tidy(GROUNDS); GROUNDS.objects.push(...plantBushes(GROUNDS));

/** Every course, in the order you meet them. The second is only laid out when somebody goes there. */
export const COURSES = [build({ id: 'fernhollow', name: 'Fernhollow', seed: 5, words: WORDS, sheets: HOLES, places: PLACES, broken: BROKEN, lawn: GROUNDS })];
let links = /** @type {any} */ (null);
Object.defineProperty(COURSES, 1, { enumerable: true, get: () => (links ??= build({ id: 'saltmarram', name: 'Saltmarram Links', seed: 17, /** sand and sea outside the holes, not woods */ shore: true, woods: LINKS_WOODS, words: LINKS_WORDS, sheets: LINKS, places: LINKS_PLACES, broken: LINKS_BROKEN, jobs: LINKS_JOBS, lawn: { ...GROUNDS, ...LINKS_LAWN, jobNames: LINKS_JOBS } })) });
