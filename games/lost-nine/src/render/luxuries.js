import * as THREE from 'three';
import { part, box, ball, cyl, cap, mesh, canvasTexture } from './shared.js';
import { grubb } from './people.js';

/** Things money can buy that make no difference at all. */
const PI = Math.PI, AT = [12, 1.6];
/** Worn by Gerald. In head space: see goat() in models.js. */
export const fez = () => mesh([part(cyl(0.062, 0.085, 0.13, 18), '#b3262a', { p: [0, 0.375, -0.06], r: [0.12, 0, 0] }), part(cyl(0.006, 0.006, 0.03, 6), '#2a1c14', { p: [0, 0.45, -0.052] }), part(cyl(0.003, 0.003, 0.11, 5), '#e8b22c', { p: [0.075, 0.4, -0.05], r: [0, 0, 0.35] }), part(cap(0.013, 0.035, 6), '#e8b22c', { p: [0.1, 0.33, -0.05] })]);
/** Worn by every Kevin. */
export const tash = () => [-1, 1].flatMap((s) => [part(cap(0.036, 0.11, 8), '#3a2417', { p: [s * 0.075, 0.2, -0.4], r: [0, 0, PI / 2 - s * 0.25] }), part(cap(0.02, 0.06, 8), '#3a2417', { p: [s * 0.17, 0.235, -0.385], r: [0, 0, -s * 0.7] })]);

function bronze() {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: '#c08a45', roughness: 0.34, metalness: 0.75, emissive: '#3a2408', emissiveIntensity: 0.5 }), him = grubb(); him.traverse((o) => { if (o.isMesh) o.material = metal; }); him.userData.reach(1, [0.34, 1.82, -0.1], [0.9, 0, 0]); him.userData.hold([0.34, 1.82, -0.1], [0.1, 1, 0]); him.userData.reach(-1, [-0.32, 0.99, -0.05], [-1, 0.1, 0.4]); him.scale.setScalar(1.9); him.position.y = 1.35;
  const tex = canvasTexture(512, 160, (c, W, H) => { c.fillStyle = '#b8924e'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a2712'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 58px Caprasimo, Georgia, serif'; c.fillText('GRUBB', W / 2, 56); c.font = '600 30px sans-serif'; c.fillText('He said it would hold', W / 2, 116); }), plate = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.39), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 })); plate.position.set(0, 0.68, -0.862); plate.rotation.y = PI;
  g.add(mesh([part(box(2.1, 0.22, 2.1, 0.03), '#a9a391', { p: [0, 0.11, 0] }), part(box(1.7, 0.95, 1.7, 0.03), '#c9c3b0', { p: [0, 0.68, 0] }), part(box(1.9, 0.16, 1.9, 0.03), '#a9a391', { p: [0, 1.22, 0] })]), him, plate); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return g;
}
function airship() {
  const side = canvasTexture(1024, 256, (c, W, H) => { c.fillStyle = '#f4ecd6'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8402f'; c.fillRect(0, 0, W, 34); c.fillRect(0, H - 34, W, 34); c.fillStyle = '#1c3d30'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 118px Caprasimo, Georgia, serif'; c.fillText('FERNHOLLOW', W / 2, H / 2 + 6); });
  const g = new THREE.Group(), skin = mesh([part(ball(1, 28, 18), '#f4ecd6', { s: [2.6, 2.6, 8] }), ...[0, 1, 2, 3].map((i) => part(box(0.12, 2.7, 2.6, 0.05), '#c8402f', { p: [Math.cos(i * PI / 2) * 2, Math.sin(i * PI / 2) * 2, 6.4], r: [0, 0, i * PI / 2 - PI / 2] })), part(box(0.95, 0.8, 3, 0.2), '#7a4a2c', { p: [0, -2.9, -0.6] }), part(box(0.98, 0.28, 2.6, 0.05), '#cfe8f0', { p: [0, -2.75, -0.6] }), part(cyl(0.05, 0.05, 1.9, 6), '#4a4d4c', { p: [0, -2.7, 1.5], r: [0, 0, PI / 2] })]), fans = [-1, 1].map((s) => { const m = mesh([part(box(0.09, 1.5, 0.05), '#4a3a2a'), part(ball(0.13, 8, 6), '#e8b22c')]); m.position.set(s * 0.95, -2.7, 1.55); return m; });
  const paint = new THREE.MeshStandardMaterial({ map: side, roughness: 0.7 }); for (const s of [-1, 1]) { const G = new THREE.SphereGeometry(1, 30, 8, s > 0 ? PI * 0.72 : PI * 1.72, PI * 0.56, PI * 0.36, PI * 0.28); G.rotateY(s > 0 ? PI : PI); const m = new THREE.Mesh(G, paint); m.scale.set(2.63, 2.63, 8.05); g.add(m); }
  g.add(skin, ...fans); g.userData.fans = fans; return g;
}

export function createLuxuries(view, scene, world) {
  let statue = null, ship = null, hat = null; const y = world.y;
  return {
    at: AT, get ship() { return ship; },
    frame(dt, game, C, t) {
      const s = game.stats, gerald = view.cast.gerald;
      if (s.fez && !hat) { hat = fez(); gerald.userData.neck.add(hat); } if (hat) hat.visible = !!s.fez;
      if (s.bronze && !statue) { statue = bronze(); statue.position.set(AT[0], y(...AT) - 0.05, AT[1]); statue.rotation.y = 0.35; scene.add(statue); view.renderer.shadowMap.needsUpdate = true; } if (statue) statue.visible = !!s.bronze && Math.hypot(AT[0] - C.x, AT[1] - C.z) < 150;
      if (s.blimp && !ship) { ship = airship(); ship.traverse((o) => { o.frustumCulled = false; }); scene.add(ship); }
      if (ship) { ship.visible = !!s.blimp; const a = t * 0.017; ship.position.set(Math.sin(a) * 74, 36 + Math.sin(t * 0.21) * 1.6, Math.cos(a) * 74); ship.rotation.set(Math.sin(t * 0.21 + 1) * 0.03, a - PI / 2, Math.sin(t * 0.3) * 0.025); for (const f of ship.userData.fans) f.rotation.z += dt * 11; }
    },
  };
}
