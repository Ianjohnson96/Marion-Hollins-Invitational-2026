import * as THREE from 'three';
import { ball, box, cyl, mesh, part, rod, torus } from './shared.js';
import { bench } from './models.js';
import { makeRng } from '../sim/rng.js';
import { readyForFlag } from '../sim/mends.js';
import { greenOf } from '../sim/hole.js';

const PI = Math.PI, OLD = ['#8a7a66', '#7a6b58', '#94846d'], NEW = ['#c99a62', '#d6a86f', '#bd8d56'], rand = (a = 1) => (Math.random() - 0.5) * 2 * a;

/** Posts and two rails, leaning and gappy until somebody sees to it. */
function fence(done) {
  const r = makeRng(done ? 5 : 9), out = [], C = done ? NEW : OLD;
  for (let i = 0; i < 4; i++) { const x = -2.1 + i * 1.4, lean = done ? 0 : (r() - 0.5) * 0.6; out.push(part(box(0.12, 1.1, 0.12, 0.015), C[i % 3], { p: [x + lean * 0.4, done ? 0.52 : 0.42, 0], r: [done ? 0 : (r() - 0.5) * 0.5, 0, -lean] })); if (done) out.push(part(new THREE.ConeGeometry(0.1, 0.1, 4), '#f3efe2', { p: [x, 1.12, 0], r: [0, PI / 4, 0] })); }
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const x = -1.4 + i * 1.4, y = 0.45 + k * 0.42; if (done) out.push(part(box(1.44, 0.11, 0.05, 0.01), C[(i + k) % 3], { p: [x, y, 0.08] })); else if ((i + k) % 2) out.push(part(box(1.35, 0.1, 0.045, 0.01), C[k], { p: [x, y * 0.55, 0.1], r: [0, 0, (r() - 0.5) * 0.9] })); else if (k) out.push(part(box(1.3, 0.1, 0.045, 0.01), C[2], { p: [x + 0.2, 0.05, 0.55], r: [PI / 2, 0, r() * 1.2] })); }
  return mesh(out);
}
function oldBench() { return mesh([part(box(1.5, 0.045, 0.12), OLD[0], { p: [0.1, 0.28, -0.15], r: [0, 0, 0.24] }), part(box(1.4, 0.045, 0.12), OLD[1], { p: [0.3, 0.04, -0.65], r: [0, 0.6, 0] }), part(box(1.5, 0.12, 0.045), OLD[2], { p: [-0.1, 0.5, 0.23], r: [0.2, 0, -0.35] }), part(box(0.07, 0.9, 0.42), '#5b4a3a', { p: [-0.62, 0.4, 0.06], r: [0, 0, 0.12] }), part(box(0.07, 0.9, 0.42), '#5b4a3a', { p: [0.72, 0.12, 0.1], r: [0, 0.3, 1.35] })]); }
/** A plank bridge over a bay of the pond, following the same curve your feet do. */
function bridge(q, done) {
  const r = makeRng(31), out = [], C = done ? NEW : OLD, n = Math.floor(q.l * 2 / 0.27);
  for (let i = 0; i <= n; i++) {
    const v = -q.l + i * 0.27, h = q.h(v), edge = i < 5 || i > n - 5; if (!done && !edge && r() < 0.62) continue; const sag = done ? 0 : edge ? 0 : -0.12 - r() * 0.3;
    out.push(part(box(1.9 + r() * 0.08, 0.07, 0.24, 0.012), C[Math.floor(r() * 3)], { p: [done ? 0 : (r() - 0.5) * 0.2, h + sag - 0.035, v], r: [0, done ? 0 : (r() - 0.5) * 0.3, done ? 0 : (r() - 0.5) * 0.5] }));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -q.l + i * q.l / 3, b = a + q.l / 3; out.push(rod([s * 0.75, q.h(a) - 0.14, a], [s * 0.75, q.h(b) - 0.14, b], 0.07, '#5b4636', 6)); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const v = -q.l + 0.5 + i * (q.l * 2 - 1) / 4, h = q.h(v), lean = done ? 0 : (r() - 0.5) * 0.7; if (done || r() < 0.65) out.push(part(box(0.1, 1.9, 0.1, 0.015), C[i % 3], { p: [s * 0.95 + lean * 0.3, h, v], r: [0, 0, lean] })); if (done && i < 4) { const w = v + (q.l * 2 - 1) / 4; for (const u of [0.86, 0.48]) out.push(rod([s * 0.95, h + u, v], [s * 0.95, q.h(w) + u, w], u > 0.6 ? 0.045 : 0.025, u > 0.6 ? '#f3efe2' : NEW[1], 6)); } }
  return mesh(out);
}
const planks = () => { const r = makeRng(3), out = [part(box(0.12, 0.1, 0.8), '#6b4d36', { p: [-0.7, 0.05, 0] }), part(box(0.12, 0.1, 0.8), '#6b4d36', { p: [0.7, 0.05, 0] })]; for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) out.push(part(box(2.4, 0.055, 0.17, 0.01), NEW[(i + k) % 3], { p: [(r() - 0.5) * 0.2, 0.13 + k * 0.062, -0.3 + k * 0.09 + i * 0.19], r: [0, (r() - 0.5) * 0.06, 0] })); return mesh(out); };
const pipe = (done) => mesh([part(cyl(0.05, 0.06, 0.3, 10), '#5d6266', { p: [0, 0.12, 0], r: [0, 0, done ? 0 : 0.5] }), part(torus(0.16, 0.035, PI * 2, 18), done ? '#c99a3a' : '#7b5a3a', { p: [0, 0.03, 0], r: [PI / 2, 0, 0] }), ...(done ? [] : [part(new THREE.CircleGeometry(0.42, 18), '#5a5c44', { p: [0, 0.02, 0], r: [-PI / 2, 0, 0], s: [1, 0.8, 1] }), part(cyl(0.06, 0.045, 0.1, 10), '#8c6a3a', { p: [0.4, 0.05, 0.2], r: [1.2, 0, 0.6] })])]);
const head = () => mesh([part(cyl(0.05, 0.06, 0.1, 10), '#e0b040', { p: [0, 0.3, 0] }), rod([0, 0.33, 0.12], [0, 0.4, -0.2], 0.022, '#e0b040', 8), part(ball(0.03), '#c8402f', { p: [0, 0.37, 0.12] })]);
export const turfRoll = (len = 1.1) => { const out = [part(cyl(0.25, 0.25, len, 20), '#567a30', { r: [0, 0, PI / 2] })]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(part(torus(0.05 + i * 0.055, 0.016, PI * 2, 18), i % 2 ? '#6a9038' : '#5b4026', { p: [s * len / 2, 0, 0], r: [0, PI / 2, 0] })); return mesh(out); };
export const shoulderPlanks = () => mesh([...[0, 1, 2].map((i) => part(box(0.17, 0.03, 2.6, 0.008), NEW[i], { p: [i * 0.012, i * 0.032, 0], r: [0, (i - 1) * 0.02, 0] })), part(ball(0.06, 10, 8), '#e0b48c', { p: [0.02, -0.03, -0.55], s: [1.5, 0.8, 1] })]);

/** The arc of water off a working head: solid near the brass, breaking up as it falls. */
const WATER = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float t; varying vec2 v; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    void main() { float a = v.x; vec2 q = vec2(a * 60. - t * 22., v.y * 7.); float n = h(floor(q)), edge = smoothstep(0., .35, 1. - abs(v.y * 2. - 1.)); float drop = smoothstep(.5, .15, length(fract(q) - .5)) * step(.3 + a * .35, n), solid = mix(1., drop, smoothstep(.06, .35, a)); gl_FragColor = vec4(mix(vec3(.86, .95, 1.), vec3(1.), n), solid * edge * (1. - a * a) * .8); }` });
function arc() {
  const P = [], U = [], I = [], n = 22; for (const flat of [0, 1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const a = i / n, z = -0.2 - a * 5.6, h = 0.42 + a * 3.4 - a * a * 3.75, w = 0.03 + a * 0.34; for (const s of [-1, 1]) { P.push(flat ? s * w : 0, flat ? h : h + s * w * 0.7, z); U.push(a, (s + 1) / 2); } if (i < n) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, WATER); m.renderOrder = 4; return m;
}

/** Everything on the course that wants mending, broken or mended, and the turf being rolled out. */
export function createMends(view, scene, world) {
  const list = [], y = world.y, P = view.particles, V = new THREE.Vector3();
  for (const h of world.holes) {
    for (const o of h.mends) if (o.type !== 'cup') list.push({ o, h, m: null, pile: null, was: null, spin: Math.random() * 6 });
    for (const [x, z, r] of h.def.bare ?? []) list.push({ turf: [x + r + 0.55, z], h, m: null });
  }
  const roll = turfRoll(); roll.scale.x = 1; roll.visible = false; scene.add(roll); let rolled = 0;
  const spurts = [], drop = (m) => { scene.remove(m); m.traverse((q) => q.geometry?.dispose()); };
  const build = (e) => {
    const { o } = e; if (e.m) drop(e.m); let g;
    if (o.type === 'fence') g = fence(o.done); else if (o.type === 'bench') g = o.done ? bench() : oldBench(); else if (o.type === 'bridge') { g = bridge(world.bridges.find((b) => b.o === o), o.done); } else { g = new THREE.Group(); g.add(pipe(o.done)); if (o.done) { e.head = head(); e.head.add(arc()); g.add(e.head); } }
    g.position.set(o.x, o.type === 'bridge' ? 0 : y(o.x, o.z), o.z); g.rotation.y = o.rot;
    if (o.type === 'fence') { const s = Math.sin(o.rot), c = Math.cos(o.rot); g.rotation.order = 'YXZ'; g.rotation.z = Math.atan2(y(o.x + c * 2, o.z - s * 2) - y(o.x - c * 2, o.z + s * 2), 4); }
    scene.add(g); e.m = g; e.was = o.done; view.renderer.shadowMap.needsUpdate = true;
  };
  const jet = (x, h, z, vx, vy, vz, size = 0.06, life = 0.9) => P.add(x, h, z, vx, vy, vz, { color: Math.random() < 0.3 ? '#ffffff' : '#cfe9f4', size, kind: 1, life, gravity: 8, drag: 0.15, alpha: 0.8 });
  return {
    burst(x, z) { spurts.push({ x, z, t: 1.5 }); },
    frame(dt, game, C, t) {
      const p = game.player, s = game.stats; WATER.uniforms.t.value = t % 100;
      for (const e of list) {
        const x = e.o ? e.o.x : e.turf[0], z = e.o ? e.o.z : e.turf[1], d = Math.hypot(x - C.x, z - C.z), on = d < 75;
        if (e.turf) { const want = on && !(e.h.jobs.turf?.done || e.h.jobs.turf?.left <= 0); if (want && !e.m) { e.m = new THREE.Group(); [[-0.28, 0.25], [0.28, 0.25], [0, 0.7]].forEach(([q, k], i) => { const r = turfRoll(); r.position.set(0, k, q); r.rotation.x = i; e.m.add(r); }); e.m.position.set(x, y(x, z), z); scene.add(e.m); } if (e.m) e.m.visible = want; continue; }
        if (on && e.was !== e.o.done) build(e); if (!e.m) continue; e.m.visible = on;
        const o = e.o, want = on && !o.done && !!o.pile && !s.belt; if (want && !e.pile) { e.pile = planks(); e.pile.position.set(o.pile[0], y(...o.pile), o.pile[1]); e.pile.rotation.y = o.rot + 0.5; scene.add(e.pile); } if (e.pile) e.pile.visible = want;
        if (!on) continue; const shake = game.mending === o ? 0.02 : 0; e.m.position.x = o.x + rand(shake);
        if (o.type !== 'sprinkler') continue; const g = e.m.position.y;
        if (o.done) { e.spin += dt * 1.1; e.head.rotation.y = e.spin; if (d < 42) for (let n = dt * 30 + Math.random(); n > 1; n--) { const a = e.spin + rand(0.07), v = 3.4 + Math.random() * 3.6; jet(o.x - Math.sin(a) * 0.2, g + 0.42, o.z - Math.cos(a) * 0.2, -Math.sin(a) * v, 3.6 + rand(0.5), -Math.cos(a) * v, 0.07, 0.85); } }
        else if (d < 30 && Math.random() < dt * 9) jet(o.x + rand(0.1), g + 0.2, o.z + rand(0.1), rand(0.8), 1.4 + Math.random() * (Math.sin(t * 1.7) > 0.6 ? 2.4 : 0.4), rand(0.8), 0.05, 0.6);
      }
      for (const q of spurts) { q.t -= dt; const g = y(q.x, q.z); for (let i = 0; i < 9; i++) jet(q.x + rand(0.1), g + 0.2, q.z + rand(0.1), rand(1.6), 5 + Math.random() * 4.5, rand(1.6), 0.09 + Math.random() * 0.07, 1.4); } for (let i = spurts.length - 1; i >= 0; i--) if (spurts[i].t <= 0) spurts.splice(i, 1);
      roll.visible = game.rolling && !game.stats.none; if (roll.visible) { const [x, z] = game.ahead(1.45); rolled -= p.speed * dt * 4; roll.position.set(x, y(x, z) + 0.25, z); roll.rotation.set(rolled, p.yaw, 0, 'YXZ'); roll.scale.x = s.turf / 1.1; }
      if (readyForFlag(game.hole) && !game.hole.jobs.flag.done && Math.random() < dt * 8) { const [x, z] = greenOf(game.hole.def); P.add(x + rand(0.4), y(x, z) + 0.1, z + rand(0.4), 0, 0.9 + Math.random(), 0, { color: '#ffe9a0', size: 0.2, kind: 2, life: 1.1, gravity: 0 }); }
    },
  };
}
