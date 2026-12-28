import * as THREE from 'three';
import { gridUniforms, GRID_GLSL, glc, patch } from './shared.js';
import { WATER_Y, CELL } from '../sim/hole.js';

const spread = (from, to, inner, outer, reach) => {
  const a = [];
  for (let v = from - reach; v < from; v += outer) a.push(v);
  for (let v = from; v <= to; v += inner) a.push(v);
  for (let v = to + outer; v <= to + reach; v += outer) a.push(v);
  return a;
};

const GROUND = /* glsl */`
  vec2 xz = vWorld.xz;
  vec2 jit = vec2(vnoise(xz * 11.), vnoise(xz * 11. + 40.)) - .5;
  Cell c = cellAt(xz + jit * .2);
  float n1 = vnoise(xz * .9), n2 = vnoise(xz * 5.), n3 = vnoise(xz * 22.);
  vec3 vdir = normalize(vec3(vWorld.x - cameraPosition.x, 0., vWorld.z - cameraPosition.z));
  vec2 mow = vec2(-sin(c.dir), -cos(c.dir));
  float along = dot(mow, vdir.xz);
  vec3 col;
  float left = c.full > 0. ? c.h / c.full : 0.;
  vec3 forest = mix(${glc('#66733a')}, ${glc('#838c48')}, n1 * .7 + n2 * .3);
  forest = mix(forest, ${glc('#8a5a2c')}, uAutumn * (.35 + .5 * n2));
  forest = mix(forest, ${glc('#e9f0f6')}, uSnow * smoothstep(.12, .4, n1 + .35));
  if (c.surf < .5) col = forest;
  else if (c.surf > 4.5 && c.surf < 5.5) {
    float perp = dot(xz, vec2(mow.y, -mow.x)) + (n2 - .5) * .03;
    float line = smoothstep(.15, .85, abs(fract(perp * 6.) - .5) * 2.);
    vec3 clean = mix(${glc('#e2c892')}, ${glc('#f6e6bf')}, line * .8 + n3 * .2);
    vec3 dirty = mix(${glc('#8f7d4e')}, ${glc('#6d7a37')}, smoothstep(.35, .7, n2 + n1 * .3));
    col = mix(clean, dirty, smoothstep(.05, .95, left));
  } else if (c.surf > 5.5 && c.surf < 6.5) col = mix(${glc('#4a4a32')}, ${glc('#6f6a48')}, n2);
  else if (c.surf > 6.5) {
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
    vec3 turf = green ? ${glc('#9cc05c')} : tee ? ${glc('#93b955')} : fringe ? ${glc('#6f8f45')} : ${glc('#86ad4c')};
    turf = mix(turf, ${glc('#a89a3c')}, uAutumn * .22);
    float stripe = green ? smoothstep(-.25, .25, along) * .3 - .15 : fringe ? 0. : smoothstep(-.3, .3, along) * .42 - .21;
    turf *= 1. + stripe; turf *= .9 + .14 * n1 + .1 * n3;
    turf = mix(turf, turf * vec3(1.1, 1.06, .85), uWarm);
    float uncut = smoothstep(.02, .16, c.h);
    col = mix(turf, soil * .62, uncut);
  }
  diffuseColor.rgb = col;
`;

export function createTerrain(hole) {
  const w = hole.W * CELL, h = hole.H * CELL;
  const xs = spread(hole.x0, hole.x0 + Math.ceil(w), 1, 5, 90), zs = spread(hole.z0, hole.z0 + Math.ceil(h), 1, 5, 90);
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = (j * nx + i) * 3;
    pos[k] = xs[i]; pos[k + 2] = zs[j]; pos[k + 1] = hole.farY(xs[i], zs[j]);
    if (i + 1 < nx && j + 1 < nz) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = patch(new THREE.MeshLambertMaterial(), {
    key: 'ground', vertexHead: 'varying vec3 vWorld;', fragmentHead: 'varying vec3 vWorld;',
    vertex: { begin_vertex: '#include <begin_vertex>\n vWorld = position;' },
    fragment: { color_fragment: GROUND },
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  return m;
}

/** Real, ploughable snow: a fine sheet lifted by the grid. */
export function createSnow(hole) {
  const step = 0.5, vx = new Map(), pos = [], idx = [];
  const at = (i, j) => { const k = i * 4096 + j; let v = vx.get(k); if (v === undefined) { v = pos.length / 3; const x = hole.x0 + i * step, z = hole.z0 + j * step; pos.push(x, hole.y(x, z), z); vx.set(k, v); } return v; };
  for (let j = 0; j < hole.H / 2; j++) for (let i = 0; i < hole.W / 2; i++) {
    const x = hole.x0 + (i + 0.5) * step, z = hole.z0 + (j + 0.5) * step;
    if (hole.edge(x, z) < -0.6) continue;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), {
    key: 'snow', vertexHead: 'varying vec3 vWorld, vSn; varying float vH; float sh(vec2 p){ Cell c = cellAt(p); return c.kind > 6.5 ? c.h : (c.surf < .5 ? .3 : 0.); }', fragmentHead: 'varying vec3 vWorld, vSn; varying float vH;',
    vertex: { begin_vertex: `vec3 transformed = position; vec2 p = position.xz + .02;
      vH = (sh(p) * 2. + sh(p + vec2(.25, 0)) + sh(p - vec2(.25, 0)) + sh(p + vec2(0, .25)) + sh(p - vec2(0, .25))) / 6.; 
      transformed.y += vH - .035; vWorld = transformed;
      vSn = normalize(normal * 1.2 + vec3(sh(p - vec2(.5, 0)) - sh(p + vec2(.5, 0)), 0., sh(p - vec2(0, .5)) - sh(p + vec2(0, .5))));` },
    fragment: {
      normal_fragment_begin: '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(vSn, 0.)).xyz);',
      color_fragment: `if (vH < .045) discard; float n = vnoise(vWorld.xz * 1.4), s = hash12(floor(vWorld.xz * 60.));
        diffuseColor.rgb = mix(${glc('#dbe7f4')}, ${glc('#ffffff')}, smoothstep(.05, .5, vH) * .7 + n * .3) + step(.992, s) * .35;`,
    },
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

export function createWater(hole, look) {
  const [x, z, r] = hole.def.pond;
  const g = new THREE.CircleGeometry(r + 1.2, 48); g.rotateX(-Math.PI / 2); g.translate(x, WATER_Y, z);
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: { ...gridUniforms, top: { value: new THREE.Color(look.top) }, hor: { value: new THREE.Color(look.horizon) }, fogC: { value: new THREE.Color(look.fog) }, fogR: { value: new THREE.Vector2(look.fogNear, look.fogFar) } },
    vertexShader: 'varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: GRID_GLSL + /* glsl */`
      varying vec3 vWorld; uniform vec3 top, hor, fogC; uniform vec2 fogR;
      void main(){
        vec2 xz = vWorld.xz; vec2 jit = vec2(vnoise(xz * 3. + uTime * .05), vnoise(xz * 3. + 30.)) - .5;
        Cell c = cellAt(xz + jit * .5);
        float t = uTime; vec2 q = xz * 1.7;
        vec2 rip = vec2(vnoise(q + vec2(t * .5, 0.)) - vnoise(q + vec2(t * .5 + .3, 0.)), vnoise(q * 1.3 - vec2(0., t * .4)) - vnoise(q * 1.3 - vec2(0., t * .4 + .3)));
        float pd = distance(xz, uPlayer.xz); rip += normalize(xz - uPlayer.xz + .001) * sin(pd * 9. - t * 7.) * .12 * smoothstep(3.5, .4, pd) * step(uPlayer.y, .55);
        vec3 N = normalize(vec3(rip.x * .55, 1., rip.y * .55)), V = normalize(cameraPosition - vWorld), R = reflect(-V, N);
        float fr = .12 + .88 * pow(1. - max(dot(N, V), 0.), 3.);
        vec3 sky = mix(hor, top, pow(clamp(R.y, 0., 1.), .6));
        vec3 deep = ${glc('#1d4a50')};
        vec3 col = mix(deep, sky, fr) + uSunCol * pow(max(dot(R, uSunDir), 0.), 220.) * 3.;
        float a = mix(.72, 1., fr);
        if (c.kind > 4.5 && c.kind < 5.5 && c.h > .01) {
          float n = vnoise(xz * 1.1), m = vnoise(xz * 34.), l = vnoise(xz * 5. + n * 3.);
          col = mix(${glc('#5f7a3a')}, ${glc('#93a650')}, n * .6 + m * .4); col = mix(col, ${glc('#4c6636')}, smoothstep(.5, .9, l) * .55); col *= .62 + .5 * max(uSunDir.y, .35); a = 1.;
        }
        float f = smoothstep(fogR.x, fogR.y, distance(cameraPosition, vWorld)); col = mix(col, fogC, f);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 2;
  return m;
}
