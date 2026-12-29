import * as THREE from 'three';
import { grain, stuffOf } from './stuff.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Distance softens everything a little, and glows towards the sun. */
const hazeSun = new THREE.Vector3(0, 0.5, -0.8); hazeSun.clone = () => hazeSun; // Every material shares this one, so the glow can follow the sun
export const HAZE = /* glsl */`uniform vec3 uHazeSun; vec4 hazeOf(vec3 to, vec3 fog, float near, float far) { float d = length(to), k = 1. - exp(-pow(max(d - near * .2, 0.) / (far * .62), 1.5)), s = max(dot(to / max(d, .01), uHazeSun), 0.); return vec4(mix(fog * vec3(.86, .95, 1.06), vec3(1.25, 1.08, .8), pow(s, 5.) * .75), clamp(k, 0., .94)); }`;
for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms.fogColor) lib.uniforms.uHazeSun = { value: hazeSun };
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogTo;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogTo = mvPosition.xyz * mat3(viewMatrix);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec3 vFogTo;\n ${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n vec4 haze = hazeOf(vFogTo, fogColor, fogNear, fogFar); gl_FragColor.rgb = mix(gl_FragColor.rgb, haze.rgb, haze.a);\n#endif';

/** A hex colour as a GLSL vec3 in the renderer's working space. */
export const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

/** Shared by everything that reads the picture of the course on the graphics card (see ground.js). */
export const gridUniforms = {
  uState: { value: null }, uFull: { value: null }, uLand: { value: null }, uGrid: { value: new THREE.Vector4(0, 0, 4, 0) }, uGridSize: { value: new THREE.Vector2(1, 1) }, uLandAt: { value: new THREE.Vector4(0, 0, 1, 1) },
  uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, /** how much room the machine takes */ uGirth: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uHazeSun: { value: hazeSun }, /** how wet the ground is after rain */ uWet: { value: 0 }, /** 1 on a course by the sea */ uShore: { value: 0 },
  /** A ring of light that runs out from here when a hole is finished: x, z, radius. */
  uWave: { value: new THREE.Vector3(0, 0, -99) }, /** 0 wild to 1 restored, by hole number */ uBloom: { value: new Array(40).fill(0) }, /** how much of a hole is being watered */ uLush: { value: new Array(40).fill(0) }, uPonds: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -9)) },
};

export const GRID_GLSL = /* glsl */`
uniform sampler2D uState, uFull, uLand; uniform vec4 uGrid, uLandAt; uniform vec2 uGridSize; uniform float uTime, uGirth, uWet, uShore, uBloom[40], uLush[40]; uniform vec3 uPlayer, uSunDir, uSunCol, uWave, uPonds[4];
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
/** How deep in the shade of trees and walls: 0 open, 1 dark. */
float shadeAt(vec2 xz) { return 1. - texture(uLand, (xz - uLandAt.xy + .5) / uLandAt.zw).a; }
int holeNear(vec2 xz) { return int(texelFetch(uLand, clamp(ivec2(floor(xz - uLandAt.xy + .5)), ivec2(0), ivec2(uLandAt.zw) - 1), 0).b + .5); }
float waveAt(vec2 xz) { float d = distance(xz, uWave.xy) - uWave.z; return smoothstep(-5., 0., d) * smoothstep(1.2, 0., d); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p);
/** The shadows of clouds, crossing the course. */
float cloudAt(vec2 xz) { return 1. - .3 * smoothstep(.5, .72, vnoise(xz * .017 + uTime * vec2(.011, .006)) * .75 + vnoise(xz * .05 - uTime * .012) * .25); }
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
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], stuff = undefined } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.computeBoundingBox();
  const kind = stuff ?? stuffOf(color), P = g.attributes.position, U = g.attributes.uv, made = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const [across, along] = grain(geo, P.getX(i), P.getY(i), P.getZ(i), U?.getX(i) ?? 0, U?.getY(i) ?? 0); made[i * 3] = kind; made[i * 3 + 1] = across; made[i * 3 + 2] = along; }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : s)));
  g.applyMatrix4(m);
  if (m.determinant() < 0) { g = g.clone(); }
  tmp.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('stuff', new THREE.BufferAttribute(made, 3));
  return g;
}
/** A block with softened edges. Small softening needs only one step: planks and posts are most of what is built here. */
export const box = (w, h, d, r = 0.03) => { const e = Math.min(r, w / 2.01, h / 2.01, d / 2.01); return new RoundedBoxGeometry(w, h, d, e > 0.055 ? 2 : 1, e); };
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
/** A flat shape cut from sheet, `t` thick with softened edges. Points are [forward, up] and it stands on edge, facing sideways. */
export function plate(points, t, color, { p, r, bevel = Math.min(0.004, t * 0.45), hole = null } = {}) {
  const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))); if (hole) s.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const d = Math.max(0.0005, t - bevel * 2), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -d / 2); g.rotateY(Math.PI / 2); return part(g, color, { p, r });
}
/** A bent bar or pipe through these points. */
export const bent = (points, r, color, n = 8, steps = points.length * 5) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), steps, r, n), color);
/** Anything painted in one of these two colours is laid in blocks, with mortar between them. */
export const STONE = '#aaa594', PALE = '#cbb893';
/** Which way the camera points, for reflections: set before the world is drawn and again before the tool in your hands. */
export const LOOK = new THREE.Matrix3();
/** Paint, wood and tin: a little grain, a little wear, and a cool edge where the sky catches it. */
const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 }), PROPS = {
  key: 'props', vertexHead: 'attribute vec3 stuff; varying vec3 vOwn, vFace, vStuff;', vertex: { begin_vertex: '#include <begin_vertex>\n vOwn = position; vFace = normal; vStuff = stuff;' },
  // The sky and the ground as a polished thing would see them, without photographing either.
  fragmentHead: `varying vec3 vOwn, vFace, vStuff; uniform mat3 uLook; int made; vec3 tint; float fine;
    vec3 mirrored(vec3 d, float rough) {
      float day = clamp(dot(uSunCol, vec3(.4)), .18, 1.), edge = mix(.03, .3, rough); vec3 up = mix(vec3(.62, .78, .92), vec3(.13, .3, .62), smoothstep(0., .9, d.y)), low = mix(vec3(.2, .24, .11), vec3(.05, .06, .025), smoothstep(0., -.7, d.y));
      vec2 q = d.xz / (abs(d.y) + .35); up = mix(up, vec3(1.), smoothstep(.5, .75, vnoise(q * 2.2 + 3.)) * .6 * (1. - rough)); low *= .7 + .6 * vnoise(q * 5.);
      vec3 c = mix(low, up, smoothstep(-edge, edge, d.y)) * day; return c + uSunCol * pow(max(dot(d, uSunDir), 0.), mix(180., 14., rough)) * mix(5., .7, rough);
    }`,
  fragment: {
    color_fragment: `#include <color_fragment>
      vec2 g1 = vOwn.xy * vec2(3.1, 2.6) + vOwn.z * vec2(2.3, 3.7); float wear = vnoise(g1) * .6 + vnoise(g1 * 3.7) * .4, streak = vnoise(vec2(vOwn.x * 31. + vOwn.z * 27., vOwn.y * 3.1)), near = smoothstep(16., 3., length(vViewPosition));
      if (min(distance(vColor.rgb, ${glc(STONE)}), distance(vColor.rgb, ${glc(PALE)})) < .003) {
        vec3 fn = abs(vFace); vec2 q = fn.y > .7 ? vOwn.xz : fn.x > fn.z ? vOwn.zy : vOwn.xy; q = q * vec2(1.75, 3.1) + (vnoise(q * 5.) - .5) * .09; float row = floor(q.y); q.x += hash12(vec2(row, 3.)) * 5.; q.x *= .8 + .45 * hash12(vec2(row, 8.));
        vec2 id = floor(q), f = fract(q), e = min(f, 1. - f) * vec2(.57, .32); float tone = hash12(id + 2.), gap = smoothstep(.012, .04, min(e.x, e.y));
        diffuseColor.rgb *= mix(vec3(.5, .5, .47), (.8 + .4 * tone) * mix(vec3(1.06, 1., .9), vec3(.92, .97, 1.04), hash12(id + 7.)), gap) * (.94 + .12 * f.y); float lichen = smoothstep(.62, .8, vnoise(q * 1.3 + 5.)); diffuseColor.rgb = mix(diffuseColor.rgb, ${glc('#8f9455')}, lichen * .4);
      }
      made = int(vStuff.x + .5); tint = diffuseColor.rgb; fine = smoothstep(5., .8, length(vViewPosition)); float u = vStuff.y, v = vStuff.z;
      if (made == 2) { float ring = vnoise(vec2(u * 95. + vnoise(vec2(u * 9., v * 2.)) * 5., v * 5.)), pore = vnoise(vec2(u * 620., v * 26.)); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.62, .56, .5), vec3(1.16, 1.13, 1.06), ring), .35 + .5 * fine); diffuseColor.rgb *= 1. - .28 * fine * smoothstep(.62, .85, pore); }
      else if (made == 6) { vec2 q = vec2(u, v) * 26.; vec2 b = abs(fract(q) - .5); float wide = smoothstep(.23, .2, b.x) + smoothstep(.23, .2, b.y), thin = step(.46, b.x) + step(.46, b.y); diffuseColor.rgb = mix(diffuseColor.rgb * 1.08, vec3(.045, .1, .2), wide * .42); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .74, .58), min(thin, 1.) * .55); diffuseColor.rgb *= 1. - .22 * fine * step(.5, fract((u + v) * 420.)); }
      else if (made == 5) { diffuseColor.rgb *= .8 + .34 * vnoise(vOwn.xy * 60. + vOwn.z * 47.) * (.6 + .4 * vnoise(vOwn.zx * 210.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .5, .44), smoothstep(.55, .8, vnoise(vOwn.xz * 24. + vOwn.y * 31.)) * .5); }
      else if (made == 3) diffuseColor.rgb *= .85 + .5 * vnoise(vOwn.xy * 90. + vOwn.z * 70.);
      else if ((made >= 8 && made <= 10) || made == 13) { float round_ = u, up = v;
        if (made == 10) { float k = smoothstep(.42, .47, abs(fract(up * 11.) - .5) * 2. * .93); diffuseColor.rgb = mix(vec3(.82, .78, .68), diffuseColor.rgb, k); }
        if (made == 13) { vec2 q = vec2(round_ * 21., up * 17.), f = abs(fract(q) - .5); float n = smoothstep(.27, .23, f.x) + smoothstep(.27, .23, f.y); diffuseColor.rgb *= 1.12 - .27 * n; vec2 ln = smoothstep(.035, .015, abs(f - .38)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .74, .6), .34 * max(ln.x, ln.y)); }
        if (made == 9) { vec2 q = vec2(round_ * 13.4, up * 8.); vec2 d = vec2(q.x + q.y, q.x - q.y); float chk = step(.5, fract(d.x * .5)) + step(.5, fract(d.y * .5)); vec3 base = diffuseColor.rgb; diffuseColor.rgb = chk < .5 ? base * .55 : chk > 1.5 ? mix(base, vec3(.8, .75, .62), .55) : base; vec2 l = abs(fract(d * .5 + .25) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .8, .7), .6 * (1. - smoothstep(.008, .022, min(l.x, l.y)))); }
        diffuseColor.rgb *= .93 + .14 * vnoise(vec2(round_ * 60., up * 60.)); diffuseColor.rgb *= 1. - .1 * fine * step(.5, fract(up * 330.)) * (1. - .5 * step(.5, fract(round_ * 260.))); }
      else if (made == 11) diffuseColor.rgb *= .74 + .5 * vnoise(vec2(u * 137., v * 9.)) * (.7 + .5 * vnoise(vec2(u * 420., v * 14.)));
      diffuseColor.rgb *= made >= 7 ? 1. : .86 + .24 * wear + (streak - .5) * .16 * near; diffuseColor.rgb *= 1. / (1. + .55 * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))) * 1.1;`,
    roughnessmap_fragment: 'float roughnessFactor = clamp((made == 1 ? .34 : made == 4 ? .4 : made == 3 || made == 5 ? .85 : made == 6 || (made >= 8 && made <= 11) || made == 13 ? 1. : made == 7 ? .58 : made == 12 ? .2 : roughness) + (made >= 7 ? 0. : (wear - .5) * .35), .12, 1.);',
    // Bare metal shows the sky and almost nothing of itself; good paint shows a little of it at the edges.
    lights_physical_fragment: `if (made == 1 || made == 4) { vec3 V = normalize(vViewPosition), n = normal; float scratch = (vnoise(vec2(vStuff.y * 900., vStuff.z * 14.)) - .5) * fine; if (made == 1) n = normalize(n + scratch * .16);
        vec3 R = uLook * reflect(-V, n); float fr = pow(1. - max(dot(V, n), 0.), 5.), grime = smoothstep(.45, .8, wear);
        if (made == 1) { diffuseColor.rgb *= mix(.3, .8, grime); totalEmissiveRadiance += mirrored(R, .22 + grime * .5) * min(tint * 1.25, vec3(1.)) * mix(.62 + .3 * fr, .18, grime); }
        else { totalEmissiveRadiance += mirrored(R, .12 + grime * .5) * (.045 + .75 * fr) * (1. - grime * .7); } }
      #include <lights_physical_fragment>`,
    emissivemap_fragment: 'float rim = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.5); totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, .72, .95) * (made == 1 ? 0. : rim * .5); if (made == 7) totalEmissiveRadiance += diffuseColor.rgb * vec3(.3, .13, .07) * (.35 + .65 * rim) * clamp(dot(uSunCol, vec3(.4)), .2, 1.);',
  }, uniforms: { uLook: { value: LOOK } },
};
export const propMaterial = patch(paint(), PROPS);
/** The same paint and wood under warm lamps, for the rooms of the clubhouse. `LAMPS` are [x, z] in the building's own metres. */
export const LAMPS = [[3.6, 1.2], [5.5, 1.2], [4, -3.2], [0, -3.2], [-4, -3.2], [-4.9, 1.1], [0, 1]];
export const roomMaterial = patch(paint(), { ...PROPS, key: 'rooms', fragment: { ...PROPS.fragment, emissivemap_fragment: `float lit = 0.; ${LAMPS.map(([x, z]) => `{ vec3 to = vec3(${x.toFixed(2)}, 2.7, ${z.toFixed(2)}) - vOwn; lit += (.35 + .65 * max(dot(normalize(vFace), normalize(to)), 0.)) / (1. + dot(to, to) * .34); }`).join(' ')} totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .74, .42) * min(lit, 1.4) * .85;` } });
roomMaterial.dispose = () => {}; // Kept for the whole visit: every rebuild of the clubhouse uses it again
export function mesh(parts, { shadow = true, material = propMaterial } = {}) {
  const m = new THREE.Mesh(mergeGeometries(parts), material);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

/** Melts everything painted that never moves again into one piece, so a parked machine is one drawing instead of forty. */
export function still(g) {
  g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), bits = [], gone = [];
  g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material !== propMaterial) return; for (let q = o; q && q !== g.parent; q = q.parent) if (!q.visible) return; let c = o.geometry.clone(); if (c.index) c = c.toNonIndexed(); for (const k in c.attributes) if (!['position', 'normal', 'color', 'stuff'].includes(k)) c.deleteAttribute(k); if (!c.attributes.stuff) c.setAttribute('stuff', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 3), 3)); bits.push(c.applyMatrix4(back.clone().multiply(o.matrixWorld))); gone.push(o); });
  if (bits.length < 2) return g; const all = mergeGeometries(bits); if (!all) return g; const one = new THREE.Mesh(all, propMaterial); one.castShadow = one.receiveShadow = true; for (const o of gone) { o.geometry.dispose(); if (o.children.length) o.geometry = new THREE.BufferGeometry(); else o.removeFromParent(); } g.add(one); return g;
}

export function canvasTexture(w, h, draw, { mip = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = mip;
  if (!mip) t.minFilter = THREE.LinearFilter;
  return t;
}

/** The colour of a lit window, and a small light that is only worth drawing close to. */
export const LIT = '#ffdf9a';
export const lamp = (x, y, z, r = 0.1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: LIT })); m.position.set(x, y, z); m.userData.lamp = true; return m; };
