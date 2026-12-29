import * as THREE from 'three';
import { ball, box, cap, cyl, mesh, part, rod, torus } from './shared.js';
import { GRIP, STEEL, WOOD, group, mower as small, teacup } from './models.js';
import { grip } from './handtools.js';

const PI = Math.PI, RED = '#c8402f', YEL = '#e8b22c', GREEN = '#2f6b42', CREAM = '#f2ead2', TYRE = '#232425';
/** Small square mirrors, each catching a different bit of sky. */
function mirrorBall(r) {
  const g = new THREE.SphereGeometry(r, 18, 12).toNonIndexed(), n = g.attributes.position.count, c = new Float32Array(n * 3), q = new THREE.Color(), tint = ['#f4f8fb', '#9fb2c0', '#d5dfe6', '#7f94a4', '#ffe9b8', '#c3d6ff', '#e9f1f5', '#ffc9dd'];
  for (let i = 0; i < n; i++) { const p = g.attributes.position, f = Math.floor(i / 3) * 3, x = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, z = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3, a = Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 9)), b = Math.floor(Math.acos(Math.max(-1, Math.min(1, y / r))) / (Math.PI / 12)); q.set(tint[(a * 5 + b * 3 + (a * b) % 3) % 8]); q.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.16, flatShading: true, emissive: '#6f7f9f', emissiveIntensity: 0.35 }));
  m.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.03, r * 0.03, r * 2), new THREE.MeshStandardMaterial({ color: '#2c2e30' }))); m.children[0].position.y = r * 1.9; return m;
}
/** By `stats.ride`, with an engine or not on foot: where your eyes are, how far forward you sit, how much it shakes. */
export const RIDES = [
  { kind: 'push', eye: 1.62, back: 0 }, { kind: 'ride', eye: 1.72, back: 0.35 }, { kind: 'gang', eye: 2.35, back: 0.4 }, { kind: 'combine', eye: 3.1, back: 0.5 }, { kind: 'colossus', eye: 6.4, back: 0.6 },
];
const wheel = (x, y, z, r, w, hub) => [part(cyl(r, r, w, 22), TYRE, { p: [x, y, z], r: [0, 0, PI / 2] }), part(cyl(r * 0.46, r * 0.46, w + 0.03, 14), hub, { p: [x, y, z], r: [0, 0, PI / 2] }), ...Array.from({ length: 12 }, (_, i) => part(box(w * 1.02, r * 0.09, r * 0.17, 0.005), '#1a1b1c', { p: [x, y + Math.sin(i * PI / 6) * r, z + Math.cos(i * PI / 6) * r], r: [-i * PI / 6, 0, 0] }))];
const steering = (y, z, x = 0) => [rod([x, y - 0.42, z - 0.23], [x, y - 0.02, z - 0.01], 0.026, '#26282a', 12), part(cyl(0.04, 0.05, 0.12, 12), '#3a3d3f', { p: [x, y - 0.36, z - 0.2], r: [0.5, 0, 0] })];
/** The steering wheel, on its own so it can turn, with whoever is driving holding on to it. */
export function helm(y, z, r = 0.21, { x = 0, tilt = PI / 2 - 0.5, size = 1.05 } = {}) {
  const held = [-1, 1].flatMap((s) => { const a = 0.3; return grip([s * r * Math.cos(a), -r * Math.sin(a), 0], [s * Math.sin(a), Math.cos(a), 0], [s * 0.35, 0.75, 0.55], size); });
  const wheel = mesh([part(torus(r, 0.0185, PI * 2, 36), '#1f2022'), ...[PI / 2, PI * 7 / 6, PI * 11 / 6].map((a) => part(box(0.03, r * 0.95, 0.012, 0.005), STEEL, { p: [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0.006], r: [0, 0, a - PI / 2] })), part(cyl(r * 0.24, r * 0.27, 0.035, 18), '#26282a', { r: [PI / 2, 0, 0] }), part(cyl(r * 0.15, r * 0.15, 0.012, 16), RED, { p: [0, 0, -0.02], r: [PI / 2, 0, 0] }), ...held]);
  const g = group(wheel); g.position.set(x, y, z); g.rotation.x = tilt; return Object.assign(g, { userData: { wheel } });
}
/** A round gauge facing the driver: face, rim, ticks and a needle. */
const dial = (x, y, z, r, at = 0.4, lean = -0.4, face = '#f7f4ea') => { const c = Math.cos(lean), s = Math.sin(lean), on = (a, b, d) => [x + a, y + b * c - d * s, z + b * s + d * c]; return [part(cyl(r, r, 0.014, 22), face, { p: [x, y, z], r: [PI / 2 + lean, 0, 0] }), part(torus(r, r * 0.13, PI * 2, 22), STEEL, { p: on(0, 0, 0.006), r: [lean, 0, 0] }), ...Array.from({ length: 7 }, (_, i) => { const a = -0.6 + i * 0.725; return part(box(r * 0.07, r * 0.2, 0.004, 0.001), i > 4 ? RED : '#26282a', { p: on(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, 0.009), r: [lean, 0, a - PI / 2] }); }), part(box(r * 0.08, r * 0.7, 0.004, 0.001), RED, { p: on(Math.cos(PI * at) * r * 0.28, Math.sin(PI * at) * r * 0.28, 0.012), r: [lean, 0, PI * at - PI / 2] }), part(cyl(r * 0.11, r * 0.11, 0.01, 10), '#26282a', { p: on(0, 0, 0.012), r: [PI / 2 + lean, 0, 0] })]; };
const lever = (x, y, z, col, h = 0.26, lean = 0.2) => [rod([x, y, z], [x, y + h, z + h * lean], 0.0095, STEEL), part(ball(0.026, 12, 9), col, { p: [x, y + h, z + h * lean] }), part(cyl(0.03, 0.036, 0.025, 12), '#26282a', { p: [x, y, z] })];
const louvres = (x, y, z, w, n, gap = 0.055) => Array.from({ length: n }, (_, i) => part(box(w, 0.012, 0.026, 0.005), '#1f2123', { p: [x, y, z + i * gap], r: [-0.35, 0, 0] }));
/** A cylinder of blades as wide as asked. */
const reel = (w, r, bars, col, spokes = RED) => mesh([...Array.from({ length: bars }, (_, i) => part(box(w * 0.98, r * 0.13, r * 0.13, 0.01), col, { p: [0, Math.sin(i / bars * 2 * PI) * r, Math.cos(i / bars * 2 * PI) * r], r: [-i / bars * 2 * PI, 0, 0.03] })), part(cyl(r * 0.14, r * 0.14, w, 8), '#5d6266', { r: [0, 0, PI / 2] }), ...Array.from({ length: Math.max(2, Math.round(w / (r * 3))) + 1 }, (_, k, n = Math.max(2, Math.round(w / (r * 3)))) => [0, 1, 2].map((i) => part(box(0.05, r * 1.95, r * 0.09, 0.01), spokes, { p: [(k / n - 0.5) * w * 0.96, 0, 0], r: [i * PI / 3, 0, 0] }))).flat()]);

function gang(w) {
  const n = Math.max(3, Math.round(w / 1.7)), one = w / n, spins = [], g = group(mesh([
    part(box(0.72, 0.5, 1.5, 0.12), '#2f7d4a', { p: [0, 1.12, -1.15] }), part(box(0.76, 0.06, 1.3, 0.02), CREAM, { p: [0, 1.39, -1.12] }), part(box(0.5, 0.34, 0.05), '#26282a', { p: [0, 1.1, -1.92] }), ...[-0.25, 0.25].map((x) => part(ball(0.09), '#fff2c0', { p: [x, 1.28, -1.9] })),
    rod([0.26, 1.35, -1.5], [0.26, 2.15, -1.5], 0.045, STEEL), part(cyl(0.07, 0.05, 0.08, 10), '#5d6266', { p: [0.26, 2.17, -1.5] }), part(box(1.0, 0.12, 0.9, 0.04), '#3a3d3f', { p: [0, 0.82, 0] }), ...steering(1.74, -0.24), part(box(0.6, 0.24, 0.1, 0.03), '#2c2e30', { p: [0, 1.46, -0.45], r: [-0.4, 0, 0] }), ...dial(-0.17, 1.52, -0.405, 0.065, 0.62), ...dial(0, 1.52, -0.405, 0.065, 0.3), ...dial(0.17, 1.52, -0.405, 0.065, 0.8), part(box(0.1, 0.012, 1.24, 0.005), '#2f7d4a', { p: [0, 1.424, -1.12] }), ...[-0.22, 0.22].flatMap((x) => louvres(x, 1.424, -1.42, 0.14, 6)), part(cyl(0.035, 0.035, 0.03, 14), '#26282a', { p: [0, 1.44, -1.6] }), part(ball(0.03, 12, 9), YEL, { p: [0, 1.475, -1.6] }), part(box(0.03, 0.05, 0.16, 0.012), YEL, { p: [0, 1.5, -1.62], r: [0.3, 0, 0] }), ...lever(0.4, 1.35, -0.3, RED), ...lever(0.47, 1.35, -0.3, YEL, 0.22),
    ...[-0.85, 0.85].flatMap((x) => [...wheel(x, 0.78, 0.25, 0.78, 0.34, YEL), part(box(0.46, 0.06, 1.0, 0.02), '#2f7d4a', { p: [x, 1.63, 0.25] })]), ...[-0.55, 0.55].flatMap((x) => wheel(x, 0.42, -1.45, 0.42, 0.2, YEL)),
    rod([-w / 2 + 0.2, 0.62, -1.95], [w / 2 - 0.2, 0.62, -1.95], 0.045, YEL), ...Array.from({ length: n + 1 }, (_, i) => rod([(i - n / 2) * one, 0.62, -1.95], [(i - n / 2) * one, 0.28, -2.25], 0.035, YEL)), ...[-0.3, 0.3].map((x) => rod([x, 0.85, -1.7], [x, 0.62, -1.95], 0.04, STEEL)),
  ]));
  for (let i = 0; i < n; i++) { const r = reel(one * 0.92, 0.27, 6, STEEL); r.position.set((i - (n - 1) / 2) * one, 0.3, -2.3); g.add(r); spins.push([r, 1]); g.add(mesh([part(cyl(0.31, 0.31, one * 0.9, 14), i % 2 ? RED : '#2f7d4a', { p: [r.position.x, 0.44, -2.2], r: [0, 0, PI / 2], s: [0.75, 1, 1] })])); }
  return Object.assign(g, { userData: { spins, helm: helm(1.74, -0.24, 0.2), shake: 0.007, cup: [0.27, 1.42, -0.7], pipe: [0.26, 2.25, -1.5], puff: 0.2 } });
}
function combine(w) {
  const r = reel(w, 0.62, 6, YEL); r.position.set(0, 0.95, -2.95);
  const g = group(mesh([
    part(box(2.6, 1.0, 1.4, 0.12), '#d9a320', { p: [0, 1.1, -0.75] }), part(box(2.62, 0.14, 1.42, 0.03), GREEN, { p: [0, 0.82, -0.75] }), part(box(2.2, 0.14, 0.3, 0.05), CREAM, { p: [0, 1.64, -1.25] }), ...steering(2.42, -0.5), part(cyl(0.09, 0.14, 0.9, 14), '#3a3d3f', { p: [0, 1.9, -0.72], r: [0.25, 0, 0] }), part(box(1.5, 0.3, 0.16, 0.05), '#2c2e30', { p: [0, 2.12, -1.02], r: [-0.45, 0, 0] }), part(box(1.54, 0.05, 0.22, 0.02), '#d9a320', { p: [0, 2.28, -1.07], r: [-0.2, 0, 0] }), ...dial(-0.52, 2.15, -0.935, 0.095, 0.2, -0.45), ...dial(-0.26, 2.15, -0.935, 0.095, 0.7, -0.45), ...dial(0.26, 2.15, -0.935, 0.095, 0.45, -0.45), ...dial(0.52, 2.15, -0.935, 0.095, 0.85, -0.45), ...[-0.09, 0, 0.09].map((x, i) => part(cyl(0.02, 0.02, 0.02, 12), [RED, YEL, '#7ea33c'][i], { p: [x, 2.15, -0.93], r: [PI / 2 - 0.45, 0, 0] })), ...lever(0.72, 1.98, -0.7, RED, 0.34), ...lever(0.8, 1.98, -0.7, YEL, 0.3), ...lever(0.88, 1.98, -0.7, '#3f8fc4', 0.36), part(box(0.34, 0.08, 0.3, 0.03), '#2c2e30', { p: [0.8, 1.95, -0.7] }), rod([0.8, 1.6, -0.7], [0.8, 1.95, -0.7], 0.05, '#2c2e30'), ...louvres(-0.6, 1.615, -0.95, 0.5, 5), ...louvres(0.6, 1.615, -0.95, 0.5, 5),
    ...[-1, 1].flatMap((s) => [...wheel(s * 1.55, 0.95, -0.35, 0.95, 0.46, '#d9a320'), part(ball(0.12), '#fff2c0', { p: [s * 1, 1.5, -1.46] }), rod([s * 1.18, 1.6, -1.25], [s * 1.3, 3.75, -1.0], 0.035, '#2a2d2e'), part(box(0.16, 0.26, 0.05), '#2a2d2e', { p: [s * 1.5, 2.95, -1.25] }), part(box(0.13, 0.22, 0.02), '#9fc4d0', { p: [s * 1.5, 2.95, -1.22] })]),
    part(box(2.9, 0.1, 1.9, 0.04), GREEN, { p: [0, 3.8, -0.1] }), part(box(0.9, 0.7, 1.3, 0.05), '#c08f1c', { p: [0, 0.85, -1.9], r: [-0.35, 0, 0] }),
    part(box(w, 0.7, 0.16, 0.04), RED, { p: [0, 0.62, -2.35] }), part(box(w, 0.08, 0.9, 0.02), '#8f2c20', { p: [0, 0.22, -2.7] }), part(cyl(0.16, 0.16, w * 0.98, 10), STEEL, { p: [0, 0.42, -2.6], r: [0, 0, PI / 2] }),
    ...Array.from({ length: Math.round(w * 4) }, (_, i, n = Math.round(w * 4)) => part(new THREE.ConeGeometry(0.03, 0.26, 4), STEEL, { p: [((i + 0.5) / n - 0.5) * w, 0.2, -3.25], r: [-PI / 2, 0, 0] })), ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.2, 1.3, 4), GREEN, { p: [s * w / 2, 0.45, -3.2], r: [-PI / 2, 0, 0] })),
  ]), r);
  return Object.assign(g, { userData: { spins: [[r, 0.7]], helm: helm(2.42, -0.5, 0.22), shake: 0.009, cup: [0.66, 2.31, -1.07], pipe: [1.3, 4, -0.6], puff: 0.32 } });
}
/** Everything the shed had left, all at once. */
function colossus(w) {
  const r = reel(w, 1.15, 8, YEL), r2 = reel(w, 0.55, 6, STEEL); r.position.set(0, 1.7, -5.0); r2.position.set(0, 0.62, -4.0);
  const g = group(mesh([
    part(box(3.2, 1.9, 4.2, 0.2), '#a8322a', { p: [0, 3.55, -2.6] }), part(box(3.26, 0.16, 4.26, 0.04), YEL, { p: [0, 3.0, -2.6] }), part(box(3.0, 0.1, 4.0, 0.04), '#c8402f', { p: [0, 4.53, -2.6] }), part(box(2.4, 1.1, 0.08), '#26282a', { p: [0, 3.65, -4.72] }), ...Array.from({ length: 7 }, (_, i) => part(box(0.08, 1.1, 0.12, 0.01), STEEL, { p: [-1.05 + i * 0.35, 3.65, -4.75] })),
    ...[-1, 1].flatMap((s) => [part(ball(0.32, 18, 12), '#fff2c0', { p: [s * 1.25, 4.35, -4.6] }), part(torus(0.33, 0.05), STEEL, { p: [s * 1.25, 4.35, -4.72] }), rod([s * 1.15, 4.5, -3.4], [s * 1.15, 7.3, -3.4], 0.2, STEEL, 14), part(cyl(0.3, 0.22, 0.3, 14), '#5d6266', { p: [s * 1.15, 7.4, -3.4] }), ...[0, 1, 2].map((i) => part(torus(0.22, 0.03), RED, { p: [s * 1.15, 5.3 + i * 0.7, -3.4], r: [PI / 2, 0, 0] })), ...wheel(s * 2.7, 2.05, -0.8, 2.05, 1.0, YEL), ...wheel(s * 2.2, 1.15, -3.5, 1.15, 0.7, YEL), part(box(1.2, 0.12, 3.2, 0.05), '#a8322a', { p: [s * 2.65, 4.2, -0.7] }), rod([s * 1.7, 5.0, -1.1], [s * 1.75, 8.1, -0.8], 0.06, YEL)]),
    part(box(4.2, 0.16, 3.0, 0.06), YEL, { p: [0, 8.15, 0.2] }), ...steering(5.42, -0.5), part(box(3.2, 0.7, 0.5, 0.1), '#5c4330', { p: [0, 4.75, -1.0] }), part(box(3.24, 0.05, 0.56, 0.02), '#c9a24a', { p: [0, 5.11, -1.0] }), ...[-1.3, -0.95, -0.55, 0.55, 0.95, 1.3].flatMap((x, i) => dial(x, 4.93, -0.735, i % 3 === 1 ? 0.17 : 0.12, 0.15 + i * 0.14, 0, i % 2 ? '#f2ead2' : '#f7f4ea')), ...[-0.24, -0.08, 0.08, 0.24].map((x, i) => part(cyl(0.035, 0.035, 0.03, 14), [RED, '#7ea33c', '#3f8fc4', RED][i], { p: [x, 4.72, -0.74], r: [PI / 2, 0, 0] })), ...lever(-1.5, 5.12, -0.86, RED, 0.42), ...lever(1.5, 5.12, -0.86, YEL, 0.42), ...lever(1.38, 5.12, -0.86, '#3f8fc4', 0.36), rod([-0.7, 5.12, -0.9], [-0.7, 5.42, -0.9], 0.014, '#c9a24a'), part(cyl(0.085, 0.03, 0.13, 16), '#c9a24a', { p: [-0.7, 5.47, -0.9] }), ...louvres(0, 4.6, -4.2, 1.9, 9, 0.2),
    // The figurehead is a gnome. He has a clear view.
    part(cyl(0.16, 0.24, 0.42, 14), '#3a6ea8', { p: [0, 4.8, -4.3] }), part(ball(0.17), '#eec39a', { p: [0, 5.12, -4.3] }), part(new THREE.ConeGeometry(0.2, 0.55, 14), YEL, { p: [0, 5.46, -4.29], r: [0.1, 0, 0] }), part(ball(0.17), '#ffffff', { p: [0, 5.04, -4.39], s: [0.95, 0.95, 0.7] }),
    ...[-1, 1].flatMap((s) => [rod([s * 1.2, 2.6, -4.4], [s * w * 0.32, 1.7, -4.95], 0.13, '#3a3d3f'), part(box(0.22, 2.2, 2.2, 0.08), YEL, { p: [s * (w / 2 + 0.1), 1.35, -4.6] }), part(new THREE.ConeGeometry(0.3, 1.6, 4), RED, { p: [s * (w / 2 + 0.1), 0.8, -6.4], r: [-PI / 2, 0, 0] })]),
    part(box(w, 1.6, 0.2, 0.06), '#a8322a', { p: [0, 1.6, -3.55] }), part(box(w, 0.1, 2.0, 0.03), '#7d2620', { p: [0, 0.12, -4.4] }),
  ]), r, r2);
  return Object.assign(g, { userData: { spins: [[r, 0.45], [r2, 1.6]], helm: helm(5.42, -0.5, 0.27, { size: 1.15 }), shake: 0.014, cup: [1.3, 5.12, -0.9], pipe: [1.15, 7.6, -3.4], pipe2: [-1.15, 7.6, -3.4], puff: 0.75 } });
}
function deckWings(width, kind) {
  const base = kind === 'ride' ? 1.5 : 1; if (width <= base + 0.15) return null; const side = (width - base) / 2, col = kind === 'push' ? '#7d5642' : kind === 'power' ? '#3c8a4c' : YEL, z = kind === 'ride' ? -0.28 : 0;
  return mesh([-1, 1].flatMap((s) => [part(box(side, 0.13, 0.46, 0.04), col, { p: [s * (base / 2 + side / 2), 0.2, z] }), part(box(side, 0.02, 0.3, 0.005), CREAM, { p: [s * (base / 2 + side / 2), 0.275, z] }), part(cyl(0.08, 0.08, 0.06, 12), '#262728', { p: [s * (base / 2 + side), 0.08, z + 0.1], r: [0, 0, PI / 2] })]));
}

/** The machine for these stats, with whatever has been added to it. */
export function machine(s) {
  const kind = s.ride ? RIDES[s.ride].kind : s.engine ? 'power' : 'push', w = s.cutWidth, g = kind === 'gang' ? gang(w) : kind === 'combine' ? combine(w) : kind === 'colossus' ? colossus(w) : small(kind), u = g.userData;
  if (!u.spins) { u.spins = u.spin && u.axis === 'x' ? [[u.spin, 1]] : []; const d = deckWings(w, kind); if (d) g.add(d); u.cup = kind === 'ride' ? [0.3, 0.82, -0.5] : [0.14, 1.0, 0.7]; if (kind === 'ride') u.helm = helm(1.13, -0.24, 0.185); u.pipe = kind === 'ride' ? [0.3, 1.2, -0.9] : [0, 0.6, 0]; u.puff = 0.14; }
  if (u.helm) { g.add(u.helm); u.wheel = u.helm.userData.wheel; }
  if (s.cup) { const c = teacup(); c.position.set(...u.cup); if (kind === 'colossus') c.scale.setScalar(2.2); g.add(c); }
  if (s.disco) { const big = s.ride > 3 ? 2 : 1, m = mirrorBall(0.17 * big); m.position.set(big * (kind === 'colossus' ? 0.9 : 0.42), kind === 'colossus' ? 7.7 : kind === 'combine' ? 3.62 : kind === 'gang' ? 2.3 : 1.35, kind === 'colossus' ? -2.2 : -1.3); g.add(m); u.disco = m; }
  u.kind = kind; return g;
}

/** What you see from the driving seat of the golf cart. */
export function cartView() {
  const h = helm(1.14, -0.5, 0.165, { x: -0.25, tilt: PI / 2 - 0.6 }); return Object.assign(group(h, mesh([part(box(1.2, 0.34, 0.6, 0.12), '#f2ead2', { p: [0, 0.62, -1.15] }), ...dial(0.02, 0.985, -0.6, 0.05, 0.6), part(box(1.24, 0.08, 0.5, 0.03), '#2f6b42', { p: [0, 0.8, -1.05] }), part(box(1.2, 0.1, 0.3, 0.04), '#4a4d4c', { p: [0, 0.9, -0.72] }), rod([-0.58, 0.85, -0.85], [-0.55, 1.98, -0.55], 0.022, STEEL), rod([0.58, 0.85, -0.85], [0.55, 1.98, -0.55], 0.022, STEEL), part(box(1.3, 0.06, 1.7, 0.03), '#f2ead2', { p: [0, 2.0, 0.1] }),
    rod([-0.25, 0.8, -0.8], [-0.25, 1.1, -0.52], 0.02, '#26282a'), part(cyl(0.05, 0.04, 0.12, 12), '#f7f4ea', { p: [0.3, 1.0, -0.72] }), ...[-0.4, 0.4].map((x) => part(ball(0.08), '#fff2c0', { p: [x, 0.62, -1.45] })), ...[-0.52, 0.52].flatMap((x) => wheel(x, 0.24, -1.0, 0.24, 0.16, CREAM))])), { userData: { wheel: h.userData.wheel } });
}
/** The whole cart, from outside: golfers drive them, and park them in ponds. */
export function cart(col = '#f2ead2', bags = true) {
  return mesh([part(box(1.15, 0.24, 2.1, 0.08), col, { p: [0, 0.42, 0] }), part(box(1.15, 0.4, 0.5, 0.12), col, { p: [0, 0.68, -0.85] }), part(box(1.17, 0.06, 2.12, 0.02), '#2f6b42', { p: [0, 0.4, 0] }), part(box(1.0, 0.12, 0.45, 0.05), '#5c4330', { p: [0, 0.72, 0.15] }), part(box(1.0, 0.5, 0.1, 0.05), '#5c4330', { p: [0, 1.0, 0.42], r: [0.15, 0, 0] }), ...[[-0.53, -0.7], [0.53, -0.7], [-0.53, 0.75], [0.53, 0.75]].map(([x, z]) => rod([x, 0.6, z], [x * 0.96, 1.82, z * 0.9], 0.022, STEEL)), part(box(1.25, 0.06, 1.75, 0.03), col, { p: [0, 1.84, 0.02] }), ...steering(1.12, -0.42), part(torus(0.16, 0.018), '#1f2022', { p: [0, 1.12, -0.42], r: [PI / 2 - 0.5, 0, 0] }), ...[[-0.52, -0.72], [0.52, -0.72], [-0.52, 0.72], [0.52, 0.72]].flatMap(([x, z]) => wheel(x, 0.22, z, 0.22, 0.15, '#d8d2c0')),
    ...(bags ? [-0.25, 0.25].flatMap((x, i) => [part(cyl(0.13, 0.11, 0.8, 10), i ? '#3a6ea8' : RED, { p: [x, 0.95, 0.9], r: [0.15, 0, 0] }), ...[0, 1, 2].map((k) => rod([x + (k - 1) * 0.06, 1.3, 0.95], [x + (k - 1) * 0.09, 1.62, 1.0], 0.01, STEEL, 5))]) : [])]);
}
export { WOOD, GRIP };
