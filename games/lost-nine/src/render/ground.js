import * as THREE from 'three';
import { segDist, S } from '../sim/hole.js';
import { noise2 } from '../sim/rng.js';
import { gridUniforms } from './shared.js';

/** The trails between holes are only a picture; the rules know them as open ground. */
export const TRAIL = 8;
const nearest = (t) => { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };

/**
 * The whole course as pictures the shaders can read: what stands on every 25 cm square, and the lie of the land.
 * Only the squares that changed are sent again.
 */
export function createGround(world) {
  const { holes, course } = world, x0 = Math.min(...holes.map((h) => h.x0)), z0 = Math.min(...holes.map((h) => h.z0));
  const W = Math.max(...holes.map((h) => (h.x0 - x0) * 4 + h.W)), H = Math.max(...holes.map((h) => (h.z0 - z0) * 4 + h.H));
  const data = new Uint8Array(W * H * 4), full = new Uint8Array(W * H);

  for (const t of course.trails) for (let k = 1; k < t.length; k++) {
    const [a, b] = [t[k - 1], t[k]], R = course.trailWidth + 0.4, i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - x0) * 4)), i1 = Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + R - x0) * 4)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - z0) * 4)), j1 = Math.min(H - 1, Math.ceil((Math.max(a[1], b[1]) + R - z0) * 4));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) / 4, z = z0 + (j + 0.5) / 4; if (segDist(x, z, ...a, ...b)[0] < 1.25 + (noise2(x * 0.6, z * 0.6, 3) - 0.5) * 0.9) data[(j * W + i) * 4 + 2] = TRAIL * 16; }
  }
  const write = (h, [i0, j0, i1, j1]) => {
    const ox = (h.x0 - x0) * 4, oz = (h.z0 - z0) * 4, id = h.def.id;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * h.W + i; if (!h.surface[c]) continue; const o = ((j + oz) * W + i + ox) * 4;
      data[o] = Math.min(255, h.heightOf(c) * 100); data[o + 1] = h.dir[c]; data[o + 2] = h.surface[c] * 16 + h.kind[c]; data[o + 3] = id;
    }
    return [i0 + ox, j0 + oz, i1 + ox, j1 + oz];
  };
  for (const h of holes) {
    const ox = (h.x0 - x0) * 4, oz = (h.z0 - z0) * 4; write(h, [0, 0, h.W - 1, h.H - 1]); h.dirty = null;
    for (let j = 0; j < h.H; j++) for (let i = 0; i < h.W; i++) { const c = j * h.W + i; if (h.surface[c] !== S.OUT) full[(j + oz) * W + i + ox] = Math.min(255, h.base[c] * 100); }
  }
  const state = nearest(new THREE.DataTexture(data, W, H)), base = nearest(new THREE.DataTexture(full, W, H, THREE.RedFormat));
  const lw = world.w, lh = world.h, lie = new Uint16Array(lw * lh * 4), half = THREE.DataUtils.toHalfFloat;
  // Shade gathers under every tree and against every wall.
  const open = new Float32Array(lw * lh).fill(1), dark = (x, z, r, k) => { const a = x - world.x0, b = z - world.z0, n = Math.ceil(r); for (let j = Math.max(0, Math.floor(b - n)); j <= Math.min(lh - 1, b + n); j++) for (let i = Math.max(0, Math.floor(a - n)); i <= Math.min(lw - 1, a + n); i++) { const d = Math.hypot(i - a, j - b) / r; if (d < 1) open[j * lw + i] *= 1 - k * (1 - d * d) ** 1.5; } };
  for (const t of world.trees) dark(t.x, t.z, [4.4, 3, 4.6, 3.4, 1.6][t.kind] * t.s, 0.62); dark(...course.oak, 6.5, 0.6); for (const id in course.buildings) { const b = course.buildings[id]; dark(b[0] ?? b.x, b[1] ?? b.z, 7.5, 0.6); }
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) { const o = (j * lw + i) * 4, x = world.x0 + i, z = world.z0 + j; lie[o] = half(world.y(x, z)); lie[o + 1] = half(world.edge(x, z)); lie[o + 2] = half(world.near(x, z)); lie[o + 3] = half(Math.max(0.08, open[j * lw + i])); }
  const land = new THREE.DataTexture(lie, lw, lh, THREE.RGBAFormat, THREE.HalfFloatType); land.minFilter = land.magFilter = THREE.LinearFilter;
  for (const t of [state, base, land]) t.needsUpdate = true;
  const u = gridUniforms; u.uState.value = state; u.uFull.value = base; u.uLand.value = land; u.uGrid.value.set(x0, z0, 4, 0); u.uGridSize.value.set(W, H); u.uLandAt.value.set(world.x0, world.z0, lw, lh);
  course.holes.filter((d) => d.pond).slice(0, 2).forEach((d, i) => u.uPonds.value[i].set(...d.pond));

  return {
    x0, z0, W, H, data,
    /** Send whatever changed since last time. */
    sync(renderer) {
      const glt = renderer.properties.get(state).__webglTexture;
      for (const h of holes) {
        if (!h.dirty) continue; const [a, b, c, d] = write(h, h.dirty); h.dirty = null;
        if (!glt) { state.needsUpdate = true; continue; }
        const gl = renderer.getContext(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, glt);
        renderer.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); renderer.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); renderer.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4); renderer.state.pixelStorei(gl.UNPACK_ROW_LENGTH, W); renderer.state.pixelStorei(gl.UNPACK_SKIP_PIXELS, a); renderer.state.pixelStorei(gl.UNPACK_SKIP_ROWS, b);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, a, b, c - a + 1, d - b + 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
        renderer.state.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); renderer.state.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); renderer.state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      }
    },
    dispose() { state.dispose(); base.dispose(); land.dispose(); },
  };
}
