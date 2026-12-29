import * as THREE from 'three';
import { canvasTexture, glc, patch } from './shared.js';
import { makeRng } from '../sim/rng.js';
import { YARD } from '../data/course.js';
import { SEA_Y } from '../sim/world.js';

/** Short blades of grass, thousands of them, drawn once and laid over the whole course. Grey, so any turf can wear it. */
const bladeTexture = () => {
  const t = canvasTexture(1024, 1024, (c, W) => {
    const r = makeRng(41); c.fillStyle = '#6a6a6a'; c.fillRect(0, 0, W, W); c.lineCap = 'round';
    for (let i = 0; i < 26000; i++) {
      const x = r() * W, y = r() * W, a = r() * 6.283, l = 9 + r() * 17, up = i / 26000, v = Math.round(58 + up * 105 + (r() - 0.5) * 62); c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 1.3 + r() * 1.9;
      const dx = Math.cos(a) * l, dy = Math.sin(a) * l, bx = (r() - 0.5) * 9; for (const ox of [0, x + Math.abs(dx) + 9 > W ? -W : x - Math.abs(dx) - 9 < 0 ? W : null]) for (const oy of [0, y + Math.abs(dy) + 9 > W ? -W : y - Math.abs(dy) - 9 < 0 ? W : null]) { if (ox === null || oy === null) continue; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + dx / 2 + bx, y + oy + dy / 2 - bx, x + ox + dx, y + oy + dy); c.stroke(); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
};

const SIZE = 40, N = SIZE + 1;

const GROUND = /* glsl */`
  vec2 xz = vWorld.xz;
  // Two layings at different sizes, so the pattern never shows.
  float b1 = texture2D(uBlades, xz * .62).r, b2 = texture2D(uBlades, mat2(.8, .6, -.6, .8) * xz * .23).r, blade = b1 * .62 + b2 * .38, tuft = (b1 - .43) * .5;
  float n2 = vnoise(xz * 5.), n1 = vnoise(xz * .9), n3 = clamp(b1 * 1.9 - .35, 0., 1.);
  vec2 jit = (vec2(texture2D(uBlades, xz * .047).r, texture2D(uBlades, xz.yx * .053 + .37).r) - .43) * 1.7;
  float eye = distance(vWorld, cameraPosition), close = smoothstep(9., 2., eye); if (close > 0.) blade = mix(blade, texture2D(uBlades, mat2(.6, -.8, .8, .6) * xz * 1.35).r, close * .5);
  float shade = shadeAt(xz), detail = mix(1., .55, smoothstep(12., 60., eye));
  // Which surface wins here, by a soft vote of the four squares around: curves instead of steps.
  vec2 at = xz + jit * .05 + tuft * .1; Cell c = cellAt(at); float rim = 1.;
  if (eye < 38.) {
    // Close by, nine squares vote, so an edge is a drawn line and not a staircase.
    vec2 q = (at - uGrid.xy) * uGrid.z - .5, i = floor(q + .5), f = q - i; ivec2 o = clamp(ivec2(i), ivec2(1), ivec2(uGridSize) - 2); vec3 X = vec3(.5 * (.5 - f.x) * (.5 - f.x), .75 - f.x * f.x, .5 * (.5 + f.x) * (.5 + f.x)), Y = vec3(.5 * (.5 - f.y) * (.5 - f.y), .75 - f.y * f.y, .5 * (.5 + f.y) * (.5 + f.y));
    float V[8] = float[8](0., 0., 0., 0., 0., 0., 0., 0.); ivec2 W[8]; int most = 0; for (int m = -1; m < 2; m++) for (int n = -1; n < 2; n++) { int s = int((texelFetch(uState, o + ivec2(n, m), 0).b * 255. + .5) / 16.) & 7; if (V[s] == 0. || (n == 0 && m == 0)) W[s] = o + ivec2(n, m); V[s] += X[n + 1] * Y[m + 1]; if (V[s] > V[most]) most = s; }
    if (V[most] < .999) {
      // On an edge: look wider, and it comes out as a curve.
      for (int s = 0; s < 8; s++) V[s] = 0.; most = 0; float all = 0.; o = clamp(ivec2(i), ivec2(2), ivec2(uGridSize) - 3);
      for (int m = -2; m < 3; m++) for (int n = -2; n < 3; n++) { vec2 g = vec2(n, m) - f; float k = exp(-dot(g, g) * .42); int s = int((texelFetch(uState, o + ivec2(n, m), 0).b * 255. + .5) / 16.) & 7; if (V[s] == 0. || abs(m) + abs(n) < 2) W[s] = o + ivec2(n, m); V[s] += k; all += k; if (V[s] > V[most]) most = s; }
      V[most] /= all; c = cellAt((vec2(W[most]) + .5) / uGrid.z + uGrid.xy); rim = smoothstep(.5, .92, V[most]); }
  } else { vec2 q = (at - uGrid.xy) * uGrid.z - .5, i = floor(q), f = fract(q); vec4 w = vec4((1. - f.x) * (1. - f.y), f.x * (1. - f.y), (1. - f.x) * f.y, f.x * f.y); ivec2 o = clamp(ivec2(i), ivec2(0), ivec2(uGridSize) - 2);
    vec4 S = floor((vec4(texelFetch(uState, o, 0).b, texelFetch(uState, o + ivec2(1, 0), 0).b, texelFetch(uState, o + ivec2(0, 1), 0).b, texelFetch(uState, o + ivec2(1), 0).b) * 255. + .5) / 16.);
    if (S.x != S.y || S.y != S.z || S.z != S.w) { vec4 v = vec4(dot(w, vec4(equal(S, S.xxxx))), dot(w, vec4(equal(S, S.yyyy))), dot(w, vec4(equal(S, S.zzzz))), dot(w, vec4(equal(S, S.wwww)))); float top = max(max(v.x, v.y), max(v.z, v.w)); ivec2 k = top == v.x ? ivec2(0) : top == v.y ? ivec2(1, 0) : top == v.z ? ivec2(0, 1) : ivec2(1);
      c = cellAt((vec2(o + k) + .5) / uGrid.z + uGrid.xy); rim = smoothstep(.5, 1., top); } }
  vec3 vdir = normalize(vec3(vWorld.x - cameraPosition.x, 0., vWorld.z - cameraPosition.z));
  vec2 mow = vec2(-sin(c.dir), -cos(c.dir));
  // The mower's stripes, softened from square to square.
  // Close by, nine squares are blended so a line cut on the slant still has a clean edge.
  float along = 0.; { vec2 q = (xz + tuft * .14 - uGrid.xy) * uGrid.z - .5; bool fine = eye < 32.; vec2 i = fine ? floor(q + .5) : floor(q), f = q - i; ivec2 at = clamp(ivec2(i), ivec2(1), ivec2(uGridSize) - 3);
    vec3 X = fine ? vec3(.5 * (.5 - f.x) * (.5 - f.x), .75 - f.x * f.x, .5 * (.5 + f.x) * (.5 + f.x)) : vec3(0., 1. - f.x, f.x), Y = fine ? vec3(.5 * (.5 - f.y) * (.5 - f.y), .75 - f.y * f.y, .5 * (.5 + f.y) * (.5 + f.y)) : vec3(0., 1. - f.y, f.y);
    for (int m = fine ? -1 : 0; m < 2; m++) for (int n = fine ? -1 : 0; n < 2; n++) { float d = texelFetch(uState, at + ivec2(n, m), 0).g * 255. / 256. * 6.28318; along += X[n + 1] * Y[m + 1] * smoothstep(-.45, .45, -sin(d) * vdir.x - cos(d) * vdir.z); }
    if (fine) along = smoothstep(.18, .82, along); }
  float left = c.full > 0. ? c.h / c.full : 0., bloom = uBloom[int(c.own)];
  vec3 col, forest = mix(${glc('#5f6d38')}, ${glc('#808a48')}, n1 * .6 + n2 * .4);
  // Last year's leaves, thicker under the trees.
  float litter = smoothstep(.5, .75, vnoise(xz * 2.3) * .6 + n3 * .4); forest = mix(forest, mix(${glc('#8d6a3a')}, ${glc('#6b4e2e')}, n3), litter * .6);
  forest *= .62 + .9 * blade;
  if (c.surf < .5) {
    // Light rough between the holes: shaggy, a little dry, and never mown.
    vec3 rough = mix(${glc('#4b7036')}, ${glc('#66853f')}, n1 * .55 + vnoise(xz * .21) * .45) * mix(vec3(.58, .62, .5), vec3(1.42, 1.36, 1.2), smoothstep(.16, .72, blade)); rough = mix(rough, rough * vec3(1.05, 1.02, .82), smoothstep(.55, .8, vnoise(xz * .4 + 9.)) * .6);
    col = mix(forest, rough, smoothstep(-.8, 1.6, landAt(xz).y + (n2 - .5) * 1.6));
    if (uShore > .5) {
      // By the sea: thin gold turf, then dunes held together by marram, then sand with the ripples still in it, wet where the last wave reached.
      float e = landAt(xz).y, up = vWorld.y - (${SEA_Y.toFixed(2)}), rip = sin(dot(xz, vec2(1.7, 2.9)) * 2.1 + vnoise(xz * .7) * 7.) * .5 + .5, grit = hash12(floor(xz * 70.));
      vec3 sand = mix(${glc('#dcc590')}, ${glc('#f3e5bd')}, vnoise(xz * .35) * .6 + n1 * .4) * (.93 + .08 * grit) * mix(1., .9 + .15 * rip, smoothstep(30., 6., eye) * smoothstep(-6., -11., e));
      vec3 turf = rough * mix(vec3(1.32, 1.14, .84), vec3(1.1, 1.06, .9), vnoise(xz * .13)), marram = mix(${glc('#8f9a4e')}, ${glc('#c3b670')}, n1) * (.55 + .85 * blade);
      float held = smoothstep(.42, .6, vnoise(xz * .22 + 3.) * .65 + n1 * .35 + (e + 6.) * .035); col = mix(sand, turf, smoothstep(-1.2, 1.4, e + (n1 - .5) * 3.)); col = mix(col, marram, held * smoothstep(1.6, -1., e) * smoothstep(-17., -9., e));
      // The tide line: a ribbon of weed and shells, then dark wet sand.
      float line = smoothstep(.16, .0, abs(up - 1.0 - vnoise(xz * .25) * .5)) * smoothstep(.4, .62, vnoise(xz * 1.6)); col = mix(col, ${glc('#5a5a32')}, line * .7 * smoothstep(-6., -10., e)); col *= mix(vec3(.62, .58, .54), vec3(1.), smoothstep(.12, .75, up + (n1 - .5) * .25));
    }
  }
  else if (c.surf > 4.5 && c.surf < 5.5) {
    float perp = dot(xz, vec2(mow.y, -mow.x)) + (n2 - .5) * .03;
    float line = smoothstep(.15, .85, abs(fract(perp * 6.) - .5) * 2.);
    vec3 clean = mix(${glc('#e2c892')}, ${glc('#f6e6bf')}, line * .8 + n3 * .2);
    vec3 dirty = mix(${glc('#8f7d4e')}, ${glc('#6d7a37')}, smoothstep(.35, .7, n2 + n1 * .3));
    col = mix(clean, dirty, smoothstep(.05, .95, left));
    // The lip: turf overhangs, so sand just under it sits in shadow, more so on the sunny side.
    vec2 sd = normalize(uSunDir.xz + 1e-4); float under = 0.; for (int k = 1; k < 4; k++) { float s = cellAt(xz + sd * .22 * float(k) + tuft * .12).surf; under += (s < 4.5 || s > 5.5) ? .34 : 0.; }
    col *= mix(vec3(1.), vec3(.5, .47, .5), max(under * .85, (1. - rim) * .55));
  } else if (c.surf > 5.5 && c.surf < 6.5) {
    // The bed: silt, stones, and light wandering over it.
    float cx = vnoise(xz * 2.6 + uTime * .25), cy = vnoise(xz * 2.6 - uTime * .2 + 9.); float light = smoothstep(.12, .0, abs(cx - cy));
    col = mix(${glc('#5a5236')}, ${glc('#8b7f56')}, n2 * .6 + n3 * .4) * (1. + light * .55);
  } else if (c.own > 19.5) {
    // A cart path: pale old tarmac with grit in it, a few cracks, and whatever has grown over the top.
    float grit = hash12(floor(xz * 46.)), crack = smoothstep(.035, .0, abs(vnoise(xz * 1.4 + 3.) - .5)) * smoothstep(.45, .62, vnoise(xz * .7)), patchy = vnoise(xz * .8 + 17.);
    vec3 tar = mix(${glc('#aaa496')}, ${glc('#c2baa8')}, patchy * .7 + n2 * .3) * (.9 + .2 * grit); tar = mix(tar, ${glc('#d9c9a2')}, bloom * .28); tar = mix(tar, ${glc('#5f5b4c')}, crack * (.75 - .5 * bloom)); tar = mix(tar, ${glc('#8f8b80')}, step(.62, vnoise(xz * .33 + 41.)) * .4 * (1. - uShore)); if (uShore > .5) tar = mix(tar, ${glc('#efe2c0')} * (.9 + .16 * grit), .55);
    vec3 moss = mix(${glc('#5a6a2c')}, ${glc('#7c8a3e')}, n2) * (.6 + .85 * blade); float over = smoothstep(.0, .22, c.h);
    col = mix(tar, moss, over * (.62 + .38 * smoothstep(.25, .6, n1 * .6 + n2 * .4)));
  } else if (c.surf > 6.5 && c.own > 18.5 && abs(xz.x - ${(YARD.x - 0.5).toFixed(1)}) < ${(YARD.hw + 1).toFixed(1)} && abs(xz.y - ${YARD.z.toFixed(1)}) < ${(YARD.hd + 0.7).toFixed(1)}) {
    // The yard: poured in slabs before the war, and dripped on ever since.
    vec2 q = xz / 2.9 + vec2(.13, .41), id = floor(q), f = fract(q); float r = hash12(id + 5.), joint = smoothstep(.0, .02, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) - .004), crack = smoothstep(.022, .0, abs(vnoise(xz * 1.1 + id * 7.) - .5)) * step(.55, r);
    vec3 slab = mix(${glc('#a39d8e')}, ${glc('#bdb6a3')}, r * .7 + n1 * .3) * (.88 + .2 * n3 + .08 * hash12(floor(xz * 60.))); float oil = smoothstep(.66, .78, vnoise(xz * .55 + 31.)) * (.5 + .5 * n2);
    slab = mix(slab, ${glc('#4f4a42')}, oil * .5); slab = mix(slab, ${glc('#5d6238')}, max(1. - joint, crack * .8) * .85); slab = mix(slab, slab * vec3(.9, 1., .82), smoothstep(.55, .8, vnoise(xz * .9 + 3.)) * .5);
    vec3 moss = mix(${glc('#57682c')}, ${glc('#7a8a3c')}, n2) * (.6 + .85 * blade); col = mix(slab, moss, smoothstep(.0, .2, c.h) * (.6 + .4 * smoothstep(.25, .6, n1)));
  } else if (c.surf > 6.5) {
    vec2 q = xz * vec2(1.15, 1.6); q.x += step(.5, fract(q.y * .5)) * .5;
    vec2 id = floor(q), f = fract(q); float r = hash12(id);
    float gap = smoothstep(0., .07, min(min(f.x, 1. - f.x) / 1.4, min(f.y, 1. - f.y)));
    vec3 stone = mix(${glc('#cfc6b4')}, ${glc('#b3b9bd')}, r); stone = mix(stone, ${glc('#d9b99a')}, step(.82, r)) * (.86 + .2 * n3);
    stone = mix(${glc('#8c8671')}, stone, gap);
    if (uShore > .5) {
      // A boardwalk: silvered planks across the way you walk, with a nail at each end.
      bool down = c.own > 5.5 && c.own < 6.5; vec2 w = down ? xz.yx : xz; float n = floor(w.x * 3.6), g = fract(w.x * 3.6), tone = hash12(vec2(n, 4.)); float grain = vnoise(vec2(w.x * 60., w.y * 2.2 + tone * 30.));
      stone = mix(${glc('#a8977c')}, ${glc('#cbbd9f')}, tone) * (.78 + .34 * grain); stone *= mix(.3, 1., smoothstep(0., .09, min(g, 1. - g))); stone = mix(stone, ${glc('#ecdcae')}, smoothstep(.55, .8, vnoise(xz * .9 + 8.)) * .5);
    }
    vec3 muck = uShore > .5 ? mix(${glc('#d2b97e')}, ${glc('#efdfb0')}, n2) * (.86 + .2 * n3) : mix(${glc('#3f3a24')}, ${glc('#56602b')}, n2) * (.8 + .3 * n3);
    col = mix(stone, muck, smoothstep(0., .34, left) * .55 + smoothstep(.34, 1., left) * .43);
  } else {
    vec3 soil = mix(${glc('#5c5a2c')}, ${glc('#6f7a35')}, n2);
    bool green = c.surf > 1.5 && c.surf < 2.5; bool tee = c.surf > 2.5 && c.surf < 3.5; bool fringe = c.surf > 3.5 && c.surf < 4.5;
    vec3 turf = green ? ${glc('#a0c385')} : tee ? ${glc('#84a866')} : fringe ? ${glc('#4c6f3a')} : ${glc('#6e9350')};
    float stripe = green ? along * .2 - .1 : fringe ? 0. : along * .52 - .26;
    turf *= 1. + stripe; turf = mix(turf, turf * vec3(1.06, 1.02, .88), along * .6);
    // A green is cut both ways, fine as cloth. A tee is cut in squares.
    if (green) { vec2 g = xz * 1.05; float a = smoothstep(.42, .58, abs(fract(g.x + g.y) - .5) * 2.), b = smoothstep(.42, .58, abs(fract(g.x - g.y) - .5) * 2.); turf *= .955 + .045 * a + .045 * b; }
    if (tee) { vec2 g = xz * .8; turf *= .93 + .14 * abs(step(.5, fract(g.x)) - step(.5, fract(g.y))); } turf *= .88 + .2 * vnoise(xz * .23) + .06 * n1;
    turf *= mix(vec3(1.), mix(vec3(.4, .48, .36), vec3(1.62, 1.55, 1.42), smoothstep(.18, .7, blade)), (green ? .2 : tee ? .4 : fringe ? 1. : .72) * detail);
    // A finished hole has been fed and watered, and looks it.
    turf = mix(turf * vec3(1.02, .97, .86), turf * vec3(.97, 1.07, .92), max(bloom, uLush[int(c.own)]));
    // Turf rolls over a little where it meets something else.
    turf *= green ? mix(.72, 1., rim) : mix(1.2, 1., rim);
    float uncut = smoothstep(.02, .16, c.h);
    col = mix(turf, soil * .62, uncut);
    if (c.kind > 8.5) {
      // Sand blown over the grass, thinner at the edges, rippled by whatever blew it.
      float rip = sin(dot(xz, vec2(2.3, 1.4)) * 3.4 + vnoise(xz * 1.1) * 5.) * .5 + .5; vec3 sand = mix(${glc('#dcc28a')}, ${glc('#f6e8c0')}, rip * .55 + n1 * .45) * (.95 + .08 * hash12(floor(xz * 60.)));
      float deep = smoothstep(.01, .13, c.h + (blade - .4) * .06); col = mix(turf * vec3(1.06, 1., .82), sand, max(deep, smoothstep(.0, .02, c.h) * .35)); col *= mix(1., .8, (1. - rim) * .4 * deep);
    } else if (c.kind > 7.5) {
      // Scorched to the soil, or fresh from the roll with the joins still showing.
      if (c.h > .01) { float crack = smoothstep(.05, .0, abs(vnoise(xz * 2.3 + 11.) - .5)); col = mix(${glc('#7d6242')}, ${glc('#a88a5c')}, n2 * .6 + n3 * .4) * (.72 + .5 * blade); col = mix(col, ${glc('#4a3826')}, crack * .75); col = mix(col, ${glc('#b7a562')}, step(.7, b1) * .5); }
      else { float perp = dot(xz, vec2(mow.y, -mow.x)), run = dot(xz, mow); vec2 f = abs(fract(vec2(perp / 1.1, run / 2.3 + floor(perp / 1.1) * .5)) - .5); float seam = max(smoothstep(.45, .5, f.x), smoothstep(.478, .5, f.y)); col = turf * mix(vec3(.84, 1.13, .78), vec3(.94, 1.08, .9), bloom) * (.94 + .12 * step(.5, fract(perp / 2.2))); col *= 1. - seam * .5 * (1. - bloom * .7); }
    }
  }
  col *= mix(vec3(1.), vec3(.4, .47, .5), shade * .8);
  // Mud at the water's edge.
  for (int i = 0; i < 4; i++) { float d = distance(xz, uPonds[i].xy) - uPonds[i].z * 1.3; if (d < 0.) { float wet = smoothstep(.2, -.05, vWorld.y + (n2 - .5) * .12); col = mix(col, mix(${glc('#5b4a30')}, ${glc('#7b6844')}, n3), wet * (c.surf > 5.5 && c.surf < 6.5 ? .35 : .8)); } }
  col += waveAt(xz) * vec3(.5, .42, .18);
  // Beyond the reach of real shadows the trees still throw soft ones.
  float thrown = 1. - .5 * smoothstep(.12, .6, shadeAt(xz + uSunDir.xz * 5.5)) * smoothstep(30., 44., eye);
  col *= mix(vec3(1.), c.surf > 6.5 || (c.surf > 3.5 && c.surf < 5.5) ? vec3(.66, .68, .72) : vec3(.84, .9, .84), uWet);
  diffuseColor.rgb = col * thrown * cloudAt(xz);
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
    key: 'ground', uniforms: { uBlades: { value: bladeTexture() } }, vertexHead: 'varying vec3 vWorld;', fragmentHead: 'varying vec3 vWorld; uniform sampler2D uBlades;',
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
