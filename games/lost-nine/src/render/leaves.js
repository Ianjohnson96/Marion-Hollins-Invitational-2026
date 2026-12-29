import * as THREE from 'three';
import { canvasTexture } from './shared.js';

export function createLeafMesh(L, autumn, thick = 16, weed = false) {
  const tex = canvasTexture(64, 64, (c) => {
    if (weed) { // A ribbon with frilly edges, a rib down the middle and a few bladders to pop
      c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i <= 32; i++) c.lineTo(19 + Math.sin(i * 0.17) * 6 - Math.sin(i * 1.3) * 2, i * 2); for (let i = 32; i >= 0; i--) c.lineTo(41 + Math.sin(i * 0.17) * 6 + Math.sin(i * 1.3 + 1) * 2, i * 2); c.fill(); c.strokeStyle = 'rgba(30,25,5,.28)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 32; i++) c.lineTo(30 + Math.sin(i * 0.17) * 6, i * 2); c.stroke(); c.fillStyle = 'rgba(255,240,170,.9)'; for (const [x, y] of [[27, 12], [42, 27], [29, 46]]) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); } return;
    }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(32, 2); c.bezierCurveTo(58, 14, 56, 44, 32, 60); c.bezierCurveTo(8, 44, 6, 14, 32, 2); c.fill(); c.strokeStyle = 'rgba(90,50,20,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 6); c.lineTo(32, 62); for (let i = 0; i < 4; i++) { c.moveTo(32, 18 + i * 10); c.lineTo(48 - i * 2, 12 + i * 10); c.moveTo(32, 18 + i * 10); c.lineTo(16 + i * 2, 12 + i * 10); } c.stroke(); });
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, autumn ? 1 : 2, 1); q.rotateX(-Math.PI / 2);
  const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, autumn ? 0 : Math.abs(p.getX(i)) * 0.45);
  // In autumn each leaf the rules know about is drawn as a small handful.
  const handful = autumn ? thick : 1, src = q.toNonIndexed(), P = [], U = [];
  for (let k = 0; k < handful; k++) { const a = k * 2.3, d = k ? 0.8 + k * 0.17 : 0, c = Math.cos(a * 1.7), s = Math.sin(a * 1.7), z = 1.1 - k * 0.02; for (let i = 0; i < src.attributes.position.count; i++) { const x = src.attributes.position.getX(i) * z, zz = src.attributes.position.getZ(i) * z; P.push(x * c - zz * s + Math.cos(a) * d, src.attributes.position.getY(i) + k * 0.012, x * s + zz * c + Math.sin(a) * d); U.push(src.attributes.uv.getX(i), src.attributes.uv.getY(i)); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); q.dispose();
  const A = new THREE.InstancedBufferAttribute(new Float32Array(L.n * 4), 4), H = new THREE.InstancedBufferAttribute(L.hue, 1); A.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', A); g.setAttribute('aH', H);
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const cols = (weed ? ['#5c5a22', '#7a6a2a', '#4a4a1e', '#8f4a3a'] : autumn ? ['#d8571f', '#e8952a', '#b83a22', '#f0bd3a'] : ['#c9862f', '#b5652a', '#d9ae3f', '#9a8a3a']).map((c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 aA; attribute float aH; varying vec3 vL;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `float sz = ${autumn ? '.24 + .1' : '.15 + .09'} * fract(aH * 7.3), a = aA.w; vec3 q = position * sz * ${weed ? 'vec3(1.05, 1.3, 2.3)' : 'vec3(1.)'}; float tl = sin(aH * 40.) * .4; q = vec3(q.x, q.y * cos(tl) - q.x * sin(tl), q.z); vec3 transformed = vec3(q.x * cos(a) - q.z * sin(a), q.y + .03 + fract(aH * 13.) * .03, q.x * sin(a) + q.z * cos(a)) + aA.xyz;
        float hh = fract(aH + floor(length(position.xz) * 2.) * .37); vL = hh < .3 ? ${cols[0]} : hh < .6 ? ${cols[1]} : hh < .8 ? ${cols[2]} : ${cols[3]};`);
    s.fragmentShader = 'varying vec3 vL;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vL;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => (autumn ? 'leaf-autumn' : 'leaf') + (weed ? '-weed' : ''); // Same source text, different colours
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true;
  return {
    mesh: m,
    sync() {
      if (!L.moved) return; L.moved = false; let n = 0;
      const h = H.array === L.hue ? (H.array = new Float32Array(L.hue)) : H.array;
      for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) { A.array.set([L.x[i], L.y[i], L.z[i], L.spin[i]], n * 4); h[n++] = L.hue[i]; }
      g.instanceCount = n; A.needsUpdate = true; H.needsUpdate = true;
    },
  };
}
