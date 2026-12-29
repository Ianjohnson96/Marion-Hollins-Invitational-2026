import * as THREE from 'three';
import { part, box, cyl, ball, cap, torus, rod, mesh } from './shared.js';
import { lerp } from '../sim/rng.js';

/** The small end of every ladder: what you hold before there is anything with an engine. See data/ladders.js. */
const PI = Math.PI, STEEL = '#aeb7ba', BRIGHT = '#d3dbde', GRIP = '#2c2a2a', WOOD = '#b58a56', RED = '#c8402f', YEL = '#e8b22c', GLOVE = '#d9a85c', KNUCKLE = '#e2b46c', SEAM = '#a9793a', CUFF = '#4f7a9c';
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
let shown = false;
/** Make a tool with nobody holding it: for the wall, the bench and anything lying on the ground. */
export function onShow(make) { shown = true; try { return make(); } finally { shown = false; } }
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
/**
 * A gloved fist closed round a handle: where it is, which way the handle runs, and which way the wrist leaves. Handles that
 * run away from you are held from below and to one side, the ones across you from behind.
 */
export function grip([x, y, z], along = [0, 0, 1], wrist = Math.abs(along[2]) > 0.7 ? [0.45, -0.75, 0.35] : [0.12, -0.35, 1], size = 1) {
  if (shown) return []; X.set(...along).normalize(); Z.set(...wrist); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z).scale(new THREE.Vector3(size, size, size)).setPosition(x, y, z);
  return [part(box(0.092, 0.042, 0.078, 0.019), GLOVE, { p: [0, 0.03, 0.012], r: [0.12, 0, 0] }), ...[0, 1, 2, 3].flatMap((i) => { const u = (i - 1.5) * 0.0228, l = i === 3 ? 0.9 : i === 1 ? 1.05 : 1; return [part(cap(0.0125, 0.026 * l, 7), KNUCKLE, { p: [u, 0.027, -0.034], r: [1.0, 0, 0] }), part(cap(0.0118, 0.022 * l, 7), GLOVE, { p: [u, -0.003, -0.042 * l], r: [-0.25, 0, 0] }), part(cap(0.0112, 0.012, 7), GLOVE, { p: [u, -0.026, -0.022], r: [-1.25, 0, 0] })]; }),
    part(cap(0.0135, 0.036, 7), KNUCKLE, { p: [-0.03, -0.006, 0.03], r: [0.35, 0, 1.15] }), part(cyl(0.029, 0.031, 0.05, 12), GLOVE, { p: [0, 0.025, 0.066], r: [PI / 2 + 0.1, 0, 0] }), part(torus(0.032, 0.0065, PI * 2, 16), SEAM, { p: [0, 0.023, 0.088], r: [0.1, 0, 0] }), part(cyl(0.0325, 0.05, 0.85, 14), CUFF, { p: [0, -0.02, 0.51], r: [PI / 2 + 0.1, 0, 0] })].map((g) => g.applyMatrix4(M));
}
/** Two or more hands: [x, y, z, along, wrist]. */
export const hands = (...ps) => ps.flatMap(([x, y, z, along, wrist]) => grip([x, y, z], along, wrist));
/** A gardening glove, palm down, reaching away from you. */
const glove = (x, side) => [part(box(0.095, 0.035, 0.11, 0.016), GLOVE, { p: [x, 0, 0] }), ...[0, 1, 2, 3].map((i) => part(cap(0.0125, 0.05, 6), GLOVE, { p: [x + (i - 1.5) * 0.024, -0.012, -0.083 + Math.abs(i - 1.4) * 0.006], r: [1.2, 0, 0] })), part(cap(0.013, 0.036, 6), GLOVE, { p: [x - side * 0.056, -0.008, -0.022], r: [1.2, side * 0.7, 0] }), part(cyl(0.043, 0.052, 0.17, 12), CUFF, { p: [x, 0.004, 0.13], r: [PI / 2, 0, 0] })];

/** Two blades on one pin. `a` and `b` are the halves, which turn against each other. */
function blades({ blade, handle, len, wide, back, loop, both }) {
  const half = (s) => mesh([part(box(wide, 0.009, len, 0.003), blade, { p: [s * wide * 0.32, s * 0.005, -len / 2] }), part(box(wide * 0.45, 0.008, wide * 1.1, 0.003), blade, { p: [s * wide * 0.12, s * 0.005, -len - wide * 0.3], r: [0, s * 0.5, 0] }),
    rod([0, s * 0.005, 0], [-s * back * 0.26, 0, back], loop ? 0.009 : 0.015, loop ? blade : handle), ...(loop ? [part(torus(0.033, 0.0105, PI * 2, 16), handle, { p: [-s * back * 0.3, 0, back + 0.032], r: [PI / 2, 0, 0], s: [1, 1.35, 1] })] : [part(cyl(0.02, 0.017, back * 0.55, 10), handle, { p: [-s * back * 0.2, 0, back * 0.78], r: [PI / 2, 0, -s * 0.26] })]), ...(both ? hands([-s * back * 0.23, 0, back * 0.84, [-s * 0.26, 0, 1], [-s * 0.5, -0.5, 0.6]]) : [])]);
  const a = half(1), b = half(-1), pin = mesh([part(cyl(0.011, 0.011, 0.026, 10), '#6d767a'), ...(both ? [] : grip([0.034, -0.012, back + 0.062], [1, 0.05, 0.15], [0.25, -0.35, 1]))]); return Object.assign(group(a, b, pin), { userData: { a, b } });
}
export const HAND = {
  scissors: () => blades({ blade: BRIGHT, handle: '#e2574a', len: 0.17, wide: 0.024, back: 0.1, loop: true }),
  gilt: () => blades({ blade: '#f4cf5a', handle: '#d99f1f', len: 0.25, wide: 0.034, back: 0.12, loop: true }),
  shears: () => blades({ blade: STEEL, handle: '#3f7a4d', len: 0.3, wide: 0.05, back: 0.3, both: true }),
  scythe: () => {
    const N = 22, blade = mesh(Array.from({ length: N }, (_, i) => { const v = (i + 0.5) / N, w = 0.15 * (1 - v ** 2.4 * 0.95), px = v * 0.95, pz = -Math.sin(v * PI * 0.72) * 0.2, turn = Math.cos(v * PI * 0.72) * 0.55; return [part(box(0.06, 0.006, w, 0.002), STEEL, { p: [px, 0, pz], r: [0, turn, 0] }), part(box(0.06, 0.009, 0.02, 0.002), '#f4f9fa', { p: [px, 0, pz + w * 0.46], r: [0, turn, 0] })]; }).flat());
    blade.position.set(-0.11, -0.56, -0.86); blade.rotation.set(0.72, 0, 0.05);
    return group(mesh([rod([0.24, 0.02, 0.3], [-0.12, -0.56, -0.84], 0.02, WOOD), rod([0.13, -0.16, -0.05], [0.24, -0.08, -0.12], 0.014, WOOD), part(cyl(0.03, 0.03, 0.09, 10), GRIP, { p: [-0.12, -0.55, -0.83] }), ...hands([0.19, -0.115, -0.09, [0.11, 0.08, -0.07], [0.3, -0.7, 0.8]], [0.19, -0.055, 0.17, [0.36, 0.58, 1.14], [0.8, -0.5, 0.5]])]), blade);
  },
  trimmer: () => { const head = mesh([part(cyl(0.055, 0.045, 0.07, 14), '#e0772c'), part(cyl(0.24, 0.24, 0.004, 26), '#dfe7c9', { p: [0, -0.034, 0] })]), body = mesh([rod([0.05, 0.05, 0.3], [0, -0.42, -1.05], 0.016, STEEL), part(box(0.14, 0.14, 0.2, 0.04), '#e0772c', { p: [0.055, 0.07, 0.36] }), part(cyl(0.035, 0.035, 0.03, 12), GRIP, { p: [0.13, 0.08, 0.36], r: [0, 0, PI / 2] }), part(torus(0.075, 0.013, PI * 1.6, 16), GRIP, { p: [0.03, -0.02, -0.08], r: [0.3, 0, -0.9] }), part(box(0.24, 0.012, 0.13, 0.005), GRIP, { p: [0, -0.37, -0.97], r: [0.3, 0, 0] }), ...hands([0.05, 0.045, 0.2], [0.02, 0.055, -0.08, [1, 0.15, 0.1], [-0.2, -1, 0.7]])]); head.position.set(0, -0.45, -1.09); return Object.assign(group(body, head), { userData: { head } }); },
  hands: () => { const a = mesh(glove(0, -1)), b = mesh(glove(0, 1)); a.position.x = -0.14; b.position.x = 0.14; return Object.assign(group(a, b), { userData: { a, b } }); },
  dustpan: () => { const pan = mesh([part(box(0.3, 0.012, 0.24, 0.004), RED, { p: [0, 0, 0] }), part(box(0.3, 0.07, 0.012, 0.004), RED, { p: [0, 0.034, 0.12] }), ...[-1, 1].map((s) => part(box(0.012, 0.06, 0.24, 0.004), RED, { p: [s * 0.15, 0.028, 0], r: [0.12, 0, 0] })), rod([0, 0.045, 0.12], [0, 0.09, 0.32], 0.018, '#a5301f'), ...hands([0, 0.085, 0.28, [0, 0.2, 1], [-0.7, -0.6, 0.6]])]), brush = mesh([part(box(0.22, 0.03, 0.045, 0.012), RED), ...Array.from({ length: 11 }, (_, i) => part(box(0.013, 0.075, 0.03, 0.003), '#ece2c4', { p: [(i - 5) * 0.0195, -0.05, 0] })), rod([0.1, 0.005, 0], [0.28, 0.06, 0.1], 0.016, '#a5301f'), ...hands([0.25, 0.05, 0.085, [0.18, 0.055, 0.1], [0.5, -0.3, 1]])]); pan.position.set(-0.1, 0, 0); return Object.assign(group(pan, brush), { userData: { brush } }); },
  clippers: () => { const lever = mesh([part(box(0.016, 0.0045, 0.075, 0.002), BRIGHT, { p: [0, 0, 0.034] })]); lever.position.set(0, 0.013, -0.052); return Object.assign(group(mesh([part(box(0.017, 0.004, 0.09, 0.0015), STEEL, { p: [0, 0.006, -0.01] }), part(box(0.017, 0.004, 0.09, 0.0015), STEEL, { p: [0, -0.004, -0.01] }), part(cyl(0.004, 0.004, 0.024, 8), '#6d767a', { p: [0, 0.003, -0.044] }), part(torus(0.007, 0.0016, PI * 2, 10), STEEL, { p: [0, 0, 0.042], r: [PI / 2, 0, 0] }), part(cap(0.0165, 0.06, 8), GLOVE, { p: [0.012, -0.02, 0.03], r: [1.35, 0, 0] }), part(cap(0.018, 0.045, 8), GLOVE, { p: [-0.012, 0.028, 0.055], r: [1.35, 0.2, 0] }), part(box(0.075, 0.05, 0.09, 0.02), GLOVE, { p: [0.01, -0.004, 0.105] }), part(cyl(0.032, 0.036, 0.07, 14), CUFF, { p: [0.012, -0.004, 0.17], r: [PI / 2, 0, 0] })]), lever), { userData: { lever } }); },
  handsaw: () => mesh([part(box(0.006, 0.12, 0.62, 0.002), BRIGHT, { p: [0, 0, -0.42], r: [0.05, 0, 0] }), ...Array.from({ length: 21 }, (_, i) => part(box(0.008, 0.016, 0.016, 0.001), STEEL, { p: [0, -0.066 - (i - 10) * 0.0014, -0.13 - i * 0.029], r: [PI / 4, 0, 0] })), part(box(0.026, 0.15, 0.09, 0.02), WOOD, { p: [0, 0, -0.06] }), part(torus(0.055, 0.017, PI * 2, 14), WOOD, { p: [0, 0, 0.02], r: [0, PI / 2, 0] }), ...hands([0, 0, 0.075, [0, 1, 0], [0.1, -0.2, 1]])]),
  axe: () => mesh([rod([0, -0.45, 0], [0, 0.6, 0], 0.022, WOOD), part(box(0.04, 0.12, 0.13, 0.012), RED, { p: [0, 0.55, 0.01] }), part(box(0.03, 0.15, 0.1, 0.008), STEEL, { p: [0, 0.55, -0.09] }), part(box(0.014, 0.21, 0.05, 0.004), BRIGHT, { p: [0, 0.55, -0.155] }), ...hands([0, -0.32, 0, [0, 1, 0], [0.4, -0.2, 1]], [0, -0.06, 0, [0, 1, 0], [-0.4, -0.3, 1]])]),
  fork: () => mesh([rod([0, 0, 0.12], [0, 0.012, -0.1], 0.008, BRIGHT), part(box(0.042, 0.007, 0.05, 0.004), BRIGHT, { p: [0, 0.006, -0.125], r: [0.22, 0, 0] }), ...[-1.5, -0.5, 0.5, 1.5].map((i) => rod([i * 0.0115, 0, -0.145], [i * 0.0115, -0.014, -0.215], 0.0032, BRIGHT, 5)), part(cap(0.017, 0.055, 8), GLOVE, { p: [0.014, -0.012, 0.05], r: [1.35, 0, 0] }), part(box(0.075, 0.055, 0.09, 0.02), GLOVE, { p: [0.008, -0.004, 0.12] }), part(cyl(0.035, 0.04, 0.08, 14), CUFF, { p: [0.008, -0.004, 0.19], r: [PI / 2, 0, 0] })]),
  teacup: () => mesh([part(cyl(0.062, 0.04, 0.085, 18), '#f7f4ea', { p: [0, 0, 0] }), part(cyl(0.055, 0.055, 0.004, 18), '#6f8f3c', { p: [0, 0.038, 0] }), part(cyl(0.0635, 0.0605, 0.012, 18), '#5a86b8', { p: [0, 0.024, 0] }), part(torus(0.026, 0.0075, PI * 2, 12), '#f7f4ea', { p: [0.076, 0, 0] }), part(cap(0.0125, 0.055, 6), GLOVE, { p: [0.1, 0.045, 0.02], r: [0.3, 0, -0.9] }), part(box(0.075, 0.075, 0.075, 0.024), GLOVE, { p: [0.105, -0.012, 0.045] }), part(cyl(0.035, 0.04, 0.09, 14), CUFF, { p: [0.112, -0.016, 0.115], r: [PI / 2, 0, 0] })]),
  toothbrush: () => mesh([rod([0, 0, 0.16], [0, 0.006, -0.12], 0.0085, '#4fb3c8'), part(box(0.02, 0.012, 0.06, 0.005), '#4fb3c8', { p: [0, 0.006, -0.14] }), ...Array.from({ length: 12 }, (_, i) => part(box(0.0045, 0.026, 0.0065, 0.001), i % 4 === 1 ? '#5a86d8' : '#ffffff', { p: [((i % 2) - 0.5) * 0.011, -0.012, -0.115 - Math.floor(i / 2) * 0.0095] })), part(cap(0.017, 0.055, 8), GLOVE, { p: [0.012, -0.012, 0.05], r: [1.35, 0, 0] }), part(box(0.075, 0.055, 0.09, 0.02), GLOVE, { p: [0.008, -0.004, 0.13] }), part(cyl(0.035, 0.04, 0.08, 14), CUFF, { p: [0.008, -0.004, 0.2], r: [PI / 2, 0, 0] })]),
  mop: () => mesh([rod([0, 0, 0.55], [0, 0, -1.25], 0.018, '#5a86b8'), part(cyl(0.05, 0.06, 0.07, 12), GRIP, { p: [0, 0, -1.28], r: [PI / 2, 0, 0] }), ...Array.from({ length: 22 }, (_, i) => { const a = i / 22 * PI * 2, r = i % 2 ? 0.17 : 0.11; return rod([Math.cos(a) * 0.035, Math.sin(a) * 0.035, -1.3], [Math.cos(a) * r, Math.sin(a) * r * 0.5 - 0.02, -1.46 - (i % 3) * 0.02], 0.014, i % 3 ? '#ece4cf' : '#cfc4a6', 5); }), ...hands([0, 0, 0.2], [0, 0, -0.35, [0, 0, 1], [-0.45, -0.75, 0.5]])]),
  garden: () => mesh([part(cyl(0.02, 0.028, 0.16, 12), YEL, { p: [0, 0, -0.16], r: [-PI / 2, 0, 0] }), part(cyl(0.024, 0.018, 0.03, 12), GRIP, { p: [0, 0, -0.25], r: [-PI / 2, 0, 0] }), rod([0, 0, -0.08], [0, -0.005, 0.14], 0.021, '#3f9a52'), rod([0, -0.005, 0.14], [0.05, -0.1, 0.32], 0.021, '#3f9a52'), rod([0.05, -0.1, 0.32], [0.06, -0.34, 0.44], 0.021, '#3f9a52'), ...hands([0, -0.004, 0.02])]),
  shoe: () => mesh([part(box(0.105, 0.028, 0.29, 0.012), '#3a2a20', { p: [0, -0.045, -0.13] }), part(box(0.098, 0.06, 0.26, 0.026), '#7a4a2c', { p: [0, -0.005, -0.135] }), part(ball(0.053, 12, 9), '#8a5632', { p: [0, 0, -0.225], s: [0.95, 0.72, 1] }), part(box(0.092, 0.085, 0.12, 0.028), '#7a4a2c', { p: [0, 0.045, -0.045] }), part(cyl(0.036, 0.04, 0.012, 14), '#2a1c14', { p: [0, 0.088, -0.04] }), ...[0, 1, 2].map((i) => rod([-0.025, 0.036 - i * 0.003, -0.118 - i * 0.028], [0.025, 0.036 - i * 0.003, -0.128 - i * 0.028], 0.004, '#f1ead6', 5)), part(box(0.085, 0.03, 0.05, 0.01), '#2a1c14', { p: [0, -0.066, -0.01] }), ...hands([0, 0.055, 0.035, [1, 0, 0], [0.2, 0.05, 1]])]),
};

/** How long one stroke takes to swing through, where it is not the usual third of a second. */
export const SWING = { scythe: 1.9, axe: 2.6, shoe: 3.6, shears: 3.4, hands: 3, dustpan: 3, scissors: 4.6, gilt: 4.6, clippers: 4.6, handsaw: 3.2, teacup: 2.6 };
/** Put one of them where it belongs this frame. sw runs 1 to 0 through a stroke. */
export function poseHand(id, h, { sw, using, t, pose, jig }) {
  const u = h.userData, k = Math.sin(sw * PI);
  if (id === 'scissors' || id === 'gilt') { pose(0.15, -0.17 - k * 0.012, -0.56 - k * 0.04, 0.42, 0.3, 0.12); const o = 0.36 * (1 - k) * (using ? 1 : 0.5) + 0.02; u.a.rotation.y = -o; u.b.rotation.y = o; }
  else if (id === 'shears') { pose(0.06, -0.25 - k * 0.02, -0.92 - k * 0.05, 0.4, 0.1, 0.04); const o = 0.36 * (1 - k) * (using ? 1 : 0.6) + 0.03; u.a.rotation.y = -o; u.b.rotation.y = o; }
  else if (id === 'scythe') { const e = sw > 0 ? (1 - sw) ** 2 * (3 - 2 * (1 - sw)) : 0, a = sw > 0 ? (e < 0.55 ? lerp(-0.75, 0.75, e / 0.55) : lerp(0.75, -0.3, (e - 0.55) / 0.45)) : -0.15; pose(0.2, -0.04, -0.98, 0.02, a, -0.05 - Math.abs(a) * 0.05); }
  else if (id === 'trimmer') { const s = using ? Math.sin(t * 3.4) * 0.17 : 0; pose(0.27, -0.12 + jig * 0.8, -0.75, 0.06, 0.14 + s, 0.04); u.head.rotation.y += using ? 1.9 : 0; }
  else if (id === 'hands') { pose(0.02, -0.21 - k * 0.05, -0.62 - k * 0.14, 0.3 - k * 0.4); u.a.position.x = -0.16 + k * 0.08; u.b.position.x = 0.16 - k * 0.08; u.a.rotation.y = -0.15 - k * 0.45; u.b.rotation.y = 0.15 + k * 0.45; }
  else if (id === 'dustpan') { pose(0.02, -0.27, -0.88, 0.42); u.brush.position.set(0.12 - k * 0.12, 0.09 + (1 - k) * 0.03, -0.22 + k * 0.14); u.brush.rotation.set(-0.35, 0, k * 0.22); }
  else if (id === 'clippers') { pose(0.075, -0.075 - k * 0.003, -0.34 - k * 0.02, 0.3, 0.42, 0.1); u.lever.rotation.x = -0.34 * (1 - k); }
  else if (id === 'handsaw') pose(0.2, -0.17, -0.72 + Math.cos(sw * PI * 2) * 0.13 * (sw > 0 ? 1 : 0), 0.12, 0.34, 0.55);
  else if (id === 'axe') { const a = sw > 0.62 ? lerp(-1.75, 0.6, (sw - 0.62) / 0.38) : lerp(0.3, -1.75, sw / 0.62); pose(0.4 - k * 0.22, -0.42 + k * 0.12, -1.15 - k * 0.16, sw > 0 ? a : 0.3, 0.5 * (1 - k), -0.4 * (1 - k * 0.6)); }
  else if (id === 'fork') { const s = using ? Math.sin(t * 15) : 0; pose(0.12, -0.115, -0.45 + s * 0.035, 0.3, 0.34, 0); }
  else if (id === 'teacup') pose(0.1, -0.13 - k * 0.09, -0.55 - k * 0.12, 0.35 - k * 0.9, 0.3, 0);
  else if (id === 'toothbrush') { const s = using ? Math.sin(t * 34) : 0; pose(0.12 + s * 0.012, -0.115, -0.45 + s * 0.022, 0.25, 0.34, 0.5); }
  else if (id === 'mop') { const s = using ? Math.sin(t * 7.5) : 0; pose(0.3, -0.3, -0.9 - Math.abs(s) * 0.1, -0.06, 0.24 + s * 0.24, 0); }
  else if (id === 'garden') pose(0.17, -0.16 + jig * 0.5, -0.62, 0.12, 0.2);
  else if (id === 'shoe') { const a = sw > 0.6 ? lerp(-0.9, 0.7, (sw - 0.6) / 0.4) : lerp(0.35, -0.9, sw / 0.6); pose(0.2 - k * 0.09, -0.17 + (sw > 0.6 ? 0.1 : 0) * k, -0.66 - k * 0.18, sw > 0 ? a : 0.35, 0.35, 0.1); }
  else return false;
  return true;
}
