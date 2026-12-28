import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, glc, part, patch, cyl, propMaterial } from './shared.js';
import { makeRng, noise2 } from '../sim/rng.js';
import { K, S } from '../sim/hole.js';

const CHUNK = 12;

/** One clump: a few tapering, curving blades. position = (side, 0..1 height, lean), blade id in `aB`. */
function clumpGeometry(blades = 5, seg = 3) {
  const pos = [], b = [], idx = []; const rng = makeRng(5);
  for (let k = 0; k < blades; k++) {
    const yaw = rng() * 6.28, ox = (rng() - 0.5) * 0.2, oz = (rng() - 0.5) * 0.2, len = 0.62 + rng() * 0.38, start = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      if (i < seg) { pos.push(-1, t, 0, 1, t, 0); b.push(yaw, ox, oz, len, yaw, ox, oz, len); } else { pos.push(0, t, 0); b.push(yaw, ox, oz, len); }
    }
    for (let i = 0; i < seg - 1; i++) { const a = start + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const a = start + (seg - 1) * 2; idx.push(a, a + 1, a + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(idx);
  // Unused, but without normals the renderer switches to flat shading.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  return g;
}

const GRASS_VERTEX = /* glsl */`
  vec3 base = aP.xyz; float seed = aS.x, belt = aS.y;
  Cell c = cellAt(base.xz);
  float far = distance(cameraPosition, base);
  float h, cut = 0.;
  if (belt > .5) h = aS.z;
  else if (c.kind > .5 && c.kind < 2.5) { h = c.h * (.72 + .5 * seed); if (c.h < .02) cut = 1.; }
  else if (c.kind > 2.5 && c.kind < 3.5) { h = 0.; cut = c.h < .02 ? 1. : 0.; }
  else if (c.kind > 6.5) { h = 0.; cut = c.h < .02 ? 1. : 0.; }
  else h = 0.;
  if (cut > .5) h = (c.surf > 1.5 && c.surf < 3.5 ? .028 : c.surf > 3.5 ? .1 : .055) * (.7 + .6 * seed) * smoothstep(17., 9., far);
  float t = position.y, len = h * aB.w;
  float a = aB.x + aP.w; vec2 sd = vec2(cos(a), sin(a)), fw = vec2(-sd.y, sd.x);
  float wide = (cut > .5 ? .011 : .009 + .007 * min(h, 1.2)) * (1. + far * .06) * (1. - t * .55);
  vec2 off = vec2(cos(aP.w) * aB.y - sin(aP.w) * aB.z, sin(aP.w) * aB.y + cos(aP.w) * aB.z) * (1. + h * .5);
  float bend = t * t * len * (.32 + .3 * seed);
  float gust = sin(uTime * 1.5 + base.x * .33 + base.z * .21) * .5 + sin(uTime * 2.7 + base.x * .9 - base.z * .6 + seed * 6.) * .28;
  vec2 lean = fw * bend + vec2(.8, .45) * gust * t * t * len * .2;
  vec2 pd = base.xz + off - uPlayer.xz; float pl = length(pd); lean += pd / max(pl, .05) * smoothstep(1.15, .1, pl) * t * len * .8;
  vec3 transformed = vec3(base.x + off.x + sd.x * position.x * wide + lean.x, base.y + t * len - dot(lean, lean) * .35 / max(len, .2), base.z + off.y + sd.y * position.x * wide + lean.y);
  if (h < .012) transformed = vec3(base.x, base.y - 5., base.z);
  float tall = smoothstep(.5, 1.5, h);
  vec3 root = mix(${glc('#3f5a22')}, ${glc('#4d5a28')}, tall), tip = mix(mix(${glc('#78a83a')}, ${glc('#9dbb4a')}, seed), mix(${glc('#a5aa4c')}, ${glc('#d2bd72')}, seed), tall * .62);
  if (cut > .5) { float along = dot(vec2(-sin(c.dir), -cos(c.dir)), normalize(base.xz - cameraPosition.xz)); tip = (c.surf > 1.5 && c.surf < 3.5 ? ${glc('#a9cc68')} : ${glc('#94ba58')}) * (1. + (smoothstep(-.3, .3, along) * .42 - .21)); root = tip * .72; }
  if (belt > .5) { root *= .8; tip = mix(tip, ${glc('#5d7f38')}, .55); tip = mix(tip, ${glc('#e3ecf2')}, uSnow * .75); root = mix(root, ${glc('#b9c9d6')}, uSnow * .7); }
  tip = mix(tip, tip * vec3(1.5, .95, .5), uAutumn * .55);
  vTint = mix(root, tip, smoothstep(0., .85, t)); vT = t; vWorldP = transformed;
`;

export function createGrass(hole, density) {
  const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'grass', vertexHead: 'attribute vec4 aB, aP, aS; varying vec3 vTint, vWorldP; varying float vT;', fragmentHead: 'varying vec3 vTint, vWorldP; varying float vT;',
    vertex: { beginnormal_vertex: 'vec3 objectNormal = normalize(vec3(cos(aB.x + aP.w + 1.57) * .35, 1., sin(aB.x + aP.w + 1.57) * .35));', begin_vertex: GRASS_VERTEX },
    fragment: {
      color_fragment: 'diffuseColor.rgb = vTint;',
      normal_fragment_begin: 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
      // Sunlight glowing through the blades when you look towards the sun.
      emissivemap_fragment: 'float back = pow(max(dot(normalize(vWorldP - cameraPosition), uSunDir), 0.), 3.); totalEmissiveRadiance += vTint * uSunCol * back * vT * .55;',
    },
  });
  const group = new THREE.Group(), geo = clumpGeometry(), chunks = [];
  const rng = makeRng(hole.def.seed + 7), buckets = new Map();
  const step = 1 / Math.sqrt(density);
  for (let z = hole.z0; z < hole.z0 + hole.H / 4; z += step) for (let x = hole.x0; x < hole.x0 + hole.W / 4; x += step) {
    const px = x + rng() * step, pz = z + rng() * step, c = hole.idx(px, pz); if (c < 0) continue;
    const s = hole.surface[c], k = hole.kind[c];
    let belt = 0, h = 0;
    if (s === S.OUT) {
      const e = hole.edge(px, pz); if (e < -4.5 || rng() < -e * 0.13) continue;
      belt = 1; h = 0.4 + noise2(px * 0.5, pz * 0.5, 9) * 0.8;
    } else if (k !== K.WEED && k !== K.TALL && k !== K.BRAMBLE && k !== K.SNOW && k !== K.DRIFT) continue;
    const key = Math.floor(px / CHUNK) + ',' + Math.floor(pz / CHUNK);
    let b = buckets.get(key); if (!b) buckets.set(key, b = []);
    b.push([px, hole.y(px, pz) - 0.02, pz, rng() * 6.28, rng(), belt, h, 0]);
  }
  for (const list of buckets.values()) {
    // Shuffled, so drawing only the first part thins the chunk evenly.
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; g.attributes.aB = geo.attributes.aB; g.attributes.normal = geo.attributes.normal;
    const P = new Float32Array(list.length * 4), Q = new Float32Array(list.length * 4);
    const sphere = new THREE.Box3();
    list.forEach((v, i) => { P.set(v.slice(0, 4), i * 4); Q.set(v.slice(4), i * 4); sphere.expandByPoint(new THREE.Vector3(v[0], v[1], v[2])); });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(Q, 4));
    g.boundingSphere = sphere.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2;
    g.instanceCount = list.length;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); chunks.push({ m, n: list.length, c: g.boundingSphere.center });
  }
  return {
    group,
    lod(cam, quality) {
      for (const k of chunks) {
        const d = Math.max(0, Math.hypot(cam.x - k.c.x, cam.z - k.c.z) - 7);
        const f = d < 8 ? 1 : d < 22 ? 0.72 : d < 42 ? 0.42 : d < 75 ? 0.24 : 0.12;
        k.m.geometry.instanceCount = Math.max(1, Math.floor(k.n * Math.min(1, f * quality)));
      }
    },
  };
}

// ---- Flowers, seed heads and brambles: small cards that read the same grid.
const flowerTexture = () => canvasTexture(256, 64, (c) => {
  const stem = (x, col = '#5c8a34') => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 64); c.quadraticCurveTo(x - 3, 40, x, 20); c.stroke(); };
  const petals = (x, y, n, r, col, mid) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(i / n * 6.283); c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.32, r * 0.6, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = mid; c.beginPath(); c.arc(x, y, r * 0.34, 0, 7); c.fill(); };
  stem(32); petals(32, 17, 12, 14, '#ffffff', '#f4bf2a');
  stem(96); petals(96, 17, 14, 14, '#ffcf24', '#e8a512');
  stem(160); petals(160, 18, 5, 16, '#e5452f', '#30201c');
  stem(224, '#7c8a4e'); c.fillStyle = '#9a62c4'; for (let i = 0; i < 26; i++) { c.save(); c.translate(224, 24); c.rotate((i / 26 - 0.5) * 2.6); c.fillRect(-1.2, -20, 2.4, 18); c.restore(); } c.fillStyle = '#6f7d45'; c.beginPath(); c.arc(224, 26, 7, 0, 7); c.fill();
}, { mip: false });

function cardsMaterial(map, key, body) {
  return patch(new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide }), {
    key, vertexHead: 'attribute vec4 aP, aS; varying vec3 vTint;', fragmentHead: 'varying vec3 vTint;',
    vertex: { beginnormal_vertex: 'vec3 objectNormal = normalize(vec3(normal.x * .4, 1., normal.z * .4));', begin_vertex: body },
    fragment: { color_fragment: 'diffuseColor.rgb *= vTint;', normal_fragment_begin: 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' },
  });
}
function scatter(hole, geo, mat, perM2, want, extra, seed) {
  const rng = makeRng(hole.def.seed + seed), P = [], Q = [], step = 1 / Math.sqrt(perM2);
  for (let z = hole.z0; z < hole.z0 + hole.H / 4; z += step) for (let x = hole.x0; x < hole.x0 + hole.W / 4; x += step) {
    const px = x + rng() * step, pz = z + rng() * step, c = hole.idx(px, pz);
    if (c < 0 || !want(c, px, pz, rng)) continue;
    P.push(px, hole.y(px, pz), pz, rng() * 6.28); Q.push(...extra(rng));
  }
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4));
  g.instanceCount = P.length / 4;
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true;
  return m;
}
const crossed = (n = 2) => mergeGeometries(Array.from({ length: n }, (_, i) => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateY(i / n * Math.PI); return g; }));

export function createFlowers(hole) {
  const mat = cardsMaterial(flowerTexture(), 'flowers', /* glsl */`
    Cell c = cellAt(aP.xz); float up = c.kind > .5 && c.kind < 2.5 ? c.h : 0.;
    float nearK = smoothstep(.5, 1.1, distance(cameraPosition.xz, aP.xz)); float s = (.13 + .07 * aS.x) * nearK, ca = cos(aP.w), sa = sin(aP.w); vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * s;
    float sway = sin(uTime * 1.9 + aP.x + aP.z * .7) * .05 * up;
    vec3 transformed = aP.xyz + q + vec3(sway, up * (.6 + .27 * aS.x) - s * .3, sway * .6);
    if (up < .12) transformed.y -= 9.;
    vMapUv = vec2((uv.x + aS.y) * .25, uv.y); vTint = vec3(1.15);
  `);
  return scatter(hole, crossed(), mat, 2.6, (c, x, z, r) => (hole.kind[c] === K.WEED || hole.kind[c] === K.TALL) && noise2(x * 0.28, z * 0.28, hole.def.seed + 71) > 0.42 + r() * 0.35,
    (r) => { const k = r(); return [r(), hole.def.look === 'dusk' ? 3 : k < 0.38 ? 0 : k < 0.72 ? 1 : k < 0.87 ? 2 : 3, 0, 0]; }, 13);
}

const brambleTexture = () => canvasTexture(256, 256, (c) => {
  const r = makeRng(3);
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
export function createBrambles(hole) {
  const mat = cardsMaterial(brambleTexture(), 'brambles', /* glsl */`
    Cell c = cellAt(aP.xz); float up = c.kind > 2.5 && c.kind < 3.5 ? c.h : 0.;
    float ca = cos(aP.w), sa = sin(aP.w), s = .95 + .5 * aS.x; vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
    vec3 transformed = aP.xyz + q * vec3(s * 1.15, up * (.6 + .95 * aS.x * aS.x), s * 1.15); transformed.x += sin(uTime * 1.3 + aP.x) * .03 * position.y;
    if (up < .06) transformed.y -= 9.; vTint = mix(vec3(.55), vec3(1.15), position.y); vTint = mix(vTint, vec3(1.5, 1.6, 1.7), uSnow * position.y * .6);
  `);
  return scatter(hole, crossed(3), mat, 4.2, (c) => hole.kind[c] === K.BRAMBLE, (r) => [r(), 0, 0, 0], 17);
}
export function createLilies(hole) {
  const tex = canvasTexture(128, 128, (c) => { c.fillStyle = '#4f9440'; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 58, 0.35, 6.0); c.fill(); c.strokeStyle = '#7fc05c'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(0.5 + i * 0.66) * 54, 64 + Math.sin(0.5 + i * 0.66) * 54); c.stroke(); } });
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const mat = cardsMaterial(tex, 'lilies', /* glsl */`
    float ca = cos(aP.w), sa = sin(aP.w), s = .35 + .5 * aS.x; vec3 transformed = vec3(aP.x + (position.x * ca - position.z * sa) * s, -.085 + sin(uTime + aP.x) * .008, aP.z + (position.x * sa + position.z * ca) * s); vTint = vec3(1.05);`);
  return scatter(hole, g, mat, 0.35, (c, x, z, r) => hole.surface[c] === S.WATER && noise2(x * 0.3, z * 0.3, 5) > 0.55 && r() < 0.7, (r) => [r(), 0, 0, 0], 19);
}

// ---- Trees and bushes: leaf cards wrapped round soft blobs, lit as if the blob were solid.
const leafTexture = () => canvasTexture(256, 256, (c) => {
  const r = makeRng(8);
  for (let i = 0; i < 170; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 100, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 9 + r() * 11; c.save(); c.translate(x, y); c.rotate(r() * 6.3);
    const v = Math.floor(168 + r() * 87); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.75, 0, 0, s); c.quadraticCurveTo(-s * 0.75, 0, 0, -s); c.fill(); c.restore();
  }
});
function foliage(blobs, cards, size, seed) {
  const r = makeRng(seed), geos = [], v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const [x, y, z, R, squash = 0.85] of blobs) for (let i = 0; i < cards; i++) {
    v.set(r() - 0.5, r() * 0.95 - 0.4, r() - 0.5).normalize();
    const g = new THREE.PlaneGeometry(size * R, size * R); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(v.x + (r() - 0.5) * 0.9, v.y + (r() - 0.5) * 0.9, v.z + (r() - 0.5) * 0.9).normalize());
    g.rotateZ(r() * 6.28); g.applyQuaternion(q); const d = R * (0.62 + r() * 0.3); g.translate(x + v.x * d, y + v.y * d * squash, z + v.z * d);
    const n = g.attributes.normal; for (let k = 0; k < 4; k++) n.setXYZ(k, v.x, v.y * 0.8 + 0.35, v.z);
    // Inner and lower cards are darker, which reads as depth.
    const shade = 0.7 + 0.4 * (v.y * 0.5 + 0.5), col = new Float32Array(12).fill(shade); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g);
  }
  return mergeGeometries(geos);
}
const trunkOf = (h, r, branches) => mergeGeometries([part(cyl(r * 0.55, r, h, 9), '#6b5140', { p: [0, h / 2, 0] }), part(cyl(r * 0.95, r * 1.7, h * 0.12, 9), '#5d4636', { p: [0, h * 0.05, 0] }),
  ...branches.map(([a, y, l]) => part(cyl(r * 0.16, r * 0.34, l, 6), '#6b5140', { p: [Math.cos(a) * l * 0.36, y + l * 0.34, Math.sin(a) * l * 0.36], r: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8] }))]);

export function createTrees(hole, look) {
  const group = new THREE.Group(), rng = makeRng(hole.def.seed + 23), winter = hole.def.look === 'winter';
  const map = leafTexture();
  const mat = patch(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true }), {
    key: 'foliage', vertexHead: 'varying float vUp;', fragmentHead: 'varying float vUp;',
    vertex: { begin_vertex: '#include <begin_vertex>\n vUp = normal.y; vec3 wp = (instanceMatrix * vec4(position, 1.)).xyz; transformed.x += sin(uTime * 1.1 + wp.x * .4 + wp.y * .5) * .045; transformed.y += sin(uTime * 1.6 + wp.z * .6) * .03;' },
    fragment: { color_fragment: `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, ${glc('#f3f8fc')} * .95, uSnow * smoothstep(.1, .75, vUp));`, normal_fragment_begin: 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' },
  });
  const kinds = [
    { trunk: trunkOf(4.6, 0.3, [[0.4, 2.6, 2.4], [2.6, 2.9, 2.2], [4.6, 3.1, 2]]), leaf: foliage([[0, 6.1, 0, 2.5], [1.9, 5, 0.6, 1.8], [-1.7, 5.2, -0.8, 1.9], [0.3, 4.7, 1.9, 1.7], [-0.4, 7.4, -0.3, 1.8]], 26, 0.98, 1), w: 5 },
    { trunk: trunkOf(6, 0.22, [[1, 4, 1.6], [3.8, 4.4, 1.5]]), leaf: foliage([[0, 7.2, 0, 1.7, 1.3], [0.4, 5.6, 0.4, 1.6, 1.1], [-0.4, 8.8, -0.2, 1.3, 1.2], [-0.5, 4.8, -0.3, 1.2]], 26, 1.02, 2), w: 4 },
    { trunk: trunkOf(3.4, 0.36, [[0, 1.8, 2.8], [2, 2, 2.6], [4.2, 1.9, 2.7]]), leaf: foliage([[2, 4.2, 0, 1.9, 0.7], [-1.4, 4.4, 1.6, 1.9, 0.7], [-0.9, 4.3, -1.8, 1.9, 0.7], [0.1, 5.2, 0, 2.2, 0.7]], 28, 0.98, 3), w: 3 },
    { trunk: trunkOf(8, 0.24, []), leaf: mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => foliage([[0, 2 + i * 1.25, 0, 2.3 - i * 0.33, 0.45]], 20, 0.95, 20 + i))), w: 3, pine: true },
  ];
  const bush = foliage([[0, 0.55, 0, 0.95], [0.75, 0.42, 0.25, 0.7], [-0.6, 0.42, -0.3, 0.75]], 12, 1.15, 4);
  const spots = kinds.map(() => []), bushes = [];
  const w = hole.W / 4, h = hole.H / 4, taken = [];
  for (let t = 0; t < 2600; t++) {
    const x = hole.x0 - 26 + rng() * (w + 52), z = hole.z0 - 26 + rng() * (h + 52), e = -hole.edge(x, z);
    if (e < 2.6 || e > 34 || (z > 1 && Math.abs(x) < 5 && e < 9)) continue;
    const near = e < 9 ? 3.1 : 4.2; if (taken.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < near * near)) continue;
    taken.push([x, z]); if (taken.length > 330) break;
    let pickW = rng() * 15, k = 0; while ((pickW -= kinds[k].w) > 0) k++;
    if (winter && rng() < 0.45) k = 3;
    spots[k].push([x, z, 0.8 + rng() * 0.55, rng() * 6.28]);
  }
  for (let t = 0; t < 1500; t++) {
    const x = hole.x0 + rng() * w, z = hole.z0 + rng() * h, e = -hole.edge(x, z); if (e < 0.75 || e > 3.4 || (z > 2 && Math.abs(x) < 3)) continue;
    if (bushes.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 1.7)) continue; bushes.push([x, z, 0.75 + rng() * 0.75, rng() * 6.28]);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const place = (list, geo, material, tint, cast) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([x, z, s, r], i) => {
      M.compose(new THREE.Vector3(x, hole.farY(x, z) - 0.1, z), Q.setFromAxisAngle(up, r), new THREE.Vector3(s, s * (0.9 + (r % 1) * 0.25), s)); m.setMatrixAt(i, M);
      if (tint) m.setColorAt(i, tint(i));
    });
    m.castShadow = cast; m.receiveShadow = false; m.computeBoundingSphere(); group.add(m);
  };
  const shades = look.tree;
  spots.forEach((list, k) => {
    const near = list, tint = (i) => C.set(winter ? (kinds[k].pine ? '#4b7058' : '#8a9a86') : kinds[k].pine ? '#5f8a58' : shades[(i * 7 + k) % 3]).multiplyScalar(0.92 + ((i * 37) % 10) * 0.025);
    place(near, kinds[k].trunk, propMaterial, null, true); place(near, kinds[k].leaf, mat, tint, true);
  });
  place(bushes, bush, mat, (i) => C.set(winter ? '#6d8a70' : hole.def.look === 'dusk' ? ['#b0562a', '#8f7a30', '#6f6a34'][i % 3] : ['#6f9548', '#86a552', '#5f864a'][i % 3]), false);
  return group;
}
