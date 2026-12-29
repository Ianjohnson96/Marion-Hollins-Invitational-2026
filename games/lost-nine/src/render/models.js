import * as THREE from 'three';
import { part, box, cyl, ball, cap, torus, rod, mesh, canvasTexture, propMaterial } from './shared.js';
import { makeRng } from '../sim/rng.js';
import { HAND, hands } from './handtools.js';

const PI = Math.PI;
export const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
export const eye = (x, y, z, r, look = 0.55) => [part(ball(r, 12, 10), '#ffffff', { p: [x, y, z] }), part(ball(r * 0.52, 10, 8), '#1c1a1c', { p: [x + r * 0.12, y - r * 0.1, z - r * look * 1.15] })];

export function sign(lines, { w = 1.5, h = 0.8, bg = '#24513a', fg = '#f3efd8', size = 40, post = 1.15, tilt = 0.05 } = {}) {
  const tex = canvasTexture(512, Math.round(512 * h / w), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 7; c.strokeRect(14, 14, W - 28, H - 28);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const y0 = H / 2 - (lines.length - 1) * 0.5 * size * 1.25;
    lines.forEach((t, i) => { const [s, k] = Array.isArray(t) ? t : [t, 1]; c.font = `${Math.round(size * k)}px Caprasimo, Georgia, serif`; c.fillText(s, W / 2, y0 + i * size * 1.25, W - 60); });
    c.globalAlpha = 0.14; c.fillStyle = '#2b1c10'; const r = makeRng(lines.length * 7 + 1); for (let i = 0; i < 60; i++) c.fillRect(r() * W, r() * H, r() * 60, 2 + r() * 3);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); face.position.set(0, post, 0.045);
  const g = group(mesh([part(box(w + 0.08, h + 0.08, 0.07), '#5c4330', { p: [0, post, 0] }), part(cyl(0.05, 0.06, post, 8), '#5c4330', { p: [-w * 0.36, post / 2, -0.02] }), part(cyl(0.05, 0.06, post, 8), '#5c4330', { p: [w * 0.36, post / 2, -0.02] })]), face);
  g.rotation.z = tilt; return g;
}

export function goat({ coat = '#e8e2d4', patch = '#b98d62', hat = null, scarf = null } = {}) {
  const body = mesh([
    part(cap(0.23, 0.46), coat, { p: [0, 0.62, 0.04], r: [PI / 2, 0, 0], s: [1.02, 1, 1.08] }), part(ball(0.2), patch, { p: [0.08, 0.72, 0.2], s: [1, 0.8, 1.2] }),
    part(cap(0.045, 0.1, 6), coat, { p: [0, 0.8, 0.42], r: [-0.7, 0, 0] }),
    ...(scarf ? [part(torus(0.16, 0.05), scarf, { p: [0, 0.82, -0.3], r: [PI / 2 - 0.5, 0, 0] }), part(box(0.1, 0.26, 0.04), scarf, { p: [0.12, 0.68, -0.38] })] : []),
  ]);
  const head = mesh([
    part(cap(0.1, 0.22), coat, { p: [0, 0.02, 0.06], r: [0.75, 0, 0] }), part(cap(0.105, 0.15), coat, { p: [0, 0.17, -0.12], r: [PI / 2 + 0.35, 0, 0], s: [1, 1, 0.95] }),
    part(ball(0.075), '#d8b9a4', { p: [0, 0.1, -0.27] }), part(new THREE.ConeGeometry(0.045, 0.17, 7), '#f7f2e6', { p: [0, -0.02, -0.25], r: [PI, 0, 0] }),
    part(new THREE.ConeGeometry(0.03, 0.2, 7), '#8a7a62', { p: [-0.055, 0.32, -0.02], r: [0.5, 0, 0.18] }), part(new THREE.ConeGeometry(0.03, 0.2, 7), '#8a7a62', { p: [0.055, 0.32, -0.02], r: [0.5, 0, -0.18] }),
    part(cap(0.035, 0.12, 6), patch, { p: [-0.16, 0.2, -0.04], r: [0, 0, 1.25] }), part(cap(0.035, 0.12, 6), patch, { p: [0.16, 0.2, -0.04], r: [0, 0, -1.25] }),
    ...eye(-0.085, 0.215, -0.17, 0.034), ...eye(0.085, 0.215, -0.17, 0.034),
    ...(hat ? [part(ball(0.12, 14, 8), hat, { p: [0, 0.285, -0.06], s: [1, 0.45, 1.1] }), part(box(0.17, 0.02, 0.1), hat, { p: [0, 0.27, -0.2], r: [-0.12, 0, 0] })] : []),
  ]);
  const neck = group(head); neck.position.set(0, 0.8, -0.33);
  const legs = [[-0.13, -0.24], [0.13, -0.24], [-0.13, 0.3], [0.13, 0.3]].map(([x, z]) => { const l = mesh([part(cyl(0.05, 0.036, 0.46, 7), coat, { p: [0, -0.22, 0] }), part(cyl(0.045, 0.05, 0.08, 7), '#4a3b30', { p: [0, -0.46, 0] })]); l.position.set(x, 0.5, z); return l; });
  const g = group(body, neck, ...legs); g.userData = { neck, legs, phase: Math.random() * 6 };
  return g;
}
export function animateGoat(g, speed, t, chewing = false, graze = false) {
  const { neck, legs, phase } = g.userData, w = Math.min(1, speed / 1.2);
  legs.forEach((l, i) => { l.rotation.x = Math.sin(t * (5 + speed * 2.2) + phase + (i === 0 || i === 3 ? 0 : PI)) * 0.55 * w; });
  const down = graze ? 1.15 : 0; neck.rotation.x += ((down + Math.sin(t * 1.3 + phase) * 0.06 + (chewing ? Math.sin(t * 16) * 0.07 : 0)) * -1 - neck.rotation.x) * 0.12;
  g.children[0].position.y = Math.abs(Math.sin(t * (5 + speed * 2.2) + phase)) * 0.03 * w;
}

export function trailer() {
  const body = mesh([
    part(box(1.35, 0.1, 1.75), '#7b5637', { p: [0, 0.52, 0] }), part(box(1.42, 0.42, 0.07), '#a8432f', { p: [0, 0.74, 0.87] }), part(box(1.42, 0.42, 0.07), '#a8432f', { p: [0, 0.74, -0.87] }),
    part(box(0.07, 0.42, 1.8), '#b74b34', { p: [-0.69, 0.74, 0] }), part(box(0.07, 0.42, 1.8), '#b74b34', { p: [0.69, 0.74, 0] }),
    part(box(1.46, 0.05, 0.1), '#e8dcbc', { p: [0, 0.97, 0.87] }), part(box(1.46, 0.05, 0.1), '#e8dcbc', { p: [0, 0.97, -0.87] }), part(box(0.1, 0.05, 1.8), '#e8dcbc', { p: [-0.69, 0.97, 0] }), part(box(0.1, 0.05, 1.8), '#e8dcbc', { p: [0.69, 0.97, 0] }),
    rod([-0.45, 0.5, -0.85], [-0.24, 0.62, -2.45], 0.03, '#5c4330'), rod([0.45, 0.5, -0.85], [0.24, 0.62, -2.45], 0.03, '#5c4330'), rod([-0.75, 0.36, 0.1], [0.75, 0.36, 0.1], 0.03, '#3a3a3c'),
  ]);
  const wheels = [-0.8, 0.8].map((x) => { const w = mesh([part(torus(0.31, 0.06), '#2d2b2c', { r: [0, PI / 2, 0] }), part(cyl(0.07, 0.07, 0.14, 10), '#d8b24a', { r: [0, 0, PI / 2] }), ...[0, 1, 2, 3].map((i) => part(box(0.04, 0.58, 0.05), '#c99a3a', { r: [i * PI / 4, 0, 0] }))]); w.position.set(x, 0.36, 0.1); return w; });
  const r = makeRng(4), heap = mesh([part(ball(0.62, 14, 8), '#4b3a22', { s: [0.98, 0.52, 1.24] }), ...Array.from({ length: 34 }, () => { const a = r() * 6.28, d = r() * 0.5; return part(box(0.13, 0.025, 0.05, 0.01), ['#6f9a3a', '#8fae44', '#b9853a', '#5d4a28'][Math.floor(r() * 4)], { p: [Math.cos(a) * d, 0.3 * (1 - d * d * 1.7), Math.sin(a) * d * 1.3], r: [r() * 3, r() * 3, r() * 3] }); })]);
  heap.position.y = 0.6;
  const net = mesh([rod([-0.85, 0.9, 0.95], [-0.85, 2.3, 0.95], 0.03, '#f5f5f0'), rod([0.85, 0.9, 0.95], [0.85, 2.3, 0.95], 0.03, '#f5f5f0'), rod([-0.85, 2.3, 0.95], [0.85, 2.3, 0.95], 0.03, '#f5f5f0'), ...Array.from({ length: 7 }, (_, i) => rod([-0.72 + i * 0.24, 2.3, 0.95], [-0.66 + i * 0.22, 0.95, 1.1], 0.007, '#f5f5f0', 4)), ...Array.from({ length: 5 }, (_, i) => rod([-0.84, 1.15 + i * 0.24, 1.05], [0.84, 1.15 + i * 0.24, 1.05], 0.007, '#f5f5f0', 4))]); net.visible = false;
  const g = group(body, ...wheels, heap, net); g.userData = { wheels, heap, net, fill: 0.2 };
  return g;
}

export function drone() {
  const body = mesh([part(ball(0.2, 14, 10), '#f0ede2', { s: [1.1, 0.62, 1.1] }), part(ball(0.07), '#2a2e33', { p: [0, -0.02, -0.19] }), part(ball(0.03), '#79d6f0', { p: [0, -0.01, -0.25] }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [rod([a * 0.1, 0.02, b * 0.1], [a * 0.3, 0.05, b * 0.3], 0.018, '#c8402f'), part(cyl(0.03, 0.03, 0.06, 8), '#2f3336', { p: [a * 0.3, 0.07, b * 0.3] })]), part(torus(0.13, 0.012), '#8a7a62', { p: [0, -0.22, 0], r: [PI / 2, 0, 0] })]);
  const props = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const m = mesh([part(box(0.34, 0.008, 0.035, 0.003), '#4a4f55')], { shadow: false }); m.position.set(a * 0.3, 0.11, b * 0.3); return m; });
  const sack = mesh([part(ball(0.17, 10, 8), '#b98d4a', { p: [0, -0.33, 0], s: [1, 1.1, 1] })]);
  const g = group(body, sack, ...props); g.userData = { props, sack }; return g;
}

export const molehill = () => { const r = makeRng(9); return mesh([part(ball(0.46, 14, 8), '#5b4026', { s: [1, 0.62, 1] }), ...Array.from({ length: 22 }, () => { const a = r() * 6.28, d = 0.2 + r() * 0.38; return part(new THREE.DodecahedronGeometry(0.05 + r() * 0.07, 0), ['#6d4c2e', '#4b341f', '#7d5a38'][Math.floor(r() * 3)], { p: [Math.cos(a) * d, 0.26 * (1 - d * d * 2.4) + 0.02, Math.sin(a) * d] }); })]); };

export function object(type) {
  const r = makeRng(type.length * 13);
  switch (type) {
    case 'log': return mesh([part(cyl(0.3, 0.38, 3.4, 12), '#6b4d36', { p: [0, 0.32, 0], r: [0, 0, PI / 2] }), part(cyl(0.27, 0.27, 0.02, 14), '#d9b482', { p: [-1.71, 0.32, 0], r: [0, 0, PI / 2] }), part(cyl(0.35, 0.35, 0.02, 14), '#d9b482', { p: [1.71, 0.32, 0], r: [0, 0, PI / 2] }), part(cyl(0.12, 0.12, 0.03, 12), '#b98a58', { p: [1.72, 0.32, 0], r: [0, 0, PI / 2] }), rod([-0.7, 0.5, 0], [-1.1, 1.25, 0.5], 0.09, '#5d4230'), rod([0.5, 0.45, 0.1], [0.75, 0.95, 0.75], 0.07, '#5d4230'), ...Array.from({ length: 9 }, () => part(ball(0.16, 8, 6), '#6f8a3c', { p: [r() * 3 - 1.5, 0.58 + r() * 0.05, r() * 0.3 - 0.15], s: [1.5, 0.35, 1] })), ...[0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.09, 10, 5, 0, 6.3, 0, 1.6), '#d8703a', { p: [0.2 + i * 0.17, 0.6 + (i % 2) * 0.05, 0.16] }))]);
    case 'fridge': return mesh([part(box(0.8, 1.6, 0.72, 0.08), '#e6ece4', { p: [0, 0.8, 0], r: [0, 0, 0.09] }), part(box(0.76, 0.03, 0.04), '#8c9690', { p: [-0.05, 1.12, -0.36], r: [0, 0, 0.09] }), part(box(0.05, 0.36, 0.06), '#7d8783', { p: [-0.36, 0.78, -0.38], r: [0, 0, 0.09] }), part(box(0.14, 0.14, 0.03), '#e0ad2f', { p: [0.1, 1.32, -0.37], r: [0, 0, 0.3] }), part(box(0.18, 0.1, 0.03), '#c8402f', { p: [0.12, 0.84, -0.365], r: [0, 0, -0.1] })]);
    case 'tyres': return mesh([0, 1, 2].map((i) => part(torus(0.36, 0.15, PI * 2, 22), ['#2d2d30', '#37373a', '#28282b'][i], { p: [i === 2 ? 0.14 : 0, 0.15 + i * 0.28, i === 1 ? 0.08 : 0], r: [PI / 2 + (i === 2 ? 0.16 : 0), 0, 0] })));
    case 'trolley': { const p = []; for (let i = 0; i <= 5; i++) { const x = -0.3 + i * 0.12; p.push(rod([x, 0.42, -0.45], [x, 0.95, -0.52], 0.01, '#aeb6ba', 5), rod([x, 0.42, 0.42], [x, 0.95, 0.45], 0.01, '#aeb6ba', 5), rod([x, 0.42, -0.45], [x, 0.42, 0.42], 0.01, '#aeb6ba', 5)); } for (let i = 0; i <= 3; i++) { const y = 0.42 + i * 0.177; p.push(rod([-0.31, y, -0.5], [-0.31, y, 0.44], 0.012, '#c3cacd', 5), rod([0.31, y, -0.5], [0.31, y, 0.44], 0.012, '#c3cacd', 5), rod([-0.31, y, -0.5], [0.31, y, -0.5], 0.012, '#c3cacd', 5), rod([-0.31, y, 0.44], [0.31, y, 0.44], 0.012, '#c3cacd', 5)); } for (const [x, z] of [[-0.27, -0.4], [0.27, -0.4], [-0.27, 0.38], [0.27, 0.38]]) p.push(rod([x, 0.42, z], [x, 0.12, z], 0.015, '#8c9498', 5), part(cyl(0.07, 0.07, 0.04, 10), '#2c2c2e', { p: [x, 0.07, z], r: [0, 0, PI / 2] })); p.push(rod([-0.33, 1.02, 0.56], [0.33, 1.02, 0.56], 0.025, '#c8402f')); const m = mesh(p); m.rotation.z = 0.2; return m; }
    case 'sofa': return mesh([part(box(1.8, 0.4, 0.8, 0.12), '#a8602f', { p: [0, 0.32, 0] }), part(box(1.8, 0.75, 0.26, 0.12), '#b56a35', { p: [0, 0.62, 0.36], r: [0.12, 0, 0] }), part(box(0.26, 0.55, 0.85, 0.12), '#a8602f', { p: [-0.88, 0.48, 0] }), part(box(0.26, 0.55, 0.85, 0.12), '#a8602f', { p: [0.88, 0.48, 0], r: [0, 0, -0.14] }), part(box(0.72, 0.18, 0.62, 0.08), '#c98042', { p: [-0.38, 0.56, -0.05] }), part(box(0.72, 0.18, 0.62, 0.08), '#c98042', { p: [0.4, 0.6, -0.12], r: [0.1, 0.25, 0.1] }), rod([0.5, 0.64, -0.1], [0.56, 0.86, -0.16], 0.014, '#c9ced0', 5), rod([0.42, 0.66, -0.05], [0.36, 0.82, 0.02], 0.014, '#c9ced0', 5), part(box(0.12, 0.4, 0.05), '#e8dcbc', { p: [-0.2, 0.8, 0.22], r: [0.1, 0, 0.7] })]);
    case 'tv': return mesh([part(box(0.95, 0.75, 0.55, 0.07), '#6f4a2d', { p: [0, 0.55, 0] }), part(box(0.6, 0.5, 0.05, 0.08), '#1f2b2e', { p: [-0.1, 0.57, -0.27] }), part(box(0.22, 0.1, 0.02, 0.02), '#5e7f86', { p: [-0.22, 0.7, -0.3], r: [0, 0, 0.4] }), part(cyl(0.05, 0.05, 0.05, 12), '#d8c08a', { p: [0.34, 0.72, -0.28], r: [PI / 2, 0, 0] }), part(cyl(0.05, 0.05, 0.05, 12), '#d8c08a', { p: [0.34, 0.56, -0.28], r: [PI / 2, 0, 0] }), rod([0, 0.92, 0], [-0.3, 1.45, 0.05], 0.012, '#c3cacd', 5), rod([0, 0.92, 0], [0.24, 1.38, 0], 0.012, '#c3cacd', 5), ...[-0.36, 0.36].map((x) => rod([x, 0.2, 0], [x * 1.15, 0, 0], 0.03, '#4a3220'))]);
    case 'bath': return mesh([part(new THREE.LatheGeometry([[0.05, 0.12], [0.36, 0.14], [0.47, 0.34], [0.5, 0.62], [0.56, 0.64], [0.56, 0.6], [0.51, 0.57]].map(([a, b]) => new THREE.Vector2(a, b)), 22), '#f1f3ee', { s: [1.7, 1, 0.95] }), part(new THREE.CircleGeometry(0.47, 20), '#5b6a3a', { p: [0, 0.5, 0], r: [-PI / 2, 0, 0], s: [1.68, 0.94, 1] }), ...[[-0.5, -0.24], [0.5, -0.24], [-0.5, 0.24], [0.5, 0.24]].map(([x, z]) => part(ball(0.08), '#c99a3a', { p: [x, 0.08, z] })), rod([0.86, 0.62, 0], [0.86, 0.86, 0], 0.025, '#c99a3a'), rod([0.86, 0.86, 0], [0.7, 0.84, 0], 0.025, '#c99a3a'), part(ball(0.09), '#ffcf24', { p: [-0.3, 0.57, 0.1] }), part(ball(0.055), '#ffcf24', { p: [-0.3, 0.68, 0.05] }), part(new THREE.ConeGeometry(0.025, 0.05, 6), '#e8772a', { p: [-0.3, 0.67, -0.02], r: [-PI / 2, 0, 0] })]);
    case 'gnome': return mesh([part(cyl(0.12, 0.17, 0.3, 14), '#3a6ea8', { p: [0, 0.2, 0] }), part(ball(0.12), '#eec39a', { p: [0, 0.42, 0] }), part(new THREE.ConeGeometry(0.135, 0.36, 14), '#c8402f', { p: [0, 0.65, 0.01], r: [0.1, 0, 0] }), part(ball(0.12), '#ffffff', { p: [0, 0.36, -0.06], s: [0.95, 0.95, 0.7] }), part(ball(0.032), '#e59a7c', { p: [0, 0.43, -0.125] }), ...eye(-0.045, 0.465, -0.095, 0.02), ...eye(0.045, 0.465, -0.095, 0.02), part(box(0.1, 0.06, 0.16), '#3a2620', { p: [-0.07, 0.04, -0.04] }), part(box(0.1, 0.06, 0.16), '#3a2620', { p: [0.07, 0.04, -0.04] }), rod([0.17, 0.3, -0.05], [0.42, 0.75, -0.3], 0.012, '#a8814e', 5)]);
    case 'barrel': return mesh([part(new THREE.LatheGeometry([[0.01, 0], [0.33, 0], [0.4, 0.28], [0.42, 0.45], [0.4, 0.62], [0.33, 0.9], [0.01, 0.9]].map(([a, b]) => new THREE.Vector2(a, b)), 18), '#9a6a3c', { r: [0, 0, 0.1] }), ...[0.16, 0.42, 0.72].map((y, i) => part(torus([0.375, 0.42, 0.385][i], 0.022, PI * 2, 24), '#5d6266', { p: [-y * 0.1, y, 0], r: [PI / 2, -0.1, 0] })), part(cyl(0.04, 0.05, 0.14, 8), '#d9b482', { p: [0, 0.4, -0.44], r: [PI / 2, 0, 0] }), ...[[0.5, 0.1], [0.62, -0.2], [0.3, -0.52], [-0.45, -0.4]].map(([x, z], i) => part(ball(0.085, 10, 8), i % 2 ? '#c8402f' : '#a9b83c', { p: [x, 0.08, z] }))]);
    case 'pumpkin': return mesh([...Array.from({ length: 8 }, (_, i) => part(ball(0.36, 12, 10), i % 2 ? '#e8802a' : '#f0953a', { p: [Math.cos(i * PI / 4) * 0.2, 0.34, Math.sin(i * PI / 4) * 0.2], s: [0.86, 0.95, 0.86] })), rod([0, 0.62, 0], [0.08, 0.86, 0.04], 0.05, '#5d7a34', 6), part(box(0.34, 0.02, 0.26, 0.01), '#5f8f3c', { p: [0.26, 0.68, 0.1], r: [0.2, 0.5, -0.4] }), rod([0.05, 0.66, 0], [-0.4, 0.5, 0.35], 0.018, '#5d7a34', 5), ...eye(-0.13, 0.46, -0.48, 0.06), ...eye(0.13, 0.46, -0.48, 0.06)]);
    case 'flamingo': return mesh([rod([-0.06, 0, 0.05], [-0.05, 0.55, 0], 0.012, '#5d6266', 5), rod([0.06, 0, -0.03], [0.05, 0.55, 0], 0.012, '#5d6266', 5), part(ball(0.2, 14, 10), '#f07aa0', { p: [0, 0.68, 0.04], s: [0.72, 0.8, 1.35], r: [0.25, 0, 0] }), part(new THREE.ConeGeometry(0.1, 0.26, 8), '#e85a88', { p: [0, 0.74, 0.34], r: [1.9, 0, 0] }), ...[-1, 1].map((s) => part(ball(0.14, 10, 8), '#e85a88', { p: [s * 0.12, 0.7, 0.08], s: [0.35, 0.65, 1.25], r: [0.3, 0, 0] })), rod([0, 0.76, -0.16], [0, 1.02, -0.3], 0.036, '#f07aa0'), rod([0, 1.02, -0.3], [0, 1.22, -0.2], 0.034, '#f07aa0'), rod([0, 1.22, -0.2], [0, 1.3, -0.27], 0.036, '#f07aa0'), part(ball(0.07, 12, 8), '#f07aa0', { p: [0, 1.3, -0.3] }), part(new THREE.ConeGeometry(0.036, 0.15, 8), '#2c2a2a', { p: [0, 1.25, -0.39], r: [-2.3, 0, 0] }), ...eye(-0.05, 1.32, -0.32, 0.018), ...eye(0.05, 1.32, -0.32, 0.018)]);
    case 'pothole': return mesh([part(new THREE.CircleGeometry(0.62, 14), '#2c2820', { p: [0, 0.03, 0], r: [-PI / 2, 0, 0] }), part(new THREE.CircleGeometry(0.42, 14), '#57788a', { p: [0.04, 0.045, 0.02], r: [-PI / 2, 0, 0] }), ...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * PI * 2 + r() * 0.3; return part(new THREE.DodecahedronGeometry(0.09 + r() * 0.08, 0), ['#8f897b', '#a59e8e', '#6f6a5e'][i % 3], { p: [Math.cos(a) * 0.63, 0.04 + r() * 0.03, Math.sin(a) * 0.63], r: [r() * 3, r() * 3, 0], s: [1.2, 0.7, 1] }); }), part(new THREE.ConeGeometry(0.13, 0.42, 14), '#e8702a', { p: [0.3, 0.24, -0.16], r: [0.5, 0, -0.35] }), part(cyl(0.085, 0.1, 0.08, 14), '#ffffff', { p: [0.31, 0.25, -0.15], r: [0.5, 0, -0.35] })]);
    default: return molehill();
  }
}

/** A board that says how far along a hole is, filling up as you work. */
export function progressBoard(title, scale = 1) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; let was = '';
  /** `earns`: what an open hole brings in a minute, in words. */
  const show = (n, earns = '') => {
    if (n + earns === was) return; was = n + earns; const won = n >= 100; c.fillStyle = won ? '#24513a' : '#f7f0da'; c.fillRect(0, 0, 256, 192); c.strokeStyle = won ? '#f0bd3a' : '#5c4330'; c.lineWidth = 6; c.strokeRect(9, 9, 238, 174); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = won ? '#f3efd8' : '#5c4330'; c.font = '27px Caprasimo, Georgia, serif'; c.fillText(earns ? 'Open for play' : title, 128, 38, 220); c.fillStyle = won ? '#f0bd3a' : '#24513a'; c.font = '66px Caprasimo, Georgia, serif'; c.fillText(earns || (won ? 'Done' : `${n}%`), 128, 94, 216); if (earns) { c.fillStyle = '#f3efd8'; c.font = '27px Caprasimo, Georgia, serif'; c.fillText('a minute', 128, 150, 220); tex.needsUpdate = true; return; } c.fillStyle = won ? '#3d7f63' : '#cdbf9c'; c.fillRect(28, 140, 200, 24); c.fillStyle = won ? '#f0bd3a' : '#7fb241'; c.fillRect(28, 140, 2 * n, 24); tex.needsUpdate = true;
  };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.72), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); face.position.set(0, 1.0, 0.045);
  const g = group(mesh([part(box(1.04, 0.8, 0.07), '#5c4330', { p: [0, 1.0, 0] }), part(cyl(0.05, 0.06, 1.0, 8), '#5c4330', { p: [0, 0.4, -0.02] })]), face); g.scale.setScalar(scale); g.rotation.z = -0.03; g.userData.show = show; show(0); return g;
}
export function flag(n) {
  const cloth = new THREE.PlaneGeometry(0.72, 0.46, 12, 4); cloth.translate(0.37, 0, 0);
  const tex = canvasTexture(128, 82, (c, W, H) => { c.fillStyle = '#d8402c'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff7e0'; c.font = '54px Caprasimo, Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), W / 2, H / 2 + 3); });
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = (s) => { s.uniforms.t = mat.userData.t; s.uniforms.limp = mat.userData.limp; s.vertexShader = 'uniform float t, limp;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float w = position.x; transformed.z += sin(w * 9. - t * 5.) * .09 * w * (1. - limp); transformed.x *= mix(1., .3, limp); transformed.y -= w * limp * .55 + sin(w * 6. - t * 4.) * .02 * w; transformed.z += sin(w * 22.) * .05 * limp;'); };
  mat.userData = { t: { value: 0 }, limp: { value: 1 } };
  const f = new THREE.Mesh(cloth, mat); f.castShadow = true; f.position.y = 1.05;
  const pole = mesh([part(cyl(0.017, 0.02, 2.4, 8), '#f4f1e4', { p: [0, 1.2, 0] }), part(ball(0.04), '#e0ad2f', { p: [0, 2.42, 0] }), part(cyl(0.075, 0.075, 0.012, 20), '#101412', { p: [0, 0.012, 0] })]);
  const g = group(pole, f); g.userData = { f, mat }; return g;
}

export const bench = () => mesh([...[0, 1, 2].map((i) => part(box(1.5, 0.045, 0.12), '#8a6242', { p: [0, 0.45, -0.15 + i * 0.15] })), ...[0, 1].map((i) => part(box(1.5, 0.12, 0.045), '#8a6242', { p: [0, 0.68 + i * 0.17, 0.23], r: [0.15, 0, 0] })), ...[-0.62, 0.62].map((x) => part(box(0.07, 0.9, 0.42), '#2f3f38', { p: [x, 0.42, 0.06], s: [1, 1, 1] }))]);
export const teeMarker = (c) => mesh([part(ball(0.11), c, { p: [0, 0.09, 0] })]);
export function post() { return mesh([part(cyl(0.06, 0.075, 1.05, 8), '#77604a', { p: [0, 0.5, 0], r: [0.06, 0, 0.05] }), part(cyl(0.075, 0.075, 0.07, 8), '#efe8d2', { p: [-0.02, 0.92, 0.05], r: [0.06, 0, 0.05] })]); }
/** What a finished hole gets: a bed of flowers in its own colours. */
const BEDS = [['#f2c230', '#f7f4ea'], ['#e8553a', '#f2c230'], ['#6a6fd8', '#f7f4ea'], ['#c94f8c', '#f3b6cf'], ['#f7f4ea', '#8d62c9'], ['#e8553a', '#f7f4ea'], ['#e59a2e', '#a83c2c'], ['#8d62c9', '#f2c230'], ['#c92c4a', '#f7f4ea']];
export function flowerbed(n) {
  const r = makeRng(n * 31 + 5), cols = BEDS[n % BEDS.length], parts = [part(ball(1, 18, 8), '#4a3522', { p: [0, -0.02, 0], s: [1.32, 0.16, 0.74] })];
  for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283; parts.push(part(ball(0.11, 6, 5), i % 2 ? '#cfc8b6' : '#b7b3a6', { p: [Math.cos(a) * 1.36, 0.03, Math.sin(a) * 0.79], s: [1.25, 0.8, 1], r: [0, -a, 0] })); }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, d = Math.sqrt((i + 0.5) / 34), x = Math.cos(a) * d * 1.12, z = Math.sin(a) * d * 0.58, h = 0.42 - d * 0.18 + r() * 0.06, c = cols[d < 0.62 ? 0 : 1];
    parts.push(part(ball(0.13, 6, 4), i % 3 ? '#4f8a3a' : '#5f9c42', { p: [x, h * 0.42, z], s: [1, 0.95, 1] }), part(new THREE.ConeGeometry(0.105, 0.075, 6), c, { p: [x, h, z], r: [Math.PI + (r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5] }), part(ball(0.036, 5, 4), '#f6d767', { p: [x, h + 0.035, z] }));
  }
  return mesh(parts);
}
/** Hedges clipped by someone with shears, time, and very few opinions from anyone else. */
export function topiary(n) {
  const G = ['#3f7a3a', '#4a8840', '#578f45'], b = (x, y, z, r, s = [1, 1, 1], i = 0) => part(ball(r, 12, 9), G[i % 3], { p: [x, y, z], s }), tub = [part(cyl(0.44, 0.34, 0.5, 14), '#b5603c', { p: [0, 0.25, 0] }), part(cyl(0.49, 0.49, 0.1, 14), '#c26e47', { p: [0, 0.5, 0] })], leg = (x, z) => part(cyl(0.075, 0.075, 0.5, 7), '#477f3c', { p: [x, 0.78, z] });
  const shapes = [
    () => [leg(-0.13, 0.3), leg(0.13, 0.3), leg(-0.13, -0.28), leg(0.13, -0.28), b(0, 1.16, 0, 0.34, [0.8, 0.82, 1.4]), b(0, 1.52, 0.46, 0.2, [0.85, 1, 1.2], 1), b(0, 1.43, 0.68, 0.12, [0.9, 0.8, 1], 2), b(0, 1.24, 0.72, 0.07, [0.7, 1.7, 0.7]), part(new THREE.ConeGeometry(0.05, 0.3, 6), '#6b9a4c', { p: [-0.09, 1.8, 0.38], r: [-0.4, 0, 0.15] }), part(new THREE.ConeGeometry(0.05, 0.3, 6), '#6b9a4c', { p: [0.09, 1.8, 0.38], r: [-0.4, 0, -0.15] }), b(0, 1.36, -0.5, 0.09, [0.8, 1.4, 0.8], 1)],
    () => [b(0, 0.92, 0, 0.42, [1, 1.15, 0.92]), b(0, 1.5, 0.04, 0.3, [1, 0.95, 1], 1), b(-0.22, 1.76, 0, 0.09, [1, 1, 0.6], 2), b(0.22, 1.76, 0, 0.09, [1, 1, 0.6], 2), b(0, 1.44, 0.3, 0.12, [1.2, 0.8, 1], 2), part(box(0.12, 0.15, 0.04), '#d8e2b8', { p: [0, 1.31, 0.4] }), b(-0.36, 1.05, 0.2, 0.12, [0.8, 1.4, 0.8], 1), b(0.36, 1.05, 0.2, 0.12, [0.8, 1.4, 0.8], 1)],
    () => [part(cyl(0.05, 0.06, 0.55, 7), '#6b5140', { p: [0, 0.72, 0] }), b(0, 1.36, 0, 0.5), ...Array.from({ length: 22 }, (_, i) => { const y = 1 - (i + 0.5) / 11, a = i * 2.4, q = Math.sqrt(1 - y * y); return part(ball(0.06, 6, 5), '#35682f', { p: [Math.cos(a) * q * 0.48, 1.36 + y * 0.48, Math.sin(a) * q * 0.48] }); })],
    () => [b(0, 0.82, 0, 0.44, [1, 0.8, 1]), b(0, 1.3, 0, 0.33, [1, 0.8, 1], 1), b(0, 1.68, 0, 0.22, [1, 0.9, 1], 2), part(ball(0.09, 8, 6), '#e8553a', { p: [0, 1.93, 0] })],
  ];
  return mesh([...tub, ...shapes[n % 4]()]);
}
export { propMaterial };

// ---- Tools. Held tools hang from the camera; the mower lives on the ground in front of you.
export const STEEL = '#aeb7ba', GRIP = '#2c2a2a', WOOD = '#b58a56', RED = '#c8402f', YEL = '#e8b22c';
export function mower(kind) {
  const spin = new THREE.Group();
  if (kind === 'push') {
    const blade = mesh([...[0, 1, 2, 3, 4].map((i) => part(box(1, 0.02, 0.09, 0.005), '#8f7a66', { p: [0, Math.sin(i * PI * 0.4) * 0.12, Math.cos(i * PI * 0.4) * 0.12], r: [i * -PI * 0.4, 0, 0.1] }))]); spin.add(blade); spin.position.set(0, 0.17, -0.05);
    return Object.assign(group(mesh([...[-0.54, 0.54].flatMap((x) => [part(torus(0.17, 0.03), '#5a3f30', { p: [x, 0.19, 0], r: [0, PI / 2, 0] }), part(cyl(0.045, 0.045, 0.09, 8), '#7a5a48', { p: [x, 0.19, 0], r: [0, 0, PI / 2] }), ...[0, 1, 2].map((i) => part(box(0.02, 0.3, 0.025), '#7a5a48', { p: [x, 0.19, 0], r: [i * PI / 3, 0, 0] }))]), rod([-0.5, 0.33, 0.06], [0.5, 0.33, 0.06], 0.025, '#7d5642'), part(cyl(0.05, 0.05, 0.9, 10), '#6b4a3a', { p: [0, 0.07, 0.2], r: [0, 0, PI / 2] }), rod([-0.42, 0.3, 0.06], [0, 0.66, 0.62], 0.02, '#7d5642'), rod([0.42, 0.3, 0.06], [0, 0.66, 0.62], 0.02, '#7d5642'), rod([0, 0.64, 0.6], [0, 1.02, 1.12], 0.026, WOOD), rod([-0.3, 1.02, 1.12], [0.3, 1.02, 1.12], 0.028, WOOD), ...[-0.24, 0.24].map((x) => part(cyl(0.036, 0.036, 0.15, 10), GRIP, { p: [x, 1.02, 1.12], r: [0, 0, PI / 2] }))]), spin), { userData: { spin, axis: 'x', deck: 1.1 } });
  }
  if (kind === 'power') return Object.assign(group(mesh([part(box(1, 0.2, 0.72, 0.09), '#3c8a4c', { p: [0, 0.23, 0] }), part(box(0.94, 0.08, 0.66, 0.03), '#2c6638', { p: [0, 0.12, 0] }), part(cyl(0.2, 0.23, 0.2, 18), '#2d2f31', { p: [0, 0.42, -0.02] }), part(cyl(0.21, 0.21, 0.05, 18), RED, { p: [0, 0.54, -0.02] }), part(box(0.18, 0.13, 0.16), YEL, { p: [0.27, 0.4, 0.08] }), part(cyl(0.035, 0.035, 0.16, 8), STEEL, { p: [-0.28, 0.41, 0.05], r: [PI / 2, 0, 0] }), ...[[-0.5, -0.27], [0.5, -0.27], [-0.5, 0.29], [0.5, 0.29]].flatMap(([x, z]) => [part(cyl(0.125, 0.125, 0.08, 16), '#262728', { p: [x, 0.125, z], r: [0, 0, PI / 2] }), part(cyl(0.05, 0.05, 0.09, 10), YEL, { p: [x, 0.125, z], r: [0, 0, PI / 2] })]), part(box(0.55, 0.36, 0.42, 0.12), '#3b3f3d', { p: [0, 0.42, 0.56], r: [-0.25, 0, 0] }), rod([-0.34, 0.3, 0.3], [-0.32, 1.02, 1.12], 0.02, STEEL), rod([0.34, 0.3, 0.3], [0.32, 1.02, 1.12], 0.02, STEEL), rod([-0.32, 1.02, 1.12], [0.32, 1.02, 1.12], 0.026, GRIP)]), spin), { userData: { spin, shake: 0.004, deck: 1.1 } });
  if (kind === 'ride') {
    // The bonnet is what you look at for half an hour, so it gets a rounded nose, a cream stripe, louvres and a cap that rattles.
    const slats = Array.from({ length: 5 }, (_, i) => [-1, 1].map((s) => part(box(0.13, 0.012, 0.024, 0.005), '#2a1512', { p: [s * 0.22, 0.829, -0.5 - i * 0.052], r: [-0.35, 0, 0] }))).flat();
    return Object.assign(group(mesh([part(box(0.76, 0.34, 0.9, 0.13), '#c8402f', { p: [0, 0.6, -0.72] }), part(box(0.7, 0.13, 0.86, 0.06), '#d24a37', { p: [0, 0.76, -0.71] }), part(box(0.13, 0.014, 0.78, 0.006), '#f2ead2', { p: [0, 0.824, -0.71] }), part(box(0.72, 0.035, 0.06, 0.015), '#8f2c20', { p: [0, 0.8, -0.27] }), ...slats,
      part(box(0.5, 0.2, 0.05), '#26282a', { p: [0, 0.6, -1.17] }), ...[-2, -1, 0, 1, 2].map((i) => part(box(0.46, 0.012, 0.02, 0.004), '#b9c1c4', { p: [0, 0.6 + i * 0.036, -1.2] })), ...[-0.29, 0.29].flatMap((x) => [part(cyl(0.082, 0.082, 0.07, 16), '#b9c1c4', { p: [x, 0.69, -1.16], r: [PI / 2, 0, 0] }), part(ball(0.07), '#fff2c0', { p: [x, 0.69, -1.19] })]),
      part(cyl(0.042, 0.042, 0.03, 14), '#2c2e30', { p: [0, 0.845, -0.94] }), part(ball(0.02, 10, 8), '#e8b22c', { p: [0, 0.872, -0.94] }), part(cyl(0.028, 0.034, 0.36, 12), '#7d868a', { p: [0.3, 0.98, -0.88] }), part(cyl(0.045, 0.045, 0.16, 12), '#565d60', { p: [0.3, 0.99, -0.88] }), part(cyl(0.032, 0.028, 0.05, 12), '#3a3f41', { p: [0.31, 1.18, -0.88], r: [0, 0, -0.35] }),
      part(box(0.52, 0.16, 0.07, 0.03), '#2c2e30', { p: [0, 0.86, -0.22], r: [-0.5, 0, 0] }), ...[-0.13, 0.13].flatMap((x, i) => [part(cyl(0.05, 0.05, 0.012, 16), '#f7f4ea', { p: [x, 0.89, -0.185], r: [PI / 2 - 0.5, 0, 0] }), part(box(0.006, 0.036, 0.006, 0.002), '#c8402f', { p: [x + (i ? 0.008 : -0.012), 0.902, -0.174], r: [-0.5, 0, i ? -0.5 : 0.9] })]),
      part(box(0.62, 0.1, 1, 0.03), '#3a3d3f', { p: [0, 0.36, 0] }), part(box(1.5, 0.16, 0.8, 0.08), YEL, { p: [0, 0.22, -0.28] }), ...[-0.44, 0.44].flatMap((x) => [part(cyl(0.2, 0.2, 0.15, 16), '#232425', { p: [x, 0.2, -0.92], r: [0, 0, PI / 2] }), part(cyl(0.09, 0.09, 0.16, 10), '#f2ead2', { p: [x, 0.2, -0.92], r: [0, 0, PI / 2] })]),
      rod([0, 0.6, -0.3], [0, 0.98, -0.12], 0.03, '#26282a'), part(torus(0.2, 0.022, PI * 2, 26), '#1f2022', { p: [0, 1.0, -0.1], r: [PI / 2 - 0.45, 0, 0] }), part(box(0.34, 0.02, 0.03), '#1f2022', { p: [0, 1.0, -0.1], r: [-0.45, 0, 0] }), part(cyl(0.036, 0.036, 0.03, 14), '#c8402f', { p: [0, 1.012, -0.094], r: [-0.45, 0, 0] })]), spin), { userData: { spin, shake: 0.006, deck: 0 } });
  }
  return null;
}
export const teacup = () => mesh([part(cyl(0.05, 0.038, 0.08, 16), '#f7f4ea', { p: [0, 0.04, 0] }), part(cyl(0.044, 0.044, 0.004, 16), '#8a5a2c', { p: [0, 0.079, 0] }), part(torus(0.024, 0.007), '#f7f4ea', { p: [0.058, 0.042, 0] }), part(cyl(0.052, 0.052, 0.01, 16), '#c8402f', { p: [0, 0.055, 0] }), part(cyl(0.075, 0.06, 0.012, 16), '#f7f4ea', { p: [0, 0, 0] })]);

export const HELD = {
  ...HAND,
  wrench: () => mesh([part(box(0.05, 0.03, 0.42, 0.01), '#c8402f', { p: [0, 0, 0] }), part(box(0.13, 0.05, 0.12, 0.015), '#aeb6ba', { p: [0, 0, -0.26] }), part(box(0.04, 0.055, 0.1), '#2b2e30', { p: [0.015, 0, -0.32] }), part(cyl(0.03, 0.03, 0.09, 10), '#e0ad2f', { p: [0, 0, -0.15], r: [0, 0, PI / 2] }), ...hands([0, 0, 0.14])]),
  cutter: () => mesh([part(cyl(0.022, 0.022, 0.9, 10), '#8c9498', { p: [0, 0.1, 0] }), rod([-0.26, 0.55, 0], [0.26, 0.55, 0], 0.024, WOOD), part(cyl(0.085, 0.085, 0.34, 18), '#c3cbce', { p: [0, -0.45, 0] }), part(cyl(0.09, 0.09, 0.05, 18), '#c8402f', { p: [0, -0.3, 0] }), part(cyl(0.08, 0.075, 0.08, 16), '#6f9a3a', { p: [0, -0.64, 0] }), ...hands([-0.18, 0.55, 0, [1, 0, 0]], [0.18, 0.55, 0, [1, 0, 0]])]),
  rake: () => mesh([rod([0, 0, 0.55], [0, 0, -1.5], 0.018, WOOD), part(box(0.72, 0.03, 0.04), '#4c6f58', { p: [0, 0, -1.5] }), ...Array.from({ length: 11 }, (_, i) => rod([(i - 5) * 0.024, 0, -1.36], [(i - 5) * 0.076, -0.1, -1.68], 0.007, '#5f8a6c', 5)), ...hands([0, 0, 0.2], [0, 0, -0.35, [0, 0, 1], [-0.45, -0.75, 0.5]])]),
  blower: () => mesh([part(ball(0.17, 16, 12), '#e0772c', { p: [0, 0, 0.1], s: [0.95, 1, 1.1] }), part(cyl(0.15, 0.15, 0.06, 18), '#2c2e30', { p: [0.13, 0, 0.1], r: [0, 0, PI / 2] }), part(cyl(0.055, 0.08, 0.8, 14), '#33373a', { p: [0, 0, -0.42], r: [PI / 2, 0, 0] }), part(cyl(0.075, 0.058, 0.14, 14), '#1f2123', { p: [0, 0, -0.86], r: [PI / 2, 0, 0] }), part(torus(0.1, 0.022, PI), '#2c2e30', { p: [0, 0.14, 0.08], r: [0, PI / 2, 0] }), ...hands([0, 0.245, 0.08, [0, 0, 1], [1, -0.12, 0.3]])]),
  vac: () => mesh([part(ball(0.17, 16, 12), '#3f8fc4', { p: [0, 0, 0.12], s: [0.95, 1, 1.1] }), part(cyl(0.17, 0.08, 0.7, 16), '#33373a', { p: [0, -0.02, -0.4], r: [-PI / 2, 0, 0] }), part(torus(0.17, 0.02), '#e8b22c', { p: [0, -0.02, -0.75] }), part(torus(0.1, 0.022, PI), '#2c2e30', { p: [0, 0.14, 0.08], r: [0, PI / 2, 0] }), part(ball(0.2), '#c9a86a', { p: [0.02, -0.12, 0.42], s: [0.8, 0.8, 1.4] }), ...hands([0, 0.245, 0.08, [0, 0, 1], [1, -0.12, 0.3]])]),
  jet: () => mesh([part(cyl(0.24, 0.3, 0.95, 24), '#c3cacd', { p: [0, 0, -0.1], r: [-PI / 2, 0, 0] }), part(torus(0.3, 0.035, PI * 2, 26), '#8c9498', { p: [0, 0, 0.36] }), part(cyl(0.16, 0.24, 0.32, 24), '#55595c', { p: [0, 0, -0.7], r: [-PI / 2, 0, 0] }), part(new THREE.ConeGeometry(0.1, 0.3, 16), '#26282a', { p: [0, 0, -0.85], r: [-PI / 2, 0, 0] }), part(box(0.06, 0.02, 0.5), RED, { p: [0, 0.285, -0.1] }), part(box(0.34, 0.08, 0.04), YEL, { p: [0, -0.02, 0.05], s: [1.9, 1, 1] }), ...hands([-0.31, 0.01, 0.05, [1, 0, 0]], [0.31, 0.01, 0.05, [1, 0, 0]])]),
  loppers: () => { const a = mesh([rod([0.02, 0, 0], [0.16, 0, 0.6], 0.02, RED), part(box(0.05, 0.015, 0.3, 0.006), STEEL, { p: [-0.03, 0, -0.16], r: [0, 0.18, 0] }), ...hands([0.15, 0, 0.56, [0.14, 0, 0.6], [0.5, -0.5, 0.6]])]), b = mesh([rod([-0.02, 0, 0], [-0.16, 0, 0.6], 0.02, RED), part(torus(0.12, 0.022, PI * 0.7), STEEL, { p: [0.0, 0, -0.13], r: [PI / 2, 0, -1.2] }), ...hands([-0.15, 0, 0.56, [-0.14, 0, 0.6], [-0.5, -0.5, 0.6]])]); return Object.assign(group(a, b), { userData: { a, b } }); },
  chainsaw: () => { const bar = mesh([part(box(0.03, 0.1, 0.72, 0.012), STEEL, { p: [0, -0.01, -0.52] }), ...Array.from({ length: 15 }, (_, i) => part(box(0.045, 0.025, 0.03, 0.004), '#4d5254', { p: [0, 0.05, -0.2 - i * 0.047] })), ...Array.from({ length: 15 }, (_, i) => part(box(0.045, 0.025, 0.03, 0.004), '#4d5254', { p: [0, -0.07, -0.2 - i * 0.047] }))]); return Object.assign(group(mesh([part(box(0.2, 0.22, 0.42, 0.06), '#e0772c', { p: [0, 0, 0.05] }), part(cyl(0.08, 0.08, 0.05, 16), '#f2ead2', { p: [0.1, 0, 0.05], r: [0, 0, PI / 2] }), rod([-0.12, 0.05, -0.08], [-0.05, 0.24, -0.06], 0.018, GRIP), rod([-0.05, 0.24, -0.06], [0.12, 0.2, -0.06], 0.018, GRIP), part(torus(0.1, 0.02, PI), GRIP, { p: [0, 0.03, 0.27], r: [0, PI / 2, -PI / 2] }), ...hands([-0.05, 0.235, -0.06, [1, -0.1, 0.35], [-0.5, -1, 0.5]], [0, 0.05, 0.37, [0, 1, 0.2], [0.3, -0.2, 1]])]), bar), { userData: { bar } }); },
  sandrake: () => mesh([rod([0, 0, 0.55], [0, 0, -1.45], 0.02, WOOD), part(box(0.9, 0.05, 0.05), '#8a6242', { p: [0, 0, -1.45] }), ...Array.from({ length: 12 }, (_, i) => part(box(0.02, 0.11, 0.02, 0.005), '#6d4c34', { p: [(i - 5.5) * 0.076, -0.07, -1.45] })), ...hands([0, 0, 0.2], [0, 0, -0.35, [0, 0, 1], [-0.45, -0.75, 0.5]])]),
  net: () => mesh([rod([0, 0, 0.6], [0, 0, -1.2], 0.02, '#3f8fc4'), part(torus(0.36, 0.02, PI * 2, 24), STEEL, { p: [0, 0, -1.56], r: [PI / 2, 0, 0] }), ...Array.from({ length: 9 }, (_, i) => rod([(i - 4) * 0.08, 0, -1.56 - Math.sqrt(Math.max(0, 0.13 - ((i - 4) * 0.08) ** 2))], [(i - 4) * 0.05, -0.2, -1.56], 0.005, '#e9f2e2', 4)), ...Array.from({ length: 9 }, (_, i) => rod([(i - 4) * 0.08, 0, -1.56 + Math.sqrt(Math.max(0, 0.13 - ((i - 4) * 0.08) ** 2))], [(i - 4) * 0.05, -0.2, -1.56], 0.005, '#e9f2e2', 4)), ...hands([0, 0, 0.2], [0, 0, -0.4, [0, 0, 1], [-0.45, -0.75, 0.5]])]),
  washer: () => mesh([part(box(0.09, 0.2, 0.13, 0.04), GRIP, { p: [0, -0.1, 0.2], r: [0.3, 0, 0] }), part(box(0.1, 0.11, 0.36, 0.04), YEL, { p: [0, 0.02, 0.1] }), rod([0, 0.02, -0.05], [0, 0.02, -0.95], 0.018, STEEL), part(box(0.05, 0.05, 0.3), GRIP, { p: [0, 0.02, -0.28] }), part(cyl(0.03, 0.02, 0.09, 10), RED, { p: [0, 0.02, -0.98], r: [PI / 2, 0, 0] }), ...hands([0, -0.1, 0.2, [0, 1, 0.3], [0.2, -0.3, 1]], [0, 0, -0.3, [0, 0, 1], [-0.45, -0.75, 0.5]])]),
  hammer: () => mesh([rod([0, -0.45, 0], [0, 0.55, 0], 0.024, WOOD), part(box(0.13, 0.12, 0.28, 0.025), '#6d767a', { p: [0, 0.6, 0] }), part(box(0.115, 0.105, 0.03, 0.01), '#c3cbce', { p: [0, 0.6, -0.15] }), part(box(0.115, 0.105, 0.03, 0.01), '#c3cbce', { p: [0, 0.6, 0.15] }), part(box(0.135, 0.125, 0.05, 0.01), '#c8402f', { p: [0, 0.6, 0] }), ...hands([0, -0.32, 0, [0, 1, 0], [0.4, -0.2, 1]], [0, -0.12, 0, [0, 1, 0], [-0.4, -0.3, 1]])]),
  dynamite: () => mesh([...[[0, 0], [0.06, 0.02], [-0.06, 0.02], [0.03, -0.05], [-0.03, -0.05]].map(([x, z]) => part(cyl(0.032, 0.032, 0.28, 10), RED, { p: [x, 0, z] })), part(torus(0.1, 0.012), '#2c2a2a', { r: [PI / 2, 0, 0] }), rod([0, 0.14, 0], [0.04, 0.24, 0.02], 0.007, '#e8dcbc', 5), ...hands([0, -0.08, 0.02, [0, 1, 0], [0.3, -0.4, 1]])]),
};
