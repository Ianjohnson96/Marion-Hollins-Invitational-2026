import * as THREE from 'three';

/** Paints the sky once into a texture, so clouds cost nothing per frame. Alpha says how thick the cloud is. */
export function bakeSky(renderer, look, sunDir, withSun = true) {
  const rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, generateMipmaps: false });
  const mat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(look.top) }, hor: { value: new THREE.Color(look.horizon) }, cloud: { value: new THREE.Color(look.cloud) }, sunCol: { value: new THREE.Color(look.sunColor) }, amount: { value: look.clouds }, lit0: { value: withSun ? 1 : 0 }, sun: { value: sunDir }, fog: { value: new THREE.Color(look.fog) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform vec3 top, hor, cloud, sunCol, sun, fog; uniform float amount, lit0;
      float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.03 + 11.; a *= .5; } return s; }
      /** How much cloud there is at a point; p.y runs from the flat bottom (0) to the top of the layer (1). */
      float puff(vec3 p){
        vec2 w = mat2(.8, .6, -.6, .8) * p.xz; w += (vec2(n(vec3(w * .7, 9.)), n(vec3(w * .7, 4.))) - .5) * 1.5; vec3 q = vec3(w.x * 1.1 + 3., 5.5, w.y * 1.1 + 1.); float heap = n(q) * .7 + n(q * 2.3 + 7.) * .3 - (.8 - amount * .36); if (heap < -.02) return 0.;
        vec3 u = vec3(p.x, p.y * .62, p.z); float roof = smoothstep(-.02, .3, heap), e = 1. - abs(n(u * 6.2) * 2. - 1.), f = 1. - abs(n(u * 14.3 + 4.) * 2. - 1.), g = n(u * 33.);
        return clamp((sqrt(roof) * 1.25 - p.y - .5 + (e * .52 + f * .28 + g * .14) * .66) * 2.7, 0., 1.) * smoothstep(.0, .05, p.y);
      }
      void main(){
        float phi = (vUv.x - .5) * 6.28318, th = (vUv.y - .5) * 3.14159;
        vec3 d = vec3(cos(th) * cos(phi), sin(th), cos(th) * sin(phi));
        float up = max(d.y, 0.);
        vec3 c = mix(hor, top, pow(smoothstep(0., .75, up), .62));
        float s = max(dot(d, sun), 0.);
        c += lit0 * (sunCol * (pow(s, 7.) * .2 + pow(s, 60.) * .3) + vec3(1., .93, .8) * (pow(s, 500.) * .8 + pow(s, 2600.) * 2.5)); float thick = 0.;
        if (d.y > .015) {
          // Thin high streaks first, then heaped clouds: a walk up through one layer, lit by a short walk toward the sun.
          vec3 q = vec3(d.xz / (d.y + .3) * 1.1, 2.); float wisp = smoothstep(.5, .85, fbm(vec3(q.x * 1.2, q.y * 4.2, 3.) + fbm(q * 1.5) * 1.2)) * .3 * smoothstep(.1, .4, d.y);
          c = mix(c, cloud * 1.02, wisp);
          float t0 = 1. / (d.y + .055), dt = .62 * t0 / 22., left = 1., light = 0., seen = 0.; vec3 L = normalize(vec3(sun.x, max(sun.y, .3), sun.z));
          for (int i = 0; i < 22; i++) {
            float k = (float(i) + h(vec3(gl_FragCoord.xy, 1.)) * .9) / 22.; vec3 p = vec3(d.x * (t0 + k * .62 * t0), k, d.z * (t0 + k * .62 * t0)); float m = puff(p); if (m <= .002) continue;
            float shade = puff(p + L * .1) + puff(p + L * .24) * 1.4, a = 1. - exp(-m * 15. * dt * d.y * 3.4), l = exp(-shade * 1.9) * .72 + .28 * k; light += left * a * l; seen += left * a; left *= 1. - a; if (left < .03) break;
          }
          if (seen > .001) {
            float l = light / seen; vec3 cc = mix(mix(top, cloud, .68) * .92 + hor * .1, cloud * 1.12 + sunCol * .16, smoothstep(.05, .62, l)) + sunCol * pow(s, 9.) * (1. - seen * .7) * .9;
            thick = seen * smoothstep(.015, .11, d.y); c = mix(c, mix(fog, cc, smoothstep(.0, .22, d.y)), thick);
          }
          thick = max(thick, wisp * .4);
        }
        c += lit0 * sunCol * smoothstep(.99955, .9998, s) * 9.;
        c = mix(fog, c, smoothstep(-.02, .14, d.y));
        gl_FragColor = vec4(c, thick);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const s = new THREE.Scene(); s.add(quad);
  const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  renderer.toneMapping = tone; mat.dispose(); quad.geometry.dispose();
  rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  return rt;
}
