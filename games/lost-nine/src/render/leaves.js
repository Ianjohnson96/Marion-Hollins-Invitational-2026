import * as THREE from 'three';
import { canvasTexture } from './shared.js';

export function createLeafMesh(L, autumn) {
  const tex = canvasTexture(64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(32, 2); c.bezierCurveTo(58, 14, 56, 44, 32, 60); c.bezierCurveTo(8, 44, 6, 14, 32, 2); c.fill(); c.strokeStyle = 'rgba(90,50,20,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 6); c.lineTo(32, 62); for (let i = 0; i < 4; i++) { c.moveTo(32, 18 + i * 10); c.lineTo(48 - i * 2, 12 + i * 10); c.moveTo(32, 18 + i * 10); c.lineTo(16 + i * 2, 12 + i * 10); } c.stroke(); });
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 2, 1); q.rotateX(-Math.PI / 2);
  const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.45);
  g.index = q.index; g.attributes.position = p; g.attributes.uv = q.attributes.uv; g.attributes.normal = q.attributes.normal;
  const A = new THREE.InstancedBufferAttribute(new Float32Array(L.n * 4), 4), H = new THREE.InstancedBufferAttribute(L.hue, 1); A.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', A); g.setAttribute('aH', H);
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const cols = (autumn ? ['#d8571f', '#e8952a', '#b83a22', '#f0bd3a'] : ['#c9862f', '#b5652a', '#d9ae3f', '#9a8a3a']).map((c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 aA; attribute float aH; varying vec3 vL;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `float sz = .15 + .09 * fract(aH * 7.3), a = aA.w; float air = step(.03, fract(aA.y * 0.) ); vec3 q = position * sz; float tl = sin(aH * 40.) * .4; q = vec3(q.x, q.y * cos(tl) - q.x * sin(tl), q.z); vec3 transformed = vec3(q.x * cos(a) - q.z * sin(a), q.y + .03 + fract(aH * 13.) * .03, q.x * sin(a) + q.z * cos(a)) + aA.xyz;
        vL = aH < .3 ? ${cols[0]} : aH < .6 ? ${cols[1]} : aH < .8 ? ${cols[2]} : ${cols[3]};`);
    s.fragmentShader = 'varying vec3 vL;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vL;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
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
