import * as THREE from 'three';
import { K } from '../sim/hole.js';
import { pour } from '../ui/format.js';

const rand = (a = 1) => (Math.random() - 0.5) * 2 * a, any = (l) => l[Math.floor(Math.random() * l.length)];
const BITS = { [K.WEED]: ['#7ea33c', '#a9b654', '#5f8a30'], [K.TALL]: ['#c4b064', '#a5aa4c', '#7ea33c'], [K.BRAMBLE]: ['#4f7f33', '#6b3b34', '#b3283c'], [K.SAND]: ['#e8d29a', '#c9ac6a', '#7f9138'], [K.MOSS]: ['#7c8a3e', '#5a6a2c', '#aaa496'], [K.DRIFT]: ['#f0e2bb', '#e2cd97', '#d3b87c'] };
const RUBBLE = { fridge: ['#e6ece4', '#8c9690', '#e0ad2f'], tyres: ['#2d2d30', '#4a4a4e'], trolley: ['#c3cacd', '#c8402f'], sofa: ['#a8602f', '#f1ead6', '#c98042'], tv: ['#6f4a2d', '#5e7f86', '#1f2b2e'], bath: ['#f1f3ee', '#ffcf24', '#5b6a3a'], gnome: ['#c8402f', '#3a6ea8', '#ffffff'], log: ['#6b4d36', '#d9b482', '#6f8a3c'], mole: ['#5b4026', '#7d5a38'], barrel: ['#9a6a3c', '#5d6266', '#c8402f', '#e0a23a'], pumpkin: ['#e8802a', '#f0b04a', '#f6e2a8', '#5d7a34'], flamingo: ['#f07aa0', '#e85a88', '#ffd0de'], pothole: ['#a59e8e', '#6f6a5e', '#e8702a', '#57788a'],
  pot: ['#a8845c', '#3f8f96', '#e8d2a4'], crate: ['#8a6a48', '#a8845c', '#b58a56'], anchor: ['#5d6266', '#7a5a44'], dinghy: ['#c8402f', '#f4efe0', '#b58a56'], buoy: ['#c8402f', '#f4efe0', '#4a5a2a'], deckchair: ['#c98f56', '#3f8fc4', '#f4efe0'], bucket: ['#3f8fc4', '#f7d046', '#e6cf98'], cone: ['#ff9ab8', '#d9a35c', '#fff6e4'], ring: ['#f4efe0', '#c8402f'], cannonball: ['#33373a', '#6d767a', '#d8bd82'], sandcastle: ['#e6cf98', '#d3b87c', '#f0e2bb'] };
const PARTY = ['#ffd23c', '#c8402f', '#ffffff', '#79b54a', '#9ccfe0'];

/** Everything that happens in the rules, turned into things you can see. */
export function createEffects(view) {
  const P = view.particles, y = (x, z) => view.world.y(x, z);
  const fx = {
    burst(x, h, z, n, cols, v = 3, size = 0.08) { for (let i = 0; i < n; i++) P.add(x + rand(0.25), h + rand(0.15), z + rand(0.25), rand(v * 0.6), Math.random() * v * 0.9 + 0.5, rand(v * 0.6), { color: any(cols), size: size * (0.6 + Math.random()), life: 0.6 + Math.random() * 0.6, gravity: 8 }); },
    puff(x, h, z, n, color, v = 1.2) { for (let i = 0; i < n; i++) P.add(x + rand(0.4), h, z + rand(0.4), rand(v), Math.random() * v, rand(v), { color, size: 0.4 + Math.random() * 0.5, kind: 1, life: 0.9 + Math.random() * 0.7, gravity: -0.4, grow: 0.9, alpha: 0.42 }); },
    stars(x, h, z, n, v = 2, color = '#ffd23c', size = 0.16) { for (let i = 0; i < n; i++) P.add(x + rand(0.4), h, z + rand(0.4), rand(v * 0.6), v * (0.7 + Math.random() * 0.8), rand(v * 0.6), { color, size, kind: 2, life: 0.9, gravity: 4 }); },
    /** Shredded minutes, falling in front of you. */
    tape() { const c = view.camera.position, sx = -Math.sin(view.camera.rotation.y) * 4, sz = -Math.cos(view.camera.rotation.y) * 4; for (let i = 0; i < 90; i++) P.add(c.x + sx + rand(5), c.y + 2.2 + Math.random() * 2, c.z + sz + rand(5), rand(0.7), -0.4, rand(0.7), { color: PARTY[i % 5], size: 0.09, life: 3.2, gravity: 0.7, drag: 0.8 }); },
    confetti(x, z, n = 70, r = 4) { for (let i = 0; i < n; i++) P.add(x + rand(r), y(x, z) + 0.3 + Math.random(), z + rand(r), rand(1.4), 2.4 + Math.random() * 3.4, rand(1.4), { color: PARTY[i % 5], size: 0.1, kind: i % 3 ? 0 : 2, life: 1.9, gravity: 3 }); },
    splash(x, z, n = 14, v = 2) { for (let i = 0; i < n; i++) P.add(x + rand(0.4), -0.1, z + rand(0.4), rand(1.3), v * (0.6 + Math.random()), rand(1.3), { color: '#cfeaf2', size: 0.05 + Math.random() * 0.04, kind: 1, life: 0.6, gravity: 9 }); for (const p of view.ponds) p.splash(x, z); },
  };
  const LEAFY = ['#4c7a30', '#5f8e38', '#74a043', '#3f6a2b'], CHIPS = ['#d9b482', '#e8cc9a', '#6b4d36'];
  /** Bits jump up off the ground and towards your hands. */
  const toYou = (x, h, z, n, cols, size) => { const c = view.camera.position; for (let i = 0; i < n; i++) { const T = 0.42 + Math.random() * 0.22, dy = c.y - 0.75 - h; P.add(x + rand(0.12), h, z + rand(0.12), (c.x - x) * 0.72 / T + rand(0.5), dy / T + 3.5 * T, (c.z - z) * 0.72 / T + rand(0.5), { color: any(cols), size: size * (0.7 + Math.random() * 0.6), life: T, gravity: 7, drag: 0 }); } };
  /** A stroke that landed just right: a flash of light along the cut. */
  const sweet = (x, h, z) => { view.kick = 1; fx.stars(x, h, z, 9, 2.6, '#fff2b0', 0.17); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; P.add(x + Math.cos(a) * 0.25, h, z + Math.sin(a) * 0.25, Math.cos(a) * 3.4, 0.35, Math.sin(a) * 3.4, { color: '#fffbe0', size: 0.075, life: 0.34, gravity: 0, drag: 3 }); } };
  const AUTUMN = ['#d8571f', '#e8952a', '#b83a22', '#c9862f', '#e3b341'];
  const on = {
    pile(e) { const g = y(e.x, e.z), n = Math.min(90, 20 + e.n); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.6 + Math.random() * 1.9; P.add(e.x + rand(0.4), g + 0.2 + Math.random() * 0.5, e.z + rand(0.4), Math.cos(a) * v, 2.4 + Math.random() * 3.2, Math.sin(a) * v, { color: any(AUTUMN), size: 0.12 + Math.random() * 0.07, life: 1.5 + Math.random() * 1.1, gravity: 2.6, drag: 1.1 }); } fx.stars(e.x, g + 0.5, e.z, 5); view.shake = Math.max(view.shake, 0.12); },
    /** The tree has reached the ground. */
    landed(e) { const g = y(e.x, e.z), dx = Math.sin(e.way), dz = Math.cos(e.way); view.shake = Math.max(view.shake, 0.3); for (let i = 0; i < 5; i++) fx.puff(e.x + dx * i * 0.45, g + 0.1, e.z + dz * i * 0.45, 2, '#cdbd9a', 1.5); fx.burst(e.x + dx * 1.5, g + 0.35, e.z + dz * 1.5, 26, LEAFY, 3.8, 0.1); fx.burst(e.x, g + 0.2, e.z, 8, CHIPS, 2.6, 0.08); },
    cut(e, game) {
      if (e.clean) sweet(e.x, y(e.x, e.z) + 0.35, e.z);
      if (e.hand) {
        if (e.hand !== 'trimmer') view.swing = 1; if (!e.n) return; const bits = BITS[e.kind] ?? BITS[1], g = y(e.x, e.z);
        fx.burst(e.x, g + 0.18, e.z, Math.min(9, 2 + e.n * 0.5), bits, e.hand === 'scythe' ? 3.4 : 2, 0.05); if (e.hand !== 'trimmer' || Math.random() < 0.4) toYou(e.x, g + 0.2, e.z, Math.min(5, 1 + e.n / 6), e.hand === 'gilt' ? ['#ffd23c', '#fff0a8'] : bits, 0.055);
        return;
      }
      const p = game.player, s = game.stats, mowing = p.tool === 1, big = mowing ? s.ride : 0, bits = BITS[e.kind] ?? BITS[1], n = Math.min(12 + big * 7, 2 + e.n * 0.35), sx = -Math.sin(p.mowYaw), sz = -Math.cos(p.mowYaw), w = mowing ? s.cutWidth * 0.5 : 0.6, g = y(e.x, e.z);
      if (mowing) view.bite = Math.min(1, (view.bite ?? 0) + 0.25 + (e.tall ? 0.2 : 0));
      for (let i = 0; i < n; i++) { const o = rand(w); P.add(e.x - sz * o + rand(0.15), g + 0.15 + Math.random() * 0.3, e.z + sx * o + rand(0.15), -sx * (0.6 + Math.random() * 1.6) + rand(1.1), 1.6 + Math.random() * (2.3 + big * 0.6), -sz * (0.6 + Math.random() * 1.6) + rand(1.1), { color: any(bits), size: 0.05 + Math.random() * (0.06 + big * 0.02), life: 0.5 + Math.random() * 0.5 }); }
      // The big ones throw a plume out of the side.
      if (big > 1) for (let i = 0; i < big * 2; i++) P.add(e.x - sz * w * 0.9 - sx, g + 0.8 + big * 0.5, e.z + sx * w * 0.9 - sz, -sz * (3 + Math.random() * 3), 2.5 + Math.random() * 2, sx * (3 + Math.random() * 3), { color: any(bits), size: 0.09 + Math.random() * 0.08, life: 0.9, gravity: 6 });
      if (e.kind === K.TALL && Math.random() < 0.5) P.add(e.x + rand(0.5), g + 0.9, e.z + rand(0.5), rand(0.6), 0.5, rand(0.6), { color: '#fffbe8', size: 0.05, kind: 1, life: 3.2, gravity: -0.05, drag: 0.6 });
      if (e.neat && Math.random() < 0.25) P.add(e.x + rand(w), g + 0.3, e.z + rand(w), 0, 0.9, 0, { color: '#fff2b0', size: 0.12, kind: 2, life: 0.6, gravity: 0 });
    },
    stripe(e, game) { const p = game.player, sx = Math.sin(p.mowYaw), sz = Math.cos(p.mowYaw); for (let i = 0; i < 9 + e.n * 2; i++) { const o = Math.random() * 7; P.add(e.x + sx * o + rand(0.3), y(e.x, e.z) + 0.15, e.z + sz * o + rand(0.3), 0, 0.7 + Math.random() * 0.7, 0, { color: e.n > 5 ? '#ffd23c' : '#fff6c8', size: 0.1 + e.n * 0.012, kind: 2, life: 0.9, gravity: 0 }); } },
    patch(e) { if (Math.random() < 0.6) for (let i = 0; i < 3; i++) P.add(e.x + rand(0.8), y(e.x, e.z) + 0.15, e.z + rand(0.8), 0, 0.7 + Math.random() * 0.5, 0, { color: '#fff6c8', size: 0.13, kind: 2, life: 0.7, gravity: 0 }); },
    rake() { view.swing = 1; },
    grab(e) { view.swing = 1; if (e.n) toYou(e.x, y(e.x, e.z) + 0.1, e.z, Math.min(9, 2 + e.n), ['#d8571f', '#e8952a', '#b83a22', '#c9862f'], 0.1); },
    snip(e) { view.swing = 1; if (e.hit) { view.kick = Math.max(view.kick, 0.55); view.shake = Math.max(view.shake, 0.1); } if (e.clean) sweet(e.x, y(e.x, e.z) + 0.55, e.z); if (e.hit) fx.burst(e.x, y(e.x, e.z) + 0.6, e.z, 5, ['#6b4d36', '#d9b482'], 2.2); },
    chop(e) { const g = y(e.x, e.z), bush = e.what === 'bush'; fx.burst(e.x, g + (bush ? 0.55 : 0.4), e.z, bush ? 9 : 7, bush ? LEAFY : CHIPS, 2.8, 0.07); },
    scrub(e, game) { if (Math.random() < (e.n ? 0.4 : 0.12)) P.add(e.x + rand(game.stats.washWidth * 0.5), y(e.x, e.z) + 0.06, e.z + rand(0.2), rand(0.35), 0.35 + Math.random() * 0.5, rand(0.35), { color: any(['#dff1ff', '#ffe6f4', '#ecffe2']), size: 0.05 + Math.random() * 0.09, kind: 3, life: 1 + Math.random(), gravity: -0.1, drag: 1.2, alpha: 0.9 }); if (Math.random() < 0.75) P.add(e.x + rand(game.stats.washWidth * 0.5), y(e.x, e.z) + 0.05, e.z + rand(0.15), rand(0.4), 0.4 + Math.random() * 0.6, rand(0.4), { color: e.n && Math.random() < 0.5 ? '#8a7a52' : '#f4fbff', size: 0.035 + Math.random() * 0.05, kind: 1, life: 0.6, gravity: 1.2, alpha: 0.85 }); },
    combo(e, game) { fx.confetti(game.player.x, game.player.z, 50); },
    burst(e) { view.mends.burst(e.x, e.z); }, twist(e) { fx.burst(e.x, y(e.x, e.z) + 0.1, e.z, 5, ['#6b4a2c', '#7ea33c', '#4b341f'], 1.4, 0.06); },
    mended(e) { const g = y(e.x, e.z); fx.stars(e.x, g + 0.6, e.z, 10); fx.puff(e.x, g + 0.3, e.z, 3, '#e8dcbc', 0.8); },
    turf(e) { for (let i = 0; i < 2; i++) P.add(e.x + rand(0.5), y(e.x, e.z) + 0.1, e.z + rand(0.5), rand(0.8), 1.2, rand(0.8), { color: any(['#6b4a2c', '#7ea33c', '#4b341f']), size: 0.05, life: 0.5, gravity: 7 }); },
    gagdrop(e) { for (let i = 0; i < 10; i++) P.add(e.x + rand(0.5), y(e.x, e.z) + e.up, e.z + rand(0.5), rand(0.8), 0.4, rand(0.8), { color: any(['#fffdf0', '#fff3c4', '#ffd23c']), size: 0.12, life: 3.4, gravity: 1.6, drag: 0.9 }); },
    gagend(e) { fx.puff(e.x, y(e.x, e.z) + 0.3, e.z, 8, '#e8dcbc', 1.4); fx.stars(e.x, y(e.x, e.z) + 0.4, e.z, 6); },
    thwack(e) { fx.stars(e.x, y(e.x, e.z) + 1.7, e.z, 7, 2, '#ffe07a', 0.18); view.shake = Math.max(view.shake, 0.2); },
    leafbag(e) { for (let i = 0; i < Math.min(8, e.n); i++) P.add(e.x + rand(0.5), y(e.x, e.z) + 0.2, e.z + rand(0.5), rand(0.8), 1.8, rand(0.8), { color: any(['#d8571f', '#e8952a', '#b83a22', '#c9862f']), size: 0.12, life: 0.45, gravity: 1 }); },
    saw(e) { if (e.hit) fx.burst(e.x, y(e.x, e.z) + 0.5, e.z, 3, ['#d9b482', '#e8cc9a'], 3); },
    scoop(e) { view.swing = 1; if (!e.wet) return; fx.splash(e.x, e.z); if (e.n) fx.burst(e.x, 0.1, e.z, 10, ['#9db53c', '#5d7a22'], 2.4); },
    spray(e, game) {
      const o = new THREE.Vector3(0.24, -0.23, -1.3).applyQuaternion(view.camera.quaternion).add(view.camera.position), g = y(e.x, e.z);
      for (let i = 0; i < 4; i++) { const k = 0.13; P.add(o.x, o.y, o.z, (e.x - o.x) / k + rand(2), (g - o.y) / k + rand(1.2), (e.z - o.z) / k + rand(2), { color: '#eaf7fc', size: 0.05, kind: 1, life: 0.13, gravity: 0, drag: 0, alpha: 0.75, grow: 0.7 }); }
      if (Math.random() < 0.5) { const k = Math.floor(Math.random() * 5), side = (k - 2) * 0.16; P.add(e.x + Math.cos(view.camera.rotation.y) * rand(0.9), g + 0.62 + side, e.z - Math.sin(view.camera.rotation.y) * rand(0.9), 0, 0.08, 0, { color: ['#a77be0', '#5aa7f0', '#6fd06a', '#ffe15a', '#ff7a5a'][k], size: 0.34, kind: 1, life: 0.7, gravity: 0, alpha: 0.16 }); } // A bit of rainbow in the spray
      for (let i = 0; i < 3; i++) P.add(e.x + rand(game.stats.washWidth * 0.5), g + 0.05, e.z + rand(0.35), rand(1.6), 1 + Math.random() * 1.8, rand(1.6), { color: e.n && Math.random() < 0.5 ? '#6a5c38' : '#dcecf0', size: 0.06 + Math.random() * 0.06, kind: 1, life: 0.45, gravity: 6, alpha: 0.7 });
    },
    swing(e) { view.swing = 1; if (e.hit) { view.shake = Math.max(view.shake, 0.16); view.later = { t: 0.16, x: e.x, z: e.z }; } },
    quake(e) { view.shake = Math.max(view.shake, 0.4); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, x = e.x + Math.cos(a) * 0.8, z = e.z + Math.sin(a) * 0.8; P.add(x, y(x, z) + 0.1, z, Math.cos(a) * e.r * 1.8, 0.8, Math.sin(a) * e.r * 1.8, { color: '#cdbd9a', size: 0.4, kind: 1, life: 0.6, gravity: 0, grow: 1, alpha: 0.4 }); } },
    broke(e) { if (e.what === 'bush' || e.what === 'sapling') { const g = y(e.x, e.z); view.bushes.fell(e, view.camera.position); fx.burst(e.x, g + 0.6, e.z, 30, LEAFY, 3.6, 0.11); toYou(e.x, g + 0.5, e.z, 9, LEAFY, 0.1); if (e.what === 'sapling') { fx.burst(e.x, g + 0.3, e.z, 10, CHIPS, 3, 0.08); view.shake = Math.max(view.shake, 0.1); for (let i = 0; i < 4; i++) P.add(e.x + rand(0.4), g + 1.7, e.z + rand(0.4), rand(2.4), 2.6 + Math.random() * 1.4, rand(2.4), { color: '#39424c', size: 0.2, life: 1.7, gravity: -1.4, drag: 0.3, spin: 30 }); } return; } fx.burst(e.x, y(e.x, e.z) + 0.5, e.z, e.what === 'mole' ? 14 : 34, RUBBLE[e.what] ?? RUBBLE.log, 4.4, 0.13); fx.puff(e.x, y(e.x, e.z) + 0.3, e.z, 7, '#cdbd9a'); view.shake = Math.max(view.shake, 0.22); },
    boom(e) { const g = y(e.x, e.z); view.shake = 1; fx.burst(e.x, g + 0.3, e.z, 90, ['#5b4026', '#7ea33c', '#c4b064', '#3a2a1a'], 10, 0.12); for (let i = 0; i < 26; i++) P.add(e.x + rand(0.8), g + 0.4, e.z + rand(0.8), rand(5), 2 + Math.random() * 6, rand(5), { color: i % 3 ? '#ffb648' : '#fff0b8', size: 0.9, kind: 1, life: 0.35 + Math.random() * 0.2, gravity: 0, grow: 3 }); fx.puff(e.x, g + 0.8, e.z, 24, '#8d8272', 3.5); },
    parade(e, game) { if (game.stats.ticker) fx.tape(); },
    empty(e, game) {
      if (game.stats.ticker) fx.tape();
      const g = y(e.x, e.z), far = e.how !== 'hand', c = view.camera.position; view.cast.heap = 1;
      if (far) for (let i = 0; i < 40; i++) { const T = 0.75 + Math.random() * 0.25; P.add(c.x + rand(0.3), c.y - 0.5, c.z + rand(0.3), (e.x - c.x) / T + rand(0.6), (g + 1 - c.y + 0.5) / T + 3.5 * T, (e.z - c.z) / T + rand(0.6), { color: any(['#7ea33c', '#a9b654', '#b9853a', '#5d4a28']), size: 0.12, life: T, gravity: 7, drag: 0 }); }
      for (let i = 0; i < 24; i++) P.add(e.x + rand(0.4), g + 1.2 + Math.random() * 0.6, e.z + rand(0.5), rand(0.7), Math.random() * 1.6, rand(0.7), { color: any(['#7ea33c', '#a9b654', '#b9853a', '#5d4a28']), size: 0.09, life: 0.8, gravity: 8 });
      view.coins = { ...pour(e.v), t: 0, full: e.full, sent: 0, x: e.x, z: e.z };
    },
    cash(e) { if (!e.x || !['coin', 'net', 'ball', 'goose', 'bonk', 'cone', 'sorry', 'thanks', 'caught', 'fee', 'fare', 'loop'].includes(e.why)) return; if (Math.hypot(e.x - view.camera.position.x, e.z - view.camera.position.z) < 60) fx.stars(e.x, y(e.x, e.z) + 0.6, e.z, { net: 1, coin: 6, cone: 2, fee: 5, fare: 4, loop: 16 }[e.why] ?? 9, 2.6, '#ffd23c', 0.15); },
    find(e) { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; P.add(e.x, y(e.x, e.z) + 0.7, e.z, Math.cos(a) * 2.3, 1.6 + Math.random() * 2, Math.sin(a) * 2.3, { color: '#fff0a8', size: 0.18, kind: 2, life: 1.2, gravity: 2.4 }); } },
    munch(e) { fx.burst(e.x, y(e.x, e.z) + 0.4, e.z, 3, ['#7ea33c'], 1.2); }, mole(e) { fx.burst(e.x, y(e.x, e.z) + 0.2, e.z, 16, ['#5b4026', '#7d5a38'], 3); }, fuse() { view.swing = 1; },
    knock(e) { if (e.mend) { view.swing = 1; fx.burst(e.x, y(e.x, e.z) + 0.6, e.z, 4, ['#d9b482', '#e8dcbc'], 2, 0.06); return; } const b = view.world.course.buildings[e.building], w = b.face % 2, o = rand((w ? b.hd : b.hw) * 0.8), s = [1, 1, -1, -1][b.face], out = (w ? b.hw : b.hd) + 0.2, x = b.x + (w ? s * out : o), z = b.z + (w ? o : s * out); fx.burst(x, y(x, z) + 0.8 + Math.random() * 1.8, z, 4, ['#d9b482', '#c79a5a', '#e8dcbc'], 2); view.swing = 1; },
    scaffold(e) { const b = view.world.course.buildings[e.building]; fx.puff(b.x, y(b.x, b.z) + 1, b.z, 16, '#d8ccb0', 3); },
    built(e) { const g = y(e.x, e.z), b = view.world.course.buildings[e.building]; view.shake = Math.max(view.shake, 0.3); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, x = e.x + Math.cos(a) * (b.hw + 0.8), z = e.z + Math.sin(a) * (b.hd + 0.8); P.add(x, g + 0.4 + Math.random() * 3, z, Math.cos(a) * 2, 0.6, Math.sin(a) * 2, { color: '#e8dcc4', size: 0.9, kind: 1, life: 1.1, gravity: -0.2, grow: 1.4, alpha: 0.5 }); P.add(x, g + 1 + Math.random() * 3, z, Math.cos(a) * 1.5, 3 + Math.random() * 3, Math.sin(a) * 1.5, { color: PARTY[i % 5], size: 0.13, kind: i % 3 ? 0 : 2, life: 2.2, gravity: 3 }); } },
    job(e, game) { fx.confetti(game.player.x, game.player.z, 40); },
    legdone(e, game) { fx.confetti(game.player.x, game.player.z, 60, 4); view.celebrate(e.n); },
    holedone(e, game) { fx.confetti(game.player.x, game.player.z, 120, 6); view.celebrate(e.n); },
    bonk(e) { fx.stars(e.x, y(e.x, e.z) + (e.boss ? 1.4 : 0.6), e.z, 12, 3, '#ffe27a', 0.22); view.shake = Math.max(view.shake, 0.2); },
    honk(e) { for (let i = 0; i < 9; i++) P.add(e.x + rand(0.3), y(e.x, e.z) + 0.6, e.z + rand(0.3), rand(1), 1 + Math.random(), rand(1), { color: '#f7f4ea', size: 0.11, life: 1.6, gravity: 1, drag: 2.5 }); },
    caught(e) { fx.stars(e.x, y(e.x, e.z) + 0.5, e.z, 20, 3.2); }, thunk(e) { fx.burst(e.x, y(e.x, e.z) + 1.5, e.z, 30, ['#6f9f4a', '#8bb154', '#5b8c4c'], 3, 0.14); fx.puff(e.x, y(e.x, e.z) + 0.3, e.z, 8, '#cdbd9a'); },
    pulled(e) { fx.splash(e.x, e.z, 50, 4); }, bonked() { view.shake = Math.max(view.shake, 0.12); }, whiff(e) { fx.burst(e.x, y(e.x, e.z) + 0.1, e.z, 9, ['#7ea33c', '#5b4026'], 3); },
    thud(e) { fx.puff(e.x, y(e.x, e.z) + 0.2, e.z, 5, '#cdbd9a'); }, ball(e) { fx.stars(e.x, y(e.x, e.z) + 0.3, e.z, 5, 2, '#ffffff', 0.12); },
  };
  return {
    ...fx, react(e, game) { on[e.type]?.(e, game); },
    /** A sold load comes back as coins, for as long as it was worth. */
    frame(dt) {
      const q = view.coins; if (!q) return; q.t += dt; const c = view.camera.position, g = y(q.x, q.z), due = Math.min(q.coins, Math.ceil(q.t / q.secs * q.coins)), f = [-Math.sin(view.camera.rotation.y), -Math.cos(view.camera.rotation.y)];
      const near = Math.hypot(q.x - c.x, q.z - c.z) < 9, ox = near ? q.x : c.x + f[0] * 4, oz = near ? q.z : c.z + f[1] * 4, oy = near ? g + 1.2 : c.y - 1.6;
      for (; q.sent < due; q.sent++) { const T = 0.55 + Math.random() * 0.2; P.add(ox + rand(0.3), oy, oz + rand(0.3), (c.x + f[0] * 0.7 - ox) / T + rand(0.5), (c.y - 0.45 - oy) / T + 4 * T, (c.z + f[1] * 0.7 - oz) / T + rand(0.5), { color: any(['#ffcf3c', '#f7bd2a']), size: 0.12 + Math.random() * 0.04, kind: 4, life: T, gravity: 8, drag: 0, alpha: 1 }); if (q.sent % 3 === 0) P.add(ox + rand(0.4), oy + 0.2, oz + rand(0.4), rand(0.8), 1.6, rand(0.8), { color: '#fff6c8', size: 0.15, kind: 2, life: 0.6, gravity: 2 }); }
      if (q.sent >= q.coins) view.coins = null;
    },
  };
}
