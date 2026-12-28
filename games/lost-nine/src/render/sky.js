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
      void main(){
        float phi = (vUv.x - .5) * 6.28318, th = (vUv.y - .5) * 3.14159;
        vec3 d = vec3(cos(th) * cos(phi), sin(th), cos(th) * sin(phi));
        float up = max(d.y, 0.);
        vec3 c = mix(hor, top, pow(smoothstep(0., .75, up), .62));
        float s = max(dot(d, sun), 0.);
        c += lit0 * (sunCol * (pow(s, 7.) * .2 + pow(s, 60.) * .3) + vec3(1., .93, .8) * (pow(s, 500.) * .8 + pow(s, 2600.) * 2.5)); float thick = 0.;
        if (d.y > .0) {
          vec3 q = vec3(d.xz / (d.y + .16) * 1.25, 2.); 
          float w = fbm(q * .9), e = fbm(q * 2.4 + w * 1.6);
          float cov = smoothstep(.78 - amount * .42, 1.08 - amount * .36, w * .65 + e * .55);
          float lit = fbm(q * 2.4 + w * 1.6 + vec3(sun.x, sun.z, 0.) * .22);
          vec3 cc = mix(mix(top, cloud, .55), cloud * 1.08 + sunCol * .12, smoothstep(-.12, .16, e - lit + .06));
          thick = cov * smoothstep(.02, .2, d.y) * .92; c = mix(c, cc, thick);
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
