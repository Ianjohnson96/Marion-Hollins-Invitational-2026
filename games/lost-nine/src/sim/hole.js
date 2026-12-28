import { makeRng, noise2, clamp, lerp, smooth } from './rng.js';

export const CELL = 0.25;
const TAU = Math.PI * 2;

/** What can be lying on a cell. */
export const K = { NONE: 0, WEED: 1, TALL: 2, BRAMBLE: 3, SAND: 4, ALGAE: 5, DIRT: 6, SNOW: 7, DRIFT: 8 };
export const STAGES = [0, 1, 2, 4, 2, 1, 3, 2, 4];
/** Bag space taken by one cell, for one stage cleared. */
export const UNITS = [0, 0.02, 0.02, 0.028, 0.05, 0.075, 0.03, 0.015, 0.015];
/** Surfaces. */
export const S = { OUT: 0, FAIRWAY: 1, GREEN: 2, TEE: 3, FRINGE: 4, BUNKER: 5, WATER: 6, PATH: 7 };

/** Grid jobs, in the order the scorecard lists them. */
export const JOBS = {
  weeds: { name: 'Weeds', kinds: [K.WEED, K.TALL], weight: 5 },
  snow: { name: 'Snow', kinds: [K.SNOW, K.DRIFT], weight: 5 },
  leaves: { name: 'Leaves', weight: 2 },
  brambles: { name: 'Brambles', kinds: [K.BRAMBLE], weight: 2 },
  sand: { name: 'Bunkers', kinds: [K.SAND], weight: 1.5 },
  pond: { name: 'Pond', kinds: [K.ALGAE], weight: 2.5 },
  paths: { name: 'Paths', kinds: [K.DIRT], weight: 2 },
  logs: { name: 'Fallen trees', types: ['log'], weight: 1 },
  junk: { name: 'Junk', types: ['fridge', 'tyres', 'trolley', 'sofa', 'tv', 'bath', 'gnome', 'snowman'], weight: 2 },
  moles: { name: 'Molehills', types: ['mole'], weight: 2 },
};
/** How much of a job counts as finished. Chasing the last strays is no fun, and leaves have the most of them. */
export const doneAt = (id) => (id === 'leaves' ? 0.86 : 0.95);

export const OBJECTS = {
  log: { hp: 14, r: 1.2, pay: 9, solid: true, tool: 'cut' },
  fridge: { hp: 7, r: 0.6, pay: 9, solid: true, tool: 'hammer' },
  tyres: { hp: 4, r: 0.6, pay: 5, solid: true, tool: 'hammer' },
  trolley: { hp: 5, r: 0.6, pay: 7, solid: true, tool: 'hammer' },
  sofa: { hp: 6, r: 0.9, pay: 8, solid: true, tool: 'hammer' },
  tv: { hp: 3, r: 0.5, pay: 6, solid: true, tool: 'hammer' },
  bath: { hp: 8, r: 0.9, pay: 10, solid: true, tool: 'hammer' },
  gnome: { hp: 1, r: 0.35, pay: 14, solid: true, tool: 'hammer' },
  snowman: { hp: 3, r: 0.6, pay: 12, solid: true, tool: 'hammer' },
  mole: { hp: 2, r: 0.5, pay: 1.6, solid: false, tool: 'hammer' },
};

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}

/** Metres inside the playable edge (positive) or outside it (negative). */
export function edgeDistance(def, x, z) {
  let best = -1e9;
  const sp = def.spine;
  for (let i = 0; i + 1 < sp.length; i++) {
    const [d, t] = segDist(x, z, sp[i][0], sp[i][1], sp[i + 1][0], sp[i + 1][1]);
    const e = t * t * (3 - 2 * t);
    best = Math.max(best, lerp(sp[i][2], sp[i + 1][2], e) - d);
  }
  return best + (noise2(x * 0.22, z * 0.22, def.seed) - 0.5) * 2.2;
}

const blobEdge = (b, x, z, seed, wobble = 0.9) =>
  b[2] - Math.hypot(x - b[0], z - b[1]) + (noise2(x * 0.7, z * 0.7, seed) - 0.5) * wobble;

export const greenOf = (def) => def.spine[def.spine.length - 1];

/** Ground height before the course digs into it. Used for the scenery too. */
function rawHeight(def, x, z) {
  const s = def.seed;
  let y = (noise2(x * 0.035, z * 0.035, s) - 0.5) * 2.6 + (noise2(x * 0.11, z * 0.11, s + 7) - 0.5) * 0.5;
  const e = edgeDistance(def, x, z);
  // The woods rise gently so the hole sits in a valley.
  y += smooth(2, 34, -e) * (4.5 + noise2(x * 0.03, z * 0.03, s + 3) * 5);
  const [gx, gz, gr] = greenOf(def);
  y = lerp(y, 0.75 + (x - gx) * 0.012 + (noise2(x * 0.16, z * 0.16, s + 5) - 0.5) * 0.35, smooth(gr + 5, gr - 3, Math.hypot(x - gx, z - gz)));
  y = lerp(y, 0.55, smooth(6, 3, Math.hypot(x, z)));
  if (def.pond && def.pond[2] > 0) {
    const d = Math.hypot(x - def.pond[0], z - def.pond[1]) - def.pond[2];
    y = lerp(y, 0.12, smooth(6, 0.5, d));
    y = lerp(y, -1.15, smooth(0.4, -3.6, d));
  }
  for (const b of def.bunkers ?? []) y -= 0.55 * smooth(-0.7, 1.3, blobEdge(b, x, z, s + 21));
  return y;
}

export const WATER_Y = -0.12;

/**
 * @param {any} def one entry of HOLES
 * @param {{stage:Uint8Array,dir:Uint8Array,hp:number[]}|null} [saved]
 */
export function createHole(def, saved = null) {
  const pad = 7;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const [x, z, r] of def.spine) {
    minX = Math.min(minX, x - r - pad); maxX = Math.max(maxX, x + r + pad);
    minZ = Math.min(minZ, z - r - pad); maxZ = Math.max(maxZ, z + r + pad);
  }
  const x0 = Math.floor(minX), z0 = Math.floor(minZ);
  const W = Math.ceil((maxX - x0) / CELL), H = Math.ceil((maxZ - z0) / CELL);
  const n = W * H;
  const surface = new Uint8Array(n), kind = new Uint8Array(n), stage = new Uint8Array(n), full = new Uint8Array(n);
  const base = new Float32Array(n), dir = new Uint8Array(n), time = new Float32Array(n).fill(-9);
  const [gx, gz, gr] = greenOf(def);
  const pond = def.pond && def.pond[2] > 0 ? def.pond : null;

  const onPath = (x, z) => {
    let best = 1e9;
    for (const path of def.paths ?? []) {
      for (let i = 0; i + 1 < path.length; i++) best = Math.min(best, segDist(x, z, ...path[i], ...path[i + 1])[0] - def.pathWidth);
    }
    for (const p of def.plazas ?? []) best = Math.min(best, Math.hypot(x - p[0], z - p[1]) - p[2]);
    return best < 0;
  };

  // Tall weeds go where the noise is highest, so the share comes out as asked.
  const tallNoise = (x, z) => noise2(x * 0.13, z * 0.13, def.seed + 31) + smooth(-3, -10, z) * smooth(-26, -12, z) * 0.35;
  const sample = [];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, c = j * W + i;
      const e = edgeDistance(def, x, z);
      if (e <= 0) continue;
      let s = e < 1.3 ? S.FRINGE : S.FAIRWAY;
      if (Math.hypot(x - gx, z - gz) < gr - 2.2) s = S.GREEN;
      else if (Math.abs(x) < 2.6 && z > -3.2 && z < 4) s = S.TEE;
      if (pond && Math.hypot(x - pond[0], z - pond[1]) < pond[2]) s = S.WATER;
      else if (def.paths && onPath(x, z)) s = S.PATH;
      else for (const b of def.bunkers ?? []) if (blobEdge(b, x, z, def.seed + 21) > 0) s = S.BUNKER;
      surface[c] = s;
      if (s === S.WATER) kind[c] = K.ALGAE;
      else if (s === S.PATH) kind[c] = K.DIRT;
      else if (s === S.BUNKER) kind[c] = K.SAND;
      else {
        let b = false;
        for (const q of def.brambles ?? []) if (blobEdge(q, x, z, def.seed + 41) > 0) { b = true; break; }
        kind[c] = b ? K.BRAMBLE : def.snow ? K.SNOW : K.WEED;
        if (!b) sample.push(tallNoise(x, z));
      }
    }
  }
  sample.sort((a, b) => a - b);
  const cutoff = sample[Math.floor(sample.length * (1 - def.tall))] ?? 9;
  for (let c = 0; c < n; c++) {
    if (!kind[c]) continue;
    const x = x0 + ((c % W) + 0.5) * CELL, z = z0 + (Math.floor(c / W) + 0.5) * CELL;
    if (kind[c] === K.WEED && tallNoise(x, z) > cutoff) kind[c] = K.TALL;
    if (kind[c] === K.SNOW && tallNoise(x, z) > cutoff) kind[c] = K.DRIFT;
    full[c] = STAGES[kind[c]];
    const v = noise2(x * 0.8, z * 0.8, def.seed + 51);
    base[c] = kind[c] === K.TALL ? 1.25 + v * 0.65 : kind[c] === K.WEED ? 0.35 + v * 0.4 : kind[c] === K.BRAMBLE ? 0.9 + v * 0.5
      : kind[c] === K.DRIFT ? 0.55 + v * 0.35 : kind[c] === K.SNOW ? 0.22 + v * 0.1 : 0.3;
    // The resting mow pattern, used where the course finishes itself.
    dir[c] = Math.floor(x / 1.6) & 1 ? 128 : 0;
  }
  stage.set(full);

  // Ground heights, one per metre, read back with blending.
  const hw = Math.ceil(W * CELL) + 1, hh = Math.ceil(H * CELL) + 1;
  const ground = new Float32Array(hw * hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) ground[j * hw + i] = rawHeight(def, x0 + i, z0 + j);

  const rng = makeRng(def.seed + 101);
  const objects = (def.objects ?? []).map(([type, x, z, rot]) => ({ type, x, z, rot, hp: OBJECTS[type].hp, r: OBJECTS[type].r, v: rng() }));
  let spareMoles = 0;
  const moleSpot = (r = Math.random) => {
    for (let t = 0; t < 400; t++) {
      const x = x0 + r() * W * CELL, z = z0 + r() * H * CELL;
      const c = Math.floor((z - z0) / CELL) * W + Math.floor((x - x0) / CELL);
      if ((surface[c] === S.FAIRWAY || surface[c] === S.GREEN) && edgeDistance(def, x, z) > 1.5) return [x, z];
    }
    return [gx, gz];
  };
  if (def.moles) {
    spareMoles = Math.round(def.moles * 0.4);
    for (let i = 0; i < def.moles; i++) { const [x, z] = moleSpot(rng); objects.push({ type: 'mole', x, z, rot: rng() * 6, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: rng() }); }
  }

  const hole = {
    def, W, H, x0, z0, surface, kind, stage, full, base, dir, time, objects, spareMoles, moleSpot,
    /** job name -> { total, left } counted in stages */
    jobs: /** @type {Record<string, {total:number,left:number,done:boolean}>} */ ({}),
    dirty: true,
    // Work left per 2 m block, so helpers can find it cheaply.
    bw: Math.ceil(W / 8), bh: Math.ceil(H / 8), blocks: /** @type {Uint16Array} */ (new Uint16Array(0)),

    idx(x, z) {
      const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
      return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
    },
    inside(x, z) { const c = this.idx(x, z); return c >= 0 && surface[c] !== S.OUT; },
    surfaceAt(x, z) { const c = this.idx(x, z); return c < 0 ? 0 : surface[c]; },
    y(x, z) {
      const fx = clamp(x - x0, 0, hw - 1.001), fz = clamp(z - z0, 0, hh - 1.001);
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const a = ground[j * hw + i], b = ground[j * hw + i + 1], c = ground[(j + 1) * hw + i], d = ground[(j + 1) * hw + i + 1];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    },
    farY: (x, z) => rawHeight(def, x, z),
    edge: (x, z) => edgeDistance(def, x, z),

    /** Height of what stands on a cell now, in metres. */
    heightOf(c) {
      const k = kind[c], s = stage[c];
      if (!s) return 0;
      if (k === K.TALL && s === 1) return base[c] * 0.3;
      return base[c] * (s / full[c]);
    },

    /**
     * Clear cells under a rotated rectangle. `power` is how many extra stages one pass takes.
     * @returns {{cells:number, units:number, tall:number, touched:number}}
     */
    clearRect(kinds, x, z, angle, width, length, power, now, wait = 0.6) {
      const sin = Math.sin(angle), cos = Math.cos(angle), hw2 = width / 2, hl = length / 2;
      const r = Math.hypot(hw2, hl) + CELL;
      return this._clear(kinds, x, z, r, power, now, wait, angle, (dx, dz) =>
        Math.abs(dx * cos - dz * sin) <= hw2 && Math.abs(dx * sin + dz * cos) <= hl);
    },
    clearCircle(kinds, x, z, radius, power, now, wait = 0, angle = -1) {
      return this._clear(kinds, x, z, radius, power, now, wait, angle, (dx, dz) => dx * dx + dz * dz <= radius * radius);
    },
    _clear(kinds, x, z, r, power, now, wait, angle, hit) {
      const out = { cells: 0, units: 0, tall: 0, touched: 0, kind: 0 };
      const i0 = Math.max(0, Math.floor((x - r - x0) / CELL)), i1 = Math.min(W - 1, Math.floor((x + r - x0) / CELL));
      const j0 = Math.max(0, Math.floor((z - r - z0) / CELL)), j1 = Math.min(H - 1, Math.floor((z + r - z0) / CELL));
      const d8 = angle < 0 && angle !== -1 || angle >= 0 ? Math.round((((angle % TAU) + TAU) % TAU) / TAU * 256) & 255 : -1;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * W + i, k = kind[c];
          if (!k || !hit(x0 + (i + 0.5) * CELL - x, z0 + (j + 0.5) * CELL - z)) continue;
          if (!kinds.includes(k)) continue;
          out.touched++;
          if (!stage[c]) { if (d8 >= 0 && now - time[c] > 1.5) { dir[c] = d8; time[c] = now; this.dirty = true; } continue; }
          if (stage[c] > 1 + power) out.tall++;
          if (now - time[c] < wait) continue;
          const take = Math.min(stage[c], 1 + power);
          stage[c] -= take; time[c] = now;
          if (d8 >= 0) dir[c] = d8;
          this.blocks[(j >> 3) * this.bw + (i >> 3)] -= take;
          for (const id in this.jobs) { const J = JOBS[id]; if (J.kinds?.includes(k)) this.jobs[id].left -= take; }
          out.cells++; out.units += take * UNITS[k]; out.kind = k;
          this.dirty = true;
        }
      }
      return out;
    },
    /** Finish a whole grid job. Returns the bag units that were left in it. */
    finishJob(id) {
      const kinds = JOBS[id].kinds; let units = 0;
      if (!kinds) return 0;
      for (let c = 0; c < n; c++) if (stage[c] && kinds.includes(kind[c])) {
        units += stage[c] * UNITS[kind[c]]; stage[c] = 0;
      }
      this.jobs[id].left = 0; this.dirty = true;
      this.blocks.fill(0);
      for (let c = 0; c < n; c++) if (stage[c]) this.blocks[(Math.floor(c / W) >> 3) * this.bw + ((c % W) >> 3)] += stage[c];
      return units;
    },
    recount() {
      this.jobs = {};
      this.blocks = new Uint16Array(this.bw * this.bh);
      const by = new Float64Array(9), left = new Float64Array(9);
      for (let c = 0; c < n; c++) {
        if (!kind[c]) continue;
        by[kind[c]] += full[c]; left[kind[c]] += stage[c];
        if (stage[c]) this.blocks[(Math.floor(c / W) >> 3) * this.bw + ((c % W) >> 3)] += stage[c];
      }
      for (const id in JOBS) {
        const J = JOBS[id];
        let total = 0, l = 0;
        if (J.kinds) for (const k of J.kinds) { total += by[k]; l += left[k]; }
        else if (J.types) {
          for (const o of objects) if (J.types.includes(o.type)) { total++; if (o.hp > 0) l++; }
          if (id === 'moles') { l += this.spareMoles; total += this.spareMoles; }
        } else if (id === 'leaves') { total = def.leaves; l = def.leaves; }
        if (total > 0) this.jobs[id] = { total, left: l, done: false };
      }
    },
    /** Nearest cell with one of `kinds` still to clear. */
    nearestWork(kinds, x, z, avoid = null) {
      const bi = Math.floor((x - x0) / 2), bj = Math.floor((z - z0) / 2);
      let best = null, bd = 1e9;
      for (let j = 0; j < this.bh; j++) for (let i = 0; i < this.bw; i++) {
        if (!this.blocks[j * this.bw + i]) continue;
        const d = (i - bi) ** 2 + (j - bj) ** 2 + (avoid?.(i, j) ?? 0);
        if (d >= bd) continue;
        for (let q = 0; q < 64; q++) {
          const ci = i * 8 + ((q * 5) & 7), cj = j * 8 + (q >> 3);
          if (ci >= W || cj >= H) continue;
          const c = cj * W + ci;
          if (stage[c] && kinds.includes(kind[c])) { bd = d; best = [x0 + (ci + 0.5) * CELL, z0 + (cj + 0.5) * CELL]; break; }
        }
      }
      return best;
    },
    progress(id) { const j = this.jobs[id]; return j ? 1 - Math.max(0, j.left) / j.total : 1; },
    overall() {
      let w = 0, p = 0;
      for (const id in this.jobs) { w += JOBS[id].weight; p += JOBS[id].weight * this.progress(id); }
      return w ? p / w : 1;
    },
    reset() {
      stage.set(full); time.fill(-9);
      for (const o of objects) o.hp = OBJECTS[o.type].hp;
      if (def.moles) { objects.splice(objects.findIndex((o) => o.type === 'mole') + def.moles); this.spareMoles = Math.round(def.moles * 0.4); }
      this.jobs = {}; this.recount(); this.dirty = true;
    },
  };
  if (saved) {
    if (saved.stage?.length === n) stage.set(saved.stage.map((v, c) => Math.min(v, full[c])));
    if (saved.dir?.length === n) dir.set(saved.dir);
    if (saved.moles) {
      for (const m of saved.moles) objects.push({ type: 'mole', x: m[0], z: m[1], rot: 0, hp: OBJECTS.mole.hp, r: OBJECTS.mole.r, v: 0.5 });
      hole.spareMoles = Math.max(0, hole.spareMoles - saved.moles.length);
    }
    saved.hp?.forEach((hp, i) => { if (objects[i]) objects[i].hp = hp; });
  }
  hole.recount();
  return hole;
}
