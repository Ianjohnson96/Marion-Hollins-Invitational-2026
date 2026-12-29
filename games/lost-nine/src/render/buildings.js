import * as THREE from 'three';
import { ball, box, canvasTexture, cyl, mesh, part, rod, torus } from './shared.js';
import { group, sign } from './models.js';
import { cart } from './machines.js';

const PI = Math.PI, WHITE = '#f2ecda', MINT = '#a9cdb0', OLD = '#b8ab8a', TILE = '#8a4a36', OLDTILE = '#6b4a3c', WOOD = '#8a6242', GLASS = '#33505a', LIT = '#ffdf9a';
// Every building is drawn facing +z, standing on y = 0, in whatever state its repairs have reached. `has(id)` says which jobs are done.

/** A pitched roof with its ridge along x, laid in rows. `holes` lets the weather in. */
export function pitched(w, d, y, h, col, { over = 0.45, holes = false, wall = OLD } = {}) {
  const run = d / 2 + over, rise = h * run / (d / 2), L = Math.hypot(run, rise), a = Math.atan2(rise, run), out = [], y0 = y + h - rise;
  for (const s of [-1, 1]) {
    out.push(part(box(w + over * 2, 0.12, L, 0.02), col, { p: [0, y0 + rise / 2, s * run / 2], r: [s * a, 0, 0] }));
    const rows = Math.round(L / 0.42); for (let i = 0; i < rows; i++) { const t = (i + 0.5) / rows; out.push(part(box(w + over * 2 + 0.03, 0.05, 0.05, 0.01), i % 2 ? '#5a382c' : col, { p: [0, y0 + rise * (1 - t) + 0.075 * Math.cos(a), s * (run * t + 0.075 * Math.sin(a))], r: [s * a, 0, 0] })); }
    if (holes) for (const [hx, t, q] of [[-w * 0.27, 0.35, 1.3], [w * 0.2, 0.6, 1.0], [w * 0.36, 0.3, 0.8]]) out.push(part(box(q, 0.05, q * 0.8, 0.02), '#241b16', { p: [hx * s, y0 + rise * (1 - t) + 0.09, s * run * t], r: [s * a, 0.25, 0] }));
  }
  if (holes) out.push(part(box(2.3, 0.06, 1.8, 0.02), '#3f7fc4', { p: [w * 0.05, y0 + rise * 0.62 + 0.13, run * 0.36], r: [a, 0.12, 0] }));
  out.push(part(cyl(0.09, 0.09, w + over * 2, 8), col, { p: [0, y + h + 0.06, 0], r: [0, 0, PI / 2] }));
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]), g = new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false });
  for (const s of [-1, 1]) out.push(part(g, wall, { p: [s * w / 2 - 0.06, y, 0], r: [0, PI / 2, 0] }));
  return out;
}
export const walls = (w, h, d, col, line = null) => [part(box(w, h, d, 0.04), col, { p: [0, h / 2, 0] }), ...(line ? Array.from({ length: Math.floor(h / 0.34) }, (_, i) => part(box(w + 0.05, 0.025, d + 0.05, 0.005), line, { p: [0, 0.3 + i * 0.34, 0] })) : []), part(box(w + 0.14, 0.3, d + 0.14, 0.03), '#9a958a', { p: [0, 0.15, 0] })];
export const pane = (x, y, z, w, h, open, trim = WHITE, tilt = 0) => [part(box(w + 0.18, h + 0.18, 0.08), trim, { p: [x, y, z] }), part(box(w, h, 0.1), open ? LIT : GLASS, { p: [x, y, z + 0.01] }), ...(open ? [part(box(0.05, h, 0.12), trim, { p: [x, y, z + 0.02] }), part(box(w, 0.05, 0.12), trim, { p: [x, y, z + 0.02] }), part(box(w + 0.3, 0.07, 0.2), trim, { p: [x, y - h / 2 - 0.1, z + 0.06] })] : [part(box(w + 0.4, 0.24, 0.06), '#9a7a52', { p: [x, y + h * 0.22, z + 0.1], r: [0, 0, 0.16 + tilt] }), part(box(w + 0.4, 0.24, 0.06), '#8a6a46', { p: [x, y - h * 0.22, z + 0.1], r: [0, 0, -0.12 + tilt] })])];
export const flowersIn = (x, y, z, w, n = 7) => [part(box(w, 0.2, 0.24, 0.03), WOOD, { p: [x, y, z] }), ...Array.from({ length: n }, (_, i) => part(ball(0.085, 8, 6), ['#e5452f', '#ffcf24', '#d86aa0', '#ffffff'][i % 4], { p: [x + (i / (n - 1) - 0.5) * w * 0.86, y + 0.17 + (i % 2) * 0.05, z + 0.03] })), part(box(w * 0.94, 0.1, 0.2, 0.04), '#4f8a3a', { p: [x, y + 0.11, z] })];

function clockFace(going) {
  const g = group(mesh([part(cyl(0.62, 0.62, 0.12, 28), '#3a4a42', { r: [PI / 2, 0, 0] }), part(cyl(0.54, 0.54, 0.14, 28), '#f7f2e2', { r: [PI / 2, 0, 0] }), ...Array.from({ length: 12 }, (_, i) => part(box(0.035, 0.1, 0.02, 0.004), '#26302b', { p: [Math.sin(i * PI / 6) * 0.45, Math.cos(i * PI / 6) * 0.45, 0.075], r: [0, 0, -i * PI / 6] }))]));
  const hand = (l, w, z) => { const h = group(mesh([part(box(w, l, 0.02, 0.005), '#26302b', { p: [0, l * 0.42, 0] })])); h.position.z = z; g.add(h); return h; }, a = hand(0.27, 0.05, 0.09), b = hand(0.42, 0.035, 0.11);
  a.rotation.z = -2.18; b.rotation.z = going ? -1.05 : 2.4; g.userData = { a, b }; return g;
}

function club(has) {
  const w = 11.6, d = 5.6, h = 3.2, done = has('paint'), wall = done ? MINT : OLD, trim = done ? WHITE : '#cfc3a3', open = has('windows'), ver = has('veranda'), front = d / 2, ps = [];
  ps.push(...walls(w, h, d, wall, done ? '#97bda0' : '#a39674'), ...pitched(w, d, h, 2.1, has('roof') ? TILE : OLDTILE, { holes: !has('roof'), wall }));
  const pro = has('proshop'), F = front; for (const x of pro ? [-4.4, -2.5, 2.3] : [-4.4, -2.5, 2.5, 4.4]) ps.push(...pane(x, 1.8, front, 1.2, 1.25, open, trim, x * 0.02)); for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) ps.push(part(box(0.1, 1.2, 1.1), open ? LIT : GLASS, { p: [s * (w / 2 + 0.02), 1.8, z] }), part(box(0.07, 1.36, 1.28), trim, { p: [s * (w / 2), 1.8, z] }));
  if (!done) for (const [x, y, r] of [[-3.4, 0.9, 0.5], [3.4, 2.6, 0.6], [0.9, 2.7, 0.4], [-5, 2.5, 0.5]]) ps.push(part(ball(r, 10, 6), '#7f8a52', { p: [x, y, front - 0.02], s: [1, 0.7, 0.08] })); // Moss
  ps.push(part(box(0.85, 2.0, 0.85), done ? '#a85f48' : '#8a5a48', { p: [3.6, h + 1.75, -0.6] }), part(box(1.0, 0.14, 1.0), '#7d4836', { p: [3.6, h + 2.75, -0.6] }), part(cyl(0.14, 0.17, 0.36, 10), '#b06a4c', { p: [3.6, h + 2.98, -0.6] }));
  // The dormer that holds the clock.
  ps.push(part(box(1.9, 1.7, 1.6, 0.04), wall, { p: [0, h + 0.95, front - 0.75] }), ...pitched(1.6, 1.9, 0, 0.75, has('roof') ? TILE : OLDTILE, { over: 0.2, wall }).map((g) => g.rotateY(PI / 2).translate(0, h + 1.8, front - 0.75)));
  // Veranda
  ps.push(part(box(w, 0.18, 1.9), ver ? '#a87b52' : '#7d684c', { p: [0, 0.2, front + 0.95] }));
  if (ver) {
    ps.push(part(box(w + 0.4, 0.12, 2.25), has('roof') ? TILE : OLDTILE, { p: [0, 2.95, front + 0.98], r: [0.12, 0, 0] }), ...[-5.6, -3.4, -1.15, 1.15, 3.4, 5.6].map((x) => part(cyl(0.075, 0.095, 2.7, 10), WHITE, { p: [x, 1.55, front + 1.8] })), ...[-4.5, 4.5].flatMap((x) => [part(box(2.1, 0.07, 0.08), WHITE, { p: [x, 1.12, front + 1.8] }), ...Array.from({ length: 9 }, (_, i) => part(box(0.05, 0.75, 0.05, 0.01), WHITE, { p: [x - 0.95 + i * 0.24, 0.72, front + 1.8] }))]), ...flowersIn(-2.3, 1.12, front + 1.85, 1.9, 9), ...flowersIn(2.3, 1.12, front + 1.85, 1.9, 9));
    for (const x of pro ? [-4.6, -3.2] : [-4.6, -3.2, 3.2, 4.6]) ps.push(part(box(0.6, 0.06, 0.55), '#e8dcbc', { p: [x, 0.62, front + 0.85] }), part(box(0.6, 0.65, 0.06), '#e8dcbc', { p: [x, 0.95, front + 0.55], r: [-0.18, 0, 0] }), ...[-0.25, 0.25].map((q) => rod([x + q, 0.28, front + 1.1], [x + q, 0.62, front + 0.7], 0.022, WOOD))); ps.push(part(cyl(0.4, 0.4, 0.05, 18), WHITE, { p: [-3.9, 0.85, front + 1.05] }), part(cyl(0.04, 0.05, 0.6, 8), WHITE, { p: [-3.9, 0.55, front + 1.05] }), part(cyl(0.07, 0.05, 0.14, 12), '#4a7fb0', { p: [-3.9, 0.95, front + 1.05] }));
  } else ps.push(part(box(3.6, 0.1, 1.9), OLDTILE, { p: [-3.6, 1.7, front + 1.1], r: [0.35, 0, 0.33] }), rod([-5.4, 0.3, front + 1.7], [-5.3, 1.9, front + 1.5], 0.08, '#cfc3a3'), rod([-1.6, 0.3, front + 1.7], [-1.3, 2.4, front + 1.3], 0.08, '#cfc3a3'), ...(pro ? [] : [rod([2.4, 0.32, front + 1.6], [4.6, 0.4, front + 0.9], 0.08, '#cfc3a3'), rod([5.4, 0.3, front + 1.7], [5.7, 2.6, front + 1.6], 0.08, '#cfc3a3')]));
  if (pro) ps.push(...proShop(F)); if (has('lockers')) ps.push(...lockers(F)); if (has('terrace')) ps.push(...terrace(F));
  ps.push(part(box(1.75, 2.45, 0.1), trim, { p: [0, 1.5, front] })); const g = group(mesh(ps));
  // Two doors that open when the hinges are done.
  const doors = [-1, 1].map((s) => { const q = group(mesh([part(box(0.76, 2.2, 0.1), done ? '#2f6b52' : '#6a6a52', { p: [-s * 0.38, 0, 0] }), part(box(0.5, 0.8, 0.12), done ? '#3d7f63' : '#5c5c46', { p: [-s * 0.38, 0.5, 0] }), part(ball(0.055), '#d8b24a', { p: [-s * 0.68, -0.05, 0.09] })])); q.position.set(s * 0.77, 1.4, front + 0.08); q.rotation.y = has('door') ? s * 1.9 : 0; g.add(q); return q; });
  if (!has('door')) g.add(mesh([part(box(0.9, 0.3, 0.04), '#f7f2e2', { p: [0, 1.9, front + 0.2], r: [0, 0, 0.06] })])); else g.add(mesh([part(box(1.5, 2.2, 0.06), LIT, { p: [0, 1.4, front + 0.02] }), part(box(1.9, 0.04, 1.2), '#c8402f', { p: [0, 0.32, front + 1.1] })]));
  const clock = clockFace(has('clock')); clock.position.set(0, h + 1.05, front + 0.1); g.add(clock);
  const s = sign([['Fernhollow Golf Club', 1.05], [has('door') ? 'Open. Please wipe your feet' : 'Closed for a fortnight', 0.7]], { w: 3.6, h: 0.92, post: 0, tilt: has('paint') ? 0 : -0.05, size: 41 }); s.children[0].visible = false; s.position.set(0, ver ? 3.05 : 2.76, front + (ver ? 2.1 : 0.62)); s.scale.setScalar(0.8); g.add(s);
  if (pro) {
    const over = sign([['Pro shop', 1.5]], { w: 1.9, h: 0.46, post: 0, tilt: 0, size: 64, bg: '#c8402f' }), board = sign([['Golf today', 1.3], ['Pay here', 0.95]], { w: 0.86, h: 0.96, post: 0, tilt: 0, size: 62 });
    for (const q of [over, board]) q.children[0].visible = false; over.position.set(4.35, 2.52, F + 0.92); over.scale.setScalar(0.9); board.position.set(6.55, 0.72, F + 1.75); board.rotation.set(-0.2, 0.25, 0); g.add(over, board);
  }
  if (has('door')) g.add(bunting([-w / 2, h + 0.1, front + 2.0], [w / 2, h + 0.1, front + 2.0]));
  g.userData = { smoke: open ? [3.6, h + 3.3, -0.6] : null, clock: has('clock') ? clock.userData : null, doors }; return g;
}
/** A bag of clubs stood at (x, z). */
const clubs = (x, z, col, y = 0.29, lean = 0.1) => [part(cyl(0.15, 0.13, 0.78, 12), col, { p: [x, y + 0.4, z], r: [-lean, 0, lean] }), part(cyl(0.165, 0.165, 0.08, 12), '#2c2a28', { p: [x - lean * 0.38, y + 0.78, z - lean * 0.38], r: [-lean, 0, lean] }), ...[[-0.07, 0.02, 0.36], [0.06, 0.05, 0.42], [0, -0.07, 0.3], [0.08, -0.05, 0.34]].flatMap(([a, b, l], i) => [rod([x + a - 0.04, y + 0.75, z + b - 0.04], [x + a - 0.09, y + 0.75 + l, z + b - 0.09], 0.012, '#c9ccc8'), part(box(0.13, 0.06, 0.05, 0.02), i % 2 ? '#d8dad6' : '#7d5a3c', { p: [x + a - 0.05, y + 0.77 + l, z + b - 0.09] })])];
/** A hatch in the wall with a striped awning, a counter, and something on it to sell. */
function proShop(f) {
  const x = 4.35, ps = [part(box(2.15, 1.45, 0.08), WHITE, { p: [x, 1.86, f] }), part(box(1.95, 1.25, 0.1), LIT, { p: [x, 1.86, f + 0.01] }), part(box(2.3, 0.09, 0.62), WOOD, { p: [x, 1.16, f + 0.32] }), part(box(2.1, 0.84, 0.46), '#2f6b52', { p: [x, 0.72, f + 0.27] }), ...[-0.7, 0, 0.7].map((q) => part(box(0.05, 0.7, 0.03), '#a9cdb0', { p: [x + q, 0.72, f + 0.52] }))];
  for (let i = 0; i < 9; i++) ps.push(part(box(0.262, 0.035, 0.86, 0.008), i % 2 ? '#c8402f' : WHITE, { p: [x + (i - 4) * 0.262, 2.45, f + 0.44], r: [0.42, 0, 0] }), part(box(0.262, 0.16, 0.03, 0.008), i % 2 ? '#c8402f' : WHITE, { p: [x + (i - 4) * 0.262, 2.2, f + 0.84] }));
  // On the shelf behind: hats, and shirts in three sizes of the same size
  for (const [q, c] of [[-0.72, '#c8402f'], [-0.42, '#e8b22c'], [-0.12, '#3f86b8']]) ps.push(part(ball(0.12, 12, 8), c, { p: [x + q, 2.12, f + 0.1], s: [1, 0.7, 0.8] }), part(box(0.22, 0.025, 0.14, 0.01), c, { p: [x + q, 2.07, f + 0.18] }));
  for (const [q, c] of [[0.3, '#7fb0c8'], [0.62, '#d8593a']]) ps.push(part(box(0.24, 0.36, 0.05, 0.03), c, { p: [x + q, 2.02, f + 0.1] }), part(box(0.38, 0.1, 0.05, 0.03), c, { p: [x + q, 2.14, f + 0.1] }));
  ps.push(part(box(0.34, 0.2, 0.28, 0.03), '#4a4d4c', { p: [x + 0.7, 1.31, f + 0.3] }), part(box(0.3, 0.12, 0.05, 0.01), '#dfe6d8', { p: [x + 0.7, 1.46, f + 0.24], r: [-0.3, 0, 0] })); // The till
  ps.push(part(cyl(0.17, 0.14, 0.22, 14), '#d8dad6', { p: [x - 0.72, 1.31, f + 0.34] })); for (let i = 0; i < 9; i++) ps.push(part(ball(0.045, 8, 6), '#ffffff', { p: [x - 0.72 + Math.cos(i * 2.4) * 0.035 * Math.sqrt(i), 1.43 + (i < 3 ? 0.05 : 0), f + 0.34 + Math.sin(i * 2.4) * 0.035 * Math.sqrt(i)] }));
  // An A-frame on the grass, where you stand
  ps.push(part(box(0.98, 1.1, 0.05, 0.02), '#5c4330', { p: [6.55, 0.62, f + 1.72], r: [-0.2, 0.25, 0] }), part(box(0.9, 1.0, 0.05, 0.02), '#5c4330', { p: [6.47, 0.55, f + 1.4], r: [0.22, 0.25, 0] }));
  return [...ps, ...clubs(2.95, f + 0.34, '#3f86b8'), ...clubs(5.72, f + 0.4, '#c8402f', 0.29, 0.14)];
}
/** A row of numbered lockers along the porch, and shoes nobody has claimed. */
const lockers = (f) => [...[0, 1, 2, 3].flatMap((i) => [part(box(0.42, 1.5, 0.36, 0.02), i % 2 ? '#8fb0a0' : '#a5c2b2', { p: [-5.6 + i * 0.43, 1.04, f + 0.24] }), part(box(0.2, 0.03, 0.02, 0.004), '#51685c', { p: [-5.6 + i * 0.43, 1.6, f + 0.43] }), part(box(0.2, 0.03, 0.02, 0.004), '#51685c', { p: [-5.6 + i * 0.43, 1.52, f + 0.43] }), part(ball(0.025, 6, 5), '#e0c25a', { p: [-5.47 + i * 0.43, 1.05, f + 0.43] })]), ...[0, 1, 2].flatMap((i) => [-0.07, 0.07].map((q) => part(box(0.1, 0.09, 0.26, 0.04), ['#f2ecda', '#6b4a3c', '#2c2a28'][i], { p: [-5.55 + i * 0.5 + q, 0.34, f + 0.6], r: [0, 0.1 * i, 0] })))];
/** Tables and parasols on the grass out front, west of the path. */
const terrace = (f) => [[-4.7, f + 3.0, '#c8402f'], [-2.75, f + 3.7, '#e8b22c']].flatMap(([x, z, col]) => [part(cyl(0.55, 0.55, 0.05, 20), WHITE, { p: [x, 0.74, z] }), part(cyl(0.03, 0.03, 2.3, 8), WOOD, { p: [x, 1.15, z] }), part(cyl(0.24, 0.28, 0.08, 14), '#8b8d86', { p: [x, 0.05, z] }), part(cyl(0.02, 1.25, 0.5, 8), col, { p: [x, 2.3, z] }), part(cyl(1.25, 1.25, 0.05, 8), WHITE, { p: [x, 2.04, z] }), part(cyl(0.06, 0.05, 0.12, 10), '#4a7fb0', { p: [x + 0.2, 0.82, z + 0.15] }), ...[0.5, 2.6, 4.7].flatMap((a) => { const u = x + Math.cos(a) * 0.95, v = z + Math.sin(a) * 0.95; return [part(cyl(0.2, 0.2, 0.05, 12), '#e8dcbc', { p: [u, 0.46, v] }), part(cyl(0.03, 0.12, 0.44, 8), WOOD, { p: [u, 0.22, v] })]; })]);
/** Little flags on a string, for when there is something to celebrate. */
export function bunting(a, b, sag = 0.6) {
  const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.42), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t], ps = [], yaw = Math.atan2(b[0] - a[0], b[2] - a[2]) - PI / 2;
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); ps.push(rod(at(i / n), at((i + 1) / n), 0.009, '#f5f1e2', 4), part(new THREE.ConeGeometry(0.15, 0.32, 3), ['#c8402f', '#f0bd3a', '#3f8fc4', '#ffffff', '#4c9c6a'][i % 5], { p: [p[0], p[1] - 0.17, p[2]], r: [PI, yaw, 0], s: [1, 1, 0.12] })); }
  return mesh(ps, { shadow: false });
}

function barn(has) {
  const w = 9, d = 6.2, h = 3.4, red = has('barnroof') ? '#b5452f' : '#8a5444', f = d / 2, ps = [...walls(w, h, d, red, has('barnroof') ? '#9c3a27' : '#74463a'), ...pitched(w, d, h, 2.3, has('barnroof') ? '#5d6a70' : '#77604e', { holes: !has('barnroof'), wall: red })];
  ps.push(part(box(4.6, 2.9, 0.08), '#241c18', { p: [-1.2, 1.55, f + 0.01] }), part(box(4.9, 0.16, 0.16), WHITE, { p: [-1.2, 3.05, f + 0.04] }));
  // Round the back, where it used to be one long blank wall: two windows, a hay door, a window in each end, and ivy until it is mended
  const kept = has('barnroof'), turned = (a, ...gs) => gs.flat().map((q) => q.rotateY(a)); ps.push(...turned(PI, pane(-2.9, 1.8, f, 1.1, 1, kept, WHITE, 0.03), pane(2.9, 1.8, f, 1.1, 1, kept, WHITE, -0.04), part(box(1.7, 2.3, 0.08), red, { p: [0, 1.4, f + 0.03] }), [-0.8, 0.8].map((x) => part(box(0.12, 2.3, 0.12), WHITE, { p: [x, 1.4, f + 0.04] })), [0.3, 2.5].map((y) => part(box(1.7, 0.12, 0.12), WHITE, { p: [0, y, f + 0.04] })), [-1, 1].map((s) => part(box(0.1, 2.62, 0.1), WHITE, { p: [0, 1.4, f + 0.06], r: [0, 0, s * 0.63] }))));
  for (const s of [-1, 1]) ps.push(...turned(s * PI / 2, pane(0, 2.0, w / 2, 1, 1, kept, WHITE, s * 0.03)));
  if (!kept) ps.push(...turned(PI, [[-4.2, 0.6, 0.75], [-4.0, 1.4, 0.6], [-4.3, 2.2, 0.5], [-3.9, 2.9, 0.36], [4.1, 0.5, 0.7], [4.3, 1.2, 0.5], [1.5, 0.4, 0.5]].flatMap(([x, y, q], i) => Array.from({ length: Math.round(q * 26) }, (_, k) => { const a = k * 2.4 + i, r = q * Math.sqrt((k + 0.5) / (q * 26)), l = 0.11 + (k * 7 % 5) * 0.018; return part(ball(l, 5, 3), ['#3f6f30', '#5f8f3f', '#4f7f38', '#7a9f45'][(k + i) % 4], { p: [Math.max(-w / 2 + 0.05, Math.min(w / 2 - 0.05, x + Math.cos(a) * r)), Math.max(0.1, y + Math.sin(a) * r * 1.25), f + 0.03], r: [0, 0, a], s: [1.2, 0.8, 0.4] }); }))));
  const leaf = (x, y, rz, ry = 0, out = 0) => { const q = mesh([part(box(2.2, 2.8, 0.1), red, {}), ...[[0, 1.32, 2.2, 0.14], [0, -1.32, 2.2, 0.14]].map(([a, b, c, e]) => part(box(c, e, 0.14), WHITE, { p: [a, b, 0.01] })), part(box(0.14, 3.3, 0.13), WHITE, { r: [0, 0, 0.66] }), part(box(0.14, 3.3, 0.13), WHITE, { r: [0, 0, -0.66] })]); q.position.set(x, y, f + 0.1 + out); q.rotation.set(0, ry, rz); return q; };
  const g = group(mesh(ps)); if (has('doors')) g.add(leaf(-3.45, 1.55, 0, 0.0, 0.04), leaf(2.35, 1.55, 0, 0, 0.04)); else { g.add(leaf(-2.6, 1.4, 0.2, 0, 0.08)); const fallen = leaf(1.2, 0.3, 0, 0, 1.0); fallen.rotation.set(-1.35, 0, 0.3); g.add(fallen); }
  if (has('dorm')) { g.add(mesh([...[1.9, 3.1].flatMap((x) => pane(x, 2.6, f, 0.8, 0.8, true)), ...pane(3.6, 1.3, f, 0.9, 0.9, true)])); const s = sign([['Kevin House', 1.2], ['Lights out at nine', 0.75]], { w: 1.5, h: 0.7, post: 0, tilt: 0, size: 64 }); s.children[0].visible = false; s.position.set(2.6, 3.4, f + 0.1); s.scale.setScalar(0.9); g.add(s); }
  if (has('doors')) { const c = cart('#f2ead2', false); c.position.set(-1.3, 0.05, f - 0.6); g.add(c); }
  if (has('fleet')) for (let i = 0; i < 3; i++) { const c = cart(['#e0ad2f', '#7fb0c8', '#d8593a'][i]); c.position.set([5.9, -5.9, -5.9][i], 0, [0.9, 1.3, -1.6][i]); c.rotation.y = PI + 0.15 * i; g.add(c); }
  return g;
}

function workshop(has) {
  const w = 6.8, d = 5.2, h = 2.9, wall = has('forge') ? '#7a8f9c' : '#8f8a78', f = d / 2, ps = [...walls(w, h, d, wall, has('forge') ? '#6a7f8c' : '#7d7866'), ...pitched(w, d, h, 1.5, has('bench') ? '#4d5a5e' : '#6b5d4c', { holes: !has('bench'), wall })];
  ps.push(part(box(3.4, 2.4, 0.06), '#2a2420', { p: [-1.2, 1.35, f + 0.01] }), part(box(3.7, 0.14, 0.14), WHITE, { p: [-1.2, 2.6, f + 0.04] }), ...pane(2.1, 1.7, f, 1.1, 0.95, has('bench')));
  if (has('bench')) ps.push(part(box(2.6, 0.1, 0.8), WOOD, { p: [-1.2, 0.95, f + 0.65] }), ...[-2.3, -0.1].map((x) => part(box(0.1, 0.9, 0.7), '#6b4d36', { p: [x, 0.48, f + 0.65] })), part(box(0.3, 0.22, 0.2), '#5d6266', { p: [-2.0, 1.1, f + 0.75] }), rod([-1.5, 1.03, f + 0.6], [-0.9, 1.03, f + 0.8], 0.03, '#c8402f'), part(box(0.4, 0.2, 0.25), '#c8402f', { p: [-0.5, 1.1, f + 0.6] }));
  else ps.push(...[['#6d767a', -2.2, 0.35, 0.7], ['#8a6242', -1.0, 0.25, 0.5], ['#c8402f', -0.2, 0.3, 0.45], ['#4a4d4c', -1.6, 0.75, 0.5]].map(([c, x, y, q], i) => part(box(q, q * 0.8, q, 0.05), c, { p: [x, y, f + 0.6], r: [0.2 * i, 0.6 * i, 0.3] })));
  ps.push(part(cyl(0.16, 0.16, 1.9, 10), '#5d6266', { p: [2.4, h + 1.4, -0.6] }), part(cyl(0.26, 0.2, 0.16, 10), '#4a4d4c', { p: [2.4, h + 2.4, -0.6] })); const g = group(mesh(ps));
  if (has('forge')) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: '#ff9a3c' })); e.position.set(-2.2, 0.75, f - 0.1); g.add(e, mesh([part(box(1.2, 0.5, 0.7), '#5b4a42', { p: [-2.2, 0.3, f + 0.05] }), part(box(1.2, 0.12, 0.7), '#3a3330', { p: [-2.2, 1.08, f + 0.05] })])); g.userData.fire = e; }
  if (has('lift')) g.add(mesh([rod([3.6, 0, f + 0.2], [3.6, 4.6, f + 0.2], 0.12, '#e8b22c'), rod([3.6, 4.5, f + 0.2], [0.4, 4.9, f + 1.6], 0.1, '#e8b22c'), rod([0.8, 4.85, f + 1.42], [0.8, 3.1, f + 1.42], 0.02, '#3a3d3f'), part(torus(0.14, 0.035), '#3a3d3f', { p: [0.8, 3.0, f + 1.42] }), part(box(0.9, 0.7, 0.7, 0.08), '#a8322a', { p: [0.8, 2.5, f + 1.42] })]));
  g.userData.smoke = has('forge') ? [2.4, h + 2.6, -0.6] : null; return g;
}

function shop(has) {
  const w = 6.2, d = 4.2, h = 2.6, wall = has('shutter') ? '#f0dfae' : '#a89a78', f = d / 2, ps = [...walls(w, h, d, wall, has('shutter') ? '#e0cc94' : '#94866a'), ...pitched(w, d, h, 1.4, has('kitchen') ? '#3f7f78' : '#5f6b5c', { holes: !has('kitchen'), wall })];
  ps.push(part(box(2.8, 1.2, 0.08), has('shutter') ? LIT : '#2a2420', { p: [-0.9, 1.65, f + 0.01] }), part(box(3.1, 0.1, 0.5), WOOD, { p: [-0.9, 1.0, f + 0.2] }), part(box(0.95, 2.0, 0.08), '#5f7f6b', { p: [2.1, 1.1, f + 0.01] }));
  if (has('shutter')) { for (let i = 0; i < 8; i++) ps.push(part(box(0.42, 0.06, 1.2), i % 2 ? '#c8402f' : WHITE, { p: [-2.4 + i * 0.43, 2.5, f + 0.55], r: [0.4, 0, 0] })); ps.push(part(cyl(0.12, 0.1, 0.22, 12), '#4a7fb0', { p: [-1.7, 1.17, f + 0.2] }), part(cyl(0.16, 0.16, 0.06, 14), '#e8c890', { p: [-0.9, 1.08, f + 0.2] }), part(ball(0.1), '#d98a4a', { p: [-0.9, 1.14, f + 0.2], s: [1.4, 0.7, 1.4] })); } else for (let i = 0; i < 5; i++) ps.push(part(box(2.8, 0.19, 0.06), '#7d8783', { p: [-0.9 + (i > 2 ? 0.06 : 0), 1.17 + i * 0.23, f + 0.07], r: [0, 0, i > 2 ? 0.07 : 0] }));
  if (has('kitchen')) ps.push(part(box(0.6, 1.1, 0.6), '#a85f48', { p: [-1.9, h + 1.4, -0.4] }), ...flowersIn(-0.9, 0.62, f + 0.2, 2.6, 9));
  const g = group(mesh(ps)), s = sign([[has('gift') ? 'Gifts and Regrets' : 'Halfway House', 1.1], [has('shutter') ? 'Tea, or no tea' : 'Back in 5 minutes', 0.75]], { w: 2.6, h: 0.75, post: 0, tilt: has('shutter') ? 0 : 0.07, size: 46 }); s.children[0].visible = false; s.position.set(0.2, 2.95, f + 0.25); g.add(s);
  if (has('gift')) g.add(mesh([rod([2.9, 0, f + 1.0], [2.9, 1.6, f + 1.0], 0.03, WOOD), ...[0, 1, 2, 3].map((i) => part(box(0.34, 0.24, 0.03), ['#c8402f', '#3f8fc4', '#f0bd3a', '#4c9c6a'][i], { p: [2.9 + (i % 2 ? 0.2 : -0.2), 1.45 - i * 0.28, f + 1.03], r: [0, 0, i % 2 ? 0.1 : -0.1] })), part(cyl(0.2, 0.17, 0.36, 16), WHITE, { p: [2.2, 0.55, f + 1.0] }), part(torus(0.12, 0.035), WHITE, { p: [2.43, 0.55, f + 1.0] }), part(box(0.7, 0.38, 0.7), WOOD, { p: [2.2, 0.19, f + 1.0] })]), bunting([-w / 2, 2.9, f + 1.3], [w / 2, 2.9, f + 1.3], 0.4));
  g.userData = { smoke: has('kitchen') ? [-1.9, h + 2.1, -0.4] : null }; return g;
}

function fountain(has) {
  const stone = has('pipes') ? '#d6cfbe' : '#9a9680', ps = [part(cyl(1.65, 1.75, 0.5, 26), stone, { p: [0, 0.25, 0] }), part(torus(1.6, 0.12, PI * 2, 30), stone, { p: [0, 0.52, 0], r: [PI / 2, 0, 0] }), part(cyl(0.2, 0.32, 1.2, 14), stone, { p: [0, 0.9, 0] }), part(cyl(0.75, 0.25, 0.24, 20), stone, { p: [0, 1.5, 0] })];
  if (!has('pipes')) ps.push(...[[0.8, 0.4], [-0.6, 0.9], [-0.9, -0.5], [0.3, -1]].map(([x, z], i) => part(ball(0.4, 8, 6), ['#6f8a3c', '#5d7a32'][i % 2], { p: [x, 0.55, z], s: [1, 0.4, 1] })));
  if (has('statue')) { const b = '#c9a24a'; ps.push(part(box(0.5, 0.3, 0.5), stone, { p: [0, 1.75, 0] }), part(cyl(0.17, 0.1, 0.5, 10), b, { p: [0, 2.15, 0] }), part(cyl(0.2, 0.17, 0.5, 10), b, { p: [0, 2.6, 0], s: [1.1, 1, 0.8] }), part(ball(0.15), b, { p: [0, 3.02, 0] }), part(cyl(0.05, 0.1, 0.24, 8), b, { p: [0, 2.94, 0.14], r: [1.3, 0, 0] }), ...[-1, 1].flatMap((s) => [part(new THREE.ConeGeometry(0.035, 0.3, 7), b, { p: [s * 0.08, 3.24, -0.04], r: [-0.5, 0, 0] }), part(ball(0.06), b, { p: [s * 0.18, 3.04, 0], s: [1.6, 0.6, 0.7] })]), rod([0.2, 2.7, 0], [0.45, 2.3, 0.2], 0.05, b), rod([0.45, 2.3, 0.2], [0.3, 1.9, 0.5], 0.02, b), rod([-0.2, 2.7, 0], [-0.42, 3.1, 0.1], 0.05, b)); }
  const g = group(mesh(ps)); if (has('pipes')) { const w = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#6fb3c4', roughness: 0.12, metalness: 0.2 })); w.position.y = 0.46; g.add(w); g.userData.jet = [0, has('statue') ? 3.1 : 1.7, 0]; }
  return g;
}

/** Where the hire carts leave from. */
function stand(has) {
  const open = has('hire'), wood = open ? '#c79a5a' : '#8f8066', f = 1.5, ps = [part(box(5.0, 0.12, 2.8), open ? '#b9b2a2' : '#8f8a78', { p: [0, 0.06, 0] }), ...[[-2.3, -1.2], [2.3, -1.2], [-2.3, 1.2], [2.3, 1.2]].map(([x, z]) => part(cyl(0.07, 0.09, 2.5, 8), open ? WHITE : '#a59c84', { p: [x, 1.25, z] })), part(box(5.0, 2.2, 0.1), wood, { p: [0, 1.2, -1.25] }), ...Array.from({ length: 6 }, (_, i) => part(box(5.02, 0.03, 0.12, 0.005), open ? '#a67c42' : '#77694f', { p: [0, 0.4 + i * 0.34, -1.25] }))];
  ps.push(...pitched(5.0, 2.8, 2.5, 0.85, open ? '#2f6b52' : '#6b5d4c', { over: 0.25, holes: false, wall: open ? WHITE : OLD }), part(box(1.5, 1.0, 0.5), wood, { p: [-1.5, 0.6, 0.7] }), part(box(1.7, 0.08, 0.7), WOOD, { p: [-1.5, 1.12, 0.7] }));
  if (open) ps.push(part(box(0.3, 0.2, 0.22), '#c8402f', { p: [-1.9, 1.26, 0.7] }), part(cyl(0.05, 0.04, 0.1, 10), WHITE, { p: [-1.2, 1.21, 0.75] }), part(ball(0.17, 14, 8), WHITE, { p: [-0.95, 1.3, 0.6], s: [1, 0.85, 1.1] })); else ps.push(rod([1.6, 0.1, 1.2], [0.4, 0.5, 0.2], 0.06, WOOD), part(box(1.6, 0.5, 1.1, 0.2), '#5f7f6b', { p: [1.0, 0.35, 0] }), part(box(1.2, 0.5, 1.0, 0.2), '#5f7f6b', { p: [1.0, 0.75, 0.05] }));
  if (has('chargers')) for (const x of [0.5, 1.7]) ps.push(part(box(0.42, 0.9, 0.3), '#e8ece6', { p: [x, 0.95, -1.05] }), part(box(0.2, 0.14, 0.05), '#6fd08a', { p: [x, 1.18, -0.89] }), rod([x + 0.1, 0.8, -0.9], [x + 0.35, 0.25, -0.4], 0.022, '#2c2a2a', 5), rod([x + 0.35, 0.25, -0.4], [x + 0.2, 0.55, 0.2], 0.022, '#2c2a2a', 5));
  if (has('awning')) for (let i = 0; i < 12; i++) ps.push(part(box(0.42, 0.06, 1.25), i % 2 ? '#2f6b52' : WHITE, { p: [-2.3 + i * 0.42, 2.3, f + 0.45], r: [0.35, 0, 0] })); const g = group(mesh(ps)); if (open) { const c = cart('#7fb0c8'); c.position.set(1.1, 0.1, 0.1); g.add(c); }
  const s = sign([['Cart hire', 1.2], [open ? 'Two seats, one opinion each' : 'Gone for petrol. They are electric', 0.62]], { w: 2.4, h: 0.62, post: 0, tilt: open ? 0 : 0.08, size: 52 }); s.children[0].visible = false; s.position.set(0, 2.72, f + 0.3); g.add(s); return g;
}

const DRAW = { stand, club, barn, workshop, shop, fountain };
export const building = (id, built) => DRAW[id]((j) => !!built[j]);

/** Poles and planks along the front of a building with work going on. */
export function scaffold(w, h) {
  const n = Math.max(3, Math.round(w / 2.2)), ps = []; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w; for (const z of [0, 0.8]) ps.push(rod([x, 0, z], [x, h + 0.7, z], 0.035, '#a8b0b2', 7)); ps.push(rod([x, h * 0.5, 0], [x, h * 0.5, 0.8], 0.03, '#a8b0b2', 6), rod([x, h, 0], [x, h, 0.8], 0.03, '#a8b0b2', 6)); if (i < n) ps.push(rod([x, 0.2, 0.8], [x + w / n, h * 0.5, 0.8], 0.022, '#8f989a', 5)); }
  for (const y of [h * 0.5, h]) ps.push(part(box(w, 0.06, 0.7), '#c79a5a', { p: [0, y + 0.04, 0.4] }), rod([-w / 2, y + 0.7, 0.8], [w / 2, y + 0.7, 0.8], 0.025, '#a8b0b2', 6)); ps.push(rod([w * 0.4, 0, 1.3], [w * 0.4, h * 0.55, 0.8], 0.03, '#c79a5a'), rod([w * 0.4 + 0.45, 0, 1.3], [w * 0.4 + 0.45, h * 0.55, 0.8], 0.03, '#c79a5a'), ...Array.from({ length: 6 }, (_, i) => rod([w * 0.4, 0.3 + i * h * 0.085, 1.22 - i * 0.075], [w * 0.4 + 0.45, 0.3 + i * h * 0.085, 1.22 - i * 0.075], 0.02, '#c79a5a', 5)));
  return mesh(ps);
}
/** The notice that says what needs doing next, and what it costs. */
export function notice(lines, ok) {
  const tex = canvasTexture(256, 176, (c, W, H) => { c.fillStyle = '#f7f0da'; c.fillRect(0, 0, W, H); c.fillStyle = ok ? '#2f6b42' : '#8a5a3a'; c.fillRect(0, 0, W, 12); c.fillStyle = '#33291f'; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((t, i) => { c.font = `${i === 1 ? 44 : 27}px Caprasimo, Georgia, serif`; c.fillText(t, W / 2, 48 + i * 46, W - 24); }); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.65), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); m.position.set(0, 1.15, 0.04); return group(mesh([part(box(0.07, 1.4, 0.07), WOOD, { p: [0, 0.7, 0] }), part(box(1.02, 0.72, 0.05), WOOD, { p: [0, 1.15, 0] })]), m);
}
