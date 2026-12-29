/**
 * The inside of the clubhouse, in metres from the middle of its footprint, with the front towards +z. The rules use it to
 * keep you out of walls and furniture, and the drawing uses the same numbers, so what you see is what you bump into.
 * Rooms open one at a time as the building is mended (see club.js).
 */
export const PLAN = { x: 7.1, back: -5.4, mid: -1, front: 3.6, side: 2.4, /** thickness of a wall */ t: 0.2, /** ceiling */ h: 3.1, /** the floor stands this far above the grass */ floor: 0.28, /** the edge of the veranda */ porch: 5.5 };
const { x: X, back: B, mid: M, front: F, side: S } = PLAN;
/** Ways through: which wall, where along it, how wide, and the job that opens it. */
export const DOORS = {
  shop: { along: 'x', wall: F, at: 3.4, w: 1.5, job: 'proshop' }, front: { along: 'x', wall: F, at: 0, w: 1.7, job: 'door' },
  lockers: { along: 'x', wall: M, at: 3.4, w: 1.4, job: 'lockers' }, tea: { along: 'x', wall: M, at: -3.4, w: 1.4, job: 'veranda' }, hall: { along: 'x', wall: M, at: 0, w: 1.4, job: 'door' },
};
/** Walls: [along, where, from, to]. */
export const WALLS = [['x', F, -X, X], ['x', B, -X, X], ['x', M, -X, X], ['z', -X, B, F], ['z', X, B, F], ['z', -S, M, F], ['z', S, M, F]];
/** Rooms: the box of each, and the job that opens it. */
export const ROOMS = {
  shop: { name: 'Pro shop', job: 'proshop', x0: S, x1: X, z0: M, z1: F }, lockers: { name: 'Locker room', job: 'lockers', x0: -X, x1: X, z0: B, z1: M },
  tea: { name: 'Tea room', job: 'veranda', x0: -X, x1: -S, z0: M, z1: F }, hall: { name: 'Committee room', job: 'door', x0: -S, x1: S, z0: M, z1: F },
};
/** Things to walk round: [x, z, half width, half depth]. */
export const FURNITURE = {
  shop: [[5.55, 0.95, 0.32, 1.35], [6.75, 2.9, 0.3, 0.5]], lockers: [[4.2, -5.05, 2.7, 0.3], [4.2, -3.75, 1.2, 0.2], [-4.6, -5.1, 1.9, 0.25], [-1.1, -4.7, 0.42, 0.42]],
  tea: [[-6.72, 1.3, 0.34, 0.85], [-4.9, 2.2, 0.42, 0.42], [-5.1, 0.0, 0.42, 0.42], [-2.8, 2.4, 0.3, 0.75]], hall: [[0, 1.0, 0.55, 1.1]],
};
/** Where you stand to be served. */
export const TILL = [4.75, 0.95];

/** Everything solid, as [x, z, half width, half depth], for whatever has been built so far. */
export function solids(built) {
  const out = [], t = PLAN.t / 2;
  for (const [along, at, a, b] of WALLS) {
    const gaps = along === 'x' ? Object.values(DOORS).filter((d) => d.wall === at && built[d.job]).sort((p, q) => p.at - q.at) : []; let from = a - t;
    for (const g of [...gaps, null]) { const to = g ? g.at - g.w / 2 : b + t, m = (from + to) / 2, l = (to - from) / 2; if (l > 0) out.push(along === 'x' ? [m, at, l, t] : [at, m, t, l]); if (g) from = g.at + g.w / 2; }
  }
  for (const id in ROOMS) if (built[ROOMS[id].job]) out.push(...FURNITURE[id]);
  if (!built.veranda) out.push([-3.6, 4.6, 2.2, 0.8]); // The bit of the veranda that came down
  return out;
}
/** Overheard, through the window of the committee room, until somebody does the hinges. */
export const MINUTES = ['Is it still a fortnight?', 'Item one. Biscuits. Item two. Fewer biscuits.', 'All those in favour of trying the door?', 'Motion to push harder. Carried.', 'It has always been a push door.', 'Is that somebody MOWING?', 'Apologies for absence. There are none.', 'We are down to the plain ones.', 'Somebody is in the shop. Note that.', 'I move that we remain seated.', 'Who is minuting this? Who has been minuting this?', 'It is pronounced "Kevin".'];
/** The person behind the counter, who came in for directions. */
export const KEEPER = ['I only came in for directions.', 'Left hand only. It is always left hand only.', 'They keep paying me. I keep putting it in the drawer.', 'Do not lean on the till. It leans back.', 'Nine gloves, no customers with two hands.', 'Is it a real golf club? I did wonder.'];
/** The room a point is in, or null. */
export const roomAt = (x, z) => { for (const id in ROOMS) { const r = ROOMS[id]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return id; } return null; };
