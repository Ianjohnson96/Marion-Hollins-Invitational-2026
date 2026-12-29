import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { baked, golfer, grubb, person, poseGolfer, swingAt } from '../src/render/people.js';

const where = (o, bone) => { o.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(o.userData.bones[bone].matrixWorld); };
/** Where the end of the arm is: the middle of the hand. */
const hand = (o, s) => { o.updateMatrixWorld(true); return new THREE.Vector3(0, -0.29, 0).applyMatrix4(o.userData.bones[s < 0 ? 'foreL' : 'foreR'].matrixWorld); };
const at = (q, secs = 1) => { const o = golfer(3); for (let t = 0; t < secs; t += 0.05) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); poseGolfer(o, q, t); } return o; };

describe('people', () => {
  it('are one drawing each, whatever they are wearing', () => { for (let i = 0; i < 24; i++) { let n = 0; golfer(i).traverse((o) => { if (o.isMesh) n++; }); expect(n).toBe(1); } });
  it('are about as tall as a person, and stand on the ground', () => { for (let i = 0; i < 24; i++) { const b = baked(golfer(i)).boundingBox; expect(b.max.y).toBeGreaterThan(1.6); expect(b.max.y).toBeLessThan(2.15); expect(Math.abs(b.min.y)).toBeLessThan(0.04); } });
  it('come in different shapes, hair and hats', () => { const seen = new Set(); for (let i = 0; i < 24; i++) seen.add(golfer(i).children[0].geometry.attributes.position.count); expect(seen.size).toBeGreaterThan(14); });
  it('have every corner tied to a real bone, with weights that add up', () => { const g = golfer(5).children[0], I = g.geometry.attributes.skinIndex, W = g.geometry.attributes.skinWeight, n = g.skeleton.bones.length; for (let i = 0; i < I.count; i += 7) { expect(I.getX(i)).toBeLessThan(n); expect(I.getY(i)).toBeLessThan(n); expect(W.getX(i) + W.getY(i)).toBeCloseTo(1, 1); } });
  it('bend at the knee when they walk, and only ever the right way', () => { const o = golfer(2); let most = 0; for (let t = 0; t < 3; t += 0.03) { o.position.set(0, 0, 0); poseGolfer(o, { pace: 1.7, state: 'walk' }, t); for (const k of ['shinL', 'shinR']) { o.updateMatrixWorld(true); const b = o.userData.bones, s = k.slice(-1), at = (n) => new THREE.Vector3().setFromMatrixPosition(b[n + s].matrixWorld), h = at('thigh'), n = at('shin'), f = at('foot'), u = (n.y - h.y) / (f.y - h.y), ahead = (h.z + (f.z - h.z) * u) - n.z; expect(ahead).toBeGreaterThanOrEqual(-0.002); most = Math.max(most, ahead); } } expect(most).toBeGreaterThan(0.08); });
  it('put a hand where they mean to', () => { const p = person({ skin: '#eec39a' }); p.userData.reach(1, [0.2, 1.1, -0.3]); const h = hand(p, 1); expect(h.distanceTo(new THREE.Vector3(0.2, 1.1, -0.3))).toBeLessThan(0.03); });
});
describe('a golf swing', () => {
  const aim = (t) => ({ state: 'aim', t, swing: 0, stops: [1, 2, 3], ball: { x: 0, z: -0.7, rest: true } });
  it('goes back before the ball goes, and through after it', () => { expect(swingAt(aim(0.9))).toBeCloseTo(0, 1); expect(swingAt(aim(0.25))).toBeLessThan(-0.9); expect(Math.abs(swingAt(aim(0)))).toBeLessThan(0.05); expect(swingAt({ state: 'walk', t: 1, swing: 0.5, stops: [1, 2] })).toBeGreaterThan(0.8); expect(swingAt({ state: 'walk', t: 1, swing: 0, stops: [] })).toBe(0); });
  it('is a small one for a putt', () => { expect(Math.abs(swingAt({ ...aim(0.25), stops: [1] }))).toBeLessThan(0.35); });
  it('is made side-on, with both hands on the club and the ball at the end of it', () => {
    const o = at(aim(1)), l = hand(o, -1), r = hand(o, 1); expect(l.distanceTo(r)).toBeLessThan(0.16);
    const chest = new THREE.Vector3(0, 0, -1).transformDirection(o.userData.bones.spine.matrixWorld); expect(chest.x).toBeGreaterThan(0.75);
    const head = new THREE.Vector3(0, -o.userData.club, 0).applyMatrix4(o.userData.bones.prop.matrixWorld); expect(Math.hypot(head.x, head.z + 0.7), `${head.x} ${head.z}`).toBeLessThan(0.2); expect(head.y).toBeLessThan(0.2); expect(head.y).toBeGreaterThan(-0.06);
  });
});
it('Grubb is still wider than most, in boots', () => { const wide = (o) => { const p = o.children[0].geometry.attributes.position; let m = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.98 && p.getY(i) < 1.06 && Math.abs(p.getX(i)) < 0.1) m = Math.max(m, -p.getZ(i)); return m; }; expect(wide(grubb())).toBeGreaterThan(wide(golfer(1))); expect(where(grubb(), 'head').y).toBeGreaterThan(1.3); });
