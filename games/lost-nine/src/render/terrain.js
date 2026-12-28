import * as THREE from 'three';
import { glc, patch } from './shared.js';

const SIZE = 40, N = SIZE + 1;

const GROUND = /* glsl */`
  vec2 xz = vWorld.xz;
  float n2 = vnoise(xz * 5.), n1 = vnoise(xz * .9), n3 = vnoise(xz * 22.);
  vec2 jit = vec2(vnoise(xz * 11.), vnoise(xz * 11. + 40.)) - .5;
  Cell c = cellAt(xz + jit * .2);
  vec3 vdir = normalize(vec3(vWorld.x - cameraPosition.x, 0., vWorld.z - cameraPosition.z));
  vec2 mow = vec2(-sin(c.dir), -cos(c.dir));
  float along = dot(mow, vdir.xz), left = c.full > 0. ? c.h / c.full : 0., bloom = uBloom[int(c.own)];
  vec3 col, forest = mix(${glc('#5f6d38')}, ${glc('#808a48')}, n1 * .6 + n2 * .4);
  // Last year's leaves, thicker under the trees.
  float litter = smoothstep(.5, .75, vnoise(xz * 2.3) * .6 + n3 * .4); forest = mix(forest, mix(${glc('#8d6a3a')}, ${glc('#6b4e2e')}, n3), litter * .6);
  if (c.surf < .5) col = forest;
  else if (c.surf > 7.5) {
    vec3 dirt = mix(${glc('#a58b62')}, ${glc('#c4ab7e')}, n2 * .5 + n3 * .5); float wear = smoothstep(.62, .35, vnoise(xz * 1.7));
    col = mix(mix(forest, ${glc('#7d8a48')}, .5), dirt, .35 + .65 * wear); col = mix(col, ${glc('#8a7550')}, step(.9, hash12(floor(xz * 9.))) * .35);
  }
  else if (c.surf > 4.5 && c.surf < 5.5) {
    float perp = dot(xz, vec2(mow.y, -mow.x)) + (n2 - .5) * .03;
    float line = smoothstep(.15, .85, abs(fract(perp * 6.) - .5) * 2.);
    vec3 clean = mix(${glc('#e2c892')}, ${glc('#f6e6bf')}, line * .8 + n3 * .2);
    vec3 dirty = mix(${glc('#8f7d4e')}, ${glc('#6d7a37')}, smoothstep(.35, .7, n2 + n1 * .3));
    col = mix(clean, dirty, smoothstep(.05, .95, left));
  } else if (c.surf > 5.5 && c.surf < 6.5) {
    // The bed: silt, stones, and light wandering over it.
    float cx = vnoise(xz * 2.6 + uTime * .25), cy = vnoise(xz * 2.6 - uTime * .2 + 9.); float light = smoothstep(.12, .0, abs(cx - cy));
    col = mix(${glc('#5a5236')}, ${glc('#8b7f56')}, n2 * .6 + n3 * .4) * (1. + light * .55);
  } else if (c.surf > 6.5) {
    vec2 q = xz * vec2(1.15, 1.6); q.x += step(.5, fract(q.y * .5)) * .5;
    vec2 id = floor(q), f = fract(q); float r = hash12(id);
    float gap = smoothstep(0., .07, min(min(f.x, 1. - f.x) / 1.4, min(f.y, 1. - f.y)));
    vec3 stone = mix(${glc('#cfc6b4')}, ${glc('#b3b9bd')}, r); stone = mix(stone, ${glc('#d9b99a')}, step(.82, r)) * (.86 + .2 * n3);
    stone = mix(${glc('#8c8671')}, stone, gap);
    vec3 muck = mix(${glc('#3f3a24')}, ${glc('#56602b')}, n2) * (.8 + .3 * n3);
    col = mix(stone, muck, smoothstep(0., .34, left) * .55 + smoothstep(.34, 1., left) * .43);
  } else {
    vec3 soil = mix(${glc('#5c5a2c')}, ${glc('#6f7a35')}, n2);
    bool green = c.surf > 1.5 && c.surf < 2.5; bool tee = c.surf > 2.5 && c.surf < 3.5; bool fringe = c.surf > 3.5 && c.surf < 4.5;
    vec3 turf = green ? ${glc('#93b160')} : tee ? ${glc('#8aab59')} : fringe ? ${glc('#698547')} : ${glc('#7c9e4f')};
    float stripe = green ? smoothstep(-.25, .25, along) * .34 - .17 : fringe ? 0. : smoothstep(-.3, .3, along) * .46 - .23;
    turf *= 1. + stripe; turf *= .9 + .14 * n1 + .1 * n3;
    // A finished hole has been fed and watered, and looks it.
    turf = mix(turf * vec3(1.02, .97, .86), turf * vec3(.97, 1.07, .92), bloom);
    float uncut = smoothstep(.02, .16, c.h);
    col = mix(turf, soil * .62, uncut);
  }
  // Mud at the water's edge.
  for (int i = 0; i < 2; i++) { float d = distance(xz, uPonds[i].xy) - uPonds[i].z * 1.3; if (d < 0.) { float wet = smoothstep(.2, -.05, vWorld.y + (n2 - .5) * .12); col = mix(col, mix(${glc('#5b4a30')}, ${glc('#7b6844')}, n3), wet * (c.surf > 5.5 && c.surf < 6.5 ? .35 : .8)); } }
  col += waveAt(xz) * vec3(.5, .42, .18);
  diffuseColor.rgb = col;
`;

/** One set of triangles per level of detail, with a skirt round the edge to hide the joins. */
function levels() {
  const rim = [];
  for (let i = 0; i < N; i++) rim.push(i); for (let j = 1; j < N; j++) rim.push(j * N + N - 1); for (let i = N - 2; i >= 0; i--) rim.push((N - 1) * N + i); for (let j = N - 2; j > 0; j--) rim.push(j * N);
  return { rim, sets: [1, 2, 4, 8].map((s) => {
    const ix = []; for (let j = 0; j < SIZE; j += s) for (let i = 0; i < SIZE; i += s) { const a = j * N + i, b = a + s, c = a + s * N, d = c + s; ix.push(a, c, b, b, c, d); }
    const on = rim.map((v, k) => [v, N * N + k]).filter(([v]) => (v % N) % s === 0 && Math.floor(v / N) % s === 0);
    for (let k = 0; k < on.length; k++) { const [a, x] = on[k], [b, y] = on[(k + 1) % on.length]; ix.push(a, b, x, b, y, x); }
    return new THREE.BufferAttribute(new Uint16Array(ix), 1);
  }) };
}

export function createTerrain(world) {
  const { rim, sets } = levels(), group = new THREE.Group(), chunks = [];
  const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'ground', vertexHead: 'varying vec3 vWorld;', fragmentHead: 'varying vec3 vWorld;',
    vertex: { begin_vertex: '#include <begin_vertex>\n vWorld = position;' }, fragment: { color_fragment: GROUND, normal_fragment_begin: 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' },
  });
  for (let z = world.z0; z < world.z0 + world.h - 1; z += SIZE) for (let x = world.x0; x < world.x0 + world.w - 1; x += SIZE) {
    const P = new Float32Array((N * N + rim.length) * 3), Q = new Float32Array(P.length);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 3, px = x + i, pz = z + j; P[k] = px; P[k + 1] = world.y(px, pz); P[k + 2] = pz;
      const nx = world.y(px - 1, pz) - world.y(px + 1, pz), nz = world.y(px, pz - 1) - world.y(px, pz + 1), l = Math.hypot(nx, 2, nz); Q[k] = nx / l; Q[k + 1] = 2 / l; Q[k + 2] = nz / l;
    }
    rim.forEach((v, k) => { const o = (N * N + k) * 3; for (let a = 0; a < 3; a++) { P[o + a] = P[v * 3 + a]; Q[o + a] = Q[v * 3 + a]; } P[o + 1] -= 2.5; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(sets[0]); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); chunks.push({ g, x: x + SIZE / 2, z: z + SIZE / 2 });
  }
  return { group, lod(cam) { for (const c of chunks) { const d = Math.max(Math.abs(cam.x - c.x), Math.abs(cam.z - c.z)) - SIZE / 2, k = d < 14 ? 0 : d < 60 ? 1 : d < 130 ? 2 : 3; if (c.g.index !== sets[k]) c.g.setIndex(sets[k]); } } };
}
