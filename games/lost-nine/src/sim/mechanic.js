import { CAUGHT, HELLO, MUTTER, SOFT, SOLD, SPECIAL } from '../data/grubb.js';
import { YARD, frontOf } from '../data/course.js';
import { turn } from './rng.js';

const R = () => Math.random();
/** Lines come round in a shuffled order, so nothing is said twice running. */
function deck(list) { let left = []; return () => { if (!left.length) left = list.map((_, i) => i).sort(() => R() - 0.5); return list[left.pop()]; }; }

/**
 * Grubb, who runs the yard. He walks over to whatever you are looking at, remarks on what you buy, and otherwise potters.
 * He only ever talks. Nothing waits for him.
 */
export function createMechanic(game) {
  const at = (limb, side = 1.9) => { const b = game.course.stations[limb], [x, z] = frontOf(b, 1.1), a = b.face * Math.PI / 2; return [x + Math.cos(a) * side, z - Math.sin(a) * side]; };
  const hello = deck(HELLO), mutter = deck(MUTTER), soft = deck(SOFT), sold = Object.fromEntries(Object.entries(SOLD).map(([k, v]) => [k, deck(v)])), spots = Object.keys(game.course.stations), [x0, z0] = at('mowing');
  let away = 99, quiet = 6, think = 0, hint = 0;
  const g = {
    x: x0, z: z0, yaw: -1.4, pace: 0, /** what he is saying, and for how long */ say: '', sayFor: 0, /** hands busy */ busy: false, /** a small jump, when a purchase surprises him */ jolt: 0, goal: [x0, z0], face: null,
    speak(text, secs = 0) { g.say = text; g.sayFor = secs || 2.4 + text.length * 0.055; quiet = 14 + R() * 12; },
    /** You bought something. `node` is null for a special. */
    sold(node, limb) {
      const first = node && !game.seen[`grubb${node.id}`] && SPECIAL[node.id]; if (node) game.seen[`grubb${node.id}`] = 1;
      g.speak(first || sold[limb]?.() || 'There.'); g.jolt = 1; g.goal = at(limb);
    },
    step(dt) {
      const p = game.player, d = Math.hypot(p.x - g.x, p.z - g.z), home = Math.hypot(Math.max(0, Math.abs(p.x - YARD.x) - YARD.hw), Math.max(0, Math.abs(p.z - YARD.z) - YARD.hd)), here = game.station();
      g.sayFor -= dt; quiet -= dt; think -= dt; g.jolt = Math.max(0, g.jolt - dt * 2.2);
      if (home < 1) { if (away > 25 && game.time > 3) { if (game.done > 1 && R() < 0.25) { const c = CAUGHT[hint++ % CAUGHT.length]; game.events.push({ type: 'news', title: 'Grubb', text: c }); } g.speak(hello()); } away = 0; } else away += dt;
      if (here) { g.goal = at(here); g.face = [p.x, p.z]; think = 3; }
      else if (think < 0) { think = 9 + R() * 12; g.goal = at(spots[Math.floor(R() * spots.length)], R() < 0.5 ? 1.9 : -1.2); g.face = null; }
      if (home < 3 && quiet < 0 && g.sayFor < 0 && d < 12) g.speak(game.done > 2 && R() < 0.3 + game.done * 0.03 ? soft() : mutter());
      const [ax, az] = game.world.around(g.x, g.z, g.goal[0], g.goal[1], 0.4), dx = ax - g.x, dz = az - g.z, l = Math.hypot(dx, dz), going = Math.hypot(g.goal[0] - g.x, g.goal[1] - g.z) > 0.35;
      g.pace = going ? 1.5 : 0; g.busy = !going && !here;
      if (going) { g.yaw = turn(g.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-7 * dt)); const s = Math.min(l, 1.5 * dt); g.x += dx / (l || 1) * s; g.z += dz / (l || 1) * s; }
      else if (g.face) g.yaw = turn(g.yaw, Math.atan2(-(g.face[0] - g.x), -(g.face[1] - g.z)), 1 - Math.exp(-6 * dt));
      else { const b = game.course.stations[spots.reduce((m, k) => (Math.hypot(game.course.stations[k].x - g.x, game.course.stations[k].z - g.z) < Math.hypot(game.course.stations[m].x - g.x, game.course.stations[m].z - g.z) ? k : m))]; g.yaw = turn(g.yaw, Math.atan2(-(b.x - g.x), -(b.z - g.z)), 1 - Math.exp(-6 * dt)); }
      // He steps out of your way rather than stand in it.
      if (d < 0.9 && d > 1e-3) { g.x += (g.x - p.x) / d * (0.9 - d); g.z += (g.z - p.z) / d * (0.9 - d); game.world.walls(g, 0.3); }
    },
  };
  return g;
}
