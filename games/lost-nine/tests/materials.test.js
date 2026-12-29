import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STUFF, stuffOf } from '../src/render/stuff.js';
import { box, cyl, part, rod } from '../src/render/shared.js';
import { HAND } from '../src/render/handtools.js';

const kinds = (g) => { const out = new Set(); g.traverse((o) => { const a = o.geometry?.attributes.stuff; if (a) for (let i = 0; i < a.count; i++) out.add(a.getX(i)); }); return out; };
describe('what things are made of', () => {
  it('knows steel, wood, rubber, gloss paint, leather and cloth by their colours', () => {
    expect(['#aeb7ba', '#b58a56', '#2c2a2a', '#c8402f', '#d9a85c', '#4f7a9c', '#f2ecda'].map(stuffOf)).toEqual([STUFF.metal, STUFF.wood, STUFF.rubber, STUFF.gloss, STUFF.leather, STUFF.cloth, STUFF.paint]);
  });
  it('carries the material and a grain in real metres on every piece', () => {
    const g = rod([0, 0, 0], [0, 0, 2], 0.02, '#b58a56'), a = g.attributes.stuff; let far = 0;
    for (let i = 0; i < a.count; i++) { expect(a.getX(i)).toBe(STUFF.wood); far = Math.max(far, a.getZ(i)); }
    expect(far).toBeCloseTo(2, 1);
  });
  it('runs the grain of a plank along its longest side', () => {
    const a = part(box(0.1, 0.05, 3), '#8a6242').attributes.stuff; let lo = 9, hi = -9; for (let i = 0; i < a.count; i++) { lo = Math.min(lo, a.getZ(i)); hi = Math.max(hi, a.getZ(i)); } expect(hi - lo).toBeCloseTo(3, 1);
  });
  it('gives an axe a wooden handle, a steel head, leather gloves and a cloth sleeve', () => {
    const k = kinds(HAND.axe()); for (const s of ['wood', 'metal', 'leather', 'cloth']) expect(k.has(STUFF[s]), s).toBe(true);
  });
  it('still accepts any colour three.js does', () => { expect(part(cyl(1, 1, 1), new THREE.Color('#fff')).attributes.stuff.getX(0)).toBe(STUFF.paint); });
});
import { cartView, machine } from '../src/render/machines.js';
import { onShow } from '../src/render/handtools.js';
import { BASE } from '../src/data/upgrades.js';
describe('somebody is driving', () => {
  const of = (o) => machine({ ...BASE, cutWidth: 2, ...o });
  it('puts gloved hands on every machine, and a wheel that turns on every ride', () => {
    for (const o of [{}, { engine: 1 }]) expect(kinds(of(o)).has(STUFF.leather)).toBe(true);
    for (const ride of [1, 2, 3, 4]) { const g = of({ engine: 1, ride, cutWidth: 4 }); expect(kinds(g).has(STUFF.leather), `ride ${ride}`).toBe(true); expect(g.userData.wheel, `wheel ${ride}`).toBeTruthy(); }
    expect(cartView().userData.wheel).toBeTruthy();
  });
  it('leaves parked machines empty', () => { for (const ride of [0, 1, 2, 3, 4]) expect(kinds(onShow(() => of({ engine: 1, ride, cutWidth: 4 }))).has(STUFF.leather)).toBe(false); });
});
