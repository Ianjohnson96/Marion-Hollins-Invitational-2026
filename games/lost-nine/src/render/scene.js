import * as THREE from 'three';
import { LOOKS } from './looks.js';
import { LOOK, gridUniforms } from './shared.js';
import { bakeSky } from './sky.js';
import { createGround } from './ground.js';
import { createTerrain } from './terrain.js';
import { createPond, createSea } from './water.js';
import { regatta } from './shoremarks.js';
import { SEA_Y } from '../sim/world.js';
import { createMeadow, createBrambles, createPondPlants, createTrees, beechCrown } from './plants.js';
import { createParticles } from './particles.js';
import { createLeafMesh } from './leaves.js';
import { lostShelf } from './clubhouse.js';
import { building, notice, scaffold } from './buildings.js';
import { landmark } from './landmarks.js';
import { machine, cartView, RIDES } from './machines.js';
import { bin } from './folk.js';
import { createYard } from './yard.js';
import { createWeather } from './weather.js';
import { createCast } from './cast.js';
import { createGagView } from './gags.js';
import { createMends, shoulderPlanks } from './mends.js';
import { createEffects } from './effects.js';
import { createFinish } from './finish.js';
import * as M from './models.js';
import { MENDS, S, WATER_Y, greenOf } from '../sim/hole.js';
import { REPAIRS } from '../data/club.js';
import { byId } from '../sim/upgrades.js';
import { byHand, look } from '../data/ladders.js';
import { SWING, poseHand } from './handtools.js';
import { createBushes } from './bushes.js';
import { STEPS, guess, ratio } from '../pace.js';
import { createLuxuries } from './luxuries.js';
import { onShow } from './handtools.js';
import { clamp, lerp } from '../sim/rng.js';
import { money } from '../ui/format.js';

const rand = (a = 1) => (Math.random() - 0.5) * 2 * a;
export const QUALITY = {
  low: { samples: 2, glow: false, density: 8, scale: 0.85, shadow: 1024, reach: 42, woods: 130, leaf: 6 }, medium: { samples: 4, glow: true, density: 14, scale: 1, shadow: 1536, reach: 66, woods: 190, leaf: 10 }, high: { samples: 4, glow: true, density: 20, scale: 1.5, shadow: 2048, reach: 95, woods: 320, leaf: 15 },
};
/** How far the front of each model stands behind the edge of its footprint. */

export class View {
  constructor(canvas, quality = 'auto') {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; this.finish = createFinish(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 420); this.camera.rotation.order = 'YXZ';
    this.handCam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
    const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER); this.auto = quality === 'auto'; this.quality = this.auto ? guess(this.gpu).tier : quality; this.step = STEPS[0]; this.shake = 0; this.t = 0; this.swing = 0; this.kick = 0; this.bob = 0; this.bite = 0;
    this.particles = createParticles();
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; this.hemi = new THREE.HemisphereLight();
    this.hand = new THREE.Scene(); this.handSun = new THREE.DirectionalLight(); this.handHemi = new THREE.HemisphereLight(); this.hand.add(this.handSun, this.handSun.target, this.handHemi);
    this.rig = new THREE.Group(); this.hand.add(this.rig); this.held = {}; this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(ratio(w, h, devicePixelRatio, this.quality, this.step.sharp, this.auto)); this.renderer.setSize(w, h, false);
    for (const c of [this.camera, this.handCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }
  setQuality(q, game, auto = false) { const same = this.quality === q; this.quality = q; this.auto = auto; this.step = STEPS[0]; this.resize(); if (!same) this.load(game); }
  /** One of the small quiet steps from pace.js. */
  setStep(i) { const was = this.step.sharp; this.step = STEPS[i]; if (this.step.sharp !== was) this.resize(); }

  /** Give back everything the last course put on the graphics card. */
  clear() {
    if (!this.scene) return; this.scene.remove(this.particles.mesh); this.ground?.dispose(); for (const p of this.ponds) p.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose?.(); o.dispose?.(); for (const m of [o.material].flat()) if (m && m !== M.propMaterial) { m.map?.dispose(); m.dispose(); } });
    this.weather?.dispose(); this.scene.environment = this.hand.environment = null; this.skyRT?.dispose();
  }
  load(game) {
    this.clear();
    const { world } = game, look = this.look = LOOKS.morning, scene = this.scene = new THREE.Scene(), q = QUALITY[this.quality];
    this.game = game; this.world = world;
    const [az, el] = look.sun.map((d) => d * Math.PI / 180), dir = this.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    this.exposure = look.exposure * 1.16;
    this.skyRT = bakeSky(this.renderer, look, dir); scene.environment = this.skyRT.texture; scene.environmentIntensity = 0.32; this.hand.environment = this.skyRT.texture; this.hand.environmentIntensity = 0.32; scene.fog = new THREE.Fog(look.fog, look.fogNear, look.fogFar);
    this.sun.color.set(look.sunColor); this.sun.intensity = look.sunPower; this.hemi.color.set(look.sky); this.hemi.groundColor.set(look.ground); this.hemi.intensity = look.ambient;
    const sc = this.sun.shadow; sc.mapSize.set(q.shadow, q.shadow); sc.map?.dispose(); sc.map = null; Object.assign(sc.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 170 }); sc.camera.updateProjectionMatrix(); sc.bias = -0.0006; sc.normalBias = 0.05;
    scene.add(this.sun, this.sun.target, this.hemi);
    this.handSun.color.copy(this.sun.color); this.handSun.intensity = look.sunPower * 0.9; this.handHemi.color.copy(this.hemi.color); this.handHemi.groundColor.copy(this.hemi.groundColor); this.handHemi.intensity = look.ambient * 1.25;
    const u = gridUniforms; u.uSunDir.value.copy(dir); u.uSunCol.value.set(look.sunColor); u.uWave.value.z = -99; u.uShore.value = world.course.shore ? 1 : 0; world.course.areas.forEach((d) => { u.uBloom.value[d.id] = game.logOf(d.id).finished ? 1 : 0; });

    this.ground = createGround(world); this.terrain = createTerrain(world); this.trees = createTrees(world); this.meadow = createMeadow(world, q.density); scene.add(this.terrain.group, this.trees.group, this.meadow.group, createBrambles(world));
    this.ponds = world.holes.filter((h) => h.def.pond).map((h) => { const p = createPond(h, look); scene.add(p.mesh, createPondPlants(h)); return p; });
    this.sea = world.course.shore ? createSea(world, look) : null; if (this.sea) scene.add(this.sea.mesh);
    this.regatta = this.sea ? this.launch(world) : null; if (this.regatta) scene.add(this.regatta);
    this.weather = createWeather(this, scene, this.ponds, this.sea); this.weather.frame(0, game.totals.time, true);
    this.leaves = world.holes.filter((h) => h.leaves.n).map((h) => { const m = createLeafMesh(h.leaves, h.def.leaves > 3000, q.leaf, !!world.course.shore); h.leaves.moved = true; scene.add(m.mesh); return { ...m, h }; });
    scene.add(this.particles.mesh); this.particles.clear();

    // What stands on each hole
    const y = world.y, set = (o, x, z, ry = 0) => { o.position.set(x, y(x, z), z); o.rotation.y = ry; return o; };
    this.areas = world.holes.map((h) => {
      const d = h.def, g = new THREE.Group(), a = { h, d, g, k: game.logOf(d.id).finished ? 1 : 0, objects: [] }; scene.add(g);
      if (d.path) { // A little sign where each leg starts, on whichever side has room
        const [p, q] = [d.line[1], d.line[3] ?? d.line[2]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, s = world.edge(p[0] + nx * 2.4, p[1] + nz * 2.4) > world.edge(p[0] - nx * 2.4, p[1] - nz * 2.4) ? -1 : 1; a.board = M.progressBoard(d.name.replace(/^Cart path, /, 'Cart path '), 0.72); g.add(set(a.board, p[0] + nx * 2.1 * s, p[1] + nz * 2.1 * s, Math.atan2(-nx * s, -nz * s))); return a;
      }
      g.add(set(bin(), ...d.trailer.slice(0, 2), d.turn + 0.4)); if (d.grounds) return a;
      const c = Math.cos(d.turn), s = Math.sin(d.turn), by = (x, z) => [d.tee[0] + x * c + z * s, d.tee[1] - x * s + z * c];
      g.add(set(M.sign([[`${d.id}. ${d.name}`, 1.15], `Par ${d.par}, ${d.yards} yards`, [d.sign || 'Visitors welcome', 0.72]], { size: 36 }), ...by(3.2, -1.2), d.turn - 0.35), set(a.board = M.progressBoard('Restored'), ...by(-3.1, -1.4), d.turn + 0.35), set(M.bench(), ...by(3.6, 1.8), d.turn - Math.PI / 2 - 0.2)); for (const x of [-1.7, 1.7]) g.add(set(M.teeMarker('#c8402f'), ...by(x, -1.2)));
      const [gx, gz] = greenOf(d); a.flag = set(M.flag(d.id), gx, gz, d.turn); g.add(a.flag); a.mark = landmark(d, world); scene.add(a.mark);
      // Beds and hedges that only a finished hole gets, kept off the paths and out of the trees
      a.prize = new THREE.Group(); const spare = [[-4.9, 0.8], [5.4, -2.2], [-5, -4.2], [5.2, 4.2], [-4.6, 4.4], [6.4, 0.6]].map(([x, z]) => by(x, z)).filter(([x, z]) => world.edge(x, z) > 1 && [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([i, j]) => game.surfaceAt(x + i, z + j) !== S.PATH));
      spare.slice(0, 4).forEach(([x, z], i) => a.prize.add(set(i === 1 ? M.topiary(d.id) : M.flowerbed(d.id), x, z, d.turn + (i ? -0.5 : 0.4)))); a.prize.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.add(a.prize); return a;
    });
    // One beech big enough to live in
    const giant = (list, geo, col) => { const m = new THREE.InstancedMesh(geo, this.trees.foliage, list.length), O = new THREE.Object3D(); list.forEach(([x, z, s], i) => { O.position.set(x, y(x, z) - 0.1, z); O.scale.setScalar(s); O.rotation.y = i * 2.1; O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, new THREE.Color(col)); }); m.castShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
    { const d = world.course.holes.find((q) => q.landmark === 'treehouse'); if (d) giant([[...d.mark, 1]], beechCrown(), '#dd8a30'); }
    this.buildings = {}; this.yard = createYard(this, scene, world); this.cast = createCast(this, scene, world); this.mends = createMends(this, scene, world); this.bushes = createBushes(scene, world, this.trees.foliage); this.luxuries = createLuxuries(this, scene, world); this.gags = createGagView(this, scene); this.fx = createEffects(this); this.bombs = [];
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 18, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })); this.ball.castShadow = true; this.ball.visible = false; scene.add(this.ball);
    this.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false })); this.aimLine.visible = false; scene.add(this.aimLine);
    this.cart = cartView(); this.cart.visible = false; scene.add(this.cart);
    this.toolKey = ''; this.mowerKey = ''; this.mower = null; this.renderer.shadowMap.needsUpdate = true; this.dressClub(game); this.yard.dress(game);
  }

  /** Put the rowing committee out at sea, on the end of a rope from the pier: the nearest water deep enough to be embarrassed in. */
  launch(world) {
    const pier = world.holes.find((h) => h.def.landmark === 'pier')?.def; if (!pier) return null; const [px, pz] = pier.mark; let best = null;
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (let d = 14; d < 70; d++) if (world.y(px + s * d, pz + c * d) < SEA_Y - 1.4) { if (!best || d < best.d) best = { d, s, c }; break; } }
    if (!best) return null; const d = best.d + 13, from = [px + best.s * 5, world.y(px, pz) + 1.35, pz + best.c * 5]; return regatta(from, [px + best.s * d, SEA_Y + 0.35, pz + best.c * d]);
  }
  /** Draw each building as far as its repairs have got, with scaffolding while work is going on. */
  dressClub(game) {
    for (const id in REPAIRS) {
      const next = game.nextRepair(id), busy = !!next && game.sites[next.id] !== undefined, ok = !!next && next.needs <= game.done, can = ok && game.cash >= next.cost, found = id === 'club' && game.built.lockers ? Math.min(30, Math.ceil((game.totals.finds ?? 0) / 3)) : 0, key = `${next?.id}${busy}${ok}${can}${found}`, had = this.buildings[id]; if (had?.key === key) continue;
      const b = game.course.buildings[id]; let house = had?.house; const g = new THREE.Group(); g.position.set(b.x, Math.min(this.world.y(b.x - b.hw, b.z), this.world.y(b.x + b.hw, b.z), this.world.y(b.x, b.z + b.hd), this.world.y(b.x, b.z)) - 0.04, b.z); g.rotation.y = b.face * Math.PI / 2;
      if (had) { this.scene.remove(had.g); had.g.traverse((o) => { if (had.next === next?.id && this.within(o, house)) return; o.geometry?.dispose(); if (o.material && o.material !== M.propMaterial) { o.material.map?.dispose(); o.material.dispose(); } }); }
      if (!had || had.next !== next?.id) { house = building(id, game.built, game.course.words); } g.add(house); if (found) g.add(lostShelf(found));
      const w = b.face % 2 ? b.hd : b.hw, d = b.face % 2 ? b.hw : b.hd;
      if (busy) { const s = scaffold(b.round ? 3 : w * 1.7, b.round ? 2 : 2.9); s.position.z = b.round ? -b.hd - 0.6 : d - 0.55; g.add(s); }
      if (next && !busy) { const s = notice([next.name, ok ? money(next.cost) : 'Later', ok ? 'Press E here' : `Finish ${next.needs} hole${next.needs > 1 ? 's' : ''} first`], can); s.position.set(b.round ? 0 : id === 'club' ? 1.7 : Math.min(w - 0.6, 2.6), 0.04, d + 0.75); s.rotation.y = 0.12; g.add(s); }
      this.scene.add(g); this.buildings[id] = { key, g, house, next: next?.id }; this.renderer.shadowMap.needsUpdate = true;
    }
  }
  limbOf(id) { return byId.get(id)?.limb; }
  within(o, root) { for (let q = o; q; q = q.parent) if (q === root) return true; return false; }
  celebrate(n) { const h = this.world.byId(n), [x, z] = h.def.grounds ? [0, 0] : greenOf(h.def); this.wave = { x, z, r: 0, far: h.def.grounds ? 40 : h.def.path ? 60 : 170 }; for (const p of this.ponds) if (p.hole === h) p.stale(); }

  madeHeld(id) { const g = M.HELD[id](); g.traverse((o) => { o.castShadow = o.receiveShadow = false; }); return g; }
  /** Swap the tool in view when the player or their gear changes. */
  syncTools(game) {
    const p = game.player, s = game.stats, key = `${s.ride}${s.engine}${s.cutWidth.toFixed(2)}${s.cup}${s.disco}`;
    if (key !== this.mowerKey) { if (this.mower) { this.scene.remove(this.mower); this.mower.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== M.propMaterial) o.material.dispose(); }); } this.mower = machine(s); this.mowerKey = key; this.scene.add(this.mower); }
    const id = look(game, p.tool).key, show = game.rolling ? '' : game.hammering ? 'hammer' : game.mending ? (MENDS[game.mending.type].wood ? 'hammer' : game.mending.type === 'cup' ? 'cutter' : 'wrench') : id;
    if (show !== this.toolKey) { for (const k in this.held) this.held[k].visible = false; if (show) { if (!this.held[show]) this.rig.add(this.held[show] = this.madeHeld(show)); this.held[show].visible = true; } this.toolKey = show; this.draw = 0; }
  }

  animateHeld(game, dt, using, cam) {
    if (game.arms && !this.planks) { this.planks = shoulderPlanks(); this.planks.traverse((o) => { o.castShadow = o.receiveShadow = false; }); this.rig.add(this.planks); this.plankIn = 0; }
    if (this.planks) { this.planks.visible = !!game.arms && !game.mending; if (!game.arms) this.plankIn = 0; else { this.plankIn = Math.min(1, this.plankIn + dt * 4); const b = Math.sin(this.bob * 0.5) * 0.012 * Math.min(1, game.player.speed / 3); this.planks.position.set(-0.36 + this.swayX * 2, -0.3 - (1 - this.plankIn) * 0.5 + b, -0.75); this.planks.rotation.set(0.06 + b, 0.05 + this.swayX * 3, 0.1); } }
    const id = this.toolKey, p = game.player; this.draw = Math.min(1, (this.draw ?? 0) + dt * 5); this.swing = Math.max(0, this.swing - dt * (id === 'hammer' ? 2.7 * game.stats.rate : (SWING[id] ?? 3.2) * Math.max(1, game.stats.rate * (id === 'scythe' || id === 'shears' || id === 'scissors' ? game.stats.handRate : 1)))); this.kick *= Math.exp(-9 * dt);
    if (!id || !this.held[id]) return; const h = this.held[id], sw = this.swing, e = 1 - this.draw, bob = Math.sin(this.bob) * 0.012 * Math.min(1, p.speed / 3), bob2 = Math.abs(Math.cos(this.bob)) * 0.014 * Math.min(1, p.speed / 3);
    const jig = using ? rand(0.0035) : 0;
    const pose = (x, y, z, rx, ry = 0, rz = 0) => { const hit = this.kick * 0.5, roll = cam.calm ? 0 : cam.lean * 0.05; h.position.set(x + bob + this.swayX - roll * 0.25, y - bob2 - e * 0.5 + this.swayY + jig - hit * 0.02, z + hit * 0.06); h.rotation.set(rx + this.swayY * 1.6 + hit * 0.1 + e * 0.5, ry + this.swayX * 1.8, rz - roll - bob * 1.5); };
    if (poseHand(id, h, { sw, using, t: this.t, pose, jig })) return;
    if (id === 'rake' || id === 'sandrake') { const k = id === 'rake' ? Math.sin(sw * Math.PI) : using ? 0.5 + Math.sin(this.t * 9) * 0.06 : 0; pose(0.3, -0.3 - k * 0.03, -0.92 + (id === 'rake' ? k * 0.36 : 0) - (using ? 0.1 : 0), -0.12 - k * 0.06, 0.34, 0); }
    else if (id === 'blower' || id === 'vac') pose(0.3, -0.36, -0.72 + this.kick * 0.06, using ? -0.12 : -0.22, 0.09);
    else if (id === 'jet') pose(0.06, -0.66 + (using ? rand(0.008) : 0), -0.95 + (using ? 0.08 : 0), 0.06);
    else if (id === 'loppers') { pose(0.1, -0.33, -1.0, 0.12, 0.08, 0.3); const o = 0.28 * (1 - Math.sin(sw * Math.PI)); h.userData.a.rotation.y = o; h.userData.b.rotation.y = -o; }
    else if (id === 'chainsaw') { pose(0.26, -0.34 + (using ? rand(0.004) : 0), -0.72 - (using ? 0.1 : 0), using ? 0.02 : 0.1, 0.13, using ? 0.35 : 0.1); h.userData.bar.position.z = using ? rand(0.006) : 0; }
    else if (id === 'net') { const k = Math.sin(sw * Math.PI); pose(0.32, -0.29 - k * 0.07, -0.95 + k * 0.25, -0.1 - k * 0.12, 0.34, 0); }
    else if (id === 'washer') pose(0.21, -0.25, -0.74 + this.kick * 0.05 + (using ? rand(0.004) : 0), -0.02, 0.2);
    else if (id === 'hammer') { const k = sw > 0.62 ? (1 - sw) / 0.38 : sw / 0.62, a = sw > 0.62 ? lerp(0.35, -1.75, 1 - (sw - 0.62) / 0.38) : lerp(0.35, -1.75, sw / 0.62); pose(0.42 - k * 0.2, -0.5 + k * 0.1, -1.15 - k * 0.18, a * (sw > 0 ? 1 : 1), 0, -0.22 * (1 - k)); if (sw <= 0) h.rotation.x = 0.35; }
    else if (id === 'wrench') pose(0.16 + Math.sin(this.t * 9) * 0.03, -0.24, -0.72, -0.5, 0.5 + Math.sin(this.t * 9) * 0.45, 0.2);
    else if (id === 'cutter') pose(0, -0.62 - Math.abs(Math.sin(this.t * 3)) * 0.06, -0.95, 0.12, Math.sin(this.t * 5) * 0.8, 0);
    else if (id === 'dynamite') pose(0.3, -0.3 + Math.sin(sw * 3.14) * 0.3, -0.85 - Math.sin(sw * 3.14) * 0.4, 0.25, 0, -0.2);
  }

  react(e, game) { this.fx.react(e, game); }

  frame(dt, game, cam) {
    const { scene, camera, world, particles } = this, p = game.player, s = game.stats, t = this.t += dt, u = gridUniforms, y = world.y, floor = (x, z) => world.deck(x, z) ?? y(x, z), q = QUALITY[this.quality];
    u.uTime.value = t; this.ground.sync(this.renderer); this.syncTools(game);
    if ((this.look2 = (this.look2 ?? 0) - dt) < 0) { this.look2 = 0.25; this.dressClub(game); }
    // Camera
    const carting = p.cart > 0.5, riding = p.tool === 1 && s.ride > 0 && !carting && !byHand(game) && !p.off, ride = RIDES[s.ride], want = carting ? 1.52 : riding ? ride.eye : 1.62; if (Math.abs((this.eyeH ?? want) - want) > 1) this.eyeH = want; /* rising slowly through the bodywork shows its insides */ this.eyeH = lerp(this.eyeH ?? want, want, 1 - Math.exp(-6 * dt)); this.bite *= Math.exp(-7 * dt);
    this.bob += p.speed * dt * (riding || carting ? 0.9 : 2.55); const amp = (cam.calm ? 0 : 1) * Math.min(1, p.speed / 3) * (riding || carting ? 0.012 : 0.034);
    const g0 = floor(p.x, p.z), wet = game.surfaceAt(p.x, p.z) === S.WATER; this.groundY = lerp(this.groundY ?? g0, g0, 1 - Math.exp(-14 * dt)); if (Math.abs(this.groundY - g0) > 2) this.groundY = g0;
    this.shake = Math.max(0, this.shake - dt * 1.9); const sh = cam.calm ? 0 : this.shake * this.shake * 0.09 + (cam.using && p.tool === 1 && !byHand(game) ? this.bite * 0.0035 * (1 + s.ride * 0.5) : 0);
    if (cam.free) { camera.position.copy(cam.pos); camera.lookAt(cam.look); }
    else {
      camera.position.set(p.x + Math.cos(p.yaw) * Math.sin(this.bob * 0.5) * amp * 0.6 + rand(sh), this.groundY + this.eyeH + Math.abs(Math.sin(this.bob * 0.5 + 0.8)) * amp + rand(sh), p.z - Math.sin(p.yaw) * Math.sin(this.bob * 0.5) * amp * 0.6 + rand(sh));
      camera.rotation.set(cam.pitch + rand(sh * 0.3), p.yaw, (cam.calm ? 0 : -cam.lean * (carting ? 0.035 : 0.012)) + rand(sh * 0.2));
    }
    const fov = cam.fov + (cam.calm ? 0 : clamp((p.speed - 4.2) * 1.4, 0, 12)); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); }
    this.swayX = lerp(this.swayX ?? 0, clamp(cam.dx * -0.0012, -0.05, 0.05), 1 - Math.exp(-10 * dt)); this.swayY = lerp(this.swayY ?? 0, clamp(cam.dy * 0.0012, -0.05, 0.05), 1 - Math.exp(-10 * dt));
    u.uPlayer.value.set(p.x, 0, p.z); u.uGirth.value = lerp(u.uGirth.value, riding && !cam.free ? s.cutWidth : carting ? 1.6 : p.tool === 1 && !byHand(game) && !p.off ? 0.7 : 0, 1 - Math.exp(-5 * dt));

    // Light follows you, and the day goes by
    this.weather.frame(dt, this.clock ?? game.totals.time, !!cam.dry);
    const c = cam.free ? cam.look : camera.position, snap = 64 / q.shadow, lx = Math.round((c.x - Math.sin(p.yaw) * (cam.free ? 0 : 14)) / snap) * snap, lz = Math.round((c.z - Math.cos(p.yaw) * (cam.free ? 0 : 14)) / snap) * snap;
    this.sun.target.position.set(lx, 0, lz); this.sun.position.set(lx, 0, lz).addScaledVector(this.sunDir, 85); this.handSun.position.copy(this.sunDir).applyQuaternion(camera.quaternion.clone().invert()).multiplyScalar(5);

    // Machine
    this.turnIn = lerp(this.turnIn ?? 0, clamp(cam.lean * 0.5 + (cam.dx ?? 0) * 0.03, -0.7, 0.7), 1 - Math.exp(-7 * dt)); if (this.cart.userData.wheel) this.cart.userData.wheel.rotation.z = this.turnIn;
    const mow = this.mower, on = p.tool === 1 && !byHand(game) && !p.off && !cam.free && !carting && !game.hammering && !game.mending && !game.rolling, using = cam.using, sin = Math.sin(p.mowYaw), cos = Math.cos(p.mowYaw), d = s.ride ? ride.back : 1.25, mx = p.x - sin * d, mz = p.z - cos * d, slope = (l) => Math.atan((y(mx - sin * l, mz - cos * l) - y(mx + sin * l, mz + cos * l)) / (2 * l)), U = mow.userData;
    mow.visible = on;
    if (on) {
      const big = 0.5 + s.ride * 0.5, k = (U.shake ?? 0) * (using ? 1.6 : 1); mow.position.set(mx, floor(mx, mz) + rand(k), mz); mow.rotation.set(slope(big) + this.bite * 0.012, p.mowYaw, rand(k * 0.6), 'YXZ');
      for (const [m, v] of U.spins) m.rotation.x -= ((using ? 9 : 0) + p.speed * 4) * v * dt; if (U.disco) { U.disco.rotation.y += dt * 1.5; U.disco.material.emissive.setHSL((t * 0.3) % 1, 0.8, 0.35); }
      if (U.wheel) U.wheel.rotation.z = this.turnIn;
      if (s.engine) for (const pipe of [U.pipe, U.pipe2]) if (pipe && Math.random() < dt * (using ? 14 : 5)) { const e = mow.localToWorld(new THREE.Vector3(...pipe)); if (s.bubbles) { for (let i = 0; i < 2; i++) particles.add(e.x, e.y, e.z, rand(0.7), 0.9 + Math.random() * 0.7, rand(0.7), { color: ['#cfeaff', '#ffdff0', '#e4ffd9', '#fff6c8'][i + (Math.random() < 0.5 ? 2 : 0)], size: 0.09 + Math.random() * 0.13, kind: 3, life: 2.6 + Math.random() * 1.6, gravity: -0.12, drag: 0.9, alpha: 0.9 }); continue; } particles.add(e.x, e.y, e.z, rand(0.2), 1.2, rand(0.2), { color: this.bite > 0.6 ? '#5f6266' : '#8f9296', size: U.puff, kind: 1, life: 1.1, gravity: -0.7, grow: U.puff * 3, alpha: 0.32 }); }
      if (s.ride > 3 && p.speed > 1 && Math.random() < dt * 12) this.fx.puff(p.x + rand(3), g0 + 0.2, p.z + rand(3), 1, '#cdbd9a', 1);
    }
    this.cart.visible = carting && !cam.free; if (this.cart.visible) { this.cart.position.set(p.x, g0 + rand(0.003), p.z); this.cart.rotation.set(Math.atan((y(p.x - sin, p.z - cos) - y(p.x + sin, p.z + cos)) / 2), p.yaw, 0, 'YXZ'); if (p.speed > 6 && Math.random() < dt * 14) this.fx.puff(p.x + sin, g0 + 0.1, p.z + cos, 1, '#cdbd9a', 0.6); }
    if (wet && p.speed > 0.5 && Math.random() < dt * 5) this.fx.splash(p.x + rand(0.3), p.z + rand(0.3), 3, 1);
    // Wind you can see
    if (using && p.tool === 2 && !cam.free) { const mode = this.toolKey; if (['blower', 'jet', 'vac'].includes(mode)) { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), n = mode === 'jet' ? 5 : 2; for (let i = 0; i < n; i++) { const suck = mode === 'vac', r = suck ? s.vacReach * Math.random() : 0.9, v = suck ? -7 : mode === 'jet' ? 22 : 12, o = rand(suck ? 0.4 * r : 0.12); particles.add(p.x + fx * r - fz * o, g0 + 0.5 + rand(0.2), p.z + fz * r + fx * o, fx * v + rand(1.3), rand(0.7) - 0.4, fz * v + rand(1.3), { color: mode === 'jet' ? '#ffd9a0' : '#f3efe0', size: 0.18, kind: 1, life: 0.38, gravity: 0, grow: 1.4, alpha: 0.16, drag: 1 }); } if (mode === 'jet') this.shake = Math.max(this.shake, 0.42); } }
    if (this.later && (this.later.t -= dt) <= 0) { this.fx.burst(this.later.x, y(this.later.x, this.later.z) + 0.5, this.later.z, 8, ['#e8dcbc', '#8c9690'], 3); this.later = null; }

    this.cast.frame(dt, game); this.mends.frame(dt, game, camera.position, t); this.bushes.frame(dt, game, camera.position, t, (f) => this.fx.react({ ...f, type: 'landed' }, game)); this.luxuries.frame(dt, game, camera.position, t); this.gags.frame(dt, game, t); this.fx.frame(dt);

    // Holes: things to break, landmarks, flags, lost things
    const C = camera.position;
    this.regatta?.userData.live(t, game.ended);
    if (this.wave) { const w = this.wave; w.r += dt * (10 + w.r * 0.35); u.uWave.value.set(w.x, w.z, w.r); if (w.r > w.far) { this.wave = null; u.uWave.value.z = -99; u.uShore.value = world.course.shore ? 1 : 0; } }
    for (const a of this.areas) {
      const { h, d } = a, rec = game.logOf(d.id), near = Math.hypot(Math.max(0, h.x0 - C.x, C.x - h.x0 - h.W / 4), Math.max(0, h.z0 - C.z, C.z - h.z0 - h.H / 4)); a.k += ((rec.finished ? 1 : 0) - a.k) * (1 - Math.exp(-0.9 * dt)); if (!rec.finished) a.k = 0; u.uBloom.value[d.id] = a.k; a.g.visible = near < (d.path ? 45 : 130); if (a.g.visible && a.detail !== near < 48) { a.detail = near < 48; for (const c of a.g.children) if (c !== a.flag) c.visible = a.detail; } if (a.board && a.g.visible && near < 50) a.board.userData.show(game.percent(d.id), rec.finished && !d.path && !d.grounds && game.stats.golf ? money(game.guests.rate(d.id)) : '');
      if (a.mark) { const far = Math.hypot(a.mark.position.x - C.x, a.mark.position.z - C.z); a.mark.visible = far < (cam.free ? 330 : 185); if (far < 160) a.mark.userData.live(t, a.k, dt, WATER_Y - a.mark.position.y); if (a.lit !== far < 65) { a.lit = far < 65; for (const l of a.mark.userData.lamps ?? []) l.visible = a.lit; } const sm = a.mark.userData.smoke; if (sm && a.k > 0.5 && far < 90 && Math.random() < dt * 3) this.smoke(a.mark, sm); }
      if (a.prize) { a.prize.visible = a.detail && a.k > 0.02; if (a.prize.visible && a.shown !== a.k) { a.shown = a.k; a.prize.children.forEach((o, i) => { const q = clamp(a.k * 2.2 - i * 0.3, 0.001, 1); o.scale.setScalar(q < 1 ? Math.sin(q * 2.05) / Math.sin(2.05) * (0.9 + 0.1 * q) : 1); }); } }
      if (a.flag && a.g.visible) { const f = a.flag.userData; f.mat.userData.t.value = t; f.f.position.y = 1.05 + a.k * 1.02; f.mat.userData.limp.value = 1 - a.k; a.flag.rotation.z = (1 - a.k) * 0.34; }
      if (a.dry === undefined) a.dry = h.mends.filter((o) => o.type === 'sprinkler').length; if (a.dry) { const w = h.mends.filter((o) => o.type === 'sprinkler' && o.done).length / a.dry; a.wet = lerp(a.wet ?? w, w, 1 - Math.exp(-0.5 * dt)); u.uLush.value[d.id] = a.wet; } else u.uLush.value[d.id] = 0;
      h.objects.forEach((o, i) => {
        if (o.type === 'bush' || o.type === 'sapling') return; // All together, in bushes.js
        let m = a.objects[i]; const vis = o.hp > 0 && (o.x - C.x) ** 2 + (o.z - C.z) ** 2 < 4900; if (vis && !m) { m = a.objects[i] = M.object(o.type === 'mole' && world.course.shore ? 'sandcastle' : o.type); m.position.set(o.x, y(o.x, o.z), o.z); m.rotation.y = o.rot; m.userData.s = o.type === 'mole' ? 0.85 + o.v * 0.4 : 1; m.userData.g = o.fresh ? 0 : 1; scene.add(m); } if (!m) return; m.visible = vis; if (!vis) return;
        o.shake = Math.max(0, (o.shake ?? 0) - dt * 4); m.userData.g = Math.min(1, m.userData.g + dt * 2); const k = m.userData.s * m.userData.g; m.scale.set(k * (1 + o.shake * 0.08), k * (1 - o.shake * 0.14), k * (1 + o.shake * 0.08)); m.position.x = o.x + rand(o.shake * 0.03);
      });
      if (near < 20 && Math.random() < dt * 5) d.finds.forEach(([x, z], i) => { if (rec.finds.includes(i) || Math.hypot(x - p.x, z - p.z) > s.findRange) return; particles.add(x + rand(0.25), y(x, z) + 0.5 + Math.random() * 1.3, z + rand(0.25), 0, 0.35, 0, { color: '#ffeea0', size: 0.3, kind: 2, life: 0.9, gravity: 0, spin: 3 }); });
    }
    while (this.bombs.length > game.bombs.length) scene.remove(this.bombs.pop()); while (this.bombs.length < game.bombs.length) { const o = onShow(M.HELD.dynamite); this.bombs.push(o); scene.add(o); }
    game.bombs.forEach((b, i) => { const o = this.bombs[i]; o.position.set(b.x, y(b.x, b.z) + 0.16, b.z); o.scale.setScalar(1 + Math.max(0, Math.sin(b.t * 20)) * 0.12); particles.add(b.x + 0.04, o.position.y + 0.26, b.z, rand(1), 1.5, rand(1), { color: '#ffd76a', size: 0.12, kind: 2, life: 0.25, gravity: 3 }); });

    // The lawn: the yard, smoke, the clock, the fountain
    this.yard.frame(dt, game, C);
    const home = Math.hypot(C.x - 0, C.z - 0) < 110;
    if (home) {
      for (const id in this.buildings) { const H = this.buildings[id].house, U = H.userData; if (U.smoke && Math.random() < dt * 3) this.smoke(H, U.smoke); if (U.clock) { U.clock.b.rotation.z = -t * 0.02; U.clock.a.rotation.z = -t * 0.0017 - 2.2; } if (U.fire) U.fire.material.color.setHSL(0.07, 1, 0.55 + Math.sin(t * 11) * 0.06); if (U.jet) for (let i = 0; i < 2; i++) { const e = H.localToWorld(new THREE.Vector3(...U.jet)), a = Math.random() * 6.28; particles.add(e.x, e.y, e.z, Math.cos(a) * 0.9, 2.6, Math.sin(a) * 0.9, { color: '#dff3f8', size: 0.07, kind: 1, life: 1, gravity: 7, drag: 0.1, alpha: 0.8 }); } }
    }
    if (Math.random() < dt * 3) particles.add(p.x + rand(10), g0 + 1 + Math.random() * 2, p.z + rand(10), rand(0.5) + 0.4, 0.05, rand(0.4), { color: '#fff6d0', size: 0.028, kind: 1, life: 5, gravity: 0, drag: 0.1, alpha: 0.8 }); // Pollen
    if (game.at === 7 && Math.random() < dt * 5) particles.add(p.x + rand(10), g0 + 3 + Math.random() * 4, p.z + rand(10), rand(0.6) + 0.4, -0.5, rand(0.5), { color: Math.random() < 0.5 ? '#e07a2a' : '#e8b03a', size: 0.13, life: 5, gravity: 0.1, drag: 0.1 });

    for (const l of this.leaves) { const h = l.h, far = Math.hypot(Math.max(0, h.x0 - C.x, C.x - h.x0 - h.W / 4), Math.max(0, h.z0 - C.z, C.z - h.z0 - h.H / 4)); l.mesh.visible = far < 45; if (l.mesh.visible) l.sync(); }
    particles.step(dt, 0.75 + this.look.sunPower * 0.09); const high = clamp((C.y - g0 - 3) / 12, 0, 1), far = cam.free ? 1 + high * 0.6 : 1; this.meadow.lod(C, q.reach * far * this.step.reach, dt, (this.quality === 'low' ? 0.8 : 1) * this.step.thin); this.trees.lod(C, q.woods * far * (0.5 + 0.5 * this.step.reach)); this.terrain.lod(C);
    this.animateHeld(game, dt, using, cam);
    const r = this.renderer; LOOK.setFromMatrix4(camera.matrixWorld); r.info.reset(); r.shadowMap.autoUpdate = false;
    for (const w of this.ponds) { w.step(dt, r, scene, C); }
    this.finish.begin(r, q.samples, q.glow && this.step.glow); r.clear();
    // Shadows cost a whole extra drawing of the course, so they take turns.
    const every = Math.max(this.step.every, { low: 3, medium: 2, high: 1 }[this.quality]); if (cam.free || (this.tick = (this.tick ?? 0) + 1) % every === 0) r.shadowMap.needsUpdate = true; r.render(scene, camera);
    if (!cam.free && (this.toolKey || this.planks?.visible) && !cam.noHands && !carting) { r.clearDepth(); r.render(this.hand, this.handCam); }
    this.finish.end(r, camera, this.sunDir, this.sun.color, this.exposure);
  }
  smoke(o, at) { const e = o.localToWorld(new THREE.Vector3(...at)); this.particles.add(e.x, e.y, e.z, 0.25 + rand(0.1), 0.7, rand(0.15), { color: '#e8e6e0', size: 0.3, kind: 1, life: 3.4, gravity: -0.1, grow: 0.35, alpha: 0.4, drag: 0.2 }); }
}
