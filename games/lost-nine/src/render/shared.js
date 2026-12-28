import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** A hex colour as a GLSL vec3 in the renderer's working space. */
export const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

/** Shared by everything that reads the picture of the course on the graphics card (see ground.js). */
export const gridUniforms = {
  uState: { value: null }, uFull: { value: null }, uLand: { value: null }, uGrid: { value: new THREE.Vector4(0, 0, 4, 0) }, uGridSize: { value: new THREE.Vector2(1, 1) }, uLandAt: { value: new THREE.Vector4(0, 0, 1, 1) },
  uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, /** how much room the machine takes */ uGirth: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
  /** A ring of light that runs out from here when a hole is finished: x, z, radius. */
  uWave: { value: new THREE.Vector3(0, 0, -99) }, /** 0 wild to 1 restored, by hole number */ uBloom: { value: new Array(12).fill(0) }, uPonds: { value: [new THREE.Vector3(0, 0, -9), new THREE.Vector3(0, 0, -9)] },
};

export const GRID_GLSL = /* glsl */`
uniform sampler2D uState, uFull, uLand; uniform vec4 uGrid, uLandAt; uniform vec2 uGridSize; uniform float uTime, uGirth, uBloom[12]; uniform vec3 uPlayer, uSunDir, uSunCol, uWave, uPonds[2];
struct Cell { float h; float dir; float kind; float surf; float full; float own; };
Cell cellAt(vec2 xz) {
  ivec2 c = ivec2(floor((xz - uGrid.xy) * uGrid.z));
  Cell o; o.h = 0.; o.dir = 0.; o.kind = 0.; o.surf = 0.; o.full = 0.; o.own = 0.;
  if (c.x < 0 || c.y < 0 || c.x >= int(uGridSize.x) || c.y >= int(uGridSize.y)) return o;
  vec4 s = texelFetch(uState, c, 0) * 255.;
  o.h = s.r * .01; o.dir = s.g / 256. * 6.28318; o.kind = mod(floor(s.b + .5), 16.); o.surf = floor((s.b + .5) / 16.); o.own = floor(s.a + .5); o.full = texelFetch(uFull, c, 0).r * 2.55;
  return o;
}
/** Height of the land, and metres inside the open ground (negative in the woods). */
vec2 landAt(vec2 xz) { return texture(uLand, (xz - uLandAt.xy + .5) / uLandAt.zw).rg; }
int holeNear(vec2 xz) { return int(texelFetch(uLand, clamp(ivec2(floor(xz - uLandAt.xy + .5)), ivec2(0), ivec2(uLandAt.zw) - 1), 0).b + .5); }
float waveAt(vec2 xz) { float d = distance(xz, uWave.xy) - uWave.z; return smoothstep(-5., 0., d) * smoothstep(1.2, 0., d); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
`;

/** Add code to a built-in material while keeping its lights, shadows and fog. */
export function patch(material, { vertexHead = '', fragmentHead = '', vertex = {}, fragment = {}, uniforms = {}, key }) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gridUniforms, uniforms);
    sh.vertexShader = GRID_GLSL + vertexHead + '\n' + sh.vertexShader;
    sh.fragmentShader = GRID_GLSL + fragmentHead + '\n' + sh.fragmentShader;
    for (const k in vertex) sh.vertexShader = sh.vertexShader.replace(`#include <${k}>`, vertex[k]);
    for (const k in fragment) sh.fragmentShader = sh.fragmentShader.replace(`#include <${k}>`, fragment[k]);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// ---- Building props out of simple shapes, merged into one mesh each.
const tmp = new THREE.Color();
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : s)));
  g.applyMatrix4(m);
  if (m.determinant() < 0) { g = g.clone(); }
  tmp.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const cap = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 4, n);
export const torus = (r, t, a = Math.PI * 2, n = 18) => new THREE.TorusGeometry(r, t, 8, n, a);
/** A tube between two points. */
export function rod(a, b, r, color, n = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return part(g, color, { p: [m.x, m.y, m.z] });
}
export const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 });
export function mesh(parts, { shadow = true, material = propMaterial } = {}) {
  const m = new THREE.Mesh(mergeGeometries(parts), material);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

export function canvasTexture(w, h, draw, { mip = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = mip;
  if (!mip) t.minFilter = THREE.LinearFilter;
  return t;
}
