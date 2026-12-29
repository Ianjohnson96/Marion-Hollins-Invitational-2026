import * as THREE from 'three';
import { ball, box, canvasTexture, cap, cyl, mesh, part, propMaterial, rod, still, torus } from './shared.js';
import { bunting, flowersIn, pane, pitched, walls } from './buildings.js';
import { cart, machine } from './machines.js';
import { HELD, eye, group } from './models.js';
import { onShow } from './handtools.js';
import { cone, hardHat, kevinBody, kevinEyes, tornado } from './folk.js';
import { STALLS } from '../data/upgrades.js';
import { levels, polish } from '../sim/upgrades.js';
import { BOARD, YARD } from '../data/course.js';
import { makeRng } from '../sim/rng.js';

const PI = Math.PI, STEEL = '#aeb7ba', DARK = '#3a3d3f', TIN = ['#8a6248', '#7f8a86', '#6f8088'], TIMBER = ['#8b7d64', '#a08c6a', '#b98f5e'], POST = ['#6d5f4a', '#7d6547', '#8a6242'], TYRE = '#232425', WHITE = '#f2ecda', LIMBS = Object.keys(STALLS);
const dim = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`, mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

/**
 * An open-fronted shed, facing +z: posts, planks and a tin roof that lets in less and less of the weather.
 * lv 0 is falling down, 1 is patched, 2 is sound and 3 is painted.
 */
function shed(w, d, h, lv, tint, seed, { sides = true, bays = 1, roof = true } = {}) {
  const r = makeRng(seed), ps = [], board = (x, y, z, bw, bh, ry, i) => {
    if (lv === 0 && r() < 0.3) return; const patchy = lv === 1 && r() < 0.35, col = lv === 3 ? (i % 2 ? tint : dim(tint, 0.86)) : patchy ? '#d9b27c' : mix(TIMBER[lv], '#6f6a58', r() * (lv ? 0.15 : 0.45)), short = lv ? 1 : 0.72 + r() * 0.28;
    ps.push(part(box(bw * 0.97, bh * short, 0.05, 0.01), col, { p: [x, y - bh * (1 - short) / 2, z], r: [0, ry, lv ? 0 : (r() - 0.5) * 0.12] }));
  };
  const n = Math.round(w / 0.32), m = Math.round(d / 0.34); for (let i = 0; i < n; i++) board(-w / 2 + (i + 0.5) * w / n, h / 2, -d / 2 + 0.06, w / n, h, 0, i);
  if (sides) for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const z = -d / 2 + (i + 0.5) * d / m; board(s * (w / 2 - 0.05), (h + (z / d + 0.5) * 0.4) / 2, z, d / m, h + (z / d + 0.5) * 0.4, PI / 2, i); }
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) { const x = -w / 2 + 0.09 + i * (w - 0.18) / bays, lean = lv === 0 ? (r() - 0.5) * 0.14 : 0, hh = h + (s > 0 ? 0.42 : 0); ps.push(part(box(0.15, hh, 0.15, 0.02), lv === 3 ? WHITE : POST[Math.min(2, lv)], { p: [x, hh / 2, s * (d / 2 - 0.1)], r: [0, 0, lean] })); }
  if (!roof) return ps;
  const run = d + 0.7, a = Math.atan2(0.45, d), k = Math.round(w / 0.95), y = h + 0.28; ps.push(part(box(w + 0.1, 0.12, 0.12), POST[Math.min(2, lv)], { p: [0, h + 0.38, d / 2 - 0.1], r: [0, 0, lv ? 0 : -0.025] }));
  for (let i = 0; i < k; i++) {
    if (lv === 0 && r() < 0.3) continue; const x = -w / 2 + (i + 0.5) * w / k, sheet = lv === 3 ? mix(tint, '#2f3d3a', 0.55) : lv === 1 && i % 4 === 1 ? '#5f95b8' : mix(TIN[Math.min(2, lv)], lv ? '#96a09c' : '#a5643a', r() * 0.6), q = lv ? 0 : (r() - 0.5) * 0.16, o = { r: [-a + q * 0.5, 0, q], p: [x, y + i % 2 * 0.012, 0.12] };
    ps.push(part(box(w / k + 0.06, 0.035, run, 0.01), sheet, o)); for (let j = -1; j <= 1; j++) ps.push(part(box(0.055, 0.05, run, 0.01), dim(sheet, 0.82), { r: o.r, p: [x + j * w / k * 0.31, y + 0.03, 0.12] }));
  }
  if (lv === 3) ps.push(part(box(w + 0.3, 0.16, 0.06), WHITE, { p: [0, y + 0.19, d / 2 + 0.44] }));
  return ps;
}
const tuft = (x, z, s, i) => [0, 1, 2, 3, 4].map((k) => part(new THREE.ConeGeometry(0.035 * s, (0.5 + (k * 7 + i) % 5 * 0.1) * s, 4), ['#7f8f43', '#9a9a4c', '#6f8239'][(i + k) % 3], { p: [x + Math.cos(k * 2.4 + i) * 0.1 * s, 0.24 * s, z + Math.sin(k * 2.4 + i) * 0.1 * s], r: [Math.sin(k * 2.4 + i) * 0.35, 0, -Math.cos(k * 2.4 + i) * 0.35] }));
const weeds = (w, d, lv, seed) => { if (lv > 1) return []; const r = makeRng(seed), out = []; for (let i = 0; i < (lv ? 5 : 14); i++) out.push(...tuft((r() - 0.5) * w, d / 2 * (r() < 0.7 ? 0.8 + r() * 0.3 : r() * 2 - 1), 0.7 + r() * 0.9, i)); return out; };
const tyre = (x, y, z, r = 0.34, flat = true) => part(torus(r * 0.7, r * 0.3, PI * 2, 16), TYRE, { p: [x, y, z], r: flat ? [PI / 2, 0, 0] : [0, 0, 0] });
const drum = (x, z, col, y = 0) => [part(cyl(0.29, 0.29, 0.86, 16), col, { p: [x, y + 0.43, z] }), ...[0.02, 0.3, 0.57, 0.85].map((q) => part(torus(0.29, 0.018, PI * 2, 16), dim(col, 0.75), { p: [x, y + q, z], r: [PI / 2, 0, 0] }))];
const jar = (x, y, z, col, r = 0.1) => [part(cyl(r, r, r * 2.1, 12), col, { p: [x, y + r * 1.05, z] }), part(cyl(r * 0.8, r * 0.8, r * 0.4, 12), DARK, { p: [x, y + r * 2.3, z] })];
const lamp = (x, y, z) => [part(new THREE.ConeGeometry(0.2, 0.2, 14, 1, true), '#2f5a48', { p: [x, y, z] }), part(ball(0.075, 10, 8), '#fff0b4', { p: [x, y - 0.08, z] })];
const bench = (w, x, z, lv) => [part(box(w, 0.09, 0.62), lv ? '#a87c4c' : '#7d6d54', { p: [x, 0.86, z], r: [0, 0, lv ? 0 : 0.05] }), ...[-1, 1].map((s) => part(box(0.1, 0.84, 0.5), lv ? '#7d5a38' : '#5f5140', { p: [x + s * (w / 2 - 0.1), 0.42, z] })), ...(lv > 1 ? [0, 1].map((i) => part(box(w * 0.42, 0.22, 0.05), '#8a6242', { p: [x + (i - 0.5) * w * 0.46, 0.7, z + 0.3] })) : [])];

/** What stands at each station, drawn facing +z. `on` says whether something is owned. Returns parts, and any whole models. */
const STATION = {
  mowing(lv, on, tint) {
    const w = 7.8, d = 3.8, ps = [...shed(w, d, 2.65, lv, tint, 11, { bays: 3 }), ...weeds(w, d, lv, 5)], shelf = lv ? 1.75 : 1.5;
    ps.push(part(box(3.4, 0.07, 0.34), TIMBER[Math.min(2, lv)], { p: [1.2, shelf, -1.62], r: [0, 0, lv ? 0 : 0.11] }), tyre(3.45, 0.12, -1.3), tyre(3.45, 0.32, -1.32)); if (lv > 1) ps.push(tyre(3.45, 0.52, -1.28), ...lamp(-1.3, 2.4, 0.4), ...lamp(1.3, 2.4, 0.4));
    if (on('grease')) ps.push(...jar(0.1, shelf + 0.03, -1.6, '#d9a320', 0.13), ...jar(0.45, shelf + 0.03, -1.6, '#d9a320', 0.13)); if (on('blade')) ps.push(...[0, 1, 2].map((i) => part(box(0.55, 0.09, 0.02, 0.005), '#c9d2d4', { p: [-1.2, 1.5 + i * 0.22, -1.68], r: [0, 0, 0.08] })), part(cyl(0.24, 0.24, 0.07, 18), '#8f8a80', { p: [-2.0, 1.02, -1.45], r: [PI / 2, 0, 0] }), part(box(0.4, 0.95, 0.3), '#5d6266', { p: [-2.0, 0.48, -1.5] }));
    if (on('throttle')) ps.push(...drum(-3.4, 1.2, '#b8433a')); if (on('mulch')) ps.push(part(box(0.5, 0.6, 0.4), '#93683a', { p: [2.4, 0.3, -1.4] })); if (on('gears')) ps.push(...[0.3, 0.2, 0.14].map((r, i) => part(torus(r, 0.05, PI * 2, 12), STEEL, { p: [1.0 + i * 0.5, 2.25 - i * 0.05, -1.66] })));
    if (on('horn')) ps.push(part(new THREE.ConeGeometry(0.22, 0.5, 14, 1, true), '#e8b22c', { p: [2.2, 2.2, -1.5], r: [-PI / 2, 0, 0] })); if (on('turbo')) ps.push(...[0, 1].map((i) => part(cyl(0.12, 0.15, 0.62, 14), RED[i], { p: [1.7 + i * 0.35, shelf + 0.34, -1.6] })));
    if (on('annexe')) ps.push(part(box(0.1, 3.9, 0.1), '#e8b22c', { p: [3.75, 1.95, 1.7] }), part(box(2.4, 0.1, 0.1), '#e8b22c', { p: [2.6, 3.8, 1.7] }), rod([1.6, 3.75, 1.7], [1.6, 2.9, 1.7], 0.015, DARK)); return { ps, h: 3.35 };
  },
  leaves(lv, on, tint) {
    const w = 4.8, d = 3.4, ps = [...shed(w, d, 2.45, lv, tint, 23), ...weeds(w, d, lv, 8)], col = ['#c8642a', '#dc8f2c', '#a8452a', '#b8863a'], r = makeRng(3), n = [70, 38, 16, 0][lv]; for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * (lv ? 0.8 : 1.4); ps.push(part(box(0.2, 0.02, 0.13, 0.005), col[i % 4], { p: [-1.1 + Math.cos(a) * q, 0.05 + (1.4 - q) * r() * 0.55, -0.5 + Math.sin(a) * q * 0.8], r: [r() - 0.5, r() * 6, r() - 0.5] })); }
    ps.push(...bench(1.7, 1.35, -1.25, lv)); if (on('wrists')) ps.push(part(box(0.3, 0.12, 0.2), '#f2ecda', { p: [0.8, 0.97, -1.2] })); if (on('netting')) ps.push(part(cyl(0.18, 0.18, 1.3, 12), '#2f6b52', { p: [-2.1, 0.7, -1.3], r: [0, 0, 0.1] })); if (on('hose')) ps.push(...[0, 1, 2].map((i) => part(torus(0.28, 0.05, PI * 2, 20), '#d9792a', { p: [2.24, 1.3, -0.2 + i * 0.1], r: [0, PI / 2, 0] }))); if (lv > 1) ps.push(...lamp(0, 2.3, 0.3));
    if (on('neighbour')) ps.push(part(box(0.5, 0.36, 0.03), '#f5f1e2', { p: [2.36, 1.75, 0.9], r: [0, -PI / 2, 0.06] })); if (on('jet')) ps.push(part(box(0.9, 0.5, 0.8), '#5d6266', { p: [-0.9, 0.25, -0.6] }));
    const tools = [['rake', -2.0, 1.35, -1.42, -0.06], ['blower', 0.75, 1.62, -1.4, 0.2], ['vac', 1.7, 1.62, -1.4, 0.2]].filter(([k]) => k === 'rake' || on(k)).map(([k, x, y, z, a]) => ({ k, p: [x, y, z], r: [k === 'rake' ? PI / 2 : 0.4, k === 'rake' ? 0 : -PI / 2, a] })); if (on('jet')) tools.push({ k: 'jet', p: [-0.9, 0.82, -0.5], r: [0, PI, 0] });
    return { ps, h: 3.1, tools, jar: on('tornado') ? [1.75, 0.92, -1.15] : null };
  },
  clearing(lv, on, tint) {
    const w = 5.8, d = 2, ps = [...shed(w, d, 2.3, lv, tint, 37, { sides: false }), ...weeds(w, d, lv, 12)], face = -0.86, line = lv ? '#f2ecda' : '#c9bfa4'; ps.push(part(box(5.3, 1.75, 0.05), lv > 1 ? '#d8cba6' : '#a39877', { p: [0, 1.33, face + 0.02], r: [0, 0, lv ? 0 : -0.02] }));
    // A painted outline for everything, so it is clear what is missing
    const slot = [['loppers', -2.3, 1.35, 0.42], ['sandrake', -1.45, 1.3, 0.62], ['net', -0.5, 1.3, 0.5], ['washer', 0.45, 1.5, 0.4], ['hammer', 1.3, 1.35, 0.32]]; for (const [, x, , s] of slot) { ps.push(...[-1, 1].map((q) => part(box(0.03, 1.4, 0.01, 0.002), line, { p: [x + q * s / 2, 1.33, face + 0.05] })), ...[-1, 1].map((q) => part(box(s, 0.03, 0.01, 0.002), line, { p: [x, 1.33 + q * 0.7, face + 0.05] }))); }
    ps.push(...bench(1.3, 2.15, -0.45, lv)); if (on('permit')) ps.push(part(box(0.3, 0.4, 0.02), '#fbfaf3', { p: [2.2, 1.75, face + 0.06], r: [0, 0, 0.05] })); if (on('gloves')) ps.push(...[0, 1].map((i) => part(cap(0.05, 0.12, 8), '#d9a320', { p: [1.8 + i * 0.16, 0.95, -0.4], r: [PI / 2, 0, i * 0.4] }))); if (on('waders')) ps.push(...[0, 1].map((i) => part(cyl(0.09, 0.1, 0.8, 10), '#3f5a3a', { p: [-2.65 + i * 0.22, 0.42, 0.1] })));
    if (on('magnet')) ps.push(part(torus(0.17, 0.06, PI, 14), '#c8402f', { p: [2.5, 1.1, -0.5] }), ...[-1, 1].map((s) => part(box(0.12, 0.08, 0.12), STEEL, { p: [2.5 + s * 0.17, 1.06, -0.5] }))); if (on('keener')) ps.push(part(box(0.32, 0.07, 0.1), '#8c9490', { p: [2.0, 0.94, -0.3] })); if (lv > 1) ps.push(...lamp(-1.2, 2.2, 0.2), ...lamp(1.2, 2.2, 0.2));
    const tools = slot.filter(([k]) => on({ net: 'pondnet' }[k] ?? k)).map(([k, x, y]) => ({ k: k === 'loppers' && on('chainsaw') ? 'chainsaw' : k, p: [x, y + { sandrake: -0.35, net: -0.3, hammer: 0, washer: -0.2, loppers: -0.2 }[k], face + 0.17], r: [k === 'hammer' ? 0 : PI / 2, 0, 0] })); if (on('dynamite')) tools.push({ k: 'dynamite', p: [1.75, 1.08, -0.5], r: [0, 0, 0] });
    return { ps, h: 2.95, tools };
  },
  staff(lv, on, tint, own, stats) {
    const w = 5.2, d = 3, ps = [...shed(w, d, 2.3, lv, tint, 41, { sides: false, bays: 2 }), ...weeds(w, d, lv, 15), part(box(5.1, 0.14, 1.9), lv > 1 ? '#c2bcad' : '#99927f', { p: [0, 0.07, -0.1] })], n = Math.min(5, own('kevin') + (own('interns') ? 1 : 0));
    for (let i = 0; i < 5; i++) { const x = -2 + i, live = i < Math.max(1, n); if (!lv && i) { ps.push(rod([x, 0.14, -0.9], [x + 0.2, 0.7, -0.7], 0.03, '#6d5f4a')); continue; } ps.push(part(cyl(0.34, 0.36, 0.05, 20), live ? tint : '#8a8574', { p: [x, 0.16, 0.05] }), part(box(0.34, 0.85, 0.24), live ? '#e8ece6' : '#a39c88', { p: [x, 0.56, -0.95] }), part(box(0.16, 0.12, 0.03), i < n ? '#7be08f' : '#c8402f', { p: [x, 0.82, -0.82] }), rod([x + 0.1, 0.5, -0.83], [x + 0.32, 0.2, -0.35], 0.02, '#2c2a2a', 5)); }
    if (own('kevin')) ps.push(...[kevinBody(), stats.eyes ? kevinEyes() : [], stats.hats ? hardHat() : []].flat().map((g) => { const q = g.clone(); q.rotateY(PI).translate(2, 0.18, 0.05); return q; }));
    if (on('batteries')) ps.push(...[0, 1, 2].map((i) => part(box(0.3, 0.3, 0.22), ['#2f6b52', '#c8402f', '#2f6b52'][i], { p: [-2.35, 0.3 + i * 0.31, -1.15] }))); if (on('drone')) ps.push(part(cyl(0.5, 0.5, 0.04, 24), '#f2ecda', { p: [-1.5, 2.86, 0.2], r: [-0.12, 0, 0] }), part(torus(0.4, 0.03, PI * 2, 24), tint, { p: [-1.5, 2.89, 0.2], r: [PI / 2 - 0.12, 0, 0] })); if (lv > 1) ps.push(...[0.1, 1.5].map((x) => part(box(1.2, 0.05, 1.5), '#24405f', { p: [x, 2.9, -0.2], r: [0.25, 0, 0] })));
    if (on('lunch')) ps.push(part(box(0.34, 0.24, 0.2), '#e0772c', { p: [2.35, 0.27, 0.6] })); if (on('susan')) ps.push(part(box(0.9, 0.2, 0.4), '#8a6242', { p: [-2.0, 0.24, 0.95] }), part(box(0.8, 0.1, 0.3), '#c4b064', { p: [-2.0, 0.34, 0.95] })); return { ps, h: 2.95 };
  },
  hauling(lv, on, tint, own, stats, n) {
    const w = 5.6, d = 3.4, k = 0.35 + 0.65 * Math.min(1, n / 22), ps = [...weeds(w, d, lv, 19)], r = makeRng(9);
    for (const x of [-2.7, 0, 2.7]) for (let j = 0; j < 4; j++) if (lv || r() > 0.3) ps.push(part(box(0.09, 0.24, 3), lv === 3 ? tint : TIMBER[Math.min(2, lv)], { p: [x, 0.2 + j * 0.32, -0.1], r: [0, lv ? 0 : (r() - 0.5) * 0.12, lv ? 0 : (r() - 0.5) * 0.1] })); for (let j = 0; j < 4; j++) if (lv || r() > 0.25) ps.push(part(box(5.4, 0.24, 0.09), lv === 3 ? dim(tint, 0.88) : TIMBER[Math.min(2, lv)], { p: [0, 0.2 + j * 0.32, -1.6], r: [0, 0, lv ? 0 : (r() - 0.5) * 0.05] }));
    for (const x of [-2.7, 0, 2.7]) for (const z of [-1.6, 1.35]) ps.push(part(box(0.14, 1.5, 0.14), lv === 3 ? WHITE : POST[Math.min(2, lv)], { p: [x, 0.75, z], r: [0, 0, lv ? 0 : (r() - 0.5) * 0.12] }));
    for (const [x, c, q] of [[-1.35, '#4b3f26', 1], [1.35, '#6a7a35', 0.72]]) { ps.push(part(ball(1.18, 18, 10), c, { p: [x, 0, -0.3], s: [1, 1.15 * k * q + 0.12, 1.05] })); for (let i = 0; i < 26; i++) { const a = r() * 6.28, e = r() * 0.95, l = Math.cos(e) * 1.16; ps.push(part(box(0.2, 0.03, 0.12, 0.005), ['#7ea33c', '#a9b654', '#c8642a', '#5d4a2c'][i % 4], { p: [x + Math.cos(a) * l * 0.94, Math.sin(e) * 1.18 * (1.15 * k * q + 0.12), -0.3 + Math.sin(a) * l], r: [r() * 2, r() * 6, r()] })); } }
    ps.push(rod([-1.0, 0.5, -0.2], [-0.6, 1.95, 0.3], 0.025, '#b58a56'), part(box(0.24, 0.3, 0.03), STEEL, { p: [-1.02, 0.55, -0.22], r: [0.3, 0, 0.25] })); if (on('boots')) ps.push(...[0, 1].map((i) => part(cyl(0.09, 0.1, 0.42, 10), '#2f6b42', { p: [2.0 + i * 0.24, 0.21, 1.35] }))); if (on('gerald')) ps.push(part(box(0.62, 0.62, 0.05), '#c9a24a', { p: [0, 1.15, 1.45] }), part(box(0.5, 0.5, 0.07), '#8fb7c4', { p: [0, 1.15, 1.45] }), part(ball(0.15), '#efe9da', { p: [0, 1.12, 1.5], s: [0.8, 1, 0.4] }), ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.03, 0.2, 6), '#8a7a5a', { p: [s * 0.07, 1.31, 1.5], r: [0, 0, -s * 0.25] })));
    if (on('secret')) ps.push(...jar(2.35, 1.36, -1.6, '#7be08f', 0.13)); if (on('cannon')) ps.push(part(cyl(0.2, 0.3, 1.7, 16), DARK, { p: [2.1, 1.75, -1.3], r: [0.7, 0, -0.3] }), part(torus(0.21, 0.05, PI * 2, 16), '#e8b22c', { p: [2.33, 2.36, -0.76], r: [PI / 2 + 0.7, 0.1, 0] })); if (on('pipe')) ps.push(part(cyl(0.34, 0.34, 2.2, 18), '#4a9c6a', { p: [-2.25, 1.0, -1.0] }), part(cyl(0.42, 0.42, 0.24, 18), '#5fb87f', { p: [-2.25, 2.15, -1.0] })); return { ps, h: 2.2, steam: [-1.35, 0.5 + k, -0.3] };
  },
  carts(lv, on, tint) {
    const w = 5.4, d = 4.2, ps = [...shed(w, d, 2.55, lv, tint, 53, { bays: 2 }), ...weeds(w, d, lv, 22)], cars = [], C = ['#e0ad2f', '#7fb0c8', '#d8593a']; if (!lv) ps.push(part(box(1.5, 0.95, 2.4, 0.3), '#5f7f6b', { p: [-1.2, 0.55, 0], r: [0.02, 0.12, 0.03] }), part(box(1.1, 0.55, 1.3, 0.25), '#5f7f6b', { p: [-1.2, 1.15, 0.1], r: [0, 0.12, 0.05] })); else for (let i = 0; i < Math.min(2, lv); i++) cars.push([C[i], -1.3 + i * 2.55, 0.1]);
    ps.push(...drum(2.3, 1.75, '#3f86b8')); if (on('seats')) ps.push(part(box(0.9, 0.5, 0.34), '#c85a7a', { p: [0, 0.27, -1.75] })); if (on('tape')) ps.push(part(box(0.5, 0.28, 0.14), '#4a4d4c', { p: [0, 1.5, -1.95] }), ...[-1, 1].map((s) => part(cyl(0.08, 0.08, 0.02, 12), WHITE, { p: [s * 0.13, 1.5, -1.87], r: [PI / 2, 0, 0] }))); if (on('brooms')) ps.push(...[0, 1, 2].map((i) => rod([-0.3 + i * 0.3, 0.1, -1.85], [-0.35 + i * 0.32, 1.35, -1.95], 0.02, '#c79a5a')));
    if (on('prix')) for (let i = 0; i < 12; i++) ps.push(part(box(0.45, 0.24, 0.03), i % 2 ? '#1c1a1c' : WHITE, { p: [-2.47 + i * 0.45, 2.75, 2.13] }), part(box(0.45, 0.24, 0.03), i % 2 ? WHITE : '#1c1a1c', { p: [-2.47 + i * 0.45, 2.51, 2.13] })); if (on('trolley')) ps.push(part(box(0.7, 0.5, 0.4), WHITE, { p: [0, 0.95, 1.5] }), part(cyl(0.12, 0.1, 0.2, 12), '#4a7fb0', { p: [0, 1.3, 1.5] })); if (lv > 1) ps.push(...lamp(-1.3, 2.4, 0.3), ...lamp(1.3, 2.4, 0.3)); return { ps, h: 3.25, cars };
  },
  club(lv, on, tint) {
    const w = 4.4, d = 3, h = 2.4, wall = ['#9d927a', '#b0a384', '#e9dcb8', '#f3e6bd'][lv], f = d / 2, ps = [...walls(w, h, d, wall, dim(wall, 0.86)), ...pitched(w, d, h, 1.0, ['#6b5d4c', '#7a6350', '#5d6a70', dim(tint, 0.7)][lv], { over: 0.3, holes: !lv, wall }), ...weeds(w, d, lv, 27)];
    ps.push(part(box(0.95, 1.95, 0.08), lv ? tint : '#6d5f4a', { p: [1.2, 1.08, f + 0.02], r: [0, 0, lv ? 0 : 0.05] }), part(ball(0.05), '#e8c860', { p: [0.86, 1.05, f + 0.1] }), ...pane(-0.75, 1.45, f, 1.5, 0.95, lv > 0)); if (lv) ps.push(part(box(1.9, 0.08, 0.4), '#8a6242', { p: [-0.75, 0.86, f + 0.2] })); if (lv > 1) ps.push(...flowersIn(-0.75, 0.6, f + 0.22, 1.7, 7)); if (on('coins')) ps.push(...jar(-1.35, 0.9, f + 0.2, '#f0c84a', 0.09)); if (on('biscuits')) ps.push(part(cyl(0.13, 0.13, 0.14, 16), '#c8402f', { p: [-1.05, 0.97, f + 0.2] })); if (on('trophy')) ps.push(part(cyl(0.12, 0.04, 0.2, 12), '#e8c04a', { p: [-0.35, 1.12, f + 0.2] }), part(cyl(0.07, 0.09, 0.1, 12), '#5c4330', { p: [-0.35, 0.95, f + 0.2] }));
    if (on('twig')) ps.push(part(box(0.3, 0.42, 0.12), '#c8402f', { p: [0.42, 1.5, f + 0.08] }), rod([0.36, 1.62, f + 0.17], [0.36, 1.36, f + 0.17], 0.035, '#1c1a1c')); if (on('telly')) ps.push(rod([-1.4, h + 0.6, -0.4], [-1.4, h + 2.3, -0.4], 0.03, STEEL), ...[0, 1, 2, 3].map((i) => rod([-1.9 + i * 0.05, h + 2.2 - i * 0.18, -0.4], [-0.9 - i * 0.05, h + 2.2 - i * 0.18, -0.4], 0.014, STEEL, 5))); if (on('cuttings')) ps.push(...[0, 1].map((i) => part(box(0.42, 1.5, 0.4), i ? '#5d8270' : tint, { p: [2.0 + i * 0.44 - 0.1, 0.75, f - 0.35 + 0.5] }))); if (on('royal')) ps.push(part(box(1.1, 0.03, 1.6), '#b8333a', { p: [1.2, 0.03, f + 0.7] })); if (on('streak')) ps.push(part(box(0.5, 0.36, 0.04), '#3a5a48', { p: [2.0, 1.9, f + 0.03] })); return { ps, h: 3.5, smoke: on('coffee') ? [-1.4, 3.6, -0.6] : null };
  },
};
const RED = ['#c8402f', '#a8322a'];

/** Forty years in the same overall. */
export function grubbBody() {
  const suit = '#46617a', skin = '#e2a988', hair = '#eeeae0', torso = mesh([
    part(ball(0.31, 18, 14), suit, { p: [0, 1.0, 0], s: [1, 1.12, 0.92] }), part(cap(0.23, 0.22, 14), suit, { p: [0, 1.22, 0], s: [1.12, 1, 0.9] }), part(cyl(0.315, 0.315, 0.06, 18), '#6b4a2c', { p: [0, 0.86, 0], s: [1, 1, 0.92] }), part(box(0.07, 0.07, 0.03), '#d9b04a', { p: [0, 0.86, -0.29] }), part(box(0.2, 0.17, 0.03), dim(suit, 0.8), { p: [0.09, 1.2, -0.235], r: [-0.12, 0, 0] }), rod([0.05, 1.2, -0.26], [0.05, 1.34, -0.25], 0.012, '#c8402f'), rod([0.1, 1.2, -0.26], [0.1, 1.33, -0.25], 0.01, STEEL),
    part(box(0.05, 0.32, 0.02), STEEL, { p: [-0.2, 0.95, 0.27], r: [0, 0, 0.3] }), part(torus(0.05, 0.018, PI * 1.5, 12), STEEL, { p: [-0.25, 1.12, 0.27] }), part(ball(0.13, 8, 6), '#b8433a', { p: [0.2, 0.86, 0.24], s: [0.7, 1.2, 0.4] })]);
  const head = mesh([part(ball(0.175, 18, 14), skin, { p: [0, 0, 0] }), part(ball(0.06, 12, 10), '#d5866c', { p: [0, -0.02, -0.18] }), part(ball(0.05), skin, { p: [-0.175, 0, 0] }), part(ball(0.05), skin, { p: [0.175, 0, 0] }), ...eye(-0.062, 0.045, -0.145, 0.028), ...eye(0.062, 0.045, -0.145, 0.028), ...[-1, 1].flatMap((s) => [part(cap(0.026, 0.07, 8), hair, { p: [s * 0.068, 0.092, -0.16], r: [0, 0, PI / 2 + s * 0.32] }), part(cap(0.042, 0.11, 8), hair, { p: [s * 0.065, -0.075, -0.165], r: [0, 0, PI / 2 + s * 0.42] }), part(ball(0.065, 8, 6), hair, { p: [s * 0.15, 0.02, 0.06], s: [0.6, 1, 1] })]),
    part(ball(0.2, 16, 8), '#6f5f48', { p: [0, 0.11, 0.015], s: [1.05, 0.48, 1.12] }), part(box(0.27, 0.025, 0.16, 0.012), '#5d4f3b', { p: [0, 0.095, -0.2], r: [0.12, 0, 0] }), part(ball(0.022, 8, 6), '#5d4f3b', { p: [0, 0.2, 0.01] }), rod([0.17, 0.08, -0.04], [0.19, 0.12, 0.1], 0.012, '#e8b22c')]);
  const arm = (s) => mesh([rod([0, 0, 0], [s * 0.05, -0.27, -0.03], 0.07, suit), rod([s * 0.05, -0.27, -0.03], [s * 0.03, -0.5, -0.12], 0.06, skin), part(ball(0.075, 10, 8), skin, { p: [s * 0.03, -0.54, -0.13] }), ...(s > 0 ? [part(box(0.05, 0.34, 0.025), STEEL, { p: [0.03, -0.62, -0.25], r: [1.0, 0, 0] }), part(torus(0.055, 0.02, PI * 1.5, 12), STEEL, { p: [0.03, -0.72, -0.41], r: [1.0, 0, 0] })] : [])]);
  const leg = () => mesh([part(cap(0.1, 0.24, 8), suit, { p: [0, -0.2, 0] }), part(cyl(0.105, 0.1, 0.34, 12), '#3f5a3a', { p: [0, -0.52, 0] }), part(box(0.17, 0.12, 0.32, 0.05), '#3f5a3a', { p: [0, -0.68, -0.06] })]);
  const a = arm(-1), b = arm(1), l = leg(), r = leg(), body = group(torso, head, a, b), g = group(body, l, r); head.position.set(0, 1.62, -0.02); a.position.set(-0.29, 1.36, 0); b.position.set(0.29, 1.36, 0); l.position.set(-0.12, 0.76, 0); r.position.set(0.12, 0.76, 0); g.userData = { body, head, a, b, l, r }; return g;
}

/** A tool locker, for the tees. */
const locker = () => [part(box(1.3, 1.75, 0.5), '#4f7f68', { p: [0, 0.9, 0] }), part(box(1.4, 0.07, 0.62), '#35584a', { p: [0, 1.82, 0], r: [0.05, 0, 0] }), ...[-1, 0, 1].flatMap((i) => [part(box(0.38, 1.5, 0.03), i ? '#5f9179' : STALLS.club.tint, { p: [i * 0.42, 0.95, 0.25] }), ...[0, 1, 2].map((k) => part(box(0.22, 0.02, 0.02), '#2d4a3e', { p: [i * 0.42, 1.5 - k * 0.07, 0.27] })), part(ball(0.03), '#e8c860', { p: [i * 0.42 + 0.13, 0.95, 0.28] })]), part(box(0.5, 0.4, 0.4), '#8a6242', { p: [1.0, 0.2, 0.05] }), rod([-0.5, 1.8, -0.1], [-0.42, 2.25, -0.1], 0.02, '#c79a5a'), part(ball(0.1, 10, 8), '#6f5f48', { p: [-0.42, 2.27, -0.1], s: [1, 0.5, 1.1] })];

/** The maintenance yard: seven stations that do themselves up, the machines parked between them, and Grubb. */
export function createYard(view, scene, world) {
  const { stations, bays } = world.course, y = world.y, root = new THREE.Group(), slots = {}, parked = []; scene.add(root);
  const low = (b) => Math.min(y(b.x - b.hw, b.z - b.hd), y(b.x + b.hw, b.z - b.hd), y(b.x - b.hw, b.z + b.hd), y(b.x + b.hw, b.z + b.hd), y(b.x, b.z)) - 0.02;
  const names = canvasTexture(512, 8 * 96, (c, W) => { c.textAlign = 'center'; c.textBaseline = 'middle'; [...LIMBS.map((l) => [STALLS[l].name, STALLS[l].tint]), ['The Yard. Mind your feet', '#24513a']].forEach(([t, col], i) => { c.fillStyle = col; c.fillRect(0, i * 96, W, 96); c.strokeStyle = 'rgba(255,253,242,.75)'; c.lineWidth = 4; c.strokeRect(9, i * 96 + 9, W - 18, 78); c.fillStyle = '#fffdf2'; let s = 52; do c.font = `400 ${s--}px Caprasimo, Georgia, serif`; while (c.measureText(t).width > W - 50); c.fillText(t, W / 2, i * 96 + 50); }); });
  const paint = new THREE.MeshStandardMaterial({ map: names, roughness: 0.7 }), plate = (i, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / 8); return new THREE.Mesh(g, paint); };
  const drop = (g) => { root.remove(g); g.traverse((o) => { if (!o.userData.keep) o.geometry?.dispose(); if (o.material && o.material !== propMaterial && o.material !== paint) { o.material.map?.dispose?.(); o.material.dispose(); } }); };
  const shadow = (g) => { g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };

  function build(limb, lv, game) {
    const b = stations[limb], own = (id) => game.owned[id] ?? 0; const d = STATION[limb](lv, (id) => own(id) > 0, STALLS[limb].tint, own, game.stats, levels(game, limb)), g = group(mesh(d.ps)), depth = b.face % 2 ? b.hw : b.hd;
    g.position.set(b.x, low(b), b.z); g.rotation.y = b.face * PI / 2;
    const sw = limb === 'staff' ? 3.0 : 2.5, s = group(mesh([part(box(sw + 0.1, 0.55, 0.06), lv ? '#4a3a2a' : '#6d5f4a', { p: [0, 0, -0.04] }), ...(limb === 'hauling' ? [-1, 1].map((q) => rod([q * 1.0, -1.9, -0.06], [q * 1.0, 0.2, -0.06], 0.05, POST[Math.min(2, lv)])) : [])]), plate(LIMBS.indexOf(limb), sw, 0.47)); s.position.set(0, limb === 'hauling' ? 2.05 : d.h - 0.02, limb === 'hauling' ? -depth + 0.1 : depth + 0.5); if (limb === 'club') s.position.set(0, 2.62, depth + 0.42); s.rotation.set(0.06, 0, lv ? 0 : limb.length % 2 ? 0.13 : -0.11); g.add(s);
    for (const t of d.tools ?? []) { const m = shadow(onShow(HELD[t.k])); m.position.set(...t.p); m.rotation.set(...t.r); m.userData.tool = t.k; g.add(m); }
    for (const [c, x, z] of d.cars ?? []) { const m = still(cart(c, false)); m.position.set(x, 0, z); m.rotation.y = PI; g.add(m); }
    if (d.jar) { const m = tornado(); m.scale.setScalar(0.09); m.position.set(...d.jar); const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 18), new THREE.MeshStandardMaterial({ color: '#dff0f0', transparent: true, opacity: 0.22, roughness: 0.1 })); glass.position.set(d.jar[0], d.jar[1] + 0.25, d.jar[2]); g.add(m, glass); g.userData.clive = m; }
    if (lv === 3) { const w = b.face % 2 ? b.hd : b.hw, f = bunting([-w, d.h - 0.35, depth + 0.5], [w, d.h - 0.35, depth + 0.5], 0.3); if (limb !== 'hauling') g.add(f); }
    g.userData.steam = d.steam; g.userData.smoke = d.smoke; root.add(g); return g;
  }

  // The gate, and what lies about in the court
  const gx = YARD.x + YARD.hw + 0.25, gz = 0.2, gate = new THREE.Group(); gate.position.set(gx, y(gx, gz), gz); gate.rotation.y = PI / 2; root.add(gate); let gateLv = -1;
  const dressGate = (lv) => {
    for (const c of [...gate.children]) { gate.remove(c); c.traverse((o) => { o.geometry?.dispose(); }); } const r = makeRng(70), ps = [];
    for (const s of [-1, 1]) ps.push(part(box(0.2, 3.2, 0.2), lv === 3 ? WHITE : POST[Math.min(2, lv)], { p: [s * 2.6, 1.6, 0], r: [0, 0, lv ? 0 : s * 0.05] }), part(ball(0.15), lv > 1 ? '#e8c860' : '#7d6547', { p: [s * 2.6, 3.28, 0] }));
    // A picket fence either side, short of the stations
    for (const [a, n] of [[-9.4, 13], [3.0, 5]]) for (let i = 0; i < n; i++) { if (lv < 1 && r() < 0.35) continue; const x = a + i * 0.52, q = lv ? 0 : (r() - 0.5) * 0.4; if (a < 0 && x > -2.9) continue; ps.push(part(box(0.13, 0.95, 0.04, 0.015), lv > 1 ? WHITE : mix('#a59a80', '#d9b27c', lv ? r() : 0), { p: [x, 0.5, 0], r: [q * 0.4, 0, q] })); }
    if (lv) ps.push(...[0.3, 0.72].flatMap((h) => [part(box(6.6, 0.07, 0.05), lv > 1 ? WHITE : '#a59a80', { p: [-6.0, h, 0.04] }), part(box(2.4, 0.07, 0.05), lv > 1 ? WHITE : '#a59a80', { p: [4.0, h, 0.04] })]));
    gate.add(mesh(ps)); const s = group(mesh([part(box(3.5, 0.72, 0.07), '#4a3a2a', { p: [0, 0, -0.05] })]), plate(7, 3.4, 0.62)); s.position.set(lv ? 0 : -0.5, lv ? 3.05 : 2.7, 0.12); s.rotation.z = lv ? 0 : 0.2; gate.add(s);
  };
  const litter = new THREE.Group(); root.add(litter); { const at = (ps, x, z, ry = 0) => { const m = mesh(ps); m.position.set(x, y(x, z), z); m.rotation.y = ry; litter.add(m); };
    at([...drum(0, 0, '#3f86b8'), ...drum(0.66, 0.1, '#d9792a'), tyre(0.2, 0.12, 0.85), tyre(0.25, 0.32, 0.88), tyre(-0.5, 0.36, 0.6, 0.36, false)], -18.9, -9.5, 0.3); at([part(box(1.1, 0.8, 0.5), '#b8433a', { p: [0, 0.5, 0] }), ...[0, 1, 2].map((i) => part(box(1.0, 0.03, 0.03), STEEL, { p: [0, 0.3 + i * 0.22, 0.27] })), ...[-0.4, 0.4].map((x) => part(cyl(0.08, 0.08, 0.06, 10), DARK, { p: [x, 0.08, 0.1], r: [0, 0, PI / 2] })), part(box(0.4, 0.28, 0.18), '#4a4d4c', { p: [-0.2, 1.04, 0] }), rod([-0.05, 1.15, 0], [0.2, 1.6, 0], 0.008, STEEL, 4)], -17.4, 4.7, 1.3);
    at([...cone(), part(box(0.5, 0.5, 0.5), '#8a6242', { p: [0.8, 0.25, 0.2], r: [0, 0.4, 0] }), part(box(0.42, 0.42, 0.42), '#a07850', { p: [0.8, 0.71, 0.2], r: [0, 0.9, 0] })], -18.7, 12.2); at([...[-1, 1].flatMap((s) => [part(cyl(0.11, 0.1, 0.44, 12), s > 0 ? '#c8402f' : '#2f6b42', { p: [s * 0.17, 0.22, 0] }), part(box(0.18, 0.13, 0.32, 0.05), s > 0 ? '#c8402f' : '#2f6b42', { p: [s * 0.17, 0.07, 0.09] }), ...[0, 1, 2, 3, 4].map((i) => part(ball(0.055, 8, 6), ['#ffcf24', '#d86aa0', '#ffffff'][i % 3], { p: [s * 0.17 + Math.cos(i * 1.3) * 0.09, 0.54 + (i % 2) * 0.07, Math.sin(i * 1.3) * 0.09] })), part(ball(0.12, 8, 6), '#4f8a3a', { p: [s * 0.17, 0.46, 0] })])], -5.3, 3.9, 1.2); }
  // The jobs board: cork, a little roof, and three notes
  { const b = new THREE.Group(); b.position.set(BOARD.x, y(BOARD.x, BOARD.z), BOARD.z); b.rotation.y = -PI / 2; const paper = canvasTexture(768, 420, (c, W, H) => { c.fillStyle = '#b98a4e'; c.fillRect(0, 0, W, H); const r = makeRng(4); for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? 'rgba(90,55,20,.25)' : 'rgba(255,225,170,.25)'; c.fillRect(r() * W, r() * H, 5, 4); } ['#fffbe9', '#fdf0b8', '#fffbe9'].forEach((col, i) => { c.save(); c.translate(135 + i * 249, 212); c.rotate([-0.05, 0.04, -0.02][i]); c.fillStyle = 'rgba(40,24,8,.3)'; c.fillRect(-94, -138, 200, 288); c.fillStyle = col; c.fillRect(-100, -145, 200, 288); c.fillStyle = '#33473a'; c.font = '400 40px Caprasimo, Georgia, serif'; c.textAlign = 'center'; c.fillText(['Wanted', 'Help', 'Please'][i], 0, -72); c.fillStyle = '#7b8a7a'; for (let k = 0; k < 5; k++) c.fillRect(-74, -40 + k * 27, 148 - (k % 3) * 26, 7); c.fillStyle = '#a3761a'; c.font = '400 38px Caprasimo, Georgia, serif'; c.fillText('$$', 0, 128); c.fillStyle = '#c8402f'; c.beginPath(); c.arc(0, -124, 13, 0, 7); c.fill(); c.restore(); }); });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.92), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 })); sheet.position.set(0, 1.42, 0.062); sheet.userData.keep = true; b.add(mesh([...[-1, 1].map((s) => part(box(0.1, 2.05, 0.1), '#6b4a2c', { p: [s * 0.93, 1.02, 0] })), part(box(1.86, 1.08, 0.07), '#7d5a38', { p: [0, 1.42, 0.01] }), part(box(2.3, 0.05, 0.42), '#4a3a2a', { p: [0, 2.1, 0.12], r: [0.32, 0, 0] }), part(box(2.3, 0.05, 0.3), '#5a4632', { p: [0, 2.11, -0.16], r: [-0.5, 0, 0] })]), sheet); shadow(b); root.add(b); }
  // Bulbs on a wire from roof to roof, one more for every upgrade
  const poles = [[-19.2, -5.4], [-19.0, 4.8], [-19.8, 11.6], [-14.8, 11.0], [-7.9, 10.8], [-4.5, 8.8], [gx, 2.8], [gx, -2.4], [-13.2, -9.6], [-19.2, -8.8], [-19.2, -5.4]].map(([x, z]) => new THREE.Vector3(x, y(x, z) + 3.15, z)), wire = [], bulbs = [];
  poles.slice(1).forEach((b, i) => { const a = poles[i], n = Math.max(3, Math.round(a.distanceTo(b) / 1.15)); for (let k = 0; k <= n; k++) { const q = a.clone().lerp(b, k / n); q.y -= Math.sin(k / n * PI) * 0.55; wire.push(q); if (k && k < n) bulbs.push(q); } });
  const COLS = ['#ffd98a', '#ff9d6c', '#ffe9b0', '#c8f0a8', '#a8dcf0'], cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#2a2622' })), lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial(), bulbs.length), O = new THREE.Object3D(); bulbs.forEach((b, i) => { O.position.copy(b); O.position.y -= 0.09; O.updateMatrix(); lights.setMatrixAt(i, O.matrix); lights.setColorAt(i, new THREE.Color(COLS[i % 5])); }); lights.count = 0; lights.frustumCulled = false; root.add(cable, lights);
  const grubb = grubbBody(); root.add(grubb); const cupboards = new THREE.InstancedMesh(mesh(locker()).geometry, propMaterial, world.course.holes.length); const spots = world.course.holes.map((d) => { const [x, z] = view.game.locker(d); O.position.set(x, y(x, z), z); O.rotation.set(0, d.turn + PI / 2 + 0.25, 0); O.updateMatrix(); return { x, z, m: O.matrix.clone() }; }); cupboards.castShadow = cupboards.receiveShadow = true; cupboards.frustumCulled = false; cupboards.count = 0; scene.add(cupboards);
  let look = 0, step = 0, say = 0, seen = 0;
  return {
    root, grubb, slots,
    /** Where to stand to see a station properly, and what to look at. `side` leaves room for the price list. */
    shot(limb, pos, at) { const b = stations[limb], a = b.face * PI / 2, out = (b.face % 2 ? b.hw : b.hd), w = b.face % 2 ? b.hd : b.hw, far = out + 3.1 + w * 0.75, sx = Math.sin(a), sz = Math.cos(a), side = 0.7 + w * 0.42, h = y(b.x, b.z); pos.set(b.x + sx * far + sz * 0.9, h + 2.35, b.z + sz * far - sx * 0.9); at.set(b.x + sz * side, h + 1.25, b.z - sx * side); },
    /** Dress every station as far as it has got, and park what you own. */
    dress(game) {
      let sum = 0, bought = 0; for (const limb of LIMBS) {
        const lv = polish(game, limb), key = `${lv}${Object.keys(game.owned).filter((id) => view.limbOf(id) === limb).join()}${limb === 'staff' ? Math.min(5, game.owned.kevin ?? 0) : ''}${limb === 'hauling' ? levels(game, limb) >> 1 : ''}`, had = slots[limb]; sum += lv; bought += levels(game, limb); if (had?.key === key) continue;
        const pop = !!had; if (had) drop(had.g); slots[limb] = { key, lv, g: build(limb, lv, game), pop: pop ? 1 : 0 }; view.renderer.shadowMap.needsUpdate = true;
      }
      const lv = Math.min(3, Math.round(sum / 7 * 1.15)); if (lv !== gateLv) { gateLv = lv; dressGate(lv); } lights.count = Math.min(bulbs.length, bought); cable.visible = bought > 0;
      const s = game.stats, now = game.parked(), top = s.ride ? s.ride + 1 : s.engine ? 1 : 0; bays.forEach(([x, z, yaw], i) => {
        const here = now.includes(i), wide = Math.min(s.cutWidth, [1.6, 2.2, 2.8, 5.2, 6.4, 9][i]), key = here ? `${wide.toFixed(1)}${i === top ? `${s.cup}${s.disco}` : ''}` : ''; if (parked[i]?.key === key) return; if (parked[i]?.g) drop(parked[i].g); let g = null;
        if (here) { g = still(shadow(machine({ ...s, ride: Math.max(0, i - 1), engine: i > 0 ? Math.max(1, s.engine) : 0, cutWidth: wide, cup: i === top && s.cup, disco: i === top && s.disco }))); g.position.set(x, y(x, z), z); g.rotation.set(0, yaw, 0, 'YXZ'); root.add(g); } parked[i] = { key, g };
      });
    },
    frame(dt, game, C) {
      const near = Math.hypot(C.x - YARD.x, C.z - YARD.z), t = view.t; root.visible = near < 120; cupboards.visible = game.stats.shopRange > 0 && cupboards.count > 0; if ((seen -= dt) < 0) { seen = 0.4; let n = 0; for (const s of spots) if (Math.hypot(s.x - C.x, s.z - C.z) < 62) cupboards.setMatrixAt(n++, s.m); cupboards.count = n; cupboards.instanceMatrix.needsUpdate = true; } if (!root.visible) return; if ((look -= dt) < 0) { look = 0.3; this.dress(game); const c = near < 38; root.traverse((o) => { if (o.isMesh && o.material === propMaterial) o.castShadow = c; }); litter.visible = near < 75; for (const q of parked) if (q?.g) q.g.visible = near < 95; }
      for (const limb of LIMBS) { const S = slots[limb], U = S.g.userData; if (S.pop > 0) { S.pop = Math.max(0, S.pop - dt * 2.4); const k = Math.sin((1 - S.pop) * 9) * S.pop; S.g.scale.set(1 + k * 0.03, 1 - k * 0.06, 1 + k * 0.03); } for (const m of S.g.children) if (m.userData.tool) m.visible = near < 45 && (m.userData.tool !== view.toolKey || game.player.tool === 1); if (near < 50) { if (U.steam && Math.random() < dt * 2.2) view.smoke(S.g, U.steam); if (U.smoke && Math.random() < dt * 1.5) view.smoke(S.g, U.smoke); if (U.clive) { U.clive.rotation.y += dt * 9; U.clive.children[0].material.uniforms.t.value = t; } } }
      const q = game.grubb, U = grubb.userData, w = Math.min(1, q.pace), jump = Math.sin(q.jolt * PI) * 0.22; step += q.pace * dt * 4.6; say = q.sayFor > 0 ? say + dt : 0; grubb.visible = near < 80; if (!grubb.visible) return;
      grubb.position.set(q.x, y(q.x, q.z) + jump + Math.abs(Math.sin(step)) * 0.03 * w, q.z); grubb.rotation.set(0, q.yaw, Math.sin(step) * 0.05 * w); U.l.rotation.x = Math.sin(step) * 0.55 * w; U.r.rotation.x = -Math.sin(step) * 0.55 * w;
      const talk = say ? Math.sin(say * 13) * 0.05 * Math.min(1, q.sayFor) : 0, bang = q.busy ? Math.max(0, Math.sin(t * 5.2)) : 0; U.head.rotation.set(talk + (q.busy ? 0.22 : 0), Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.5) * 0.04 + (q.jolt > 0 ? 0.12 : 0)); U.head.position.y = 1.62 + Math.max(0, jump) * 0.5;
      U.a.rotation.set(-Math.sin(step) * 0.5 * w - (say && !q.busy ? 0.5 + Math.sin(say * 3) * 0.35 : 0), 0, -0.12 - q.jolt * 1.2); U.b.rotation.set(Math.sin(step) * 0.5 * w - (q.busy ? 0.7 + bang * 0.9 : 0), 0, 0.12 + q.jolt * 1.2); U.body.rotation.x = q.busy ? 0.1 : 0.04;
      if (q.busy && near < 14 && bang > 0.98 && Math.random() < 0.4) view.particles.add(q.x - Math.sin(q.yaw) * 0.6, grubb.position.y + 1.0, q.z - Math.cos(q.yaw) * 0.6, (Math.random() - 0.5) * 2, 1.6, (Math.random() - 0.5) * 2, { color: '#ffd76a', size: 0.06, kind: 2, life: 0.35, gravity: 5 });
    },
  };
}
