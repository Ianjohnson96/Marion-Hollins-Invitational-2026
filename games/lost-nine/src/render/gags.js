import * as THREE from 'three';
import { ball, box, cyl, mesh, part, rod, torus } from './shared.js';
import { animateGoat, flag, goat, mower, object } from './models.js';
import { bird, golfer, gopher, poseGolfer } from './folk.js';

const PI = Math.PI, add = (g, ...o) => { g.add(...o); return g; }, at = (o, x, y, z, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; return o; };
const strawHat = () => mesh([part(cyl(0.27, 0.27, 0.02, 18), '#e8d2a4', { p: [0, 0, 0] }), part(cyl(0.12, 0.15, 0.13, 14), '#e8d2a4', { p: [0, 0.07, 0] }), part(cyl(0.152, 0.152, 0.035, 14), '#c8402f', { p: [0, 0.03, 0] })]);
function loo() {
  const out = [part(box(1.05, 2.1, 1.05, 0.05), '#3d9c8f', { p: [0, 1.25, 0] }), part(box(0.8, 1.75, 0.04, 0.02), '#e9efe6', { p: [0, 1.2, -0.54] }), part(box(1.15, 0.12, 1.15, 0.05), '#f2f5ec', { p: [0, 2.34, 0] }), part(box(0.5, 0.12, 0.03), '#c8402f', { p: [0, 1.78, -0.57] }), part(ball(0.035), '#3a3a3c', { p: [0.3, 1.2, -0.58] }), part(cyl(0.05, 0.05, 0.5, 8), '#f2f5ec', { p: [0.38, 2.55, 0.35] })];
  for (const x of [-0.45, 0.45]) for (const z of [-0.4, 0.4]) out.push(part(torus(0.1, 0.045, PI * 2, 12), '#2d2b2c', { p: [x, 0.13, z], r: [0, PI / 2, 0] })); return mesh(out);
}
function balloon() {
  const out = Array.from({ length: 12 }, (_, i) => { const g = new THREE.SphereGeometry(2.3, 4, 16, i * PI / 6, PI / 6, 0, PI * 0.86); return part(g, ['#c8402f', '#f3efd8', '#24513a'][i % 3], { p: [0, 6.2, 0], s: [1, 1.12, 1] }); });
  out.push(part(cyl(0.62, 0.52, 0.75, 14), '#b07d45', { p: [0, 0.45, 0] }), part(torus(0.62, 0.05), '#7d5430', { p: [0, 0.83, 0], r: [PI / 2, 0, 0] }), part(cyl(0.14, 0.1, 0.22, 10), '#8c9498', { p: [0, 2.6, 0] }));
  for (const [x, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) out.push(rod([x * 0.55, 0.82, z * 0.55], [x * 0.98, 4.1, z * 0.98], 0.018, '#5c4330', 5)); return mesh(out);
}

/** One small stage: whatever is wandering past just now. Each act is built the first time it is on. */
const ACTS = {
  ducks: (P) => { const row = [0, 1, 2, 3, 4, 5].map((i) => { const d = bird('duck'); d.scale.multiplyScalar(i ? 0.8 : 1.45); return at(d, 0, 0, i ? 0.35 + i * 0.75 : 0); }), g = gopher(); g.scale.setScalar(1.15); g.userData.stars.visible = false; const beak = mesh([part(box(0.13, 0.04, 0.2, 0.02), '#e8b22c', { p: [0, 0.37, -0.24] }), rod([0, 0.42, -0.16], [0, 0.42, 0.16], 0.008, '#3a3330', 4)]); for (const h of g.userData.hats) h.visible = false; g.add(beak); at(g, 0, 0, 4.95); add(P, ...row, g);
    return (q, t) => { row.forEach((d, i) => { d.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.05; d.rotation.z = Math.sin(t * 9 + i) * 0.13; }); g.position.y = Math.abs(Math.sin(t * 5)) * 0.1; g.rotation.z = Math.sin(t * 5) * 0.16; }; },
  hat: (P) => { const h = strawHat(), g = golfer(8); add(P, h, at(g, 0, 0, 2.6)); return (q, t) => { h.position.set(Math.sin(t * 2.1) * 0.7, 0.5 + Math.abs(Math.sin(t * 3.2)) * 1.1, -0.4 + Math.sin(t * 1.3) * 0.6); h.rotation.set(t * 5, t * 3, 0); g.position.y = 0; poseGolfer(g, { pace: 3, swing: 0, state: 'cheer' }, t); g.userData.arms.rotation.x = -1.5 + Math.sin(t * 8) * 0.3; g.position.y = Math.abs(Math.sin(t * 7)) * 0.05; }; },
  loo: (P) => { const o = loo(); add(P, o); return (q, t) => { o.rotation.z = Math.sin(t * 7) * 0.09; o.rotation.x = Math.sin(t * 5) * 0.05; o.position.y = Math.abs(Math.sin(t * 13)) * 0.05; }; },
  goat: (P) => { const o = mower('ride'), k = goat({ coat: '#efe9da', patch: '#7a5a3c', scarf: '#c8402f' }); add(P, o, at(k, 0, 0.33, 0.32)); return (q, t) => { animateGoat(k, 0, t, true, false); o.position.y = Math.random() * 0.012; k.position.y = 0.33 + Math.abs(Math.sin(t * 12)) * 0.03; k.userData.neck.children[0].rotation.x = Math.sin(t * 3) * 0.2; }; },
  thief: (P) => { const g = gopher(), f = flag('?'), c = golfer(13); g.scale.setScalar(1.5); g.userData.wear(2); g.userData.stars.visible = false; f.scale.setScalar(0.62); f.userData.mat.userData.limp.value = 0; f.rotation.x = 0.5; at(f, 0.2, 0.45, 0.05); add(P, g, f, at(c, 0.4, 0, 3.2)); return (q, t) => { g.position.y = Math.abs(Math.sin(t * 12)) * 0.16; g.rotation.x = -0.15; f.position.y = 0.45 + g.position.y; f.userData.mat.userData.t.value = t; c.position.y = 0; poseGolfer(c, { pace: 3, swing: 0, state: 'cheer' }, t); }; },
  bath: (P) => { const b = object('bath'), w = mesh([-0.55, 0.55].flatMap((x) => [-0.3, 0.3].map((z) => part(torus(0.12, 0.045, PI * 2, 12), '#2d2b2c', { p: [z, 0.12, x], r: [0, PI / 2, 0] })))), a = golfer(4), c = golfer(17), oar = mesh([rod([0, 0, 0], [0.9, -0.5, 0.1], 0.025, '#b58a56'), part(box(0.3, 0.02, 0.16), '#c8402f', { p: [1, -0.55, 0.1] })]); b.rotation.y = PI / 2; b.position.y = 0.12; at(oar, 0.3, 1.2, 0.35); add(P, b, w, at(a, 0, -0.35, -0.35), at(c, 0, -0.35, 0.45), oar);
    return (q, t) => { P.children[0].rotation.x = Math.sin(t * 6) * 0.03; for (const [g, i] of [[a, 0], [c, 1]]) { g.position.y = -0.35 + Math.abs(Math.sin(t * 9 + i)) * 0.03; g.userData.legs.forEach((l) => { l.visible = false; }); g.userData.arms.rotation.x = i ? Math.sin(t * 4) * 0.6 : -2.2 + Math.sin(t * 8) * 0.3; } oar.rotation.y = Math.sin(t * 4) * 0.7; oar.rotation.z = Math.cos(t * 4) * 0.3; }; },
  balloon: (P) => { const b = balloon(), a = golfer(2), c = golfer(9), horn = mesh([part(new THREE.CylinderGeometry(0.05, 0.2, 0.42, 14, 1, true), '#f0bd3a', { r: [PI / 2, 0, 0] })]); add(P, b, at(a, -0.22, 0.05, 0), at(c, 0.24, 0.05, 0.1), at(horn, -0.22, 1.62, -0.4)); horn.rotation.x = -0.6; return (q, t) => { P.rotation.z = Math.sin(t * 0.9) * 0.05; for (const g of [a, c]) { g.scale.setScalar(0.95); g.position.y = 0.05; g.userData.legs.forEach((l) => { l.visible = false; }); } a.userData.arms.rotation.x = -1.1; c.userData.arms.rotation.x = -2.3 + Math.sin(t * 6) * 0.35; }; },
  spin: (P) => { const g = golfer(12); add(P, g); return (q, t, dt, fx, y) => { const u = q.u, k = Math.max(0, Math.min(1, (u - 0.34) / 0.42)); g.position.y = 0; poseGolfer(g, { swing: u > 0.28 && u < 0.36 ? 1 - (u - 0.28) / 0.08 : 0, pace: 0 }, t); g.rotation.y = k * k * 95 * (u < 0.76 ? 1 : 1); g.position.y = -k * 1.42; if (k > 0) { g.userData.arms.rotation.x = -1.5; g.userData.arms.rotation.z = 0.4; } if (k > 0.05 && k < 1 && Math.random() < 0.6) fx.burst(q.x, y + 0.1, q.z, 4, ['#6b4a2c', '#7ea33c', '#4b341f'], 3.4, 0.08); }; },
  gnome: (P) => { const g = object('gnome'), h = strawHat(); g.scale.setScalar(1.1); h.scale.setScalar(0.55); h.position.set(0, 0.92, 0); add(P, g, h); return (q) => { h.visible = q.moves > 2; h.rotation.z = 0.2; }; },
};

export function createGagView(view, scene) {
  const built = new Map(); let on = /** @type {any} */ (null), fade = 1;
  return {
    frame(dt, game, t) {
      const q = game.gags.now, y = view.world.y; if (on && (!q || on.kind !== q.kind)) { on.root.visible = false; on = null; } if (!q) return;
      if (!on) { on = built.get(q.kind); if (!on) { const root = new THREE.Group(), body = new THREE.Group(); root.add(body); on = { kind: q.kind, root, body, act: ACTS[q.kind](body) }; built.set(q.kind, on); scene.add(root); } on.root.visible = true; fade = 0; }
      // They come over the rise and go down the other side of it, so nobody pops in or out.
      fade = q.v && !q.up ? Math.min(1, q.t * 3, (q.life - q.t) * 3) : 1; const g = q.up ? Math.max(y(q.x, q.z), 0) + q.up + Math.sin(t * 0.8) * 0.25 : view.world.deck(q.x, q.z) ?? y(q.x, q.z);
      on.root.position.set(q.x, g, q.z); on.root.scale.setScalar(Math.max(0.01, fade)); on.root.rotation.y = q.yaw; on.act(q, t, dt, view.fx, g);
      if (q.v > 3 && !q.up && Math.random() < dt * 14) view.particles.add(q.x + Math.sin(q.yaw) * 0.6, g + 0.1, q.z + Math.cos(q.yaw) * 0.6, 0, 0.5, 0, { color: '#d9cba6', size: 0.25, kind: 1, life: 0.7, gravity: -0.2, grow: 0.6, alpha: 0.35 });
    },
  };
}
