import * as THREE from 'three';
/** Where the photograph of a hole is taken from: up behind the tee, looking down it. The lawn is taken from the gate. */
export function photoSpot(def, world) {
  const y = world.y; if (def.grounds) return { pos: [15, y(15, 17) + 5.2, 17], look: [-3, y(-3, -8) + 1.6, -8] };
  const sp = def.spine, [tx, tz] = def.tee, g = sp[sp.length - 1], q = sp[Math.min(sp.length - 1, 1)], len = Math.hypot(q[0] - tx, q[1] - tz) || 1, dx = (q[0] - tx) / len, dz = (q[1] - tz) / len, x = tx - dx * 6.5 + dz * 1.5, z = tz - dz * 6.5 - dx * 1.5, m = [tx + dx * 24 + (g[0] - tx) * 0.12, tz + dz * 24 + (g[1] - tz) * 0.12];
  return { pos: [x, Math.max(y(x, z), y(tx, tz)) + 5, z], look: [m[0], y(m[0], m[1]) + 0.4, m[1]] };
}
let paper = /** @type {HTMLCanvasElement|null} */ (null);
/** Take one, small, and give it back as a picture the browser can keep. The next frame is drawn as usual, so nobody sees it happen. */
export function takePhoto(view, game, def, w = 512, h = 288) {
  const c = view.camera, { pos, look } = photoSpot(def, game.world), fov = c.fov, cam = { free: true, noHands: true, calm: true, dry: true, fov: 52, pitch: 0, lean: 0, dx: 0, dy: 0, using: false, pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look) };
  c.fov = 52; c.updateProjectionMatrix(); view.frame(0.0001, game, cam);
  paper ??= document.createElement('canvas'); paper.width = w; paper.height = h; const from = view.renderer.domElement, k = Math.min(from.width / w, from.height / h), sw = w * k, sh = h * k, ctx = paper.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(from, (from.width - sw) / 2, (from.height - sh) / 2, sw, sh, 0, 0, w, h);
  c.fov = fov; c.updateProjectionMatrix(); return paper.toDataURL('image/jpeg', 0.74);
}
