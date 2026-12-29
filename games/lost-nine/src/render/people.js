import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cap, cyl, part, propMaterial, rod, torus } from './shared.js';
import { STUFF } from './stuff.js';

/**
 * Everybody in the game. A person is one drawing with sixteen bones in it: lofted clothes that bend at the elbow and the knee,
 * a head with a jaw, ears, hair and an opinion, and hands that go where they are put. They face -z with their feet at nought.
 */
const PI = Math.PI, { abs, cos, max, min, sin, sign: sgn } = Math, clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const HIP = 0.86, KNEE = 0.47, ANKLE = 0.1, SHOULDER = [0.185, 1.335], ELBOW = 1.075, WRIST = 0.83, NECK = 1.43, SKULL = [0, 1.585, -0.016], EYE = [0.058, 1.615, -0.142];
/** Name, whose child, and where it turns. */
const RIG = [['hips', null, [0, HIP, 0]], ['spine', 'hips', [0, 0.96, 0]], ['head', 'spine', [0, NECK, 0]], ['armL', 'spine', [-SHOULDER[0], SHOULDER[1], 0]], ['foreL', 'armL', [-SHOULDER[0], ELBOW, 0]], ['armR', 'spine', [SHOULDER[0], SHOULDER[1], 0]], ['foreR', 'armR', [SHOULDER[0], ELBOW, 0]],
  ['thighL', 'hips', [-0.088, HIP, 0]], ['shinL', 'thighL', [-0.088, KNEE, 0]], ['footL', 'shinL', [-0.088, ANKLE, 0]], ['thighR', 'hips', [0.088, HIP, 0]], ['shinR', 'thighR', [0.088, KNEE, 0]], ['footR', 'shinR', [0.088, ANKLE, 0]], ['prop', 'spine', [0, 1, -0.3]], ['lids', 'head', [0, EYE[1], EYE[2]]], ['mouth', 'head', [0, 1.508, -0.144]]];
const B = Object.fromEntries(RIG.map(([n], i) => [n, i])), AT = Object.fromEntries(RIG.map(([n, , p]) => [n, p])), UPPER = SHOULDER[1] - ELBOW, FORE = 0.29;

/** A skin stretched over a stack of rounded slices: [height, half width, half depth, x, z, squareness]. */
export function loft(rings, seg = 14) {
  const P = [], I = [], n = rings.length; for (const [y, w, d, x = 0, z = 0, e = 2.2] of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * PI * 2, c = cos(a), s = sin(a); P.push(x + w * sgn(c) * abs(c) ** (2 / e), y, z + d * sgn(s) * abs(s) ** (2 / e)); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg, a = j * seg + i, b = a + seg, c = (j + 1) * seg + k, d = j * seg + k; I.push(a, b, d, b, c, d); }
  for (const j of [0, n - 1]) { const [y, , , x = 0, z = 0] = rings[j], m = P.length / 3; P.push(x, y, z); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; if (j) I.push(a, m, b); else I.push(a, b, m); } }
  if (rings[0][0] > rings[n - 1][0]) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** A ball with no seam, pushed about by `f(x, y, z) => [x, y, z]` given each point of it. */
function shaped(w, h, f, o = {}) {
  let g = new THREE.SphereGeometry(1, w, h, 0, PI * 2, o.from ?? 0, o.span ?? PI); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g;
}
const bump = (x, y, a, b, r) => Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (r * r));
/** The shape of a head, `k` times life size: a forehead, a brow, cheeks and a chin, and sockets for the eyes to sit in. */
const skull = (x, y, z, k = 1, jaw = 0.3) => {
  const j = smooth(0.05, -1, y), front = z < 0 ? smooth(0, 0.7, -z) : 0; let Z = z * 0.163 * (z > 0 ? 1.04 : 1) * (1 - 0.1 * j);
  Z += front * (0.014 * (bump(x, y, -0.4, 0.17, 0.2) + bump(x, y, 0.4, 0.17, 0.2)) - 0.007 * smooth(0.55, 0.32, y) * smooth(0.2, 0.32, y) - 0.012 * (bump(x, y, -0.5, -0.25, 0.28) + bump(x, y, 0.5, -0.25, 0.28)) - 0.012 * bump(x, y, 0, -0.5, 0.35) - 0.02 * bump(x, y, 0, -0.88, 0.3));
  return [x * 0.146 * (1 - jaw * j) * k, y * 0.186 * k, Z * k];
};

const rigid = (b) => () => [b, b, 0], blend = (a, b, y0, y1) => (x, y) => [a, b, smooth(y0, y1, y)];
const leg = (s) => { const [t, k, f] = s < 0 ? [B.thighL, B.shinL, B.footL] : [B.thighR, B.shinR, B.footR]; return (x, y) => (y > 0.7 ? [B.hips, t, smooth(0.93, 0.8, y)] : y > 0.25 ? [t, k, smooth(KNEE + 0.07, KNEE - 0.07, y)] : [k, f, smooth(ANKLE + 0.03, ANKLE - 0.02, y)]); };
const arm = (s) => { const [a, f] = s < 0 ? [B.armL, B.foreL] : [B.armR, B.foreR]; return (x, y) => (y > ELBOW + 0.1 ? [B.spine, a, 0.15 + 0.85 * smooth(1.375, 1.25, y)] : [a, f, smooth(ELBOW + 0.055, ELBOW - 0.055, y)]); };
/** Tie a piece of somebody to their bones. */
function tie(g, f) {
  const p = g.attributes.position, n = p.count, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const [a, b, w] = f(p.getX(i), p.getY(i), p.getZ(i)), k = Math.round(clamp(w, 0, 1) * 255); I[i * 4] = a; I[i * 4 + 1] = b; W[i * 4] = 255 - k; W[i * 4 + 1] = k; }
  // How far round and how far up, for the weave, so a pattern goes with the shirt and not with the room. The join is down the back.
  const M = g.attributes.stuff; for (let i = 0; i < n; i += 3) { if (M.getX(i) < STUFF.knit || M.getX(i) === STUFF.eye) continue; const a = [0, 1, 2].map((k) => Math.atan2(p.getX(i + k), -p.getZ(i + k))), top = max(...a); a.forEach((v, k) => M.setXYZ(i + k, M.getX(i), (top - v > PI ? v + PI * 2 : v) * 0.19, p.getY(i + k))); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); return g;
}
const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`, tint = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const SKIN = { stuff: STUFF.skin }, HAIR = { stuff: STUFF.hair }, KNIT = { stuff: STUFF.knit };

/** Hair as a thicker skull that sinks out of sight wherever there is no hair. */
function hairOn(style, col) {
  const out = [], [front, side, back, thick, top] = { short: [0.52, 0.12, -0.55, 1.07, 1], quiff: [0.5, 0.14, -0.5, 1.07, 1], parting: [0.56, 0.08, -0.6, 1.08, 1], bob: [0.6, -0.5, -0.95, 1.13, 1], bun: [0.6, 0.0, -0.5, 1.06, 1], curly: [0.55, -0.1, -0.7, 1.17, 1], ring: [2, 0.05, -0.55, 1.07, 0.42], tail: [0.58, 0.0, -0.45, 1.07, 1], under: [2, 0.05, -0.6, 1.05, 0.5] }[style];
  out.push(part(shaped(26, 18, (x, y, z) => {
    const lim = z < 0 ? lerp(side, front, smooth(0.15, 0.75, -z)) : lerp(side, back, smooth(-0.05, 0.6, z)), over = top < 1 && y > top ? smooth(top + 0.18, top, y) : 1, on = smooth(lim - 0.07, lim + 0.09, y) * over;
    let k = lerp(0.9, thick, on); if (style === 'curly') k += on * 0.05 * sin(x * 21) * sin(y * 23 + 1) * sin(z * 19 + 2); if (style === 'quiff' && z < 0) k += on * 0.13 * smooth(0.4, 0.85, y) * smooth(0.75, 0, abs(x)); if (style === 'parting') k += on * 0.05 * smooth(-0.35, -0.2, x) * smooth(0.5, 0.9, y); if (style === 'bob') k += on * 0.09 * smooth(0, -0.6, y);
    const q = skull(x, y, z, k, 0.12); return [q[0], q[1] + 0.004, q[2]];
  }), col, { p: SKULL, ...HAIR }));
  if (style === 'bun') out.push(part(ball(0.066, 12, 9), col, { p: [0, 1.735, 0.09], ...HAIR }), part(torus(0.045, 0.012), '#c8402f', { p: [0, 1.705, 0.075], r: [PI / 2 - 0.6, 0, 0] }));
  if (style === 'tail') for (let i = 0; i < 5; i++) out.push(part(ball(0.05 - i * 0.006, 10, 7), col, { p: [0, 1.66 - i * 0.055, 0.175 + sin(i * 0.8) * 0.025], s: [1, 1.25, 0.9], ...HAIR }));
  return out;
}
function hatOn(kind, col, trim) {
  const [x, y, z] = SKULL, dome = (k, h, lift = 0.055) => part(shaped(20, 8, (a, b, c) => [a * 0.166 * k, max(b, 0) * h, c * 0.186 * k], { span: PI * 0.56 }), col, { p: [x, y + lift, z], ...KNIT }), brim = (w, d, at, tip, c = col) => part(shaped(16, 8, (a, b, q) => [a * w, b * 0.011 - 0.018 * a * a, q * d]), c, { p: [0, y + at, z - 0.165], r: [tip, 0, 0], ...KNIT });
  const band = (c, at = 0.07, h = 0.034) => part(loft([[y + at - h / 2, 0.171, 0.191, 0, z], [y + at + h / 2, 0.169, 0.189, 0, z]], 20), c, KNIT), round = (w, d, c, at, up = 0) => part(shaped(24, 6, (a, b, q) => [a * w, b * 0.009 + up * (a * a + q * q), q * d]), c, { p: [0, y + at, z] });
  if (kind === 'cap') return [dome(1.02, 0.135), brim(0.115, 0.13, 0.066, 0.16, trim), part(ball(0.013, 8, 6), trim, { p: [0, y + 0.192, z] }), part(box(0.05, 0.04, 0.008, 0.003), trim, { p: [0, y + 0.115, z - 0.176], r: [-0.42, 0, 0] })];
  if (kind === 'visor') return [band(col, 0.075, 0.045), brim(0.125, 0.14, 0.066, 0.18)];
  if (kind === 'straw') return [part(shaped(24, 6, (a, b, q) => [a * 0.3, b * 0.01 - 0.03 * (q * q) + 0.02 * a * a, q * 0.32]), '#e8d2a4', { p: [0, y + 0.075, z] }), part(loft([[y + 0.07, 0.17, 0.19, 0, z], [y + 0.17, 0.155, 0.17, 0, z], [y + 0.185, 0.13, 0.145, 0, z]], 20), '#e8d2a4'), band(trim, 0.095, 0.04)];
  if (kind === 'flat') return [part(shaped(20, 10, (a, b, c) => [a * 0.182, b * (b > 0 ? 0.095 : 0.03), c * 0.205 - 0.012]), col, { p: [0, y + 0.085, z], r: [0.1, 0, 0], stuff: STUFF.plaid }), brim(0.115, 0.075, 0.062, 0.2), part(ball(0.012, 6, 5), col, { p: [0, y + 0.18, z] })];
  if (kind === 'tam') return [band(trim, 0.07, 0.04), part(shaped(20, 10, (a, b, c) => [a * 0.235, b * 0.06, c * 0.25]), col, { p: [0.015, y + 0.125, z + 0.01], r: [0, 0, -0.1], stuff: STUFF.plaid }), part(ball(0.042, 10, 8), trim, { p: [0.02, y + 0.195, z], ...HAIR })];
  if (kind === 'bucket') return [part(loft([[y + 0.03, 0.225, 0.245, 0, z], [y + 0.085, 0.172, 0.19, 0, z], [y + 0.18, 0.145, 0.16, 0, z], [y + 0.19, 0.11, 0.125, 0, z]], 20), col, KNIT), band(trim, 0.1, 0.03)];
  if (kind === 'bowler') return [dome(1.02, 0.15, 0.06), round(0.225, 0.25, col, 0.062, 0.02), band(trim, 0.085, 0.03)];
  return [];
}

/** Everything a person is made of. Colours, and a few plain words for the rest. */
export function build(o) {
  const { skin = '#eec39a', hair = '#6b4a2c', hat = null, hatCol = '#f5f1e2', top = '#3f8fc4', trim = '#f5f1e2', over = null, sleeve = 'short', leg: lk = 'trousers', legs = '#e8dcbc', sock = '#f5f1e2', shoe = '#f5f1e2', belly = 0.2, wide = 1, tall = 1, weave = 'knit', legWeave = 'knit', eyes = '#4a7a9a', smile = 1, lips = null, club = null } = o;
  const ps = [], add = (g, f) => { ps.push(tie(g, f)); }, st = (w) => ({ stuff: STUFF[w] }), dark = shade(skin, 0.82), head = rigid(B.head), spine = rigid(B.spine), body = (x, y) => [B.hips, B.spine, smooth(0.9, 1.05, y)];
  // The trunk
  const W = (w) => w * wide, b = belly, trunk = (g = 0) => [[0.9, W(0.158) + b * 0.03 + g, 0.118 + b * 0.05 + g, 0, -b * 0.035], [1.0, W(0.156) + b * 0.06 + g, 0.12 + b * 0.115 + g, 0, -b * 0.08], [1.1, W(0.165) + b * 0.045 + g, 0.122 + b * 0.09 + g, 0, -b * 0.06], [1.2, W(0.184) + b * 0.015 + g, 0.122 + b * 0.035 + g, 0, -b * 0.02], [1.28, W(0.193) + g, 0.118 + g], [1.335, W(0.182) + g, 0.108 + g], [1.372, W(0.142) + g, 0.093 + g], [1.396, W(0.1) + g, 0.082 + g], [1.42, 0.074 + g * 0.4, 0.07 + g * 0.4]];
  add(part(loft(trunk(), 20), top, st(weave)), body); if (over) add(part(loft(trunk(0.009).slice(0, 6), 20), over, st(o.overWeave ?? 'argyle')), body);
  add(part(loft([[0.76, W(0.1), 0.06], [0.8, W(0.15), 0.1], [0.85, W(0.163) + b * 0.015, 0.121 + b * 0.03, 0, -b * 0.015], [0.925, W(0.161) + b * 0.03, 0.121 + b * 0.05, 0, -b * 0.03]], 20), lk === 'skirt' ? shade(legs, 0.96) : legs, st(legWeave)), rigid(B.hips));
  add(part(loft([[0.905, W(0.164) + b * 0.03, 0.124 + b * 0.05, 0, -b * 0.03], [0.94, W(0.163) + b * 0.035, 0.123 + b * 0.055, 0, -b * 0.032]], 20), '#6b4a2c', { stuff: STUFF.leather }), rigid(B.hips)); add(part(box(0.045, 0.038, 0.012, 0.004), '#d9b04a', { p: [0, 0.922, -0.128 - b * 0.085], stuff: STUFF.metal }), rigid(B.hips));
  add(part(loft([[1.35, 0.064, 0.062], [1.42, 0.056, 0.058, 0, -0.004], [1.49, 0.056, 0.06, 0, -0.01]], 14), skin, SKIN), blend(B.spine, B.head, 1.39, 1.46));
  if (o.collar !== false) for (const s of [-1, 1]) add(part(box(0.075, 0.038, 0.012, 0.005), over ? top : trim, { p: [s * 0.04, 1.4, -0.084], r: [0.55, s * 0.5, s * -0.5], ...KNIT }), spine);
  if (!over && o.buttons !== false) for (const y of [1.33, 1.28]) add(part(ball(0.007, 6, 5), '#fffdf0', { p: [0, y, y > 1.3 ? -0.112 : -0.12] }), spine);
  // Arms: a sleeve, what comes out of it, and a hand worth holding a club with
  for (const s of [-1, 1]) {
    const x = SHOULDER[0] * (0.5 + wide * 0.5) * s, f = arm(s), g = rigid(s < 0 ? B.foreL : B.foreR), long = sleeve === 'long', L = (list) => list.map(([y, w, d = w, z = 0]) => [y, w, d, x + s * 0.012, z]);
    add(part(loft(L([[1.368, 0.026, 0.042, 0], [1.348, 0.047, 0.058], [1.305, 0.055, 0.063], [1.22, 0.053, 0.06], ...(long ? [[1.12, 0.052], [1.075, 0.05], [1.02, 0.049], [0.94, 0.043], [0.865, 0.038]] : [[1.16, 0.057, 0.063], [1.145, 0.054, 0.06]])]), 12), over ? top : o.sleeveCol ?? top, st(weave)), f);
    if (long) add(part(loft(L([[0.885, 0.041], [0.852, 0.042]]), 12), trim, KNIT), f); else add(part(loft(L([[1.2, 0.042], [1.12, 0.041], [1.075, 0.039], [1.0, 0.04], [0.9, 0.031], [0.83, 0.026]]), 12), skin, SKIN), f);
    const palm = s < 0 && o.glove !== false ? '#f5f1e2' : skin, H = palm === skin ? SKIN : { stuff: STUFF.leather }; add(part(loft([[0.85, 0.024, 0.027], [0.81, 0.024, 0.038], [0.765, 0.023, 0.042], [0.75, 0.017, 0.036]].map(([y, w, d]) => [y, w, d, x + s * 0.012, 0]), 12), palm, H), g);
    for (let i = 0; i < 4; i++) add(part(cap(0.0115, 0.034, 6), palm, { p: [x + s * 0.004, 0.735 + (i === 0 || i === 3 ? 0.006 : 0), -0.03 + i * 0.02], r: [0, 0, s * 0.35], ...H }), g); add(part(cap(0.0125, 0.035, 6), palm, { p: [x + s * 0.002, 0.79, -0.044], r: [0.75, 0, s * 0.2], ...H }), g);
  }
  // Legs
  for (const s of [-1, 1]) {
    const x = 0.088 * s * (0.6 + wide * 0.4), f = leg(s), foot = rigid(s < 0 ? B.footL : B.footR), L = (list) => list.map(([y, w, d = w, z = 0]) => [y, w, d, x, z]), k = 1 + b * 0.12;
    const bare = () => add(part(loft(L([[0.8, 0.07, 0.076], [0.62, 0.062, 0.067], [0.5, 0.051, 0.055], [0.45, 0.051, 0.055, -0.003], [0.36, 0.051, 0.056, 0.006], [0.2, 0.036, 0.04], [0.09, 0.034, 0.038]]), 12), skin, SKIN), f), socks = (y, w = 'knit') => add(part(loft(L([[y, 0.056, 0.061, 0.004], [y - 0.02, 0.054, 0.059, 0.004], [0.3 < y ? 0.33 : y - 0.04, 0.053 * (y > 0.3 ? 1 : 0.75), 0.058 * (y > 0.3 ? 1 : 0.75), 0.005], [0.18, 0.04, 0.044], [0.07, 0.038, 0.042]]), 12), sock, st(w)), f);
    if (lk === 'trousers') add(part(loft(L([[0.87, 0.07 * k, 0.1 * k], [0.8, 0.083 * k, 0.1 * k], [0.66, 0.076, 0.084], [0.52, 0.066, 0.071], [0.45, 0.065, 0.069], [0.3, 0.061, 0.065], [0.13, 0.059, 0.066], [0.085, 0.061, 0.07, -0.006]]), 14), legs, st(legWeave)), f);
    else if (lk === 'fours') { add(part(loft(L([[0.87, 0.07, 0.1], [0.8, 0.085, 0.102], [0.62, 0.09, 0.096], [0.5, 0.099, 0.104], [0.42, 0.104, 0.108], [0.375, 0.088, 0.092], [0.36, 0.056, 0.06]]), 14), legs, st(legWeave)), f); socks(0.385, 'argyle'); }
    else if (lk === 'shorts') { bare(); socks(0.2); add(part(loft(L([[0.87, 0.07, 0.1], [0.8, 0.084, 0.101], [0.66, 0.084, 0.092], [0.52, 0.083, 0.09], [0.505, 0.079, 0.086]]), 14), legs, st(legWeave)), f); }
    else if (lk === 'skirt') { bare(); socks(0.2); }
    else if (lk === 'wellies') { add(part(loft(L([[0.87, 0.078, 0.108], [0.8, 0.098, 0.115], [0.62, 0.092, 0.1], [0.42, 0.082, 0.088], [0.35, 0.07, 0.074]]), 14), legs, st(legWeave)), f); add(part(loft(L([[0.42, 0.082, 0.088], [0.405, 0.084, 0.09], [0.39, 0.078, 0.084], [0.25, 0.069, 0.076], [0.12, 0.066, 0.074], [0.05, 0.066, 0.078]]), 14), shoe, { stuff: STUFF.gloss }), f); }
    const rub = lk === 'wellies', big = rub ? 1.18 : 1; add(part(loft([[0, 0.05 * big, 0.128 * big, x, -0.042], [0.022, 0.052 * big, 0.131 * big, x, -0.042], [0.03, 0.05 * big, 0.128 * big, x, -0.042]], 16), rub ? '#2a2d2e' : '#6b4a2c', { stuff: STUFF.rubber }), foot);
    add(part(loft([[0.028, 0.048 * big, 0.124 * big, x, -0.042], [0.055, 0.048 * big, 0.12 * big, x, -0.04], [0.082, 0.045 * big, 0.092 * big, x, -0.022], [0.112, 0.043 * big, 0.06 * big, x, 0.012]], 16), shoe, { stuff: rub ? STUFF.gloss : STUFF.leather }), foot);
    if (!rub) { add(part(loft([[0.04, 0.05, 0.045, x, -0.12], [0.07, 0.042, 0.042, x, -0.11], [0.08, 0.022, 0.03, x, -0.098]], 12), o.toe ?? '#7a4a2c', { stuff: STUFF.leather }), foot); for (const z of [-0.062, -0.04]) add(part(box(0.046, 0.007, 0.008, 0.002), '#fffdf0', { p: [x, 0.09 - (z + 0.04) * -0.55, z], r: [0.5, 0, 0] }), foot); }
  }
  if (lk === 'skirt') add(part(loft([[0.92, W(0.166), 0.126], [0.82, W(0.182), 0.142], [0.66, W(0.21), 0.172], [0.545, W(0.226), 0.19], [0.535, W(0.216), 0.18]], 26), legs, st(legWeave)), (x, y) => [B.hips, x < 0 ? B.thighL : B.thighR, smooth(0.86, 0.5, y) * 0.75 * smooth(0.0, 0.1, abs(x))]);
  // The head
  add(part(shaped(26, 20, (x, y, z) => skull(x, y, z, 1, o.jaw ?? 0.3)), skin, { p: SKULL, ...SKIN }), head); const [, hy, hz] = SKULL, nose = o.nose ?? 1, rosy = tint(skin, '#d8604a', o.rosy ?? 0.16);
  add(part(shaped(12, 10, (x, y, z) => [x * 0.026 * (1 - 0.45 * smooth(-0.2, 1, y)), y * 0.048, z * 0.026 - 0.016 * smooth(0.6, -0.5, y)]), rosy, { p: [0, hy - 0.006, hz - 0.158], s: nose, ...SKIN }), head); for (const s of [-1, 1]) add(part(ball(0.0125, 8, 6), rosy, { p: [s * 0.02 * nose, hy - 0.036 * nose, hz - 0.163], s: nose, ...SKIN }), head);
  for (const s of [-1, 1]) {
    add(part(shaped(12, 8, (x, y, z) => [x * 0.013, y * 0.042 * (y < 0 ? 0.85 : 1), z * 0.028 * (1 - 0.25 * smooth(0, -1, y))]), skin, { p: [s * 0.15, hy + 0.004, hz + 0.012], r: [0.12, s * 0.42, s * 0.08], ...SKIN }), head); add(part(ball(0.017, 8, 6), dark, { p: [s * 0.158, hy + 0.006, hz + 0.004], s: [0.4, 1.25, 0.8], ...SKIN }), head);
    const E = [s * EYE[0], EYE[1], EYE[2]]; add(part(ball(0.0315, 14, 10), '#fffef8', { p: E, stuff: STUFF.eye }), head); add(part(ball(0.0165, 12, 8), eyes, { p: [E[0] - s * 0.004, E[1], E[2] - 0.0205], s: [1, 1, 0.75], stuff: STUFF.eye }), head); add(part(ball(0.0095, 10, 8), '#121012', { p: [E[0] - s * 0.004, E[1], E[2] - 0.0285], s: [1, 1, 0.7], stuff: STUFF.eye }), head);
    add(part(new THREE.SphereGeometry(0.0342, 14, 6, 0, PI * 2, 0, PI * 0.5), tint(skin, rosy, 0.6), { p: E, r: [(o.sleepy ?? 0.42) - 0.1, 0, 0], ...SKIN }), rigid(B.lids)); add(part(new THREE.SphereGeometry(0.0335, 12, 4, 0, PI * 2, 0, PI * 0.3), skin, { p: E, r: [PI + 0.55, 0, 0], ...SKIN }), head);
    const bw = o.brow ?? 1; add(part(cap(0.0085 * bw, 0.042 + 0.01 * bw, 6), o.browCol ?? shade(hair, 0.85), { p: [s * 0.06, hy + 0.077, hz - 0.146 - bw * 0.004], r: [0, s * 0.32, PI / 2 + s * (o.frown ?? -0.14)], ...HAIR }), head);
    if (o.glasses) { add(part(torus(0.036, 0.0042, PI * 2, 18), o.glasses, { p: [s * 0.059, hy + 0.028, hz - 0.17] }), head); add(rod([s * 0.095, hy + 0.034, hz - 0.166], [s * 0.15, hy + 0.03, hz + 0.0], 0.0035, o.glasses, 5), head); if (s > 0) add(rod([-0.024, hy + 0.034, hz - 0.172], [0.024, hy + 0.034, hz - 0.172], 0.0035, o.glasses, 5), head); }
    if (o.moustache) { const m = o.moustache; add(part(cap(0.0145 * m, 0.038 * m, 8), hair, { p: [s * 0.027 * m, hy - 0.058, hz - 0.163], r: [0, s * 0.35, PI / 2 + s * 0.38], ...HAIR }), head); if (m > 1.2) add(part(cap(0.0115 * m, 0.03 * m, 7), hair, { p: [s * 0.062 * m, hy - 0.082 - 0.006 * m, hz - 0.144], r: [0.2, 0, s * 0.45], ...HAIR }), head); }
  }
  const lip = lips ?? tint(skin, '#8a3a34', 0.5); add(part(torus(0.046, 0.0058, PI * 0.62, 12), lip, { p: [0, hy - 0.078 + 0.043 * smile, hz - 0.15], r: [smile > 0 ? 0.16 : -0.3, 0, smile > 0 ? PI * 1.19 : PI * 0.19], s: [1, abs(smile) < 0.5 ? 0.45 : 1, 1], ...SKIN }), head);
  add(part(shaped(12, 8, (x, y, z) => [x * 0.03, y * 0.024 * (y > 0 ? 0.35 : 1), z * 0.018]), '#5a1f22', { p: [0, 1.508, -0.157], stuff: STUFF.eye }), rigid(B.mouth)); add(part(box(0.038, 0.008, 0.012, 0.003), '#fffdf2', { p: [0, 1.51, -0.167] }), rigid(B.mouth));
  if (o.beard) add(part(shaped(24, 16, (x, y, z) => { const on = smooth(-0.12, -0.34, y + (z > 0 ? z * 0.8 : 0) + 0.34 * bump(x, y, 0, -0.35, 0.22)); return skull(x, y * (1 + 0.1 * on * o.beard), z, lerp(0.9, 1.06 + 0.035 * o.beard, on), 0.24); }), hair, { p: SKULL, ...HAIR }), head);
  if (o.style !== 'none') for (const g of hairOn(hat && hat !== 'visor' ? ({ bob: 'bob', bun: 'under', tail: 'tail', curly: 'under' }[o.style] ?? 'under') : o.style ?? 'short', hair)) add(g, head);
  if (hat) for (const g of hatOn(hat, hatCol, o.hatTrim ?? trim)) add(g, head);
  if (club) { // Held at the top, hanging straight down
    const wood = club === 'wood', L = o.reach ?? 0.92, h = AT.prop, P = rigid(B.prop); add(part(cyl(0.0135, 0.011, 0.25, 8), '#2c2a2a', { p: [h[0], h[1] - 0.075, h[2]] }), P); add(part(cyl(0.0065, 0.006, L - 0.2, 7), '#c3cacd', { p: [h[0], h[1] - 0.2 - (L - 0.2) / 2, h[2]] }), P);
    if (wood) add(part(shaped(14, 10, (x, y, z) => [x * 0.036, y * (y > 0 ? 0.034 : 0.022), z * 0.056]), o.clubCol ?? '#a8322a', { p: [h[0], h[1] - L, h[2] - 0.035], stuff: STUFF.gloss }), P); else add(part(box(0.018, 0.045, 0.085, 0.006), '#aeb7ba', { p: [h[0], h[1] - L, h[2] - 0.035], r: [0, 0, 0.28] }), P);
  }
  for (const [g, bone] of o.extras ?? []) add(g, rigid(B[bone]));
  const all = mergeGeometries(ps); all.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7); return all;
}

const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), T = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();
/** A person ready to be posed: `bones` by name, and `reach` to put a hand somewhere. */
export function person(o) {
  const geo = o.isBufferGeometry ? o : build(o), bones = RIG.map(([n]) => Object.assign(new THREE.Bone(), { name: n })); RIG.forEach(([, up, p], i) => { const q = up ? AT[up] : [0, 0, 0]; bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (up) bones[B[up]].add(bones[i]); });
  const m = new THREE.SkinnedMesh(geo, propMaterial); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.castShadow = m.receiveShadow = true; m.boundingSphere = geo.boundingSphere.clone();
  const g = new THREE.Group(); g.add(m); const U = g.userData = { bones: Object.fromEntries(RIG.map(([n], i) => [n, bones[i]])), p: Math.random() * 6, club: 0.92, geo, stance: 0, last: 0,
    /** Bend an arm so the hand lands on `at`, in the space of the chest with the ground at nought. `out` is where the elbow would rather go. */
    reach(s, at, out = [s * 0.5, -0.6, 0.5]) {
      const a = U.bones[s < 0 ? 'armL' : 'armR'], f = U.bones[s < 0 ? 'foreL' : 'foreR'], S = AT[s < 0 ? 'armL' : 'armR']; T.set(at[0] - S[0], at[1] - S[1], at[2] - S[2]); const d = clamp(T.length(), 0.08, UPPER + FORE - 0.002); T.normalize(); N.set(...out); N.addScaledVector(T, -N.dot(T)).normalize();
      const c = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), h = Math.sqrt(max(0, 1 - c * c)); D.copy(T).multiplyScalar(c).addScaledVector(N, h); E.copy(T).multiplyScalar(d).addScaledVector(D, -UPPER).normalize(); a.quaternion.setFromUnitVectors(DOWN, D); Q.copy(a.quaternion).invert(); f.quaternion.setFromUnitVectors(DOWN, E.applyQuaternion(Q));
    },
    /** Hold the thing in your hands at `at`, pointing along `dir`. */
    hold(at, dir) { const b = U.bones.prop, S = AT.spine; b.position.set(at[0] - S[0], at[1] - S[1], at[2] - S[2]); b.quaternion.setFromUnitVectors(DOWN, D.set(...dir).normalize()); },
    /** Legs: `st` how far through a stride, `w` how much of one. */
    stride(st, w, x = 0) { for (const [n, s] of [['L', 1], ['R', -1]]) { const k = sin(st) * s, lift = max(0, cos(st) * s); U.bones[`thigh${n}`].rotation.set(k * 0.5 * w + x, 0, 0); U.bones[`shin${n}`].rotation.set(-(max(0, -k) * 0.25 + lift * 0.85) * w, 0, 0); U.bones[`foot${n}`].rotation.set(-k * 0.2 * w, 0, 0); } U.bones.hips.position.y = HIP - abs(sin(st)) * 0.03 * w; },
    sit() { for (const n of ['L', 'R']) { U.bones[`thigh${n}`].rotation.set(1.42, 0, 0); U.bones[`shin${n}`].rotation.set(-1.3, 0, 0); U.bones[`foot${n}`].rotation.set(0, 0, 0); } },
    /** Blink now and then, and open your mouth when there is something to say. */
    face(t, talk = 0) { const k = (t * 0.27 + U.p) % 1; U.bones.lids.rotation.x = k < 0.035 ? -0.95 : 0; const o = talk > 0 ? 0.35 + 0.65 * abs(sin(t * 11) * sin(t * 4.3 + 1)) : 0.02; U.bones.mouth.scale.set(0.75 + 0.25 * min(1, o * 2), o, talk > 0 ? 1 : 0.4); },
    free() { m.skeleton.dispose(); } };
  U.reach(-1, [-0.22, 0.76, -0.04]); U.reach(1, [0.22, 0.76, -0.04]); U.face(1); return g;
}
/** Somebody who will never move again: their shape as it stands, with the bones taken out. */
export function baked(g) {
  g.updateMatrixWorld(true); const m = g.children[0], S = m.skeleton, src = m.geometry, n = src.attributes.position.count, out = src.clone(), P = out.attributes.position, O = out.attributes.normal, I = src.attributes.skinIndex, K = src.attributes.skinWeight; S.update(); const M = S.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, S.boneInverses[i])), v = new THREE.Vector3(), a = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const w = K.getY(i), A = M[I.getX(i)], Z = M[I.getY(i)]; a.fromBufferAttribute(src.attributes.position, i); v.copy(a).applyMatrix4(A).multiplyScalar(1 - w).add(q.copy(a).applyMatrix4(Z).multiplyScalar(w)); P.setXYZ(i, v.x, v.y, v.z); a.fromBufferAttribute(src.attributes.normal, i); v.copy(a).transformDirection(A).multiplyScalar(1 - w).add(q.copy(a).transformDirection(Z).multiplyScalar(w)).normalize(); O.setXYZ(i, v.x, v.y, v.z); }
  out.deleteAttribute('skinIndex'); out.deleteAttribute('skinWeight'); out.computeBoundingBox(); return out;
}

/** Head and shoulders of somebody, for a frame: `[geometry]` facing +z, about a metre tall, and almost flat. */
export function bust(o) {
  const all = baked(person(o)), p = all.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) if (min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > 1.17 && max(abs(p.getX(i)), abs(p.getX(i + 1)), abs(p.getX(i + 2))) < 0.24) keep.push(i, i + 1, i + 2);
  const g = new THREE.BufferGeometry(); for (const k in all.attributes) { const a = all.attributes[k], v = new Float32Array(keep.length * a.itemSize); keep.forEach((j, i) => { for (let c = 0; c < a.itemSize; c++) v[i * a.itemSize + c] = a.array[j * a.itemSize + c]; }); g.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); }
  g.translate(0, -1.47, 0); g.rotateY(PI); all.dispose(); return g;
}

// ---- Golfers
const SKINS = ['#efc6a2', '#dca67c', '#ab7850', '#7c5338', '#f3d3b8', '#c98f64'], TOPS = ['#d2503c', '#3f8fc4', '#efbf45', '#d8759f', '#7a62b4', '#4c9c6a', '#f2ead2', '#2f9a9a'], LEGS = ['#e8dcbc', '#5a6b7a', '#8a5a3a', '#d0ae62', '#7a9a70', '#b8586e', '#2f4a63'], HAIRS = ['#6b4a2c', '#2a2320', '#d9d4c8', '#b0763a', '#8d8478', '#4a3020', '#d8b46a'], EYES = ['#4a7a9a', '#5d4a2c', '#4f7a4a', '#3a2c20'];
/** What golfer `v` woke up and decided was fine. */
export function outfit(v) {
  const she = v % 5 === 1 || v % 5 === 4, pick = (list, k) => list[(v * k + (v >> 2)) % list.length], old = v % 7 === 2, top = pick(TOPS, 5);
  return {
    skin: pick(SKINS, 7), hair: old ? '#d9d4c8' : pick(HAIRS, 5), eyes: pick(EYES, 3), top, trim: v % 2 ? '#f5f1e2' : shade(top, 0.62), weave: ['knit', 'stripe', 'knit', 'knit', 'stripe', 'knit'][v % 6], over: v % 4 === 2 ? pick(TOPS, 3) : null, sleeve: v % 4 === 2 || old ? 'long' : 'short',
    leg: she ? ['skirt', 'shorts', 'trousers'][v % 3] : ['trousers', 'fours', 'trousers', 'shorts'][(v * 3 + (v >> 3)) % 4], legs: pick(LEGS, 11), legWeave: v % 3 === 0 ? 'plaid' : 'knit', sock: v % 2 ? '#f5f1e2' : pick(TOPS, 7), shoe: v % 3 ? '#f5f1e2' : '#4a3626', toe: v % 3 ? '#7a4a2c' : '#f2ead2',
    style: she ? ['bob', 'tail', 'bun', 'curly'][(v >> 1) % 4] : ['short', 'parting', 'quiff', 'ring', 'curly'][(v * 3) % 5], hat: [null, 'cap', 'visor', 'straw', 'tam', 'flat', 'bucket', null][(v * 3 + (v >> 3)) % 8], hatCol: v % 2 ? '#f5f1e2' : pick(TOPS, 3), hatTrim: pick(TOPS, 7),
    belly: she ? 0.12 : [0.15, 0.9, 0.3, 0.1, 0.55][v % 5], wide: she ? 0.93 : [1, 1.08, 1.04, 0.97][v % 4], nose: [1, 1.25, 0.9, 1.1][(v * 3) % 4], jaw: she ? 0.36 : [0.3, 0.22, 0.26][v % 3], moustache: !she && v % 4 === 1 ? 1.15 : 0, beard: !she && v % 6 === 3 ? 0.8 : 0, glasses: v % 5 === 2 ? '#2a2320' : null, brow: she ? 0.7 : 1.15, lips: she ? '#b8453f' : null, smile: [1, 1, 0.3][v % 3], sleepy: 0.36 + (v % 4) * 0.07, club: v % 3 ? 'wood' : 'iron', clubCol: pick(TOPS, 5),
  };
}
const kits = new Map();
/** A golfer, dressed with more confidence than taste. */
export function golfer(n) { const v = n % 24; if (!kits.has(v)) kits.set(v, build(outfit(v))); const g = person(kits.get(v)); g.scale.setScalar(0.96 + ((v * 7) % 5) * 0.022); return g; }

/** How far round a swing is: nought at the ball, minus one right back, plus one all the way through. The ball goes as it passes nought. */
export function swingAt(q) {
  const small = (q.state === 'aim' ? q.stops?.length === 1 : q.stops?.length === 0) ? 0.22 : 1;
  if (q.state === 'aim') { const u = clamp(1 - q.t / 0.85, 0, 1); return small * -(u < 0.7 ? smooth(0, 0.62, u) : 1 - ((u - 0.7) / 0.3) ** 2); }
  if (!(q.swing > 0)) return 0; const v = 1 - q.swing; return small * (v < 0.3 ? 1 - (1 - v / 0.3) ** 2 : 1 - smooth(0.72, 1, v));
}
const inward = [0.9, -0.5, 0.35], unit = (a, b) => [0, -0.8 * cos(a) , -0.6 * cos(a)].map((v, i) => v + (i ? sin(a) * [0, 0.36, 0.1][i] * b : sin(a)));
/** Pose somebody. `q` is a golfer from the rules, or a few words: state, pace, swing, riding, flop. */
export function poseGolfer(o, q, t) {
  const U = o.userData, b = U.bones, dt = clamp(t - U.last, 0, 0.1); U.last = t; const w = q.riding ? 0 : min(1, (q.pace ?? 0) / 1.5), st = t * (6 + min(3, q.pace ?? 0)) + U.p, th = swingAt(q), ready = q.state === 'aim' || (q.swing > 0 && q.state !== 'cheer'); U.stance = clamp(U.stance + (ready ? dt * 4.5 : -dt * 3.5), 0, 1); const S = smooth(0, 1, U.stance), sway = sin(t * 1.1 + U.p);
  const B0 = q.ball && !q.ball.rest ? { x: q.ball.fx, z: q.ball.fz } : q.ball; // He stays put to admire it
  U.stride(st, w); if (q.riding) { U.sit(); b.hips.position.y = HIP - 0.02; } b.hips.position.x = 0; b.hips.position.z = 0; b.hips.rotation.set(0, 0, 0); b.spine.rotation.set(0.05 * w - 0.01 * sway, sin(st) * 0.08 * w, 0); b.head.rotation.set(0.02 * sway, sin(t * 0.6 + U.p) * 0.3 * (1 - w), 0);
  const talk = (q.sayFor ?? 0) > 0.4 && q.say ? 1 : q.state === 'cheer' ? 1 : 0; U.face(t, talk);
  if (S > 0 && !q.riding) { // Side-on to the ball, knees soft, bowed over it
    if (B0) { const x = B0.x - o.position.x, z = B0.z - o.position.z, c = cos(o.rotation.y), s = sin(o.rotation.y), lx = x * c - z * s, lz = x * s + z * c; if (Math.hypot(lx, lz) < 3) { b.hips.position.x = (lx - 0.62) * S; b.hips.position.z = lz * S; } }
    b.hips.rotation.y = -PI / 2 * S; const turn = th * 0.62; b.hips.rotation.y += turn * 0.45 * S; b.spine.rotation.set(-0.34 * S * (1 - 0.6 * max(0, th)), turn * S, 0); b.head.rotation.set(-0.3 * S * (1 - max(0, th)), -turn * 1.1 * S * (th < 0 ? 1 : 0.2), 0);
    for (const n of ['L', 'R']) { b[`thigh${n}`].rotation.set(0.24 * S + b[`thigh${n}`].rotation.x * (1 - S), 0, (n === 'L' ? -0.12 : 0.12) * S); b[`shin${n}`].rotation.x = lerp(b[`shin${n}`].rotation.x, -0.4 - (n === 'R' ? max(0, th) * 0.7 : 0), S); b[`foot${n}`].rotation.x = (0.16 - (n === 'R' ? max(0, th) * 0.5 : 0)) * S; } b.hips.position.y -= 0.035 * S;
  }
  // Where the hands and the club are when walking, waiting, cheering and swinging
  const cheer = q.state === 'cheer', hop = cheer ? abs(sin(t * 7 + U.p)) : 0, swing = sin(st) * 0.26 * w; let R, L, G, dir, outR, outL = [-0.6, -0.5, 0.5];
  if (q.riding) { R = [0.13, 1.08, -0.33]; L = [-0.13, 1.08, -0.33]; G = [0.3, 0.75, 0.1]; dir = [0, 1, 0.3]; if (cheer) L = [-0.3, 1.75, -0.05]; if (q.state === 'row') { const k = sin(t * 4) * 0.2; R = [0.2, 1.05 + k * 0.4, -0.3 + k]; L = [0.05, 1.12 + k * 0.4, -0.3 + k]; } }
  else if (q.state === 'mend') { const k = abs(sin(t * 5.3)); R = [0.16, 0.98 + k * 0.42, -0.38 + k * 0.2]; L = [-0.12, 0.92, -0.36]; G = R; dir = [0, 0.35 + k * 0.6, -0.8 + k * 0.7]; b.spine.rotation.x = -0.2 + k * 0.12; }
  else if (q.state === 'horn') { R = [0.05, 1.52, -0.3]; L = [-0.03, 1.5, -0.36]; G = [0.3, 0.9, 0.1]; dir = [0, -1, 0]; }
  else if (cheer) { R = [0.4, 1.72, -0.05]; L = [-0.42, 1.68 - hop * 0.06, -0.03]; G = R; dir = [0.25 * sway, 1, 0.1]; outR = [0.8, 0.2, 0]; outL = [-0.8, 0.2, 0]; }
  else if (w > 0.05) { R = [0.17, 1.12, -0.2]; L = [-0.23, 0.79 + abs(swing) * 0.12, -0.03 + swing]; G = [0.17, 1.14, -0.2]; dir = [0.06, 0.42, 0.9]; }
  else { R = [0.24, 0.93, -0.2]; L = [-0.215, 0.965, -0.06]; G = [0.24, 0.945, -0.2]; dir = [0, -1, 0]; outL = [-1, 0.1, 0.5]; }
  if (S > 0 && !q.riding) {
    const a = th * 1.75, c = [0, 1.36, -0.1], d = unit(a, abs(th)), k = 0.44, g = d.map((v, i) => c[i] + v * k), r = th * 2.5, dd = [sin(r), -cos(r) * 0.8, -cos(r) * 0.6];
    const mix3 = (p, q2) => p.map((v, i) => lerp(v, q2[i], S)); G = mix3(G, g); dir = mix3(dir, dd); const n = Math.hypot(...dir) || 1; dir = dir.map((v) => v / n); L = mix3(L, g.map((v, i) => v + dd[i] * 0.015 + (i === 0 ? -0.02 : 0))); R = mix3(R, g.map((v, i) => v + dd[i] * 0.1 + (i === 0 ? 0.02 : 0))); outL = [-0.7, -0.6, 0.2]; outR = inward;
  }
  U.reach(1, R, outR); U.reach(-1, L, outL); U.hold(G, dir); const f = min(1, (q.flop ?? 0) * 2.5); o.rotation.x = f * 1.45; o.position.y += f * 0.14 + (cheer && !q.riding ? hop * 0.12 : 0); if (f) { U.reach(1, [0.55, 1.5, 0]); U.reach(-1, [-0.55, 1.55, 0]); }
  if (o.userData.free && q.noClub) b.prop.scale.setScalar(0.001);
}

/** Forty years in the same overall. */
let him = null;
export function grubb() {
  const suit = '#46617a', bib = shade(suit, 0.8), STEEL = '#aeb7ba';
  him ??= build({
    skin: '#e2a988', hair: '#eeeae0', eyes: '#5a86a8', top: '#a8403a', weave: 'plaid', trim: '#e9dfc6', legs: suit, leg: 'wellies', shoe: '#3f5a3a', belly: 1.25, wide: 1.2, style: 'ring', hat: 'flat', hatCol: '#7d6a4c', moustache: 1.65, brow: 1.9, browCol: '#eeeae0', frown: 0.3, nose: 1.5, rosy: 0.42, jaw: 0.16, smile: -0.4, sleepy: 0.62, glove: false, collar: true,
    extras: [
      [part(loft([[0.86, 0.222, 0.178, 0, -0.04], [0.93, 0.243, 0.215, 0, -0.064], [1.0, 0.268, 0.269, 0, -0.1], [1.045, 0.267, 0.26, 0, -0.093], [1.055, 0.258, 0.25, 0, -0.09]], 24), suit, KNIT), 'spine'], [part(loft([[1.02, 0.165, 0.05, 0, -0.318, 4], [1.1, 0.15, 0.05, 0, -0.272, 4], [1.2, 0.132, 0.05, 0, -0.155, 4], [1.265, 0.118, 0.035, 0, -0.105, 4]], 24), suit, KNIT), 'spine'], [part(loft([[1.262, 0.12, 0.037, 0, -0.106, 4], [1.278, 0.119, 0.035, 0, -0.1, 4]], 24), bib, KNIT), 'spine'], [part(box(0.15, 0.085, 0.014, 0.006), bib, { p: [0, 1.15, -0.268], r: [0.82, 0, 0], ...KNIT }), 'spine'], ...[-1, 1].flatMap((s) => [[rod([s * 0.095, 1.262, -0.138], [s * 0.118, 1.385, -0.02], 0.017, suit, 6), 'spine'], [rod([s * 0.118, 1.385, -0.02], [s * 0.06, 1.05, 0.165], 0.017, suit, 6), 'spine'], [part(ball(0.017, 10, 8), '#d9b04a', { p: [s * 0.094, 1.255, -0.148], stuff: STUFF.metal }), 'spine']]),
      [rod([0.03, 1.16, -0.262], [0.03, 1.27, -0.2], 0.008, '#c8402f'), 'spine'], [rod([-0.02, 1.16, -0.262], [-0.02, 1.26, -0.2], 0.007, STEEL), 'spine'], [part(shaped(12, 8, (x, y, z) => [x * 0.06, y * 0.13, z * 0.03]), '#b8433a', { p: [0.2, 0.83, 0.14], r: [0.15, 0.5, 0.1], stuff: STUFF.plaid }), 'hips'],
      [rod([0.15, 1.66, -0.06], [0.165, 1.68, 0.09], 0.011, '#e8b22c'), 'head'], [part(cap(0.02, 0.03, 8), '#eeeae0', { p: [0.146, 1.56, 0.0], ...HAIR }), 'head'], [part(cap(0.02, 0.03, 8), '#eeeae0', { p: [-0.146, 1.56, 0.0], ...HAIR }), 'head'],
      [part(box(0.03, 0.34, 0.016, 0.005), STEEL, { p: [0, 0.94, -0.3] }), 'prop'], [part(torus(0.034, 0.013, PI * 1.5, 14), STEEL, { p: [0, 0.75, -0.3], r: [0, 0, PI * 0.75] }), 'prop'], [part(torus(0.024, 0.011), STEEL, { p: [0, 1.12, -0.3] }), 'prop'],
    ],
  }); const g = person(him); g.userData.club = 0.3; return g;
}
