import * as THREE from 'three';

const MAX = 2200;
/** One pool for everything small that flies: clippings, dust, water, sparks, snow, confetti. */
export function createParticles() {
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1);
  geo.index = q.index; geo.attributes.position = q.attributes.position;
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  for (const a of [A, B, C]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aA', A); geo.setAttribute('aB', B); geo.setAttribute('aC', C); geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aA, aB; attribute vec2 aC; varying vec4 vC; varying vec2 vP; varying float vK;
      void main(){ vC = aB; vP = position.xy * 2.; vK = aC.y; vec4 mv = viewMatrix * vec4(aA.xyz, 1.); float c = cos(aC.x), s = sin(aC.x); vec2 p = position.xy * (vK < .5 ? vec2(1., .34) : vK > 3.5 ? vec2(.25 + .75 * abs(cos(aC.x * 1.7)), 1.) : vec2(1.)); if (vK > 2.5) { c = 1.; s = 0.; } mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c) * aA.w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec4 vC; varying vec2 vP; varying float vK;
      void main(){ float a = vC.a; float r = length(vP); vec3 rgb = vC.rgb; if (vK > 3.5) { if (r > 1.) discard; rgb *= r > .78 ? .72 : r > .52 ? 1.12 : .94; } else if (vK > 2.5) { if (r > 1.) discard; float shine = smoothstep(.34, .1, distance(vP, vec2(-.38, .42))); a *= .1 + smoothstep(.72, .98, r) * .6 + shine; rgb = mix(rgb, vec3(1.), shine); } else if (vK > .5 && vK < 1.5) a *= smoothstep(1., .1, r); else if (vK > 1.5) { float st = max(1. - abs(vP.x) * 6. - abs(vP.y) * .4, 1. - abs(vP.y) * 6. - abs(vP.x) * .4); a *= clamp(max(st, smoothstep(.35, 0., r)), 0., 1.) * smoothstep(1., .5, r); } else if (abs(vP.x) + abs(vP.y) * .5 > 1.) discard;
      if (a < .01) discard; gl_FragColor = vec4(rgb, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  const P = [], col = new THREE.Color(), cache = new Map();
  const rgb = (hex) => { let c = cache.get(hex); if (!c) { col.set(hex); cache.set(hex, c = [col.r, col.g, col.b]); } return c; };
  return {
    mesh,
    /** kind: 0 sliver, 1 soft puff, 2 star, 3 bubble, 4 coin */
    add(x, y, z, vx, vy, vz, { color = '#ffffff', size = 0.06, life = 0.8, kind = 0, gravity = 7, drag = 1.6, grow = 0, alpha = 1, spin = 8 } = {}) {
      if (P.length >= MAX) P.shift();
      P.push({ x, y, z, vx, vy, vz, c: rgb(color), size, life, t: 0, kind, gravity, drag, grow, alpha, r: Math.random() * 6.28, spin: (Math.random() - 0.5) * spin });
    },
    step(dt, light) {
      let n = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i]; p.t += dt; if (p.t >= p.life) continue;
        const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.spin * dt; p.size += p.grow * dt; P[n++] = p;
      }
      P.length = n;
      for (let i = 0; i < n; i++) {
        const p = P[i], k = p.t / p.life, a = p.alpha * (k > 0.65 ? (1 - k) / 0.35 : 1), l = p.kind === 2 || p.kind === 4 ? 1 : light;
        A.array.set([p.x, p.y, p.z, p.size], i * 4); B.array.set([p.c[0] * l, p.c[1] * l, p.c[2] * l, a], i * 4); C.array[i * 2] = p.r; C.array[i * 2 + 1] = p.kind;
      }
      geo.instanceCount = n;
      for (const [a, s] of [[A, 4], [B, 4], [C, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }
    },
    clear() { P.length = 0; },
  };
}
