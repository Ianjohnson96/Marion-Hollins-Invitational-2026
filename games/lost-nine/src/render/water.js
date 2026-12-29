import * as THREE from 'three';
import { WATER_Y } from '../sim/hole.js';
import { SEA_Y } from '../sim/world.js';
import { GRID_GLSL, HAZE, glc, gridUniforms } from './shared.js';

/**
 * A pond that reflects its own banks. The view from the middle of it is painted once, a side at a time,
 * and again when the hole changes, so it costs almost nothing while you play.
 */
export function createPond(hole, look) {
  const [x, z, r] = hole.def.pond, geo = new THREE.CircleGeometry(r * 1.16, 56); geo.rotateX(-Math.PI / 2); geo.translate(x, WATER_Y, z);
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(0.3, 160, rt); eye.position.set(x, WATER_Y + 0.7, z);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...gridUniforms, env: { value: rt.texture }, seen: { value: 0 }, mid: { value: new THREE.Vector4(x, WATER_Y, z, r + 8) }, top: { value: new THREE.Color(look.top) }, hor: { value: new THREE.Color(look.horizon) }, fogC: { value: new THREE.Color(look.fog) }, fogR: { value: new THREE.Vector2(look.fogNear, look.fogFar) }, ring: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 99)) } },
    vertexShader: 'varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: GRID_GLSL + HAZE + /* glsl */`
      varying vec3 vWorld; uniform samplerCube env; uniform float seen; uniform vec4 mid; uniform vec3 top, hor, fogC, ring[6]; uniform vec2 fogR;
      float swell(vec2 p) { return vnoise(p * .9 + vec2(uTime * .35, uTime * .12)) * .55 + vnoise(p * 2.3 - vec2(uTime * .3, uTime * .45)) * .28 + vnoise(p * 6.1 + vec2(-uTime * .5, uTime * .6)) * .1; }
      float weedAt(vec2 p) { vec2 q = p * 4. - .5, i = floor(q), f = smoothstep(0., 1., fract(q)); float s[4]; for (int k = 0; k < 4; k++) { Cell c = cellAt((i + vec2(k & 1, k >> 1) + .5) * .25); s[k] = c.kind > 4.5 && c.kind < 5.5 ? min(c.h * 5., 1.) : 0.; } return mix(mix(s[0], s[1], f.x), mix(s[2], s[3], f.x), f.y); }
      void main(){
        vec2 xz = vWorld.xz; float depth = mid.y - landAt(xz).r; if (depth < -.02) discard;
        float e = .07, h0 = swell(xz), calm = mix(.35, 1., smoothstep(.05, .5, depth)); vec2 rip = vec2(swell(xz + vec2(e, 0.)) - h0, swell(xz + vec2(0., e)) - h0) / e * .085 * calm;
        for (int i = 0; i < 6; i++) { float d = distance(xz, ring[i].xy), a = ring[i].z; rip += normalize(xz - ring[i].xy + .001) * sin((d - a * 1.6) * 11.) * .16 * exp(-abs(d - a * 1.6) * 2.6) * exp(-a * 1.1); }
        vec3 V = normalize(cameraPosition - vWorld); float dist = distance(cameraPosition, vWorld); rip *= mix(1., .3, smoothstep(6., 45., dist));
        vec3 N = normalize(vec3(-rip.x, 1., -rip.y)), R = reflect(-V, N); R.y = abs(R.y) + .02; R = normalize(R);
        float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 4.2);
        vec3 sky = mix(hor, top, pow(clamp(R.y, 0., 1.), .6));
        // Where the reflected ray meets the banks, rather than the horizon.
        vec3 P = vWorld - mid.xyz; float b = dot(P, R), c0 = dot(P, P) - mid.w * mid.w; vec3 dir = P + R * (-b + sqrt(max(b * b - c0, 0.)));
        vec3 back = mix(sky, texture(env, dir).rgb, seen);
        vec3 deep = mix(${glc('#5f7355')}, ${glc('#17342f')}, smoothstep(.0, 1., depth)); float through = exp(-max(depth, 0.) * 3.1 / max(V.y, .25));
        vec3 col = mix(deep, back, fr); // The sun breaks up into glitter: each little facet leans its own way and flashes when it lines up.
        vec2 gl = xz * 13. + rip * 26.; float spark = vnoise(gl + uTime * vec2(1.3, .8)) * vnoise(gl * 1.9 - uTime * vec2(.9, 1.4)), glow = pow(max(dot(R, uSunDir), 0.), 90.), core = pow(max(dot(R, uSunDir), 0.), 900.);
        col += uSunCol * (glow * smoothstep(.3, .52, spark) * 2.6 + glow * .1 + core * 1.2 * smoothstep(.15, .45, spark)) * step(.02, depth) * (1. - .5 * smoothstep(0., .4, 1. - calm));
        float a = mix(1. - through * .92, 1., fr) * smoothstep(-.02, .05, depth);
        float rim = smoothstep(.09, .02, depth) * smoothstep(-.02, .01, depth) * (.35 + .3 * vnoise(xz * 9. + uTime * .3)); col = mix(col, vec3(.8, .85, .78), rim * .5);
        float n = vnoise(xz * 1.1), m = vnoise(xz * 34.), l = vnoise(xz * 5. + n * 3.), w = weedAt(xz + (vec2(l, m) - .5) * .16), k = smoothstep(.3 + l * .25, .42 + l * .25, w);
        vec3 scum = mix(${glc('#56722f')}, ${glc('#93a94a')}, n * .5 + m * .5); scum = mix(scum, ${glc('#3f5a2c')}, smoothstep(.5, .9, l) * .6); scum *= .5 + .62 * max(uSunDir.y, .35); scum += back * fr * .25; scum *= 1. - .3 * smoothstep(.55, .42, w);
        col = mix(col, scum, k); a = max(a, k);
        col += waveAt(xz) * vec3(.4, .35, .15);
        vec4 haze = hazeOf(vWorld - cameraPosition, fogC, fogR.x, fogR.y); col = mix(col, haze.rgb, haze.a); gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 2; let side = 0, next = 0; const rings = mat.uniforms.ring.value;
  return {
    mesh, x, z, r, hole,
    /** Ask for the reflection to be painted again. */
    stale() { side = 0; },
    splash(px, pz) { if (Math.hypot(px - x, pz - z) > r * 1.3) return; rings[next].set(px, pz, 0); next = (next + 1) % 6; },
    /** Paint one side of the reflection, if any is due. */
    step(dt, renderer, scene, cam) {
      for (const q of rings) q.z += dt; const d = Math.hypot(cam.x - x, cam.z - z); mesh.visible = d < 190; if (side > 5 || d > 75) return;
      if (eye.coordinateSystem !== renderer.coordinateSystem) { eye.coordinateSystem = renderer.coordinateSystem; eye.updateCoordinateSystem(); eye.updateMatrixWorld(); }
      const tone = renderer.toneMapping; mesh.visible = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt, side); renderer.clear(); renderer.render(scene, eye.children[side]); renderer.setRenderTarget(null); renderer.toneMapping = tone; mesh.visible = true;
      if (++side > 5) mat.uniforms.seen.value = 1;
    },
    dispose() { rt.dispose(); },
  };
}

/**
 * The sea, all the way round and as far as you can see: one flat sheet. Colour, waves, foam and glitter are worked out from how deep it is,
 * so it runs up the beach and back by itself.
 */
export function createSea(world, look) {
  const geo = new THREE.CircleGeometry(900, 72); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...gridUniforms, top: { value: new THREE.Color(look.top) }, hor: { value: new THREE.Color(look.horizon) }, fogC: { value: new THREE.Color(look.fog) }, fogR: { value: new THREE.Vector2(look.fogNear, look.fogFar) } },
    vertexShader: `varying vec3 vWorld; void main(){ vWorld = vec3(position.x, ${SEA_Y.toFixed(3)}, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }`,
    fragmentShader: GRID_GLSL + HAZE + /* glsl */`
      varying vec3 vWorld; uniform vec3 top, hor, fogC; uniform vec2 fogR;
      float swell(vec2 p) { return vnoise(p * .16 + vec2(uTime * .22, uTime * .13)) * 1.5 + vnoise(p * .55 - vec2(uTime * .3, uTime * .42)) * .5 + vnoise(p * 1.9 + vec2(-uTime * .7, uTime * .6)) * .16 + vnoise(p * 6. + vec2(uTime * 1.1, -uTime * .8)) * .05; }
      void main(){
        vec2 xz = vWorld.xz, in0 = xz - uLandAt.xy, out0 = max(max(-in0, in0 - uLandAt.zw + 1.), 0.); float lie = landAt(clamp(xz, uLandAt.xy + 1., uLandAt.xy + uLandAt.zw - 2.)).r;
        float depth = vWorld.y - lie + length(out0) * .2, dist = distance(cameraPosition, vWorld);
        // The wash: the edge of the water breathes in and out, a little differently along the beach.
        float beat = uTime * .62 + vnoise(xz * .045) * 9., wash = (sin(beat) * .5 + .5) * .3 + (vnoise(xz * .9 + uTime * .15) - .5) * .12; float d = depth + wash - .16; if (d < 0.) discard;
        float e = .12, h0 = swell(xz); vec2 rip = vec2(swell(xz + vec2(e, 0.)) - h0, swell(xz + vec2(0., e)) - h0) / e * .13 * mix(.35, 1., smoothstep(.1, 1.6, d)) * mix(1., .28, smoothstep(12., 150., dist));
        vec3 V = normalize(cameraPosition - vWorld), N = normalize(vec3(-rip.x, 1., -rip.y)), R = reflect(-V, N); R.y = abs(R.y) + .02; R = normalize(R); float fr = .02 + .9 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 sky = mix(hor, top, pow(clamp(R.y, 0., 1.), .55)); float light = .5 + .5 * clamp(dot(uSunCol, vec3(.33)), 0., 1.);
        vec3 water = mix(${glc('#8fd6c4')}, ${glc('#2f9fae')}, smoothstep(.05, 1.3, d)); water = mix(water, ${glc('#17688f')}, smoothstep(1., 4.6, d)); water = mix(water, ${glc('#124a73')}, smoothstep(4., 14., d + h0)); water *= light * (.9 + .16 * smoothstep(.7, 1.6, h0)) * cloudAt(xz);
        vec3 col = mix(water, sky, fr); col += uSunCol * pow(max(dot(R, uSunDir), 0.), 260.) * 4.; col += uSunCol * step(.985, vnoise(xz * 9. + uTime * vec2(1.4, .9))) * pow(max(dot(normalize(R + vec3(0., .25, 0.)), uSunDir), 0.), 6.) * 2.2 * smoothstep(90., 12., dist);
        // Foam where it meets the sand, then two rollers coming in behind.
        float lace = vnoise(xz * 2.6 + uTime * .2) * .6 + vnoise(xz * 7. - uTime * .3) * .4, foam = smoothstep(.2, .0, d) * .95; float roll = 0.; for (int k = 0; k < 2; k++) { float at = 2.1 - fract(beat / 6.28318 * .5 + float(k) * .5) * 2.1; roll += smoothstep(.17, .0, abs(d - at - .08)) * smoothstep(2.1, 1.5, at) * smoothstep(.0, .25, at); }
        foam = max(foam * smoothstep(.18, .5, lace + .2), roll * smoothstep(.38, .62, lace) * .85); float crest = smoothstep(1.62, 1.84, h0) * smoothstep(.45, .65, lace) * .55 * smoothstep(3., 6., d); foam = max(foam, crest); col = mix(col, vec3(.95, .98, .97) * light, clamp(foam, 0., 1.));
        float a = max(max(smoothstep(.0, 1.5, d) * .6 + smoothstep(1., 3.6, d) * .4, fr), foam); a = max(a, .3 * smoothstep(0., .04, d));
        vec4 haze = hazeOf(vWorld - cameraPosition, fogC, fogR.x * 1.5, fogR.y * 1.35); gl_FragColor = vec4(mix(col, haze.rgb, haze.a), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // Only what is under the horizon and past the dunes is ever seen, so the middle of the disc costs nothing: the land hides it.
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 2; mesh.frustumCulled = false; mesh.position.y = 0; return { mesh, stale() {}, sea: true };
}
