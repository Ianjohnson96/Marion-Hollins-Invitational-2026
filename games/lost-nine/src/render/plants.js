import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, glc, part, patch, cyl } from './shared.js';
import { makeRng, noise2 } from '../sim/rng.js';
import { K, S, WATER_Y } from '../sim/hole.js';

/** Grass and flowers grow on square tiles that all share one sowing; the shader reads what each spot should be. */
const TILE = 12;
const FLAT = 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

/** One clump: a few tapering, curving blades. position = (side, 0..1 height, lean), blade id in `aB`. */
function clump(blades, seg, fat = 1) {
  const pos = [], b = [], idx = []; const rng = makeRng(5);
  for (let k = 0; k < blades; k++) {
    const yaw = rng() * 6.28, ox = (rng() - 0.5) * 0.2, oz = (rng() - 0.5) * 0.2, len = 0.62 + rng() * 0.38, start = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      if (i < seg) { pos.push(-fat, t, 0, fat, t, 0); b.push(yaw, ox, oz, len, yaw, ox, oz, len); } else { pos.push(0, t, 0); b.push(yaw, ox, oz, len); }
    }
    for (let i = 0; i < seg - 1; i++) { const a = start + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const a = start + (seg - 1) * 2; idx.push(a, a + 1, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(idx);
  // Unused, but without normals the renderer switches to flat shading.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  return g;
}


const GRASS_VERTEX = /* glsl */`
  vec3 base = vec3(aP.x + modelMatrix[3].x, 0., aP.y + modelMatrix[3].z); vec2 lie = landAt(base.xz); base.y = lie.x - .02; float seed = fract(aP.w + hash12(modelMatrix[3].xz + 7.)), yaw = aP.z + seed * 9.;
  Cell c = cellAt(base.xz);
  float far = distance(cameraPosition, base), belt = 0.;
  float h = 0., cut = 0.;
  if (c.surf < .5 && lie.y > 0.) { if (seed > .3) { belt = 1.; h = (.1 + .3 * smoothstep(.35, .8, vnoise(base.xz * .32 + 5.))) * (.7 + .6 * seed) * smoothstep(0., .8, lie.y); } }
  else if (c.surf < .5) { float k = -lie.y; if (uShore > .5) { float tuft = smoothstep(.42, .62, vnoise(base.xz * .22 + 3.) * .65 + vnoise(base.xz * .9) * .35 + (6. - k) * .035); if (k > 0. && k < 15. && seed < tuft * 1.1 - k * .035) { belt = 2.; h = (.45 + vnoise(base.xz * .7) * .7) * (.7 + .6 * seed); } }
    else if (k > .0 && k < 4.6 && seed > k * .19) { belt = 1.; h = (.35 + vnoise(base.xz * .5) * .75) * (.7 + .6 * seed); } }
  else if (c.kind > 7.5) cut = c.h < .01 ? 1. : 0.;
  else if (c.kind > 6.5) { if (seed > .22) h = c.h * (.6 + .6 * seed); }
  else if (c.kind > .5 && c.kind < 2.5) { h = c.h * (.72 + .5 * seed); if (c.h < .02) cut = 1.; }
  else if (c.kind > 2.5 && c.kind < 3.5) cut = c.h < .02 ? 1. : 0.;
  h *= mix(1., smoothstep(.12, .95, distance(cameraPosition.xz, base.xz)), step(.3, h));
  bool fine = c.surf > 1.5 && c.surf < 3.5;
  if (cut > .5) h = (fine ? .022 : c.surf > 3.5 ? .16 : .055) * (.7 + .6 * seed) * smoothstep(17., 9., far);
  float t = position.y, len = h * aB.w;
  float a = aB.x + yaw; vec2 sd = vec2(cos(a), sin(a)), fw = vec2(-sd.y, sd.x);
  float wide = (cut > .5 ? .011 : .009 + .007 * min(h, 1.2)) * (1. + far * .06) * (1. - t * .55);
  vec2 off = vec2(cos(yaw) * aB.y - sin(yaw) * aB.z, sin(yaw) * aB.y + cos(yaw) * aB.z) * (1. + h * .5);
  float bend = t * t * len * (.32 + .3 * seed) * (1. + uShore * .5);
  float gust = sin(uTime * 1.5 + base.x * .33 + base.z * .21) * .5 + sin(uTime * 2.7 + base.x * .9 - base.z * .6 + seed * 6.) * .28;
  vec2 lean = fw * bend + vec2(.8, .45) * (gust + uShore * .9) * t * t * len * .2;
  // It parts round you, and a big machine flattens a bow wave ahead of it.
  vec2 pd = base.xz + off - uPlayer.xz; float pl = length(pd), room = 1.15 + uGirth * .75; lean += pd / max(pl, .05) * smoothstep(room, room * .1, pl) * t * len * .8;
  vec3 transformed = vec3(base.x + off.x + sd.x * position.x * wide + lean.x, base.y + t * len - dot(lean, lean) * .35 / max(len, .2), base.z + off.y + sd.y * position.x * wide + lean.y);
  if (h < .012) transformed = vec3(base.x, base.y - 5., base.z);
  float tall = smoothstep(.5, 1.5, h);
  vec3 root = mix(${glc('#3f5a22')}, ${glc('#4d5a28')}, tall), tip = mix(mix(${glc('#78a83a')}, ${glc('#9dbb4a')}, seed), mix(${glc('#a5aa4c')}, ${glc('#d2bd72')}, seed), tall * .62);
  // The mill's wheat stands gold.
  float gold = uShore > .5 ? 13. : 8.; if (belt < .5 && abs(c.own - gold) < .5) tip = mix(tip, ${glc('#e2b64a')}, tall * .75);
  if (cut > .5) { float along = dot(vec2(-sin(c.dir), -cos(c.dir)), normalize(base.xz - cameraPosition.xz)); tip = (c.surf > 1.5 && c.surf < 2.5 ? ${glc('#a9ca8c')} : fine ? ${glc('#8cb06e')} : c.surf > 3.5 ? ${glc('#587f42')} : ${glc('#7ba05a')}) * (.86 + .3 * seed) * (1. + (smoothstep(-.45, .45, along) * .44 - .22)) * mix(vec3(1.), vec3(.97, 1.07, .92), uBloom[int(c.own)]); root = tip * .55; }
  if (belt > 1.5) { root = ${glc('#7d7a42')}; tip = mix(${glc('#a9b06a')}, ${glc('#ddcf92')}, seed); }
  else if (belt > .5) { root *= .8; tip = mix(tip, uShore > .5 ? ${glc('#a59f55')} : ${glc('#4d6e34')}, .62); }
  vTint = mix(root * .8, tip, smoothstep(0., .85, t)) * mix(vec3(1.), vec3(.5, .57, .58), shadeAt(base.xz) * .75) * cloudAt(base.xz) + waveAt(base.xz) * vec3(.6, .5, .2) * t; vT = t; vWorldP = transformed; transformed -= vec3(modelMatrix[3].x, 0., modelMatrix[3].z);
`;
const FLOWERS = ['daisy', 'poppy', 'iris', 'buddleia', 'heather', 'foxglove', 'bluebell', 'sunflower', 'rose', 'blossom', 'marigold', 'hibiscus', 'dandelion', 'poker', 'fern', 'cosmos', 'lavender', 'sweetpea', 'thrift', 'marram', 'clover', 'geranium', 'samphire', 'seakale', 'cornflower'];
/** How tall each one stands, in metres. */
const TALL = [0.42, 0.55, 0.75, 1.25, 0.38, 1.15, 0.45, 1.7, 0.95, 0.9, 0.42, 0.85, 0.4, 1.1, 0.8, 0.95, 0.6, 1.2, 0.4, 0.95, 0.38, 0.55, 0.42, 0.7, 0.75];

const flowerTexture = () => canvasTexture(64 * FLOWERS.length, 128, (c) => {
  const at = (i, f) => { c.save(); c.translate(i * 64 + 32, 0); f(); c.restore(); }, r = makeRng(4);
  const stem = (col = '#5c8a34', top = 24, w = 3) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(-4, 80, 0, top); c.stroke(); };
  const leaf = (y, s, col = '#5c8a34') => { c.fillStyle = col; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * 14, y - 18, s * 24, y - 12); c.quadraticCurveTo(s * 14, y, 0, y); c.fill(); };
  const petals = (x, y, n, R, col, mid, thin = 0.32) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(i / n * 6.283); c.beginPath(); c.ellipse(0, -R * 0.62, R * thin, R * 0.6, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = mid; c.beginPath(); c.arc(x, y, R * 0.34, 0, 7); c.fill(); };
  const dot = (x, y, R, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); };
  at(0, () => { stem(); leaf(100, 1); petals(0, 26, 13, 24, '#ffffff', '#f4bf2a'); });
  at(1, () => { stem('#6b8a3c'); leaf(104, -1); petals(0, 28, 5, 27, '#e5452f', '#30201c', 0.55); });
  at(2, () => { stem(undefined, 30, 4); leaf(120, 1.1); leaf(112, -1.1); petals(0, 26, 3, 25, '#6a5acd', '#f4d23a', 0.42); c.save(); c.translate(0, 28); c.rotate(Math.PI); petals(0, 0, 3, 22, '#8f7fe8', '#f4d23a', 0.36); c.restore(); });
  at(3, () => { stem('#7a6a4a', 50, 4); leaf(92, 1.1, '#7d9668'); leaf(80, -1.1, '#7d9668'); for (let i = 0; i < 90; i++) { const y = r() * 62; dot((r() - 0.5) * (6 + y * 0.42) + Math.sin(y * 0.05) * 5, 4 + y, 3.2, ['#a45fc8', '#8a47b4', '#c78be0'][i % 3]); } });
  at(4, () => { for (let k = -2; k <= 2; k++) { c.strokeStyle = '#7a5a48'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(k * 3, 128); c.quadraticCurveTo(k * 8, 80, k * 12, 30); c.stroke(); for (let i = 0; i < 17; i++) dot(k * (5 + (17 - i) * 0.42) + (r() - 0.5) * 6, 22 + i * 4.4, 3.4, ['#c060a8', '#a84a94', '#d98cc6'][i % 3]); } });
  at(5, () => { stem(undefined, 6, 4); leaf(122, 1.2); leaf(116, -1.2); for (let i = 0; i < 9; i++) { const y = 10 + i * 9, s = i % 2 ? 1 : -1, w = 5 + i * 0.9; c.fillStyle = i % 3 ? '#d86aa0' : '#e78ab8'; c.beginPath(); c.ellipse(s * (w + 1), y + 4, w, w * 0.72, s * 0.7, 0, 7); c.fill(); dot(s * (w + 5), y + 7, 2.4, '#fbe3ee'); } });
  at(6, () => { c.strokeStyle = '#5c8a34'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(-8, 30, 16, 22); c.stroke(); leaf(124, 1); leaf(120, -1); for (let i = 0; i < 7; i++) { const x = -6 + i * 3.8, y = 62 - i * 6.5; c.fillStyle = i % 2 ? '#5468d8' : '#6f83f0'; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 5, y); c.lineTo(x + 9, y + 17); c.lineTo(x + 1, y + 13); c.lineTo(x - 7, y + 17); c.fill(); } });
  at(7, () => { stem('#5f8a38', 34, 6); leaf(98, 1.25); leaf(80, -1.25); petals(0, 32, 16, 31, '#ffc61f', '#5a3416', 0.24); dot(0, 32, 13, '#4a2a12'); });
  at(8, () => { stem('#4c6b34', 40, 4); leaf(112, 1.2, '#3f6b34'); leaf(94, -1.2, '#3f6b34'); leaf(76, 1, '#3f6b34'); for (const [x, y, q] of [[0, 26, 21], [-17, 52, 13], [18, 58, 12]]) { dot(x, y, q, '#c8324a'); dot(x - q * 0.15, y - q * 0.1, q * 0.72, '#dc4a62'); dot(x + q * 0.1, y, q * 0.46, '#b02440'); dot(x, y - q * 0.05, q * 0.22, '#ec7a8c'); } });
  at(9, () => { stem('#7a5a44', 30, 4); c.strokeStyle = '#7a5a44'; c.lineWidth = 3; for (const [y, x] of [[92, 20], [74, -20], [52, 16]]) { c.beginPath(); c.moveTo(0, y + 14); c.lineTo(x, y); c.stroke(); } for (const [x, y] of [[0, 24], [-13, 36], [14, 40], [20, 64], [19, 54], [-20, 70], [-14, 82], [22, 90], [6, 54], [-8, 56]]) petals(x, y, 5, 10, y % 4 ? '#ffd9e6' : '#ffffff', '#e8709a', 0.5); });
  at(10, () => { stem(); leaf(108, 1.1); leaf(94, -1.1); petals(0, 28, 15, 25, '#f08a1c', '#c85a10', 0.3); petals(0, 28, 11, 16, '#ffb42e', '#8a3a10', 0.36); });
  at(11, () => { stem('#4c7a34', 36, 4); for (const [y, s] of [[116, 1.2], [104, -1.2], [84, 1.2], [70, -1.1]]) leaf(y, s, '#3f7a3a'); petals(0, 30, 5, 29, '#f0486a', '#a01c48', 0.62); c.strokeStyle = '#ffe27a'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, 30); c.lineTo(9, 9); c.stroke(); dot(10, 8, 3.5, '#ffd23c'); });
  at(12, () => { stem('#8aa05a', 34, 2.5); c.strokeStyle = '#5c8a34'; c.lineWidth = 5; for (const x of [-22, -12, 12, 22]) { c.beginPath(); c.moveTo(0, 126); c.quadraticCurveTo(x * 0.6, 104, x, 108); c.stroke(); } c.strokeStyle = 'rgba(250,250,240,.95)'; c.lineWidth = 2; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; c.beginPath(); c.moveTo(0, 26); c.lineTo(Math.cos(a) * 20, 26 + Math.sin(a) * 20); c.stroke(); dot(Math.cos(a) * 20, 26 + Math.sin(a) * 20, 2.6, '#ffffff'); } dot(0, 26, 5, '#a89a70'); });
  at(13, () => { stem('#5c7a34', 60, 5); c.strokeStyle = '#6b8a3c'; c.lineWidth = 3; for (const x of [-24, -14, 14, 24]) { c.beginPath(); c.moveTo(0, 126); c.quadraticCurveTo(x * 0.7, 84, x, 78); c.stroke(); } for (let i = 0; i < 80; i++) { const y = r() * 58; dot((r() - 0.5) * (8 + Math.sin(y / 58 * 3.1) * 15), 5 + y, 3.2, y > 38 ? '#ffd23c' : y > 22 ? '#ff9a2a' : '#e8402a'); } });
  at(14, () => { for (const [x, top] of [[-24, 44], [-12, 16], [3, 6], [15, 22], [25, 50]]) { c.strokeStyle = '#4f7a34'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(x * 0.3, 70, x, top); c.stroke(); for (let i = 1; i < 15; i++) { const t = i / 15, q = 1 - t, X = 2 * q * t * x * 0.3 + t * t * x, Y = q * q * 128 + 2 * q * t * 70 + t * t * top, l = 11 * q + 2; c.fillStyle = i % 2 ? '#5f9a3c' : '#77ae48'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(X + s * l * 0.5, Y - 2, l * 0.62, 2.3, -s * 0.5, 0, 7); c.fill(); } } } });
  at(15, () => { for (const [x, y, q, col] of [[0, 24, 22, '#f08ac0'], [-19, 52, 13, '#ffffff'], [19, 60, 13, '#d84a94']]) { c.strokeStyle = '#6b9a44'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(x * 0.2, 90, x, y); c.stroke(); petals(x, y, 8, q, col, '#f4c83a', 0.42); } });
  at(16, () => { for (let k = -3; k <= 3; k++) { c.strokeStyle = '#8aa078'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(k * 2, 128); c.quadraticCurveTo(k * 4, 80, k * 8.5, 44); c.stroke(); for (let i = 0; i < 15; i++) dot(k * (8.5 - i * 0.02) + (r() - 0.5) * 6, 10 + Math.abs(k) * 4 + i * 2.8, 3, ['#8d74d8', '#a890f0', '#7358c0'][i % 3]); } });
  at(17, () => { stem('#6b9a54', 14, 3); c.strokeStyle = '#8ab070'; c.lineWidth = 2; for (const [x, y] of [[16, 70], [-15, 88]]) { c.beginPath(); c.moveTo(0, y + 12); c.bezierCurveTo(x, y + 8, x * 1.5, y - 8, x * 0.8, y - 10); c.stroke(); } leaf(110, 1); leaf(100, -1); [[-9, 18, '#f58ab4'], [11, 30, '#b088e0'], [-13, 44, '#ffffff'], [12, 56, '#f0608a'], [-11, 70, '#c0a0f0']].forEach(([x, y, col]) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 13, 9, x > 0 ? 0.4 : -0.4, 0, 7); c.fill(); c.fillStyle = 'rgba(90,20,70,.28)'; c.beginPath(); c.ellipse(x, y + 4, 6, 5, 0, 0, 7); c.fill(); }); });
  // The seaside
  at(18, () => { for (const [x, y, q] of [[-16, 44, 11], [0, 24, 13], [17, 40, 11]]) { c.strokeStyle = '#7a8a4a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x * 0.2, 128); c.quadraticCurveTo(x * 0.4, 90, x, y); c.stroke(); for (let i = 0; i < 22; i++) { const a = i * 2.4, d = Math.sqrt(i / 22) * q; dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 3.6, ['#f08ab8', '#f7a9cc', '#dc6a9e'][i % 3]); } } c.strokeStyle = '#5f8a4a'; c.lineWidth = 2.5; for (let i = -6; i < 7; i++) { c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(i * 2, 112, i * 4, 104 + Math.abs(i) * 2); c.stroke(); } });
  at(19, () => { for (let i = -5; i < 6; i++) { c.strokeStyle = i % 2 ? '#b3b070' : '#98a05c'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(i, 128); c.quadraticCurveTo(i * 2, 70, i * 5.4, 28 + Math.abs(i) * 6); c.stroke(); } for (const x of [-10, 3, 14]) for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e8d59a' : '#d3b974'; c.beginPath(); c.ellipse(x + (i % 2 ? 2.4 : -2.4), 6 + i * 3.4, 2.2, 4.4, i % 2 ? 0.4 : -0.4, 0, 7); c.fill(); } });
  at(20, () => { for (const [x, y] of [[-14, 40], [2, 22], [17, 46]]) { stem('#6b9a44', y, 2.4); c.strokeStyle = '#6b9a44'; c.beginPath(); c.moveTo(0, 110); c.quadraticCurveTo(x * 0.5, 70, x, y); c.stroke(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; c.strokeStyle = i % 3 ? '#f6e4ee' : '#e59ac0'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 9); c.stroke(); } } for (const [x, y] of [[-18, 104], [18, 98], [0, 92]]) for (let i = 0; i < 3; i++) dot(x + Math.cos(i * 2.1) * 6, y + Math.sin(i * 2.1) * 6, 6.5, i ? '#5f9a44' : '#77ae52'); });
  at(21, () => { stem('#6b8a4a', 34, 4); leaf(112, 1.3, '#5f8f45'); leaf(100, -1.3, '#5f8f45'); for (const [x, y] of [[0, 14], [-14, 24], [14, 24], [-8, 38], [9, 38], [0, 28]]) petals(x, y, 5, 10, y % 4 ? '#e8402f' : '#f0604a', '#a82a20', 0.55); });
  at(22, () => { for (const x of [-22, -12, -2, 9, 20]) { c.strokeStyle = '#6fae4c'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * 0.4, 126); c.quadraticCurveTo(x * 0.8, 80, x, 34 + Math.abs(x)); c.stroke(); for (let i = 0; i < 3; i++) { c.strokeStyle = i % 2 ? '#8cc45c' : '#c9604a'; c.lineWidth = 5; c.beginPath(); c.moveTo(x * 0.8, 90 - i * 14); c.lineTo(x * 0.9 + (i % 2 ? 10 : -10), 76 - i * 16); c.stroke(); } } c.lineCap = 'butt'; });
  at(23, () => { for (const [x, y, q] of [[-20, 104, 13], [18, 106, 14], [0, 98, 15]]) { dot(x, y, q, '#7fa294'); dot(x - 3, y - 4, q * 0.7, '#9dbdb0'); } stem('#8aa58c', 30, 4); for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 25; dot(Math.cos(a) * d, 32 + Math.sin(a) * d * 0.9, 2.8, i % 5 ? '#ffffff' : '#e4e8b0'); } });
  at(24, () => { stem('#7a9a6a', 28, 3); leaf(104, 0.8, '#7a9a6a'); leaf(84, -0.8, '#7a9a6a'); petals(0, 26, 9, 26, '#4a72e0', '#5a3aa0', 0.34); petals(0, 26, 7, 14, '#7a9af4', '#4a2a88', 0.36); });
}, { mip: false });

function cardsMaterial(map, key, body, extra = {}) {
  return patch(new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, alphaToCoverage: true, ...extra }), {
    key, vertexHead: 'attribute vec4 aP, aS; varying vec3 vTint;', fragmentHead: 'varying vec3 vTint;',
    vertex: { beginnormal_vertex: 'vec3 objectNormal = normalize(vec3(normal.x * .4, 1., normal.z * .4));', begin_vertex: body },
    fragment: { color_fragment: 'diffuseColor.rgb *= vTint;', normal_fragment_begin: FLAT },
  });
}
const crossed = (n = 2) => mergeGeometries(Array.from({ length: n }, (_, i) => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateY(i / n * Math.PI); return g; }));

/** Every tile with open ground or a verge in it. Far ones thin out, and mown ones are left to the ground's own colour. */
export function createMeadow(world, density) {
  const count = Math.round(TILE * TILE * density), rng = makeRng(77), P = new Float32Array(count * 4), side = Math.ceil(Math.sqrt(count)), order = [...Array(count).keys()];
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } // Shuffled, so drawing the first part thins evenly
  order.forEach((k, i) => P.set([((k % side) + rng()) / side * TILE, (Math.floor(k / side) + rng()) / side * TILE, rng() * 6.28, rng()], i * 4));
  const aP = new THREE.InstancedBufferAttribute(P, 4), ball = new THREE.Sphere(new THREE.Vector3(TILE / 2, 5, TILE / 2), 13), make = (g, n, attr) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); for (const k in attr) q.setAttribute(k, attr[k]); q.instanceCount = n; q.boundingSphere = ball; return q; };
  const A = clump(5, 3), B = clump(4, 2, 1.25), C = clump(3, 1, 2.1), sets = [make(A, count, { aP }), make(B, Math.floor(count * 0.62), { aP }), make(C, Math.floor(count * 0.42), { aP }), make(C, Math.floor(count * 0.2), { aP })];
  const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'grass', vertexHead: 'attribute vec4 aB, aP; varying vec3 vTint, vWorldP; varying float vT;', fragmentHead: 'varying vec3 vTint, vWorldP; varying float vT;',
    vertex: { beginnormal_vertex: 'vec3 objectNormal = normalize(vec3(cos(aB.x + aP.z + 1.57) * .35, 1., sin(aB.x + aP.z + 1.57) * .35));', begin_vertex: GRASS_VERTEX },
    // Sunlight glowing through the blades when you look towards the sun.
    fragment: { color_fragment: 'diffuseColor.rgb = vTint;', normal_fragment_begin: FLAT, emissivemap_fragment: 'float back = pow(max(dot(normalize(vWorldP - cameraPosition), uSunDir), 0.), 3.); totalEmissiveRadiance += vTint * uSunCol * back * vT * .8;' },
  });
  // Flowers: wild ones scattered in the weeds, and a border along the verge once the hole is finished.
  const FN = 210, fp = new Float32Array(FN * 4), fs = new Float32Array(FN * 4); for (let i = 0; i < FN; i++) { fp.set([rng() * TILE, rng() * TILE, rng() * 6.28, rng()], i * 4); fs.set([rng(), rng(), rng(), rng()], i * 4); }
  const kindOf = Array.from({ length: 20 }, (_, i) => Math.max(0, FLOWERS.indexOf(world.course.areas.find((d) => d.id === i)?.flower ?? 'daisy')));
  const bloomMat = cardsMaterial(flowerTexture(), 'flowers', /* glsl */`
    vec2 at = aP.xy + modelMatrix[3].xz; vec2 lie = landAt(at); Cell c = cellAt(at); int own = holeNear(at); float sd = fract(aS.x + hash12(modelMatrix[3].xz)), up = 0., lift = 0., size = .7 + .45 * sd;
    int kinds[20] = int[20](${kindOf.join(', ')}); float talls[${FLOWERS.length}] = float[${FLOWERS.length}](${TALL.map((v) => v.toFixed(2)).join(', ')}); int kind = aS.y < .72 ? kinds[own] : int(aS.y * 97.) % 2; float tall = talls[kind];
    float patchy = vnoise(at * .28 + 3.);
    if (c.surf < .5 && lie.y > 7.3 && lie.y < 9.3) { float bed = smoothstep(.3, .5, vnoise(at * .16 + 40.)); up = uBloom[own] * step(aS.z, .35 + bed * .65) * size; if (uBloom[own] < .5 && aS.z < .12) up = max(up, .6 * size); kind = kinds[own]; }
    else if (c.kind > .5 && c.kind < 2.5 && patchy > .5 + aS.z * .34) { up = smoothstep(.1, .45, c.h) * size; tall *= .85; lift = max(0., c.h * (.86 + aS.w * .2) - tall * up); }
    float near = smoothstep(.45, 1.1, distance(cameraPosition.xz, at)), ca = cos(aP.z), sa = sin(aP.z), hgt = tall * up * near, wdt = max(tall * .42, .2) * (kind == 7 ? .8 : 1.) * step(.05, up) * near;
    float gust = sin(uTime * 1.6 + at.x * .4 + at.y * .3) * .06 * position.y * hgt; vec2 pd = at - uPlayer.xz; float pl = length(pd); vec2 lean = pd / max(pl, .05) * smoothstep(1.2 + uGirth * .75, .1, pl) * position.y * hgt * .8;
    vec3 transformed = vec3(aP.x + (position.x * ca - position.z * sa) * wdt + gust + lean.x, lie.x + lift * near + position.y * hgt - (hgt < .06 ? 9. : 0.), aP.y + (position.x * sa + position.z * ca) * wdt + gust * .6 + lean.y);
    vMapUv = vec2((uv.x * .96 + .02 + float(kind)) / ${FLOWERS.length}., uv.y); vTint = vec3(1.12) * cloudAt(at) + waveAt(at) * vec3(.6, .5, .2);
  `);
  const cross = crossed(), cards = [FN, Math.floor(FN * 0.45)].map((n) => make(cross, n, { aP: new THREE.InstancedBufferAttribute(fp, 4), aS: new THREE.InstancedBufferAttribute(fs, 4) }));

  const group = new THREE.Group(), tiles = [], x0 = Math.floor(world.x0 / TILE) * TILE, z0 = Math.floor(world.z0 / TILE) * TILE;
  for (let z = z0; z < world.z0 + world.h; z += TILE) for (let x = x0; x < world.x0 + world.w; x += TILE) {
    let best = -99, low = 99, high = -99; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { best = Math.max(best, world.edge(x + i * 3, z + j * 3)); const y = world.y(x + i * 3, z + j * 3); low = Math.min(low, y); high = Math.max(high, y); }
    if (best < (world.course.shore ? -14 : -5.5)) continue;
    const m = new THREE.Mesh(sets[0], mat), f = new THREE.Mesh(cards[0], bloomMat); for (const q of [m, f]) { q.position.set(x, 0, z); q.receiveShadow = true; q.visible = false; group.add(q); }
    // Which 2 m blocks of which holes lie here, to know when there is nothing tall left.
    const blocks = []; for (const h of world.holes) if (h.x0 < x + TILE && h.x0 + h.W / 4 > x && h.z0 < z + TILE && h.z0 + h.H / 4 > z) for (let j = 0; j < h.bh; j++) { const bz = h.z0 + j * 2; if (bz + 2 <= z || bz >= z + TILE) continue; for (let i = 0; i < h.bw; i++) { const bx = h.x0 + i * 2; if (bx + 2 > x && bx < x + TILE && h.blockTotal[j * h.bw + i]) blocks.push([h, j * h.bw + i]); } }
    const open = blocks.length < 9, verge = best < 8 || blocks.length < 36; tiles.push({ m, f, x: x + TILE / 2, z: z + TILE / 2, blocks, open, verge, wild: true, look: Math.random() });
  }
  return {
    group, tiles,
    lod(cam, reach, dt, thin = 1) {
      for (const t of tiles) {
        const d = Math.max(0, Math.hypot(cam.x - t.x, cam.z - t.z) - 7); if ((t.look -= dt) < 0) { t.look = 0.8 + Math.random() * 0.4; t.wild = t.blocks.some(([h, b]) => h.blocks[b] > 0); }
        // Open rough is short, so from a little way off the ground's own colour does the work.
        const k = Math.min(3, (d < 6 * thin ? 0 : d < 17 * thin ? 1 : d < 31 * thin ? 2 : 3) + (t.open ? 1 : 0)); t.m.visible = d < (t.open ? 30 : t.wild ? reach : Math.min(44, reach)) && (d < 14 || t.wild || t.verge); if (t.m.visible && t.m.geometry !== sets[k]) t.m.geometry = sets[k];
        t.f.visible = d < Math.min(t.open ? 40 : 60, reach) && (t.wild || t.verge); if (t.f.visible) t.f.geometry = cards[d < 30 ? 0 : 1];
      }
    },
  };
}

// ---- Things that grow only here and there, one mesh per patch of a hole.
function scatter(hole, geo, mat, perM2, want, extra, seed, lift = 0) {
  const rng = makeRng(hole.def.seed + seed), P = [], Q = [], step = 1 / Math.sqrt(perM2), box = new THREE.Box3(), v = new THREE.Vector3();
  for (let z = hole.z0; z < hole.z0 + hole.H / 4; z += step) for (let x = hole.x0; x < hole.x0 + hole.W / 4; x += step) {
    const px = x + rng() * step, pz = z + rng() * step, c = hole.idx(px, pz); if (c < 0 || !want(c, px, pz, rng)) continue;
    const y = hole.y(px, pz) + lift; P.push(px, y, pz, rng() * 6.28); Q.push(...extra(rng)); box.expandByPoint(v.set(px, y, pz));
  }
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); g.instanceCount = P.length / 4;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2.5; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
const brambleTexture = (gorse) => canvasTexture(256, 256, (c) => {
  const r = makeRng(3);
  if (gorse) {
    // Needles, prickles, and far more yellow than anybody ordered.
    c.lineCap = 'round'; for (let i = 0; i < 520; i++) { const x = 14 + r() * 228, y = 30 + (1 - r() * r()) * 220, a = -1.57 + (r() - 0.5) * 2.2, l = 9 + r() * 15; c.strokeStyle = ['#3f5f2c', '#55773a', '#2f4a26', '#6f8a45'][i % 4]; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 210; i++) { const x = 12 + r() * 232, y = 18 + r() * r() * 190; c.fillStyle = ['#ffd21f', '#f6b90a', '#ffe468'][i % 3]; c.beginPath(); c.ellipse(x, y, 6.5, 4.8, r() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(190,120,0,.45)'; c.beginPath(); c.arc(x, y + 2, 1.8, 0, 7); c.fill(); }
    return;
  }
  c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    c.strokeStyle = i % 2 ? '#6b3b34' : '#58513a'; c.lineWidth = 5; const x = 20 + r() * 216;
    c.beginPath(); c.moveTo(x, 256); c.bezierCurveTo(x - 60 + r() * 120, 150, r() * 256, 20 + r() * 60, r() * 256, 90 + r() * 120); c.stroke();
  }
  for (let i = 0; i < 74; i++) {
    const x = r() * 246 + 5, y = 18 + (1 - r() * r()) * 215, s = 11 + r() * 12; c.save(); c.translate(x, y); c.rotate(r() * 6.3);
    c.fillStyle = ['#3f6b2c', '#4f7f33', '#6b8f3b', '#2f5527', '#87603a'][Math.floor(r() * 4.6)];
    c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.9, 0, 0, s); c.quadraticCurveTo(-s * 0.9, 0, 0, -s); c.fill(); c.strokeStyle = 'rgba(220,235,170,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); c.restore();
  }
  for (let i = 0; i < 9; i++) { const x = r() * 240 + 8, y = 40 + r() * 190; c.fillStyle = r() < 0.6 ? '#2a1838' : '#b3283c'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + (r() - 0.5) * 8, y + (r() - 0.5) * 9, 4, 0, 7); c.fill(); } }
});
export function createBrambles(world) {
  const group = new THREE.Group(), geo = crossed(3), mat = cardsMaterial(brambleTexture(world.course.shore), 'brambles', /* glsl */`
    Cell c = cellAt(aP.xz); float up = c.kind > 2.5 && c.kind < 3.5 ? c.h : 0.;
    float ca = cos(aP.w), sa = sin(aP.w), s = .95 + .5 * aS.x; vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
    vec3 transformed = aP.xyz + q * vec3(s * 1.15, up * (.6 + .95 * aS.x * aS.x), s * 1.15); transformed.x += sin(uTime * 1.3 + aP.x) * .03 * position.y;
    if (up < .06) transformed.y -= 9.; vTint = mix(vec3(.8), vec3(1.9), position.y);
  `);
  for (const h of world.holes) if (h.def.brambles?.length) group.add(scatter(h, geo, mat, 4.2, (c) => h.kind[c] === K.BRAMBLE, (r) => [r(), 0, 0, 0], 17));
  return group;
}
/** Lily pads that float in as the scum is cleared, and reeds round the bank. */
export function createPondPlants(hole) {
  const tex = canvasTexture(256, 128, (c) => {
    c.fillStyle = '#4b8a3e'; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 58, 0.35, 6.0); c.fill(); c.strokeStyle = '#7ab45a'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(0.5 + i * 0.66) * 54, 64 + Math.sin(0.5 + i * 0.66) * 54); c.stroke(); }
    c.save(); c.translate(128, 0); c.fillStyle = '#4b8a3e'; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 58, 0.35, 6.0); c.fill(); for (const [n, R, col] of [[9, 40, '#f6c9dc'], [8, 30, '#ffe6f0'], [6, 18, '#ffffff']]) { c.fillStyle = col; for (let i = 0; i < n; i++) { c.save(); c.translate(64, 64); c.rotate(i / n * 6.283 + R); c.beginPath(); c.ellipse(0, -R * 0.55, R * 0.24, R * 0.55, 0, 0, 7); c.fill(); c.restore(); } } c.fillStyle = '#f4bf2a'; c.beginPath(); c.arc(64, 64, 8, 0, 7); c.fill(); c.restore();
  });
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const pads = scatter(hole, g, cardsMaterial(tex, 'lilies', /* glsl */`
    Cell c = cellAt(aP.xz); float up = c.h < .02 ? 1. : 0., ca = cos(aP.w), sa = sin(aP.w), s = (.32 + .5 * aS.x) * up; vec3 transformed = vec3(aP.x + (position.x * ca - position.z * sa) * s, ${(WATER_Y + 0.025).toFixed(3)} + aS.x * .012 + sin(uTime + aP.x) * .006 - (1. - up) * 9., aP.z + (position.x * sa + position.z * ca) * s); vMapUv = vec2(uv.x * .5 + (aS.y > .72 ? .5 : 0.), uv.y); vTint = vec3(1.05);`),
    0.5, (c, x, z, r) => hole.surface[c] === S.WATER && noise2(x * 0.24, z * 0.24, 5) > 0.52 && r() < 0.75 && hole.y(x, z) < WATER_Y - 0.2, (r) => [r(), r(), 0, 0], 19);
  const reed = canvasTexture(128, 256, (c) => { const r = makeRng(6); for (let i = 0; i < 17; i++) { const x = 12 + r() * 104, top = 20 + r() * 90, b = (r() - 0.5) * 34; c.strokeStyle = ['#6f8f3c', '#8aa04a', '#587a34', '#a3a458'][i % 4]; c.lineWidth = 3 + r() * 3; c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x, 140, x + b, top); c.stroke(); if (i % 8 === 0) { c.strokeStyle = '#5a4130'; c.lineWidth = 5.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + b * 0.78, top + 14); c.lineTo(x + b * 0.94, top - 14); c.stroke(); c.lineCap = 'butt'; } } });
  const reeds = scatter(hole, crossed(2), cardsMaterial(reed, 'reeds', /* glsl */`
    float ca = cos(aP.w), sa = sin(aP.w), s = (.8 + .35 * aS.x) * smoothstep(.5, 1.3, distance(cameraPosition.xz, aP.xz)), sway = sin(uTime * 1.2 + aP.x * .6 + aP.z * .4) * .07 * position.y * position.y; vec2 pd = aP.xz - uPlayer.xz; float pl = length(pd); vec2 lean = pd / max(pl, .05) * smoothstep(1.1, .1, pl) * position.y * .9;
    vec3 transformed = aP.xyz + vec3((position.x * ca - position.z * sa) * s + sway + lean.x, position.y * (.7 + .6 * aS.x) - length(lean) * .3, (position.x * sa + position.z * ca) * s + sway * .5 + lean.y); vTint = mix(vec3(.55), vec3(1.15), position.y);`),
    4.5, (c, x, z, r) => { const y = hole.y(x, z); return y < 0.02 && y > -0.55 && noise2(x * 0.2, z * 0.2, 8) > 0.55 && r() < 0.62; }, (r) => [r(), 0, 0, 0], 29, -0.05);
  const group = new THREE.Group(); group.add(pads, reeds); return group;
}

// ---- Trees and bushes: leaf cards wrapped round soft blobs, lit as if the blob were solid.
/** Two pictures side by side: a spray of broad leaves on the left, a fir bough (growing upward) on the right. */
const leafTexture = () => canvasTexture(512, 256, (c) => {
  const r = makeRng(8), leaf = (x, y, s, turn, v) => {
    c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.8, -s * 0.1, 0, s); c.quadraticCurveTo(-s * 0.8, -s * 0.1, 0, -s); c.fill();
    // One half catches the light, with a vein down the middle.
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.8, -s * 0.1, 0, s); c.fill(); c.strokeStyle = 'rgba(60,70,40,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); c.restore();
  };
  // Dark leaves at the back, then sprigs reaching out from the middle, palest at the tips.
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 80; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 8 + r() * 6, r() * 6.3, Math.floor(128 + r() * 45)); }
  for (let k = 0; k < 21; k++) { const a = k * 2.4 + r() * 0.5, L = 62 + r() * 48, bend = (r() - 0.5) * 0.9; for (let i = 3; i < 13; i++) { const u = i / 12, d = L * u, w = a + bend * u, x = 128 + Math.cos(w) * d, y = 128 + Math.sin(w) * d, v = Math.floor(158 + u * 62 + r() * 34); for (const side of [-1, 1]) leaf(x + Math.cos(w + side * 1.57) * 6, y + Math.sin(w + side * 1.57) * 6, 7.5 + r() * 4, w + 1.57 + side * (0.75 + r() * 0.3), v); } leaf(128 + Math.cos(a + bend) * L, 128 + Math.sin(a + bend) * L, 9, a + bend + 1.57, 245); }
  // The bough: one stem, side shoots getting shorter toward the tip, needles off everything.
  c.save(); c.translate(256, 0); c.lineCap = 'round'; const shoot = (x, y, w, L, v) => { for (let i = 0; i <= L; i += 2.6) { const px = x + Math.cos(w) * i, py = y + Math.sin(w) * i, n = 9 * (1 - i / L * 0.55); for (const side of [-1, 1]) { const g = Math.floor(v + r() * 60 + i / L * 30); c.strokeStyle = `rgb(${g},${g},${g})`; c.lineWidth = 2.1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(w + side * 0.85) * n, py + Math.sin(w + side * 0.85) * n); c.stroke(); } } };
  for (let i = 0; i < 15; i++) { const u = i / 15, y = 250 - u * 205, L = (1 - u * 0.82) * 112; for (const side of [-1, 1]) shoot(128, y, -Math.PI / 2 + side * (1.02 - u * 0.3 + r() * 0.1), L * (0.88 + r() * 0.2), 118); }
  shoot(128, 252, -Math.PI / 2, 236, 140); c.restore();
});
/** A fir: rings of boughs, longest at the bottom, each drooping and tipped a little to one side. */
function boughs(rings, each, wide, seed) {
  const r = makeRng(seed), geos = [], M = new THREE.Matrix4(), E = new THREE.Euler();
  for (let k = 0; k < rings; k++) for (let i = 0; i < each; i++) {
    const u = (k + r() * 0.5) / rings, a = (i + r() * 0.5) / each * 6.283 + k * 1.7, L = (2.75 * (1 - u) ** 0.85 + 0.62) * (0.85 + r() * 0.3), y = 1.7 + u * 7.1, g = new THREE.PlaneGeometry(L * wide, L); g.translate(0, L * 0.47, 0);
    g.rotateZ(0); g.applyMatrix4(M.makeRotationFromEuler(E.set(Math.PI / 2 - 0.02, 0, 0))); g.rotateZ((r() - 0.5) * 1.5); g.rotateX(0.42 - u * 0.75 + r() * 0.14); g.rotateY(a); g.translate(0, y, 0);
    const uv = g.attributes.uv, n = g.attributes.normal, sx = Math.sin(a), cz = Math.cos(a); for (let q = 0; q < 4; q++) { uv.setX(q, 0.5 + uv.getX(q) * 0.5); n.setXYZ(q, sx * 0.8, 0.6, cz * 0.8); }
    const sh = 0.95 + u * 0.4 + r() * 0.14, col = new Float32Array(12); for (let q = 0; q < 4; q++) { const tip = uv.getY(q) > 0.5 ? 1.12 : 0.55; col.set([sh * tip, sh * tip, sh * tip * 0.96], q * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g);
  }
  return mergeGeometries(geos);
}
function foliage(blobs, cards, size, seed) {
  const r = makeRng(seed), geos = [], v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const [x, y, z, R, squash = 0.85] of blobs) for (let i = 0; i < cards; i++) {
    v.set(r() - 0.5, r() * 0.95 - 0.4, r() - 0.5).normalize();
    const g = new THREE.PlaneGeometry(size * R, size * R); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(v.x + (r() - 0.5) * 0.9, v.y + (r() - 0.5) * 0.9, v.z + (r() - 0.5) * 0.9).normalize());
    g.rotateZ(r() * 6.28); g.applyQuaternion(q); const out = r(), d = R * (0.6 + out * 0.46); g.translate(x + v.x * d, y + v.y * d * squash, z + v.z * d);
    const n = g.attributes.normal, uv = g.attributes.uv; for (let k = 0; k < 4; k++) { n.setXYZ(k, v.x, v.y * 0.8 + 0.35, v.z); uv.setX(k, uv.getX(k) * 0.5); }
    // Inner and lower cards are darker, which reads as depth.
    const shade = (0.5 + 0.62 * (v.y * 0.5 + 0.5)) * (0.78 + 0.3 * out) * (0.92 + r() * 0.16), warm = (r() - 0.4) * 0.16, col = new Float32Array(12); for (let k = 0; k < 4; k++) col.set([shade * (1 + warm), shade * (1 + warm * 0.4), shade * (1 - warm)], k * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g);
  }
  return mergeGeometries(geos);
}
const trunkOf = (h, r, branches) => mergeGeometries([part(cyl(r * 0.55, r, h, 9), '#6b5140', { p: [0, h / 2, 0] }), part(cyl(r * 0.95, r * 1.7, h * 0.12, 9), '#5d4636', { p: [0, h * 0.05, 0] }),
  ...branches.map(([a, y, l]) => part(cyl(r * 0.16, r * 0.34, l, 6), '#6b5140', { p: [Math.cos(a) * l * 0.36, y + l * 0.34, Math.sin(a) * l * 0.36], r: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8] }))]);


/** Trunk and leaves as one mesh. The trunk samples a solid corner of the leaf picture and keeps its own colour. */
function whole(trunk, leaf) {
  const t = trunk.clone(); t.deleteAttribute('stuff'); const n = t.attributes.position.count, w = (g, v) => { g.setAttribute('aWood', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g.index ? g.toNonIndexed() : g; };
  t.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2)); return mergeGeometries([w(t, 1), w(leaf, 0)]);
}
const FOREST = 62, WOODY = 'attribute float aWood;';
export function createTrees(world) {
  const map = leafTexture(), group = new THREE.Group(), rng = makeRng(31);
  const mat = patch(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: true }), {
    key: 'foliage', vertexHead: WOODY + ' varying vec4 vBark; varying vec3 vAt; varying float vCloud;', fragmentHead: 'varying vec4 vBark; varying vec3 vAt; varying float vCloud;',
    vertex: {
      color_vertex: 'vColor = vec4(aWood > .5 ? color.rgb : color.rgb * instanceColor.rgb, 1.);',
      begin_vertex: `#include <begin_vertex>
        vec3 wp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vBark = vec4(position, aWood); vAt = wp; vCloud = cloudAt(wp.xz); float loose = 1. - aWood; transformed.x += sin(uTime * 1.1 + wp.x * .4 + wp.y * .5) * .045 * loose; transformed.y += sin(uTime * 1.6 + wp.z * .6) * .03 * loose;
        // Trees lean out of the way of anything enormous. It is only polite.
        if (uGirth > 3.) { vec2 from = instanceMatrix[3].xz - uPlayer.xz; float d = length(from), k = smoothstep(uGirth * .55 + 4.5, uGirth * .55 + .5, d) * min((uGirth - 2.) * .16, .95); vec2 dir = from / max(d, .1); float s2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); vec2 ld = vec2(dot(dir, instanceMatrix[0].xz), dot(dir, instanceMatrix[2].xz)) / sqrt(s2); float y = max(transformed.y, 0.); transformed.xz += ld * y * sin(k); transformed.y = mix(transformed.y, transformed.y * cos(k), step(0., transformed.y)); }`,
    },
    fragment: {
      map_fragment: `if (vBark.w > .5) {
          // Bark: long ridges with dark cracks between them, and moss on the damp side.
          vec2 q = vec2(vBark.x * 13. + vBark.y * .9, vBark.z * 13. - vBark.y * .7); float crack = abs(vnoise(q + vnoise(vec2(vBark.y * 2.3, vBark.x * 4.)) * 1.3) - .5) * 2., fine = vnoise(vec2(q.x * 2.7 + vBark.y * 6., q.y * 2.7 - vBark.y * 5.)), near = smoothstep(46., 8., distance(vAt, cameraPosition));
          diffuseColor.rgb *= mix(vec3(1.7), mix(vec3(.62, .58, .56), vec3(2.35, 2.25, 2.1), smoothstep(.04, .5, crack) * .72 + fine * .28), near);
          float moss = smoothstep(1.9, .1, vBark.y + fine * 1.1) * smoothstep(-.1, .25, dot(normalize(vNormal), normalize(mat3(viewMatrix) * vec3(-uSunDir.x, .25, -uSunDir.z)))); diffuseColor.rgb = mix(diffuseColor.rgb, ${glc('#6d7f38')} * (.7 + .6 * fine), moss * .75);
        } else {
        #include <map_fragment>
        }
        diffuseColor.rgb *= vCloud;`,
      normal_fragment_begin: FLAT,
      // Leaves light up from behind.
      emissivemap_fragment: 'if (vBark.w < .5) { float back = pow(max(dot(normalize(vAt - cameraPosition), uSunDir), 0.), 2.5); totalEmissiveRadiance += diffuseColor.rgb * uSunCol * (back * .75 + .05) * smoothstep(.8, 5., vBark.y); }',
    },
  });
  const blobs = [
    [[0, 6.1, 0, 2.5], [1.9, 5, 0.6, 1.8], [-1.7, 5.2, -0.8, 1.9], [0.3, 4.7, 1.9, 1.7], [-0.4, 7.4, -0.3, 1.8]], [[0, 7.2, 0, 1.7, 1.3], [0.4, 5.6, 0.4, 1.6, 1.1], [-0.4, 8.8, -0.2, 1.3, 1.2], [-0.5, 4.8, -0.3, 1.2]],
    [[2, 4.2, 0, 1.9, 0.7], [-1.4, 4.4, 1.6, 1.9, 0.7], [-0.9, 4.3, -1.8, 1.9, 0.7], [0.1, 5.2, 0, 2.2, 0.7]], [0, 1, 2, 3, 4, 5].map((i) => [0, 2 + i * 1.25, 0, 2.3 - i * 0.33, 0.45]), [[0, 0.55, 0, 0.95], [0.75, 0.42, 0.25, 0.7], [-0.6, 0.42, -0.3, 0.75]],
  ];
  const trunks = [trunkOf(4.6, 0.3, [[0.4, 2.6, 2.4], [2.6, 2.9, 2.2], [4.6, 3.1, 2]]), trunkOf(6, 0.22, [[1, 4, 1.6], [3.8, 4.4, 1.5]]), trunkOf(3.4, 0.36, [[0, 1.8, 2.8], [2, 2, 2.6], [4.2, 1.9, 2.7]]), trunkOf(8, 0.24, []), trunkOf(0.3, 0.05, [])];
  const plain = [4.6, 6, 3.4, 7.6, 0.3].map((h, i) => part(i === 1 ? cyl(0.09, 0.17, h, 5) : cyl(0.16, 0.3, h, 5), i === 1 ? '#b5ad9a' : i === 3 ? '#4a382c' : '#5f4939', { p: [0, h / 2, 0] }));
  const near = blobs.map((b, i) => whole(trunks[i], i === 3 ? boughs(12, 7, 0.8, 4) : foliage(b, i === 4 ? 12 : 24, i === 4 ? 1.2 : 1.12, i + 1))), mid = blobs.map((b, i) => whole(plain[i], i === 3 ? boughs(8, 5, 1.05, 4) : foliage(b, i === 4 ? 5 : 10, 1.68, i + 11))), far = blobs.map((b, i) => whole(plain[i], i === 3 ? boughs(5, 4, 1.4, 4) : foliage(b, i === 4 ? 2 : 4, 2.25, i + 21)));
  const buckets = new Map(), add = (t) => { const k = `${Math.floor(t.x / FOREST)},${Math.floor(t.z / FOREST)},${t.kind}`; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(t); };
  world.trees.forEach(add);
  // Undergrowth along the verges.
  const marks = world.course.areas.map((d) => d.mark), tees = world.course.holes.map((d) => d.tee);
  for (let z = world.z0; z < world.z0 + world.h; z += 1.9) for (let x = world.x0; x < world.x0 + world.w; x += 1.9) { const px = x + rng() * 1.7, pz = z + rng() * 1.7, e = -world.edge(px, pz), a = rng(), s = rng(), t = rng(); if (e < 1.2 || e > 5 || a > (e < 3 ? 0.42 : 0.22) || marks.some((m) => Math.hypot(m[0] - px, m[1] - pz) < 5) || tees.some((m) => Math.hypot(m[0] - px, m[1] - pz) < 6)) continue; add({ x: px, z: pz, y: world.y(px, pz) - 0.08, s: 0.7 + s * 0.75, turn: t * 6.28, kind: 4 }); }
  const SHADES = [['#6f9f4a', '#8bb154', '#5b8c4c'], ['#8db35a', '#a2bd62', '#7ba452'], ['#7a9c40', '#93a84a', '#668f40'], ['#4d7a55', '#5f8a58', '#426b4c'], ['#6f9548', '#86a552', '#5f864a']], BEECH = ['#d9792c', '#e09a34', '#c25a28', '#b8893a'], SEASIDE = [['#7d9550', '#93a35c'], ['#93a35c', '#a8b068'], ['#7f8f48', '#959c52'], ['#4f7250', '#5f7f56', '#456446'], ['#a3a050', '#c2a83c', '#8a9a50', '#d9b832']];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), Q2 = new THREE.Quaternion(), /** everything by the sea leans the way the wind goes */ WIND = new THREE.Vector3(0.45, 0, -0.8).normalize(), C = new THREE.Color(), V = new THREE.Vector3(), T = new THREE.Vector3(), tiles = [];
  for (const [key, list] of buckets) {
    const [i, j, kind] = key.split(',').map(Number), m = new THREE.InstancedMesh(near[kind], mat, list.length);
    list.forEach((t, n) => { m.setMatrixAt(n, M.compose(V.set(t.x, t.y, t.z), world.course.shore && kind !== 4 ? Q.setFromAxisAngle(WIND, 0.24 + (t.turn % 1) * 0.16).multiply(Q2.setFromAxisAngle(up, t.turn)) : Q.setFromAxisAngle(up, t.turn), T.set(t.s, t.s * (0.9 + (t.turn % 1) * 0.25), t.s))); const set = world.course.shore ? SEASIDE[kind] : t.hole === 7 && kind !== 3 ? BEECH : SHADES[kind]; m.setColorAt(n, C.set(set[(n * 7 + i) % set.length]).multiplyScalar(0.92 + ((n * 37) % 10) * 0.025)); });
    m.computeBoundingSphere(); m.boundingSphere.radius += 2; group.add(m); tiles.push({ m, kind, x: (i + 0.5) * FOREST, z: (j + 0.5) * FOREST });
  }
  return { group, lod(cam, reach) { for (const t of tiles) { const d = Math.hypot(Math.max(0, Math.abs(cam.x - t.x) - FOREST / 2), Math.max(0, Math.abs(cam.z - t.z) - FOREST / 2)), g = (d < 14 ? near : d < 58 ? mid : far)[t.kind]; t.m.visible = t.kind === 4 ? d < 42 : d < reach; if (t.m.geometry !== g) t.m.geometry = g; t.m.castShadow = d < 42 && t.kind !== 4; } }, foliage: mat, kinds: near };
}
/** Leaves for the treehouse on the seventh. */
export const beechCrown = () => whole(trunkOf(0.3, 0.05, []), foliage([[0, 9.4, 0, 3, 0.75], [2.9, 8.5, 0.8, 2.2, 0.7], [-2.6, 8.7, 1.2, 2.2, 0.7], [0.4, 8.6, -2.8, 2.3, 0.7], [0.9, 8.9, 2.8, 1.9, 0.7], [-1.4, 10.8, -0.6, 1.9, 0.8]], 30, 0.9, 9));
export { foliage, leafTexture, trunkOf, whole };
