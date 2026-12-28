import * as THREE from 'three';

/**
 * The last coat of paint. The course is drawn to one side first, then put on screen with a soft glow,
 * sunbeams, warm light and cool shade. On the lightest setting only the colours are kept.
 */
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
const target = (samples, depthBuffer) => new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, samples, depthBuffer, generateMipmaps: false });

export function createFinish() {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(tri), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const V2 = () => ({ value: new THREE.Vector2() }), T = () => ({ value: null }), N = (v = 0) => ({ value: v });
  // Only what is brighter than paper glows.
  const bright = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
    vec3 g(vec2 o){ return min(texture2D(tex, vUv + o * px).rgb, vec3(6.)); }
    void main(){ vec3 c = (g(vec2(-1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1.))) * .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.55, 1.35, l), 1.); }`, { tex: T(), px: V2() });
  const blur = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
    void main(){ vec3 c = texture2D(tex, vUv).rgb * .1964; c += (texture2D(tex, vUv + dir * 1.411).rgb + texture2D(tex, vUv - dir * 1.411).rgb) * .2969; c += (texture2D(tex, vUv + dir * 3.294).rgb + texture2D(tex, vUv - dir * 3.294).rgb) * .0945; c += (texture2D(tex, vUv + dir * 5.176).rgb + texture2D(tex, vUv - dir * 5.176).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`, { tex: T(), dir: V2() });
  // Light smeared away from the sun, wherever leaves do not stop it.
  const rays = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 sun;
    float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec2 step = (sun - vUv) / 26. * .85, p = vUv + step * n(gl_FragCoord.xy); float w = 1.; vec3 c = vec3(0.); for (int i = 0; i < 26; i++) { c += texture2D(tex, clamp(p, .002, .998)).rgb * w; p += step; w *= .955; } gl_FragColor = vec4(c / 15., 1.); }`, { tex: T(), sun: V2() });
  const last = pass(`varying vec2 vUv; uniform sampler2D tex, glow, beam; uniform float exposure, glowing, beaming; uniform vec3 warm;
    vec3 neutral(vec3 c){ const float S = .76; float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < S) return c; float d = 1. - S, q = 1. - d * d / (p + d - S); c *= q / p; return mix(c, vec3(q), 1. - 1. / (.15 * (p - q) + 1.)); }
    void main(){
      vec3 c = texture2D(tex, vUv).rgb; if (glowing > .5) c += texture2D(glow, vUv).rgb * .2 + texture2D(beam, vUv).rgb * warm * beaming;
      c = neutral(c * exposure);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, 1.03); c *= mix(vec3(.93, 1., 1.1), vec3(1.045, 1.005, .94), smoothstep(.02, .5, l)); // Cool shade, warm light
      c = mix(c, c * c * (3. - 2. * c), .16);
      vec2 e = vUv - .5; c *= 1. - dot(e, e) * .34;
      gl_FragColor = vec4(max(c, 0.), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    }`, { tex: T(), glow: T(), beam: T(), exposure: N(1), glowing: N(0), beaming: N(0), warm: { value: new THREE.Color() } });
  let main = null, a = target(0, false), b = target(0, false), c = target(0, false), d = target(0, false), rich = true; const S = new THREE.Vector3(), F = new THREE.Vector3(), size = new THREE.Vector2();
  const run = (r, mat, to) => { quad.material = mat; r.setRenderTarget(to); r.render(scene, cam); };
  return {
    /** Everything drawn after this lands on the canvas we finish. */
    begin(r, samples, glow) {
      rich = glow; r.getDrawingBufferSize(size); if (!main || main.samples !== samples) { main?.dispose(); main = target(samples, true); }
      if (main.width !== size.x || main.height !== size.y) { main.setSize(size.x, size.y); const w = Math.ceil(size.x / 4), h = Math.ceil(size.y / 4); a.setSize(w, h); for (const q of [b, c, d]) q.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }
      r.setRenderTarget(main);
    },
    end(r, camera, sunDir, sunCol, exposure) {
      const u = last.uniforms; u.tex.value = main.texture; u.exposure.value = exposure; u.glowing.value = rich ? 1 : 0;
      if (rich) {
        bright.uniforms.tex.value = main.texture; bright.uniforms.px.value.set(1 / main.width, 1 / main.height); run(r, bright, a);
        blur.uniforms.tex.value = a.texture; blur.uniforms.dir.value.set(1 / b.width, 0); run(r, blur, b); blur.uniforms.tex.value = b.texture; blur.uniforms.dir.value.set(0, 1 / b.height); run(r, blur, c);
        const facing = camera.getWorldDirection(F).dot(sunDir), k = THREE.MathUtils.smoothstep(facing, 0.05, 0.75); S.copy(sunDir).multiplyScalar(100).add(camera.position).project(camera);
        u.beaming.value = k * 0.6; if (k > 0) { rays.uniforms.tex.value = a.texture; rays.uniforms.sun.value.set(S.x * 0.5 + 0.5, S.y * 0.5 + 0.5); run(r, rays, d); }
        u.glow.value = c.texture; u.beam.value = d.texture; u.warm.value.copy(sunCol);
      }
      run(r, last, null);
    },
  };
}
