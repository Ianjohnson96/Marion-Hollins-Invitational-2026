import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cap, cyl, mesh, part, rod, torus } from './shared.js';
import { eye, group } from './models.js';

const PI = Math.PI;
/** Many of one thing in a single draw. Parts painted pure white take each one's own colour. */
export function crowd(parts, max) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 });
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor = vec4(color.r > .995 && color.g > .995 && color.b > .995 ? instanceColor.rgb : color.rgb, 1.);'); }; mat.customProgramCacheKey = () => 'crowd';
  const m = new THREE.InstancedMesh(mergeGeometries(parts), mat, max); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
  const O = new THREE.Object3D(), C = new THREE.Color();
  return {
    mesh: m, begin() { m.count = 0; },
    add(x, y, z, yaw = 0, scale = 1, color = null, pitch = 0, roll = 0) { if (m.count >= max) return; O.position.set(x, y, z); O.rotation.set(pitch, yaw, roll, 'YXZ'); if (Array.isArray(scale)) O.scale.set(...scale); else O.scale.setScalar(scale); O.updateMatrix(); m.setMatrixAt(m.count, O.matrix); if (color) m.setColorAt(m.count, C.set(color)); m.count++; },
    end() { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; },
  };
}
const SELF = '#ffffff', CREAMY = '#f9f6ea';
export const KEVIN_COLS = ['#3f8fc4', '#d8593a', '#e0ad2f', '#7a58b0', '#4c9c6a', '#c65a8a'];
export const kevinBody = () => [
  part(ball(0.34, 18, 9), SELF, { p: [0, 0.17, 0], s: [0.98, 0.55, 1.18] }), part(cyl(0.36, 0.38, 0.09, 20), '#2f3336', { p: [0, 0.1, 0], s: [0.95, 1, 1.15] }), part(box(0.3, 0.05, 0.16), '#20262b', { p: [0, 0.29, -0.2], r: [0.5, 0, 0] }), part(cyl(0.012, 0.012, 0.26, 6), '#2f3336', { p: [0.14, 0.42, 0.2] }), part(ball(0.032, 8, 6), '#ff5a3c', { p: [0.14, 0.56, 0.2] }), part(box(0.1, 0.03, 0.3), '#f5f1e2', { p: [0, 0.355, 0.05] }), ...[-1, 1].map((s) => part(cyl(0.15, 0.15, 0.09, 12), '#232527', { p: [s * 0.33, 0.14, 0.16], r: [0, 0, PI / 2] })),
];
export const kevinEyes = () => [-1, 1].flatMap((s) => [part(ball(s > 0 ? 0.1 : 0.085, 10, 8), CREAMY, { p: [s * 0.12, s > 0 ? 0.38 : 0.36, -0.22] }), part(ball(0.05, 8, 6), '#1c1a1c', { p: [s * 0.12 + 0.012, s > 0 ? 0.37 : 0.35, -0.295] })]);
export const hardHat = () => [part(ball(0.2, 14, 8), '#f0bd3a', { p: [0, 0.4, 0], s: [1, 0.6, 1.1] }), part(cyl(0.25, 0.25, 0.02, 16), '#f0bd3a', { p: [0, 0.38, -0.02], s: [1, 1, 1.15] }), part(box(0.05, 0.03, 0.4), '#d9a320', { p: [0, 0.52, 0] })];
export const cone = () => [part(new THREE.ConeGeometry(0.17, 0.62, 14), '#f0642a', { p: [0, 0.35, 0] }), part(cyl(0.085, 0.115, 0.13, 14), CREAMY, { p: [0, 0.37, 0] }), part(box(0.44, 0.05, 0.44), '#e0561f', { p: [0, 0.025, 0] })];

const GRIP = { goose: ['#e9e4d6', '#6b5b4a', '#26282a'], duck: ['#8d7558', '#2f7a52', '#e8b22c'] };
/** Goose or duck, standing or afloat. */
export function bird(kind) {
  const [coat, wing, head] = GRIP[kind], goose = kind === 'goose', k = goose ? 1 : 0.55, ps = [part(ball(0.26, 14, 10), goose ? '#8a7a66' : coat, { p: [0, 0.42, 0.05], s: [0.85, 0.8, 1.45] }), part(ball(0.16, 10, 8), coat, { p: [0, 0.4, 0.34], s: [0.8, 0.8, 1.1] }), part(new THREE.ConeGeometry(0.09, 0.2, 6), coat, { p: [0, 0.5, 0.5], r: [1.9, 0, 0] })];
  if (goose) ps.push(rod([0, 0.5, -0.22], [0, 0.98, -0.36], 0.062, head), part(ball(0.095, 10, 8), head, { p: [0, 1.03, -0.4], s: [0.9, 0.9, 1.2] }), part(box(0.17, 0.07, 0.05), CREAMY, { p: [0, 0.99, -0.38] }), part(new THREE.ConeGeometry(0.04, 0.16, 6), '#26282a', { p: [0, 1.01, -0.55], r: [-PI / 2, 0, 0] }), ...eye(-0.06, 1.07, -0.46, 0.02), ...eye(0.06, 1.07, -0.46, 0.02), rod([-0.07, 0.25, 0.05], [-0.07, 0, 0], 0.018, '#3a3330'), rod([0.07, 0.25, 0.05], [0.07, 0, 0], 0.018, '#3a3330'));
  else ps.push(part(ball(0.13, 10, 8), wing, { p: [0, 0.72, -0.3] }), rod([0, 0.45, -0.25], [0, 0.68, -0.3], 0.07, wing), part(torus(0.08, 0.018), CREAMY, { p: [0, 0.6, -0.28], r: [PI / 2, 0, 0] }), part(box(0.1, 0.03, 0.14), '#e8b22c', { p: [0, 0.7, -0.46] }), ...eye(-0.07, 0.76, -0.38, 0.024), ...eye(0.07, 0.76, -0.38, 0.024));
  const wings = [-1, 1].map((s) => { const w = group(mesh([part(ball(0.2, 10, 6), goose ? wing : '#6d5a44', { p: [s * 0.12, 0, 0.06], s: [0.8, 0.22, 1.5] }), part(ball(0.14, 8, 5), goose ? '#4d4136' : '#5a4a38', { p: [s * 0.3, 0, 0.12], s: [1.2, 0.16, 1.3] })])); w.position.set(s * 0.17, 0.52, 0); return w; }), g = group(mesh(ps), ...wings); g.scale.setScalar(k); g.userData = { wings }; return g;
}
export function flap(g, t, k) { const [a, b] = g.userData.wings, w = k > 0 ? Math.sin(t * 13) * 0.9 * k + 0.25 : -1.25; a.rotation.z = -w; b.rotation.z = w; }

/** His Majesty. `look` changes what he has on his head; the boss wears a proper helmet. */
export function gopher(boss = false) {
  const hats = [
    [part(ball(0.1, 12, 6), '#c8402f', { p: [0, 0.535, 0], s: [1, 0.45, 1] }), part(cyl(0.012, 0.012, 0.03, 6), '#f5f1e2', { p: [0, 0.59, 0] }), part(box(0.12, 0.014, 0.08, 0.005), '#c8402f', { p: [0, 0.525, -0.1] })],
    [part(cyl(0.085, 0.085, 0.15, 14), '#26262a', { p: [0, 0.61, 0] }), part(cyl(0.14, 0.14, 0.015, 16), '#26262a', { p: [0, 0.535, 0] }), part(cyl(0.087, 0.087, 0.03, 14), '#c8402f', { p: [0, 0.56, 0] })],
    [part(ball(0.12, 12, 6), '#8c9690', { p: [0, 0.54, 0], s: [1, 0.7, 1.1] }), part(cyl(0.14, 0.14, 0.012, 16), '#8c9690', { p: [0, 0.53, 0] })],
    [...Array.from({ length: 5 }, (_, i) => part(new THREE.ConeGeometry(0.03, 0.1, 5), '#e0ad2f', { p: [Math.cos(i * 1.257) * 0.075, 0.61, Math.sin(i * 1.257) * 0.075] })), part(cyl(0.09, 0.085, 0.05, 12), '#e0ad2f', { p: [0, 0.55, 0] })],
  ].map((h) => mesh(h));
  const g = group(mesh([
    part(cap(0.16, 0.26), '#8f6238', { p: [0, 0.24, 0] }), part(cap(0.11, 0.18), '#d9b382', { p: [0, 0.2, -0.075] }), part(ball(0.06), '#8f6238', { p: [-0.12, 0.5, 0] }), part(ball(0.06), '#8f6238', { p: [0.12, 0.5, 0] }), ...eye(-0.065, 0.43, -0.135, 0.037), ...eye(0.065, 0.43, -0.135, 0.037), part(ball(0.03), '#3a2620', { p: [0, 0.37, -0.18] }), part(box(0.055, 0.06, 0.02, 0.005), '#fffdf0', { p: [0, 0.315, -0.165] }), part(cap(0.035, 0.09, 6), '#7d5430', { p: [-0.14, 0.24, -0.09], r: [0.9, 0, 0.4] }), part(cap(0.035, 0.09, 6), '#7d5430', { p: [0.14, 0.24, -0.09], r: [0.9, 0, -0.4] }),
  ]), ...hats); const stars = mesh([0, 1, 2, 3].map((i) => part(new THREE.OctahedronGeometry(0.045), '#ffd23c', { p: [Math.cos(i * PI / 2) * 0.24, 0.72, Math.sin(i * PI / 2) * 0.24] })), { shadow: false }); g.add(stars);
  if (boss) { g.scale.setScalar(2.4); g.add(mesh([part(ball(0.175, 16, 9), '#5f6b4a', { p: [0, 0.5, 0.01], s: [1, 0.75, 1.05] }), part(torus(0.17, 0.018), '#4d573b', { p: [0, 0.5, 0], r: [PI / 2, 0, 0] }), rod([0.2, 0.05, -0.12], [0.26, 0.75, -0.16], 0.018, '#8a6242'), part(box(0.16, 0.12, 0.01), '#f5f1e2', { p: [0.33, 0.68, -0.16] })])); }
  g.userData = { hats, stars, wear(i) { hats.forEach((h, k) => { h.visible = !boss && k === i % hats.length; }); } }; g.userData.wear(0); return g;
}

const SKINS = ['#eec39a', '#d9a574', '#a8744c', '#7a5236', '#f2cfae'], TOPS = ['#c8402f', '#3f8fc4', '#f0bd3a', '#d86aa0', '#7a58b0', '#4c9c6a', '#f2ead2'], LEGS = ['#e8dcbc', '#5a6b7a', '#8a5a3a', '#c8a24a', '#6f8f6a', '#b0546a'];
const kits = new Map();
/** A golfer, dressed with more confidence than taste. */
export function golfer(n) {
  const v = n % 24; if (!kits.has(v)) {
    const skin = SKINS[(v * 7) % 5], top = TOPS[(v * 5) % 7], leg = LEGS[(v * 11) % 6], hat = v % 4, wide = v % 5 === 0 ? 1.25 : 1;
    const body = [part(cap(0.19, 0.36, 12), top, { p: [0, 1.12, 0], s: [wide, 1, 0.85 * wide] }), part(cyl(0.2, 0.2, 0.08, 14), leg, { p: [0, 0.86, 0], s: [wide, 1, 0.85 * wide] }), part(ball(0.15, 14, 10), skin, { p: [0, 1.62, 0] }), part(ball(0.03, 6, 5), skin, { p: [0, 1.6, -0.155] }), ...eye(-0.052, 1.65, -0.12, 0.022), ...eye(0.052, 1.65, -0.12, 0.022)];
    for (const y of [1.0, 1.15, 1.3]) if (v % 3 === 0) body.push(part(cyl(0.195, 0.195, 0.045, 14), '#f5f1e2', { p: [0, y, 0], s: [wide, 1, 0.87 * wide] }));
    if (hat === 0) body.push(part(ball(0.155, 14, 8), '#f5f1e2', { p: [0, 1.7, 0], s: [1, 0.62, 1] }), part(box(0.2, 0.02, 0.14), '#f5f1e2', { p: [0, 1.68, -0.18] })); else if (hat === 1) body.push(part(cyl(0.27, 0.27, 0.02, 18), '#e8d2a4', { p: [0, 1.72, 0] }), part(cyl(0.12, 0.15, 0.13, 14), '#e8d2a4', { p: [0, 1.78, 0] }), part(cyl(0.152, 0.152, 0.035, 14), top, { p: [0, 1.74, 0] })); else if (hat === 2) body.push(part(ball(0.18, 14, 8), leg, { p: [0, 1.73, 0.01], s: [1.1, 0.42, 1.15] }), part(ball(0.04, 8, 6), '#c8402f', { p: [0, 1.82, 0] })); else body.push(part(ball(0.158, 12, 8), ['#6b4a2c', '#d9d4c8', '#2a2320'][v % 3], { p: [0, 1.66, 0.03], s: [1, 0.95, 1] }));
    if (v % 4 === 1) body.push(part(box(0.14, 0.05, 0.03), ['#6b4a2c', '#d9d4c8'][v % 2], { p: [0, 1.565, -0.145] }));
    const limb = [part(cap(0.075, 0.6, 8), leg, { p: [0, -0.4, 0] }), part(box(0.13, 0.09, 0.27, 0.03), '#f2ead2', { p: [0, -0.8, -0.05] })], arms = [rod([-0.21, 0, 0], [-0.03, -0.4, -0.3], 0.05, top), rod([0.21, 0, 0], [0.03, -0.4, -0.3], 0.05, top), part(ball(0.06, 8, 6), skin, { p: [0, -0.42, -0.31] }), rod([0, -0.35, -0.29], [0, -1.2, -0.6], 0.012, '#c3cacd', 5), part(box(0.05, 0.06, 0.13), '#5d6266', { p: [0, -1.22, -0.63] })];
    kits.set(v, { body: mesh(body), leg: mesh(limb), arms: mesh(arms) });
  }
  const K = kits.get(v), legs = [-0.09, 0.09].map((x) => { const l = K.leg.clone(); l.position.set(x, 0.86, 0); return l; }), arms = K.arms.clone(), torso = new THREE.Group(); arms.position.set(0, 1.32, 0); torso.add(K.body.clone(), arms); const g = group(torso, ...legs); g.userData = { torso, arms, legs, p: Math.random() * 6 }; return g;
}
export function poseGolfer(o, q, t) {
  const { torso, arms, legs, p } = o.userData, w = q.riding ? 0 : Math.min(1, (q.pace ?? 0) / 1.5), st = t * 7 + p; legs[0].rotation.x = q.riding ? -1.3 : Math.sin(st) * 0.55 * w; legs[1].rotation.x = q.riding ? -1.3 : -Math.sin(st) * 0.55 * w;
  const s = q.swing, k = s > 0.6 ? (1 - s) / 0.4 : s / 0.6, back = s > 0.6 ? -k : s > 0 ? 1 - k * 2 + 0 : 0; torso.rotation.y = s > 0 ? back * 1.5 : Math.sin(t * 0.8 + p) * 0.08; arms.rotation.set(s > 0 ? -Math.abs(back) * 1.6 : 0, 0, s > 0 ? back * 0.5 : 0);
  const f = Math.min(1, (q.flop ?? 0) * 2.5); o.rotation.x = f * 1.45; o.position.y += f * 0.14; if (q.state === 'cheer') { arms.rotation.x = -2.4 + Math.sin(t * 9) * 0.3; o.position.y += Math.abs(Math.sin(t * 7 + p)) * 0.12; }
}

/** A tame whirlwind, on wages. */
export function tornado() {
  const g = new THREE.CylinderGeometry(1.5, 0.18, 4.2, 22, 14, true); g.translate(0, 2.1, 0);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'uniform float t; varying vec2 u; void main(){ u = uv; vec3 p = position; p.x += sin(t * 2.2 + uv.y * 4.) * .35 * uv.y; p.z += cos(t * 1.9 + uv.y * 3.4) * .35 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float t; varying vec2 u; void main(){ float a = sin(u.x * 25. + u.y * 16. - t * 13.) * .5 + .5, b = sin(u.x * 12.6 - u.y * 26. - t * 9.) * .5 + .5; float k = smoothstep(.45, 1., a * .6 + b * .5); gl_FragColor = vec4(mix(vec3(.62, .55, .42), vec3(.93, .9, .82), b), (.1 + k * .42) * smoothstep(0., .1, u.y) * smoothstep(1., .75, u.y)); }' });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 4; const e = mesh([...eye(-0.3, 2.9, -1.12, 0.17), ...eye(0.3, 2.9, -1.12, 0.17)], { shadow: false }), o = group(m, e); o.userData = { mat }; return o;
}
/** Where bags are emptied on every hole. */
export const bin = () => mesh([part(box(1.5, 0.9, 1.2, 0.03), '#8a6a48', { p: [0, 0.46, 0] }), ...[0.16, 0.42, 0.68, 0.92].flatMap((y) => [part(box(1.62, 0.17, 0.06), '#a8845c', { p: [0, y, 0.62] }), part(box(1.62, 0.17, 0.06), '#a8845c', { p: [0, y, -0.62] }), part(box(0.06, 0.17, 1.24), '#98744e', { p: [-0.78, y, 0] }), part(box(0.06, 0.17, 1.24), '#98744e', { p: [0.78, y, 0] })]), ...[[-0.76, -0.6], [0.76, -0.6], [-0.76, 0.6], [0.76, 0.6]].map(([x, z]) => part(box(0.11, 1.15, 0.11), '#6b4d36', { p: [x, 0.57, z] })), part(ball(0.68, 14, 8), '#5d6a34', { p: [0, 0.9, 0], s: [1, 0.5, 0.8] }), rod([0.4, 0.8, 0.1], [0.75, 2.0, 0.35], 0.025, '#b58a56'), ...[-0.08, 0, 0.08].map((x) => rod([0.4 + x, 0.85, 0.1], [0.36 + x, 0.55, 0.05], 0.012, '#aeb7ba', 4))]);
/** The tree of upgrades: old, enormous, and hung with one lantern for every few things you own. */
export function lanterns(n) {
  const ps = []; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 1.8 + ((i * 7) % 10) * 0.31, y = 3.2 + ((i * 13) % 11) * 0.27; ps.push([Math.cos(a) * r, y, Math.sin(a) * r, i]); } return ps;
}
