import * as THREE from 'three';
import { LOOKS } from './looks.js';
import { gridUniforms } from './shared.js';
import { bakeSky } from './sky.js';
import { createTerrain, createSnow, createWater } from './terrain.js';
import { createGrass, createFlowers, createBrambles, createLilies, createTrees } from './plants.js';
import { createParticles } from './particles.js';
import { createLeafMesh } from './leaves.js';
import * as M from './models.js';
import { CELL, K, S, greenOf } from '../sim/hole.js';
import { leafModes } from '../sim/game.js';
import { clamp, lerp, turn } from '../sim/rng.js';

const rand = (a = 1) => (Math.random() - 0.5) * 2 * a;
export const QUALITY = {
  low: { density: 9, scale: 0.75, shadow: 1024, grass: 0.55 }, medium: { density: 15, scale: 1, shadow: 1536, grass: 0.85 }, high: { density: 24, scale: 1.5, shadow: 2048, grass: 1 },
};
const KIND_BITS = { [K.WEED]: ['#7ea33c', '#a9b654', '#5f8a30'], [K.TALL]: ['#c4b064', '#a5aa4c', '#7ea33c'], [K.BRAMBLE]: ['#4f7f33', '#6b3b34', '#b3283c'], [K.SAND]: ['#e8d29a', '#c9ac6a', '#7f9138'], [K.SNOW]: ['#ffffff', '#e4eef8'], [K.DRIFT]: ['#ffffff', '#e4eef8'] };

export class View {
  constructor(canvas, quality = 'medium') {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.06, 420); this.camera.rotation.order = 'YXZ';
    this.handCam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
    this.quality = quality; this.dynamic = 1; this.shake = 0; this.t = 0; this.hidden = false; this.swing = 0; this.kick = 0; this.bob = 0;
    this.particles = createParticles();
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; this.hemi = new THREE.HemisphereLight();
    this.hand = new THREE.Scene(); this.handSun = new THREE.DirectionalLight(); this.handHemi = new THREE.HemisphereLight(); this.hand.add(this.handSun, this.handSun.target, this.handHemi);
    this.rig = new THREE.Group(); this.hand.add(this.rig); this.held = {}; this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight, q = QUALITY[this.quality];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.scale) * this.dynamic); this.renderer.setSize(w, h, false);
    for (const c of [this.camera, this.handCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }
  setQuality(q, game) { this.quality = q; this.dynamic = 1; this.resize(); this.load(game); }

  /** Give back everything the last hole put on the graphics card. */
  clear() {
    this.scene?.remove(this.particles.mesh);
    this.scene?.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m && m !== M.propMaterial) { m.map?.dispose(); m.dispose(); } });
    if (this.scene) { this.scene.background = null; this.skyRT?.texture.dispose(); this.skyRT?.dispose(); }
  }
  load(game) {
    this.clear(); this.tex?.dispose(); this.fullTex?.dispose();
    const { hole } = game, def = hole.def, look = this.look = LOOKS[def.look], scene = this.scene = new THREE.Scene(), q = QUALITY[this.quality];
    this.game = game; this.hole = hole;
    const [az, el] = look.sun.map((d) => d * Math.PI / 180);
    const dir = this.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    this.renderer.toneMappingExposure = look.exposure * 1.18;
    this.skyRT = bakeSky(this.renderer, look, dir); scene.background = this.skyRT.texture;
    scene.fog = new THREE.Fog(look.fog, look.fogNear, look.fogFar);
    this.sun.color.set(look.sunColor); this.sun.intensity = look.sunPower; this.hemi.color.set(look.sky); this.hemi.groundColor.set(look.ground); this.hemi.intensity = look.ambient;
    const sc = this.sun.shadow; sc.mapSize.set(q.shadow, q.shadow); sc.map?.dispose(); sc.map = null; Object.assign(sc.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 170 }); sc.camera.updateProjectionMatrix(); sc.bias = -0.0006; sc.normalBias = 0.05;
    scene.add(this.sun, this.sun.target, this.hemi);
    this.handSun.color.copy(this.sun.color); this.handSun.intensity = look.sunPower * 0.9; this.handHemi.color.copy(this.hemi.color); this.handHemi.groundColor.copy(this.hemi.groundColor); this.handHemi.intensity = look.ambient * 1.25;

    // The grid, as a texture the plants and ground read.
    const make = () => { const t = new THREE.DataTexture(new Uint8Array(hole.W * hole.H * 4), hole.W, hole.H); t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
    this.tex = make(); this.fullTex = make(); const f = this.fullTex.image.data;
    for (let c = 0; c < hole.W * hole.H; c++) f[c * 4] = Math.min(255, hole.base[c] * 100); this.fullTex.needsUpdate = true;
    const u = gridUniforms; u.uState.value = this.tex; u.uFull.value = this.fullTex; u.uGrid.value.set(hole.x0, hole.z0, 1 / CELL, 0); u.uGridSize.value.set(hole.W, hole.H); u.uSweep.value = 1e6;
    u.uSunDir.value.copy(dir); u.uSunCol.value.set(look.sunColor); u.uSnow.value = def.snow ? 1 : 0; u.uAutumn.value = def.look === 'dusk' ? 1 : 0;
    hole.dirty = true; this.syncGrid();

    scene.add(createTerrain(hole), createTrees(hole, look));
    this.grass = createGrass(hole, q.density); scene.add(this.grass.group);
    if (def.snow) scene.add(createSnow(hole)); else scene.add(createFlowers(hole));
    if (def.brambles?.length) scene.add(createBrambles(hole));
    if (def.pond) { scene.add(createWater(hole, look), createLilies(hole)); }
    this.leaves = game.leaves.n ? createLeafMesh(game.leaves, def.look === 'dusk', { low: 6, medium: 12, high: 16 }[this.quality]) : null; if (this.leaves) { game.leaves.moved = true; scene.add(this.leaves.mesh); }
    scene.add(this.particles.mesh); this.particles.clear();

    // Furniture
    const y = (x, z) => hole.y(x, z), put = (o, x, z, ry = 0, lift = 0) => { o.position.set(x, y(x, z) + lift, z); o.rotation.y = ry; scene.add(o); return o; };
    const [gx, gz] = greenOf(def); this.flag = put(M.flag(def.id), gx, gz);
    put(M.sign([[`${def.id}. ${def.name}`, 1.15], `Par ${def.par}, ${def.yards} yards`, [def.id === 1 ? 'Please keep off the grass' : def.id === 5 ? 'Please do not feed the gopher' : def.id === 7 ? 'Mind the leaf' : def.id === 8 ? 'Wet paint' : 'Visitors welcome', 0.72]], { size: 36 }), -3.3, -1.6, 0.35);
    put(M.bench(), 3.7, 0.6, -Math.PI / 2 - 0.2); for (const s of [-1.7, 1.7]) put(M.teeMarker('#c8402f'), s, -1.2);
    this.trailer = M.trailer(); this.gerald = M.goat({ coat: '#efe9da', patch: '#a87b50', hat: '#5b6a78', scarf: def.snow ? '#c8402f' : null }); scene.add(this.trailer, this.gerald);
    const club = M.clubhouse();
    if (def.clubhouse) { const a = def.spine[def.spine.length - 1]; club.position.set(a[0] + 1, hole.farY(a[0] + 1, a[1] - 17) - 0.3, a[1] - 17); } else { club.position.set(-3, hole.farY(-3, 17) - 0.3, 17); club.rotation.y = Math.PI; }
    if (def.clubhouse || def.id === 1) scene.add(club);
    this.objects = []; this.kevins = []; this.goats = []; this.drones = []; this.bombs = [];
    this.gopher = M.gopher(); this.gopher.visible = false; scene.add(this.gopher); this.gState = { t: 5, up: 0, on: false };
    this.finds = def.finds.map(([x, z]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, depthWrite: false, opacity: 0 })); m.position.set(x, y(x, z) + 0.5, z); return m; });
    this.birds = Array.from({ length: 9 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, -0.5, 0, 0.05, 0, 0, 0.12, 0, 0, -0.16, 0, 0, 0.12, 0.5, 0, 0.05], 3)); const b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#39424c', side: THREE.DoubleSide })); b.userData = { r: 14 + i * 5, s: 0.1 + (i % 4) * 0.03, h: 15 + (i * 7) % 12, p: i * 1.7 }; scene.add(b); return b; });
    this.butterflies = Array.from({ length: 12 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.03, -0.075, 0, -0.06, -0.06, 0, 0.055, 0, 0, -0.03, 0.06, 0, 0.055, 0.075, 0, -0.06], 3)); const b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: ['#fff3b0', '#ff9d5c', '#a9d4ff', '#ffffff'][i % 4], side: THREE.DoubleSide })); const a = def.spine[1 + (i % (def.spine.length - 1))]; b.userData = { x: a[0] + rand(5), z: a[1] + rand(9), p: i * 2.1 }; scene.add(b); return b; });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 18, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })); this.ball.castShadow = true; this.ball.visible = false; scene.add(this.ball);
    this.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false })); this.aimLine.visible = false; scene.add(this.aimLine);
    this.toolKey = ''; this.mowerKey = ''; this.mower = null; this.renderer.shadowMap.needsUpdate = true;
  }

  syncGrid() {
    const h = this.hole; if (!h.dirty) return; h.dirty = false;
    const d = this.tex.image.data;
    for (let c = 0, n = h.W * h.H; c < n; c++) { if (!h.surface[c]) continue; const i = c * 4; d[i] = Math.min(255, h.heightOf(c) * 100); d[i + 1] = h.dir[c]; d[i + 2] = h.surface[c] * 16 + h.kind[c]; d[i + 3] = 255; }
    this.tex.needsUpdate = true;
  }

  /** Swap the tool in view when the player or their gear changes. */
  syncTools(game) {
    const p = game.player, s = game.stats;
    const mk = s.ride === 2 ? 'combine' : s.ride ? 'ride' : s.engine ? 'power' : 'push', key = mk + s.cutWidth.toFixed(2) + s.cup;
    if (key !== this.mowerKey) {
      if (this.mower) this.scene.remove(this.mower);
      this.mower = M.mower(mk); const extra = M.deckGuide(s.cutWidth, mk);
      if (mk === 'combine') { this.reel = M.reel(s.cutWidth); this.reel.position.set(0, 0.55, -2.15); extra.position.z = -2.1; this.mower.add(this.reel); } else this.reel = null;
      this.mower.add(extra); if (s.cup) { const c = M.teacup(); c.position.set(...(mk === 'power' ? [0.2, 1.05, 1.1] : mk === 'ride' ? [0.3, 0.82, -0.5] : mk === 'combine' ? [0.6, 1.56, -1.15] : [0.2, 1.05, 1.1])); this.mower.add(c); }
      this.mowerKind = mk; this.mowerKey = key; this.scene.add(this.mower);
    }
    const id = p.tool === 1 ? '' : p.tool === 2 ? (leafModes(s)[p.leafMode] === 'vac' ? 'vac' : s.jet ? 'jet' : s.blower ? 'blower' : 'rake') : p.tool === 3 ? (s.chainsaw ? 'chainsaw' : 'loppers') : ['', '', '', '', 'sandrake', 'net', 'washer', 'hammer', 'dynamite'][p.tool];
    if (id !== this.toolKey) { for (const k in this.held) this.held[k].visible = false; if (id) { if (!this.held[id]) { this.held[id] = M.HELD[id](); this.held[id].traverse((o) => { o.castShadow = o.receiveShadow = false; }); this.rig.add(this.held[id]); } this.held[id].visible = true; } this.toolKey = id; this.draw = 0; }
  }

  animateHeld(game, dt, using) {
    const id = this.toolKey, p = game.player; this.draw = Math.min(1, (this.draw ?? 0) + dt * 5); this.swing = Math.max(0, this.swing - dt * (id === 'hammer' ? 2.7 * game.stats.rate : 3.2)); this.kick *= Math.exp(-9 * dt);
    if (!id) return; const h = this.held[id], sw = this.swing, e = 1 - this.draw, bob = Math.sin(this.bob) * 0.012 * Math.min(1, p.speed / 3), bob2 = Math.abs(Math.cos(this.bob)) * 0.014 * Math.min(1, p.speed / 3);
    const jig = using ? rand(0.0035) : 0;
    const pose = (x, y, z, rx, ry = 0, rz = 0) => { h.position.set(x + bob + this.swayX, y - bob2 - e * 0.5 + this.swayY + jig, z); h.rotation.set(rx, ry, rz); };
    if (id === 'rake' || id === 'sandrake') { const k = id === 'rake' ? Math.sin(sw * Math.PI) : using ? 0.5 + Math.sin(this.t * 9) * 0.06 : 0; pose(0.3, -0.36 - k * 0.08, -0.85 + (id === 'rake' ? k * 0.42 : 0) - (using ? 0.1 : 0), -0.3 - k * 0.12, 0.34, 0); }
    else if (id === 'blower' || id === 'vac') pose(0.3, -0.36, -0.72 + this.kick * 0.06, using ? -0.12 : -0.22, 0.09);
    else if (id === 'jet') pose(0.06, -0.66 + (using ? rand(0.008) : 0), -0.95 + (using ? 0.08 : 0), 0.06);
    else if (id === 'loppers') { pose(0.1, -0.33, -1.0, 0.12, 0.08, 0.3); const o = 0.28 * (1 - Math.sin(sw * Math.PI)); h.userData.a.rotation.y = o; h.userData.b.rotation.y = -o; }
    else if (id === 'chainsaw') { pose(0.26, -0.34 + (using ? rand(0.004) : 0), -0.72 - (using ? 0.1 : 0), using ? 0.02 : 0.1, 0.13, using ? 0.35 : 0.1); h.userData.bar.position.z = using ? rand(0.006) : 0; }
    else if (id === 'net') { const k = Math.sin(sw * Math.PI); pose(0.32, -0.33 - k * 0.12, -0.9 + k * 0.3, -0.2 - k * 0.16, 0.34, 0); }
    else if (id === 'washer') pose(0.27, -0.29, -0.62 + (using ? rand(0.004) : 0), -0.02, 0.16);
    else if (id === 'hammer') { const k = sw > 0.62 ? (1 - sw) / 0.38 : sw / 0.62, a = sw > 0.62 ? lerp(0.35, -1.75, 1 - (sw - 0.62) / 0.38) : lerp(0.35, -1.75, sw / 0.62); pose(0.42 - k * 0.2, -0.5 + k * 0.1, -1.15 - k * 0.18, a * (sw > 0 ? 1 : 1), 0, -0.22 * (1 - k)); if (sw <= 0) h.rotation.x = 0.35; }
    else if (id === 'dynamite') pose(0.3, -0.3 + Math.sin(sw * 3.14) * 0.3, -0.85 - Math.sin(sw * 3.14) * 0.4, 0.25, 0, -0.2);
  }

  /** Things that happened this frame, as particles and shakes. */
  react(e, game) {
    const P = this.particles, hole = this.hole, y = (x, z) => hole.y(x, z);
    if (e.type === 'cut') {
      const p = game.player, bits = KIND_BITS[e.kind] ?? KIND_BITS[1], n = Math.min(14, 2 + e.n * 0.35), sx = -Math.sin(p.mowYaw), sz = -Math.cos(p.mowYaw), w = game.player.tool === 1 ? game.stats.cutWidth * 0.5 : 0.6;
      const snow = e.kind >= K.SNOW, side = snow ? 1 : 0;
      for (let i = 0; i < n; i++) { const o = rand(w); P.add(e.x + sz * o * -1 + rand(0.15), y(e.x, e.z) + 0.15 + Math.random() * 0.3, e.z + sx * o + rand(0.15), -sx * (0.6 + Math.random() * 1.6) + rand(1.1) + side * sz * -3, 1.6 + Math.random() * 2.3, -sz * (0.6 + Math.random() * 1.6) + rand(1.1) + side * sx * 3, { color: bits[Math.floor(Math.random() * bits.length)], size: snow ? 0.1 + Math.random() * 0.12 : 0.05 + Math.random() * 0.06, kind: snow ? 1 : 0, life: 0.5 + Math.random() * 0.5, gravity: snow ? 5 : 7 }); }
      if (e.kind === K.TALL && Math.random() < 0.5) P.add(e.x + rand(0.5), y(e.x, e.z) + 0.9, e.z + rand(0.5), rand(0.6), 0.5, rand(0.6), { color: '#fffbe8', size: 0.05, kind: 1, life: 3.2, gravity: -0.05, drag: 0.6 });
      if (e.neat && Math.random() < 0.25) P.add(e.x + rand(w), y(e.x, e.z) + 0.3, e.z + rand(w), 0, 0.9, 0, { color: '#fff2b0', size: 0.12, kind: 2, life: 0.6, gravity: 0 });
    } else if (e.type === 'rake') this.swing = 1;
    else if (e.type === 'snip') { this.swing = 1; if (e.hit) this.burst(e.x, y(e.x, e.z) + 0.6, e.z, 5, ['#6b4d36', '#d9b482'], 2.2); }
    else if (e.type === 'saw') { if (e.hit) this.burst(e.x, y(e.x, e.z) + 0.5, e.z, 3, ['#d9b482', '#e8cc9a'], 3); }
    else if (e.type === 'scoop') { this.swing = 1; if (e.wet) { for (let i = 0; i < 14; i++) P.add(e.x + rand(0.4), 0, e.z + rand(0.4), rand(1.3), 1.5 + Math.random() * 2.4, rand(1.3), { color: '#cfeaf2', size: 0.05 + Math.random() * 0.04, kind: 1, life: 0.6, gravity: 9 }); if (e.n) this.burst(e.x, 0.1, e.z, 10, ['#9db53c', '#5d7a22'], 2.4); } }
    else if (e.type === 'spray') {
      const o = new THREE.Vector3(0.24, -0.23, -1.3).applyQuaternion(this.camera.quaternion).add(this.camera.position), gy = y(e.x, e.z);
      for (let i = 0; i < 4; i++) { const k = 0.13; P.add(o.x, o.y, o.z, (e.x - o.x) / k + rand(2), (gy - o.y) / k + rand(1.2), (e.z - o.z) / k + rand(2), { color: '#eaf7fc', size: 0.05, kind: 1, life: 0.13, gravity: 0, drag: 0, alpha: 0.75, grow: 0.7 }); }
      for (let i = 0; i < 3; i++) P.add(e.x + rand(game.stats.washWidth * 0.5), gy + 0.05, e.z + rand(0.35), rand(1.6), 1 + Math.random() * 1.8, rand(1.6), { color: e.n ? (Math.random() < 0.5 ? '#6a5c38' : '#dcecf0') : '#dcecf0', size: 0.06 + Math.random() * 0.06, kind: 1, life: 0.45, gravity: 6, alpha: 0.7 });
    } else if (e.type === 'swing') { this.swing = 1; if (e.hit) { this.shake = Math.max(this.shake, 0.16); this.later = { t: 0.16, x: e.x, z: e.z }; } }
    else if (e.type === 'broke') { const c = { fridge: ['#e6ece4', '#8c9690', '#e0ad2f'], tyres: ['#2d2d30', '#4a4a4e'], trolley: ['#c3cacd', '#c8402f'], sofa: ['#a8602f', '#f1ead6', '#c98042'], tv: ['#6f4a2d', '#5e7f86', '#1f2b2e'], bath: ['#f1f3ee', '#ffcf24', '#5b6a3a'], gnome: ['#c8402f', '#3a6ea8', '#ffffff'], snowman: ['#ffffff', '#e4eef8', '#e8772a'], log: ['#6b4d36', '#d9b482', '#6f8a3c'], mole: ['#5b4026', '#7d5a38'] }[e.what]; this.burst(e.x, y(e.x, e.z) + 0.5, e.z, e.what === 'mole' ? 14 : 34, c, 4.4, 0.13); this.puff(e.x, y(e.x, e.z) + 0.3, e.z, 7, '#cdbd9a'); this.shake = Math.max(this.shake, 0.22); }
    else if (e.type === 'boom') { this.shake = 1; this.burst(e.x, y(e.x, e.z) + 0.3, e.z, 90, ['#5b4026', '#7ea33c', '#c4b064', '#3a2a1a'], 10, 0.12); for (let i = 0; i < 26; i++) P.add(e.x + rand(0.8), y(e.x, e.z) + 0.4, e.z + rand(0.8), rand(5), 2 + Math.random() * 6, rand(5), { color: i % 3 ? '#ffb648' : '#fff0b8', size: 0.9, kind: 1, life: 0.35 + Math.random() * 0.2, gravity: 0, grow: 3 }); this.puff(e.x, y(e.x, e.z) + 0.8, e.z, 24, '#8d8272', 3.5); }
    else if (e.type === 'empty') { this.heapUp = 1; const h = e.how === 'cannon'; for (let i = 0; i < (h ? 40 : 24); i++) P.add(e.x + rand(0.4), y(e.x, e.z) + (h ? 5 : 1.6) + Math.random() * 0.6, e.z + rand(0.5), rand(0.7), h ? -4 : Math.random() * 1.6, rand(0.7), { color: ['#7ea33c', '#a9b654', '#b9853a', '#5d4a28'][i % 4], size: 0.09, life: 0.8, gravity: 8 }); if (h) this.arc = { t: 0, from: this.camera.position.clone(), to: new THREE.Vector3(e.x, y(e.x, e.z) + 1, e.z) }; for (let i = 0; i < 9; i++) P.add(e.x + rand(0.5), y(e.x, e.z) + 1.3, e.z + rand(0.5), rand(0.8), 2.4 + Math.random() * 1.8, rand(0.8), { color: '#ffd23c', size: 0.17, kind: 2, life: 0.9, gravity: 4 }); }
    else if (e.type === 'cash' && ['coin', 'net', 'letter'].includes(e.why) && e.x) { for (let i = 0; i < (e.why === 'coin' ? 7 : 1); i++) P.add(e.x + rand(0.3), y(e.x, e.z) + 0.5, e.z + rand(0.3), rand(1), 2.4 + Math.random() * 1.6, rand(1), { color: '#ffd23c', size: 0.15, kind: 2, life: 0.75, gravity: 6 }); }
    else if (e.type === 'find') { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; P.add(e.x, y(e.x, e.z) + 0.7, e.z, Math.cos(a) * 2.3, 1.6 + Math.random() * 2, Math.sin(a) * 2.3, { color: '#fff0a8', size: 0.18, kind: 2, life: 1.2, gravity: 2.4 }); } }
    else if (e.type === 'munch') this.burst(e.x, y(e.x, e.z) + 0.4, e.z, 3, ['#7ea33c'], 1.2);
    else if (e.type === 'mole') { this.burst(e.x, y(e.x, e.z) + 0.2, e.z, 16, ['#5b4026', '#7d5a38'], 3); this.pop(e.x, e.z, 3); }
    else if (e.type === 'fuse') this.swing = 1;
    else if (e.type === 'job' || e.type === 'holedone') { const p = game.player; for (let i = 0; i < 60; i++) P.add(p.x + rand(4), y(p.x, p.z) + 0.3 + Math.random(), p.z + rand(4), rand(1.4), 2.4 + Math.random() * 3.4, rand(1.4), { color: ['#ffd23c', '#c8402f', '#ffffff', '#79b54a', '#9ccfe0'][i % 5], size: 0.1, kind: i % 3 ? 0 : 2, life: 1.7, gravity: 3 }); }
  }
  burst(x, y, z, n, cols, v = 3, size = 0.08) { for (let i = 0; i < n; i++) this.particles.add(x + rand(0.25), y + rand(0.15), z + rand(0.25), rand(v * 0.6), Math.random() * v * 0.9 + 0.5, rand(v * 0.6), { color: cols[Math.floor(Math.random() * cols.length)], size: size * (0.6 + Math.random()), life: 0.6 + Math.random() * 0.6, gravity: 8 }); }
  puff(x, y, z, n, color, v = 1.2) { for (let i = 0; i < n; i++) this.particles.add(x + rand(0.4), y, z + rand(0.4), rand(v), Math.random() * v, rand(v), { color, size: 0.4 + Math.random() * 0.5, kind: 1, life: 0.9 + Math.random() * 0.7, gravity: -0.4, grow: 0.9, alpha: 0.42 }); }
  pop(x, z, secs = 4) { const g = this.gopher; g.position.set(x, this.hole.y(x, z), z); this.gState = { t: secs, up: 0, on: true, duck: false }; g.visible = true; this.gopherNews = true; }

  frame(dt, game, cam) {
    const { scene, camera, hole, particles } = this, p = game.player, s = game.stats, t = this.t += dt, u = gridUniforms, y = (x, z) => hole.y(x, z), def = hole.def;
    u.uTime.value = t; this.syncGrid(); this.syncTools(game);
    // Camera
    const riding = p.tool === 1 && s.ride > 0, want = p.tool === 1 && s.ride === 2 ? 2.95 : riding ? 1.72 : 1.62; this.eyeH = lerp(this.eyeH ?? want, want, 1 - Math.exp(-7 * dt));
    this.bob += p.speed * dt * (riding ? 1.2 : 2.55); const amp = (cam.calm ? 0 : 1) * Math.min(1, p.speed / 3) * (riding ? 0.012 : 0.034);
    const g0 = y(p.x, p.z), wet = hole.surfaceAt(p.x, p.z) === S.WATER; this.groundY = lerp(this.groundY ?? g0, g0, 1 - Math.exp(-14 * dt)); if (Math.abs(this.groundY - g0) > 2) this.groundY = g0;
    this.shake = Math.max(0, this.shake - dt * 1.9); const sh = cam.calm ? 0 : this.shake * this.shake * 0.09;
    if (cam.free) { camera.position.copy(cam.pos); camera.lookAt(cam.look); }
    else {
      camera.position.set(p.x + Math.cos(p.yaw) * Math.sin(this.bob * 0.5) * amp * 0.6 + rand(sh), this.groundY + this.eyeH + Math.abs(Math.sin(this.bob * 0.5 + 0.8)) * amp + rand(sh), p.z - Math.sin(p.yaw) * Math.sin(this.bob * 0.5) * amp * 0.6 + rand(sh));
      camera.rotation.set(cam.pitch + rand(sh * 0.3), p.yaw, (cam.calm ? 0 : -cam.lean * 0.012) + rand(sh * 0.2));
    }
    const sprintFov = cam.fov + (cam.calm ? 0 : clamp((p.speed - 4.2) * 1.4, 0, 9)); if (Math.abs(camera.fov - sprintFov) > 0.05) { camera.fov = lerp(camera.fov, sprintFov, 1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); }
    this.swayX = lerp(this.swayX ?? 0, clamp(cam.dx * -0.0012, -0.05, 0.05), 1 - Math.exp(-10 * dt)); this.swayY = lerp(this.swayY ?? 0, clamp(cam.dy * 0.0012, -0.05, 0.05), 1 - Math.exp(-10 * dt));
    u.uPlayer.value.set(p.x, wet ? 0 : 1, p.z); u.uWarm.value = game.overall();

    // Light follows you
    const c = cam.free ? cam.look : camera.position, snap = 64 / QUALITY[this.quality].shadow, lx = Math.round((c.x - Math.sin(p.yaw) * (cam.free ? 0 : 14)) / snap) * snap, lz = Math.round((c.z - Math.cos(p.yaw) * (cam.free ? 0 : 14)) / snap) * snap;
    this.sun.target.position.set(lx, 0, lz); this.sun.position.set(lx, 0, lz).addScaledVector(this.sunDir, 85);
    this.handSun.position.copy(this.sunDir).applyQuaternion(camera.quaternion.clone().invert()).multiplyScalar(5);

    // Mower
    const mow = this.mower, on = p.tool === 1 && !cam.free, d = s.ride ? 0 : 1.25, using = cam.using;
    if (mow) {
      mow.visible = on;
      const mx = p.x - Math.sin(p.mowYaw) * d, mz = p.z - Math.cos(p.mowYaw) * d, back = s.ride ? 0.35 : 0; mow.position.set(mx + Math.sin(p.mowYaw) * -back, y(mx, mz), mz + Math.cos(p.mowYaw) * -back);
      const ax = y(mx - Math.sin(p.mowYaw) * 0.5, mz - Math.cos(p.mowYaw) * 0.5) - y(mx + Math.sin(p.mowYaw) * 0.5, mz + Math.cos(p.mowYaw) * 0.5);
      mow.rotation.set(Math.atan(ax), p.mowYaw, 0, 'YXZ'); const k = (mow.userData.shake ?? 0) * (using ? 1.6 : 1); mow.position.y += rand(k); mow.rotation.z += rand(k * 0.6);
      if (mow.userData.axis === 'x' && mow.userData.spin) mow.userData.spin.rotation.x -= p.speed * dt * 7; if (this.reel) this.reel.rotation.x -= (using ? 5 : 1.2) * dt;
      if (on && s.engine && Math.random() < dt * (using ? 14 : 5)) particles.add(mx + rand(0.1), mow.position.y + 0.6, mz + rand(0.1), rand(0.2), 0.6, rand(0.2), { color: '#8f9296', size: 0.14, kind: 1, life: 1, gravity: -0.5, grow: 0.5, alpha: 0.28 });
    }
    // Wind you can see
    if (using && p.tool === 2 && !cam.free) { const mode = this.toolKey; if (mode !== 'rake') { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), n = mode === 'jet' ? 5 : 2; for (let i = 0; i < n; i++) { const suck = mode === 'vac', r = suck ? s.vacReach * Math.random() : 0.9, v = suck ? -7 : mode === 'jet' ? 22 : 12, o = rand(suck ? 0.4 * r : 0.12); particles.add(p.x + fx * r + fz * -o, g0 + 0.5 + rand(0.2), p.z + fz * r + fx * o, fx * v + rand(1.3), rand(0.7) - 0.4, fz * v + rand(1.3), { color: mode === 'jet' ? '#ffd9a0' : '#f3efe0', size: 0.18, kind: 1, life: 0.38, gravity: 0, grow: 1.4, alpha: 0.16, drag: 1 }); } if (mode === 'jet') this.shake = Math.max(this.shake, 0.42); } }
    if (this.later && (this.later.t -= dt) <= 0) { this.burst(this.later.x, y(this.later.x, this.later.z) + 0.5, this.later.z, 8, ['#e8dcbc', '#8c9690'], 3); this.later = null; }

    // Trailer and Gerald
    const T = game.trailer, tr = this.trailer; tr.position.set(T.x, y(T.x, T.z), T.z); tr.rotation.y = T.yaw; if (hole.surfaceAt(T.x, T.z) === S.WATER) tr.position.y = -0.35;
    const moved = Math.hypot(T.x - (this.tx ?? T.x), T.z - (this.tz ?? T.z)) / Math.max(dt, 1e-3); this.tx = T.x; this.tz = T.z; if (moved < 40) for (const w of tr.userData.wheels) w.rotation.x -= moved * dt / 0.36;
    tr.userData.net.visible = s.netReach > 3; tr.userData.fill = lerp(tr.userData.fill, 0.25 + Math.min(1, (game.totals.bags % 12) / 12) * 0.75, 1 - Math.exp(-2 * dt)); this.heapUp = Math.max(0, (this.heapUp ?? 0) - dt * 2.4); tr.userData.heap.scale.set(1, 0.5 + tr.userData.fill * 0.8 + Math.sin(this.heapUp * 6.28) * 0.18, 1);
    const G = this.gerald, hired = s.gerald > 0, gd = hired ? 2.15 : 3.1, ga = T.yaw + (hired ? 0 : 0.9), gX = T.x - Math.sin(ga) * gd, gZ = T.z - Math.cos(ga) * gd; G.position.set(gX, hole.surfaceAt(gX, gZ) === S.WATER ? -0.35 : hole.y(gX, gZ), gZ); G.rotation.y = hired ? T.yaw : T.yaw + 2.2; M.animateGoat(G, hired && T.moving ? Math.min(moved, 5) : 0, t, !hired || !T.moving, !hired);

    // Staff
    const H = game.helpers, fit = (list, n, f) => { while (list.length > n) scene.remove(list.pop()); while (list.length < n) { const o = f(list.length); list.push(o); scene.add(o); } };
    fit(this.kevins, H.kevins.length, (i) => M.kevin(i)); H.kevins.forEach((k, i) => { const o = this.kevins[i]; o.position.set(k.x, y(k.x, k.z) + (k.busy ? rand(0.004) : 0), k.z); o.rotation.y = k.yaw; o.scale.setScalar(0.85 + s.kevinWidth * 0.5); o.userData.eyes.visible = s.eyes; o.userData.eyes.rotation.z = Math.sin(t * 9 + i) * 0.05; o.userData.scarf.visible = !!def.snow; if (k.cut && Math.random() < 0.3) this.burst(k.x, o.position.y + 0.2, k.z, 1, def.snow ? ['#ffffff'] : ['#7ea33c', '#a9b654'], 1.6, 0.06); });
    fit(this.goats, H.goats.length, (i) => M.goat(i % 2 ? { coat: '#6d5747', patch: '#3d322b' } : { coat: '#f4efe4', patch: '#d9c9ae' })); H.goats.forEach((k, i) => { const o = this.goats[i], v = Math.hypot(k.x - (o.userData.lx ?? k.x), k.z - (o.userData.lz ?? k.z)) / Math.max(dt, 1e-3); o.userData.lx = k.x; o.userData.lz = k.z; o.position.set(k.x, y(k.x, k.z), k.z); o.rotation.y = k.yaw; o.scale.setScalar(0.88); M.animateGoat(o, Math.min(v, 3), t, k.chew > 0, k.chew > 0 || !k.busy); });
    fit(this.drones, H.drones.length, () => M.drone()); H.drones.forEach((k, i) => { const o = this.drones[i], low = k.leaf >= 0 && Math.hypot(k.tx - k.x, k.tz - k.z) < 1.2, hy = Math.max(y(k.x, k.z), 0) + (low ? 0.9 : 2.3) + Math.sin(t * 2.2 + i) * 0.1; o.position.set(k.x, lerp(o.position.y || hy, hy, 1 - Math.exp(-5 * dt)), k.z); o.rotation.set(-0.16, k.yaw, Math.sin(t * 1.7 + i) * 0.06); for (const q of o.userData.props) q.rotation.y += dt * 42; o.userData.sack.scale.setScalar(0.35 + k.load / 14 * 0.75); });

    // Things to break
    hole.objects.forEach((o, i) => { let m = this.objects[i]; if (o.hp > 0 && !m) { m = this.objects[i] = M.object(o.type); m.position.set(o.x, y(o.x, o.z), o.z); m.rotation.y = o.rot; m.userData.s = o.type === 'mole' ? 0.85 + o.v * 0.4 : 1; m.userData.g = o.fresh ? 0 : 1; scene.add(m); } if (!m) return; m.visible = o.hp > 0; if (!m.visible) return; o.shake = Math.max(0, (o.shake ?? 0) - dt * 4); m.userData.g = Math.min(1, m.userData.g + dt * 2); const k = m.userData.s * m.userData.g; m.scale.set(k * (1 + o.shake * 0.08), k * (1 - o.shake * 0.14), k * (1 + o.shake * 0.08)); m.position.x = o.x + rand(o.shake * 0.03); });
    if (this.objects.length > hole.objects.length) for (const m of this.objects.splice(hole.objects.length)) m && scene.remove(m);
    fit(this.bombs, game.bombs.length, () => M.HELD.dynamite()); game.bombs.forEach((b, i) => { const o = this.bombs[i]; o.position.set(b.x, y(b.x, b.z) + 0.16, b.z); o.scale.setScalar(1 + Math.max(0, Math.sin(b.t * 20)) * 0.12); particles.add(b.x + 0.04, o.position.y + 0.26, b.z, rand(1), 1.5, rand(1), { color: '#ffd76a', size: 0.12, kind: 2, life: 0.25, gravity: 3 }); });

    // Lost things glint
    if (Math.random() < dt * 5) def.finds.forEach(([x, z], i) => { if (game.rec.finds.includes(i) || Math.hypot(x - p.x, z - p.z) > s.findRange) return; particles.add(x + rand(0.25), y(x, z) + 0.5 + Math.random() * 1.3, z + rand(0.25), 0, 0.35, 0, { color: '#ffeeA0', size: 0.3, kind: 2, life: 0.9, gravity: 0, spin: 3 }); });

    // Gopher
    const gs = this.gState, gp = this.gopher; gs.t -= dt; const near = Math.hypot(gp.position.x - p.x, gp.position.z - p.z);
    if (gs.on) { if (near < 3.4 || gs.t < 0) gs.duck = true; gs.up = clamp(gs.up + dt * (gs.duck ? -5 : 3), 0, 1); if (gs.duck && gs.up <= 0) { gs.on = false; gp.visible = false; gs.t = (def.moles ? 7 : 22) + Math.random() * 14; } }
    else if (gs.t < 0 && !cam.free) { const a = p.yaw + rand(0.5), r = 6 + Math.random() * 5, x = p.x - Math.sin(a) * r, z = p.z - Math.cos(a) * r, k = hole.idx(x, z); if (k >= 0 && hole.surface[k] && !hole.stage[k] && hole.surface[k] < 5) { this.pop(x, z, 5); this.burst(x, y(x, z), z, 9, ['#5b4026', '#7d5a38'], 2); } else gs.t = 1; }
    gp.position.y = y(gp.position.x, gp.position.z) - 0.62 + gs.up * 0.62; gp.rotation.y = turn(gp.rotation.y, Math.atan2(-(p.x - gp.position.x), -(p.z - gp.position.z)), 0.1); gp.rotation.z = Math.sin(t * 2) * 0.05;

    // Life returning
    const prog = game.overall(); this.birds.forEach((b, i) => { const q = b.userData; b.visible = i < 2 + prog * 7 && !def.snow; const a = t * q.s + q.p; b.position.set(p.x + Math.cos(a) * q.r, q.h + Math.sin(t * 0.4 + i), p.z + Math.sin(a) * q.r); b.rotation.y = -a; const f = Math.sin(t * 9 + i * 2) * (Math.sin(t * 0.7 + i) > -0.2 ? 0.26 : 0.04) + 0.1, v = b.geometry.attributes.position; v.setY(1, f); v.setY(5, f); v.needsUpdate = true; });
    this.butterflies.forEach((b, i) => { const q = b.userData; b.visible = i < prog * 13 && !def.snow && def.look !== 'dusk'; if (!b.visible) return; const x = q.x + Math.sin(t * 0.5 + q.p) * 2.4 + Math.sin(t * 1.7 + q.p) * 0.4, z = q.z + Math.cos(t * 0.42 + q.p) * 2.4; b.position.set(x, y(x, z) + 0.75 + Math.sin(t * 2.3 + q.p) * 0.3, z); b.rotation.y = t * 0.5 + q.p; const f = Math.abs(Math.sin(t * 13 + i)) * 0.08, v = b.geometry.attributes.position; for (const k of [1, 2, 4, 5]) v.setY(k, f); v.needsUpdate = true; });
    const fl = this.flag.userData; fl.mat.userData.t.value = t; const lift = game.rec.done ? 1 : 0; fl.up = lerp(fl.up ?? lift, lift, 1 - Math.exp(-1.2 * dt)); fl.f.position.y = 1.05 + fl.up * 1.02; fl.mat.userData.limp.value = 1 - fl.up;
    if (def.snow && Math.random() < dt * 60) particles.add(p.x + rand(11), g0 + 4 + Math.random() * 3, p.z + rand(11), rand(0.4), -0.9, rand(0.4), { color: '#ffffff', size: 0.05, kind: 1, life: 4, gravity: 0.05, drag: 0.1, alpha: 0.85 });
    else if (Math.random() < dt * (def.look === 'dusk' ? 5 : 3)) { const au = def.look === 'dusk'; particles.add(p.x + rand(10), g0 + 1 + Math.random() * (au ? 5 : 2), p.z + rand(10), rand(0.5) + 0.4, au ? -0.5 : 0.05, rand(0.4), { color: au ? '#e07a2a' : '#fff6d0', size: au ? 0.13 : 0.028, kind: au ? 0 : 1, life: 5, gravity: au ? 0.1 : 0, drag: 0.1, alpha: 0.8 }); }

    this.leaves?.sync(); particles.step(dt, 0.75 + this.look.sunPower * 0.09); this.grass.lod(camera.position, QUALITY[this.quality].grass * Math.min(1, this.dynamic + 0.1));
    this.animateHeld(game, dt, using);
    const r = this.renderer; r.info.reset(); r.clear();
    // Shadows cost a whole extra drawing of the hole, so they take turns.
    const every = { low: 3, medium: 2, high: 1 }[this.quality]; r.shadowMap.autoUpdate = false; if (cam.free || (this.tick = (this.tick ?? 0) + 1) % every === 0) r.shadowMap.needsUpdate = true; r.render(scene, camera);
    if (!cam.free && this.toolKey && !cam.noHands) { r.clearDepth(); r.render(this.hand, this.handCam); }
  }
}
