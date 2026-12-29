import * as THREE from 'three';
import { LOOKS } from './looks.js';
import { bakeSky } from './sky.js';
import { gridUniforms } from './shared.js';
import { dayAt } from '../sim/day.js';

/** Where the sun stands in each part of the day. It crosses from one side of the course to the other. */
const DAY = { morning: { ...LOOKS.morning }, midday: { ...LOOKS.midday, sun: [22, 54], sunPower: 3.6, ambient: 2.15 }, golden: { ...LOOKS.golden, sun: [74, 17] } };
/** The same three by the sea: whiter light, a paler and further horizon, and bluer everything. */
const SEASIDE = { morning: { ...DAY.morning, sunColor: '#fff0d2', sunPower: 4, sky: '#b8dcf6', ground: '#c9b98a', top: '#2f8ad4', horizon: '#e2f3f6', fog: '#dcecee' }, midday: { ...DAY.midday, sunPower: 3.8, ground: '#cbbb8c', top: '#1f7fd4', horizon: '#d6f0f6', fog: '#d6eaee' }, golden: { ...DAY.golden, ground: '#c0a070', top: '#4f8fc9', horizon: '#ffd9a4', fog: '#f4cfa2' } };
const COLS = ['sunColor', 'sky', 'ground', 'fog', 'top', 'horizon'], NUMS = ['sunPower', 'ambient', 'fogNear', 'fogFar', 'exposure'];
const mix = (a, b, k) => a + (b - a) * k, dirOf = ([az, el], v) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };

/** The sky: two painted ones, one fading into the other, with the sun, the grey of a shower and a rainbow laid on live. */
function dome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, sun: { value: new THREE.Vector3() }, col: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, wet: { value: 0 }, bow: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 d; uniform sampler2D a, b; uniform float k, wet, bow; uniform vec3 sun, col, fogC;
      void main(){
        vec3 n = normalize(d); vec2 uv = vec2(atan(n.z, n.x) / 6.28318 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159 + .5);
        vec4 c = mix(textureLod(a, uv, 0.), textureLod(b, uv, 0.), k); float s = max(dot(n, sun), 0.), thin = 1. - c.a * .8, up = smoothstep(-.02, .14, n.y);
        vec3 sky = c.rgb; float l = dot(sky, vec3(.3, .55, .15)); sky = mix(sky, vec3(.86, .93, 1.) * mix(l, .5, .55) * (.86 + .28 * c.a), wet * .85);
        sky += (col * (pow(s, 7.) * .2 + pow(s, 60.) * .3) + vec3(1., .93, .8) * (pow(s, 500.) * .8 + pow(s, 2600.) * 2.5)) * thin * up * (1. - wet * .9) + col * smoothstep(.99955, .9998, s) * 9. * up * (1. - wet);
        float r = (acos(clamp(dot(n, -sun), -1., 1.)) - .69) / .055; if (bow > 0. && r > 0. && r < 1.) { vec3 h = clamp(abs(mod((1. - r) * 4.6 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); sky += h * sin(r * 3.14159) * bow * .3 * up; }
        gl_FragColor = vec4(mix(fogC, sky, up), 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); m.frustumCulled = false; m.renderOrder = 1; return m; // After everything solid, so only the sky you can see is drawn
}

/** Falling rain, in a box that goes where you go. One drawing, however many drops. */
function drops(n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4)); g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: gridUniforms.uTime, rain: { value: 0 }, eye: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 at; uniform float t, rain; uniform vec3 eye; varying float v; const float B = 26., H = 15.;
      void main(){ vec3 p = vec3(at.x * B, at.y * H - t * (11. + at.w * 4.), at.z * B); p.xz += vec2(.9, .5) * p.y * .12; vec3 o = eye - vec3(B * .5, 4.5, B * .5); p = o + mod(p - o, vec3(B, H, B));
        vec3 side = normalize(cross(vec3(.11, 1., .06), cameraPosition - p)); float far = distance(cameraPosition, p); p += side * position.x * (.0035 + far * .0011) + vec3(.11, 1., .06) * position.y * (.42 + at.w * .3);
        v = position.y * step(at.w, rain) * smoothstep(1.2, 3., far) * smoothstep(13., 7., far); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'varying float v; void main(){ if (v < .01) discard; gl_FragColor = vec4(vec3(.86, .93, .98), sin(v * 3.14159) * .34); }',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
}

/** Turns the time played into light, sky and showers. */
export function createWeather(view, scene, ponds, sea = null) {
  const sky = dome(), rain = drops(view.quality === 'low' ? 500 : 1100), U = sky.material.uniforms, painted = new Map(), dir = new THREE.Vector3(), C = {}, GREY = new THREE.Color('#b9c6cb'), T = sea ? SEASIDE : DAY, cols = Object.fromEntries(Object.entries(T).map(([n, l]) => [n, Object.fromEntries(COLS.map((c) => [c, new THREE.Color(l[c])]))]));
  for (const c of COLS) C[c] = new THREE.Color(); scene.add(sky, rain); let seen = '', wet = 0;
  /** Each sky is painted once, all of them while the course loads, so none is painted in the middle of a swing. */
  const skyOf = (name) => { if (!painted.has(name)) painted.set(name, bakeSky(view.renderer, T[name], dirOf(T[name].sun, new THREE.Vector3()), false)); return painted.get(name).texture; }; for (const name in T) skyOf(name);
  return {
    rain: 0, bow: 0, day: 1,
    dispose() { for (const t of painted.values()) t.dispose(); painted.clear(); },
    /** @param {boolean} dry no showers, for the title and opening day */
    frame(dt, time, dry) {
      const d = dayAt(time), a = T[d.now], b = T[d.next], k = d.k; this.day = d.day; this.part = d.now; this.rain = dry ? 0 : d.rain; this.bow = dry ? 0 : d.bow; const w = this.rain;
      for (const c of COLS) C[c].copy(cols[d.now][c]).lerp(cols[d.next][c], k); const N = {}; for (const n of NUMS) N[n] = mix(a[n], b[n], k);
      // Overnight the sun goes down one side and comes up the other, quickly, and never quite dark.
      let sun = [mix(a.sun[0], b.sun[0], k), mix(a.sun[1], b.sun[1], k)], night = 0; if (d.now === 'golden' && k > 0) { sun = k < 0.5 ? [74 + k * 40, mix(17, 7, k * 2)] : [mix(-72, -48, k * 2 - 1), mix(7, 33, k * 2 - 1)]; night = Math.max(0, 1 - Math.abs(k - 0.5) * 5); }
      dirOf(sun, dir); const power = N.sunPower * (1 - night * 0.6) * (1 - w * 0.62), day = 1 - night * 0.18;
      view.sunDir.copy(dir); view.sun.color.copy(C.sunColor); view.sun.intensity = power; view.hemi.color.copy(C.sky).lerp(GREY, w * 0.6); view.hemi.groundColor.copy(C.ground); view.hemi.intensity = N.ambient * day * (1 + w * 0.12); view.exposure = N.exposure * 1.16; view.look = { sunPower: power };
      view.handSun.color.copy(C.sunColor); view.handSun.intensity = power * 0.9; view.handHemi.color.copy(view.hemi.color); view.handHemi.groundColor.copy(C.ground); view.handHemi.intensity = view.hemi.intensity * 1.25;
      const f = scene.fog; f.color.copy(C.fog).lerp(GREY, w * 0.75).multiplyScalar(day); f.near = mix(N.fogNear * (sea ? 1.4 : 1), 28, w); f.far = mix(N.fogFar * (sea ? 1.3 : 1), 190, w);
      const u = gridUniforms; u.uSunDir.value.copy(dir); u.uSunCol.value.copy(C.sunColor).multiplyScalar((1 - w * 0.85) * (1 - night * 0.8)); u.uHazeSun.value.copy(dir).multiplyScalar(1 - Math.max(w * 0.5, night * 0.4)); wet += ((w > 0.3 ? 1 : 0) - wet) * (1 - Math.exp(-dt * (w > 0.3 ? 0.25 : 0.05))); u.uWet.value = wet;
      U.a.value = skyOf(d.now); U.b.value = k > 0 ? skyOf(d.next) : U.a.value; U.k.value = k; U.sun.value.copy(dir); U.col.value.copy(u.uSunCol.value); U.fogC.value.copy(f.color); U.wet.value = Math.max(w, night * 0.35); U.bow.value = this.bow;
      for (const p of sea ? [...ponds, sea] : ponds) { const q = p.mesh.material.uniforms; q.top.value.copy(C.top).lerp(GREY, w * 0.6); q.hor.value.copy(C.horizon).lerp(GREY, w * 0.6); q.fogC.value.copy(f.color); q.fogR.value.set(f.near, f.far); }
      const now = `${d.now}${k > 0.5 ? 1 : 0}${w > 0.6 ? 'w' : ''}`; if (now !== seen) { if (seen) for (const p of ponds) p.stale(); seen = now; }
      rain.visible = w > 0.01; if (!rain.visible) return; const e = view.camera.position; rain.material.uniforms.rain.value = w; rain.material.uniforms.eye.value.copy(e);
      // Little crowns where it lands, on the ground and on the water
      const P = view.particles, y = view.world.y; for (let n = dt * 90 * w + Math.random(); n > 1; n--) { const r = 1.5 + Math.random() * 8, s = Math.random() * 6.28, x = e.x + Math.cos(s) * r, z = e.z + Math.sin(s) * r; P.add(x, Math.max(y(x, z), -0.14) + 0.03, z, (Math.random() - 0.5) * 0.7, 0.9, (Math.random() - 0.5) * 0.7, { color: '#dfeef4', size: 0.035, kind: 1, life: 0.2, gravity: 7, alpha: 0.7 }); }
      if (Math.random() < dt * 3 * w && ponds.length) { const p = ponds[Math.floor(Math.random() * ponds.length)], s = Math.random() * 6.28, r = Math.sqrt(Math.random()) * p.r * 0.8; p.splash(p.x + Math.cos(s) * r, p.z + Math.sin(s) * r); }
    },
  };
}
