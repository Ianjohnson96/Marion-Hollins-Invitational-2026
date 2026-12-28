import '@fontsource/caprasimo/latin-400.css';
import '@fontsource-variable/familjen-grotesk/wght.css';
import '@fontsource/special-elite/latin-400.css';
import './ui/style.css';
import * as THREE from 'three';
import { createGame, toolsOwned, leafModes } from './sim/game.js';
import { JOBS, K } from './sim/hole.js';
import { buy } from './sim/upgrades.js';
import { KEY, loadFrom, saveTo } from './sim/save.js';
import { createPutt, puttBonus } from './sim/putting.js';
import { clamp, lerp, smooth } from './sim/rng.js';
import { HOLES } from './data/holes.js';
import { FINDS, SMALL_TALK } from './data/letters.js';
import { gridUniforms } from './render/shared.js';
import { View } from './render/scene.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createHud, JOB_TOOL } from './ui/hud.js';
import { createTree } from './ui/tree.js';
import { createScreens } from './ui/screens.js';
import { money } from './ui/format.js';

const canvas = document.getElementById('view'), ui = document.getElementById('ui'), SETTINGS = 'lost-nine.settings';
const store = (() => { try { const s = window.localStorage; s.getItem('x'); return s; } catch { return { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} }; } })();
const settings = { fx: 0.8, music: 0.5, sensitivity: 1, fov: 72, invert: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, quality: 'auto' };
try { Object.assign(settings, JSON.parse(store.getItem(SETTINGS) ?? '{}')); } catch { /* defaults will do */ }

const loaded = loadFrom(store);
let game = createGame(loaded.data), saved = !!loaded.data, notice = loaded.notice, saveWarned = false;
let mode = 'title', t = 0, last = 0, tool = 1, saveIn = 15, finale = null, putt = null, fpsOn = false, bleatIn = 20, moved = 0;
const audio = createAudio(); audio.setVolume(settings);
const input = createInput(canvas, settings);
let view;
try { view = new View(canvas, settings.quality === 'auto' ? 'medium' : settings.quality); } catch (e) {
  ui.innerHTML = '<section class="screen sheet"><div><h2>The mower will not start</h2><p>This browser could not open a 3D view. Turn on hardware acceleration in its settings, or try Chrome or Edge, then reload.</p></div></section>'; throw e;
}
const cam = { pitch: -0.2, lean: 0, dx: 0, dy: 0, fov: settings.fov, using: false, calm: settings.calm, free: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
view.load(game);

const hud = createHud(ui), fade = document.createElement('div'), cine = document.createElement('p'), power = document.createElement('div');
fade.className = 'fade'; cine.className = 'cine'; power.className = 'power'; power.innerHTML = '<i></i>'; power.hidden = true; ui.append(cine, power, fade); hud.show(false);
const tree = createTree(ui, { game: () => game, sound: (k) => audio.ui(k), onClose: () => closeTree(), onBuy(id) { if (!buy(game, id)) return false; drain(); save(); return true; } });
hud.onTree(() => openTree());

function save() { saveIn = 15; const ok = saveTo(store, game); saved = saved || ok; if (!ok && !saveWarned) { saveWarned = true; hud.post('<b>Not saved</b>This browser is not letting the game save. You can play on, but progress will be lost when you close the page.', 'news', 9); } }
const later = (ms) => new Promise((r) => setTimeout(r, ms));
async function curtain(f) { fade.classList.add('on'); await later(320); f(); view.frame(0.016, game, cam); await later(60); fade.classList.remove('on'); }

const api = {
  game: () => game, settings, sound: (k) => audio.ui(k),
  setting(k, v) { settings[k] = v; try { store.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* kept for this visit only */ } audio.setVolume(settings); cam.fov = settings.fov; cam.calm = settings.calm; if (k === 'quality') view.setQuality(v === 'auto' ? 'medium' : v, game); redraw(); },
  /** The result card has been dealt with. */
  seen() { delete game.rec.pending; api.play(); save(); }, ending() { game.ended = true; delete game.rec.pending; save(); },
  play() {
    screens.close(); audio.start(); if (game.rec.pending && mode === 'title') { hud.show(false); showResult(); return; }
    mode = 'play'; cam.free = false; input.live = true; input.clear(); input.capture(); hud.show(true); if (notice) { hud.post(`<b>Saved game</b>${notice}`, 'news', 8); notice = null; } },
  tree: () => { screens.close(); openTree(); },
  toTitle() { save(); mode = 'title'; cam.free = true; hud.show(false); screens.title({ saved: true, notice: null }); },
  newGame() { try { store.removeItem(KEY); } catch { /* nothing saved */ } screens.close(); curtain(() => { game = createGame(); tool = 1; hud.reset(); view.load(game); face(0); api.play(); save(); }); },
  travel(n) { screens.close(); input.live = false; curtain(() => { game.celebrating = false; delete game.rec.pending; game.enter(n); view.load(game); hud.reset(); face(0); api.play(); save(); const d = game.hole.def; hud.post(`<b>${n}. ${d.name}</b>${d.note}`, 'news', 7); toolNews(n); }); },
  growBack() { screens.close(); curtain(() => { game.celebrating = false; game.growBack(); view.load(game); hud.reset(); face(0); api.play(); save(); }); },
  putt() { screens.close(); startPutt(); },
};
const screens = createScreens(ui, api);
function redraw() { if (mode !== 'pause') return; if (!cam.free) view.camera.fov = settings.fov; view.camera.updateProjectionMatrix(); view.frame(0.0001, game, cam); }
let cardAt = 0;
function showResult(extra = {}) { mode = 'result'; cardAt = performance.now(); screens.result({ ...game.rec.pending, ...extra }); }
/** On a finished hole, the way onward. */
function onward() { if (!game.rec.finished) return; if (game.at < HOLES.length) { if (game.at < game.open) api.travel(game.at + 1); } else if (!game.ended) { mode = 'result'; input.live = false; input.release(); hud.show(false); screens.end(); } }
function face(yaw) { input.yaw = yaw; input.pitch = -0.2; }
function toolNews(n) { const k = { 2: ['Loppers and a sand rake', 'Press 3 for the brambles and 4 for the bunkers.'], 3: ['A net on a long pole', 'Press 5, stand at the water and scoop.'], 4: ['A hammer', 'Press 7. You know what to do.'], 6: ['A pressure washer', 'Press 6 for the paths. Dirt pays on the spot, so no bag.'] }[n]; if (k && !game.seen[`tool${n}`]) { game.seen[`tool${n}`] = 1; hud.post(`<b>${k[0]}</b>${k[1]}`, 'news', 8); } }

function openTree() { if (mode !== 'play') { if (mode !== 'pause') return; } mode = 'tree'; input.live = false; input.release(); hud.show(false); hud.hush('tree'); game.seen.tree = 1; audio.ui('open'); tree.show(); }
function closeTree() { tree.hide(); audio.ui('open'); api.play(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; input.live = false; input.auto = false; input.release(); hud.show(false); save(); screens.pause(); }
input.onUnlock = () => pause();
input.onKey = (e) => {
  if (e.code === 'F3') { fpsOn = !fpsOn; if (!fpsOn) hud.fps(''); return true; }
  // A held key must not flick screens open and shut or press what appears under it.
  if (e.repeat && ['Tab', 'Escape', 'Enter', 'Space', 'KeyP', 'KeyH', 'KeyN'].includes(e.code) && mode !== 'play' && mode !== 'putt') return true;
  if (e.repeat && mode === 'play' && ['Tab', 'Escape', 'KeyP', 'KeyH', 'KeyN'].includes(e.code)) return true;
  if (mode === 'result' && performance.now() - cardAt < 700 && ['Escape', 'Enter', 'Space'].includes(e.code)) return true;
  if (mode === 'tree') { if (e.code === 'Tab' || e.code === 'Escape') { closeTree(); return true; } return tree.key(e.key); }
  if (mode === 'play') { if (e.code === 'Tab') { openTree(); return true; } if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return true; } if (e.code === 'KeyH') { pause(); screens.holes(); return true; } if (e.code === 'KeyN' && game.rec.finished) { onward(); return true; } return false; }
  if (mode === 'putt') { if (e.code === 'Escape') { endPutt(true); return true; } return false; }
  if (mode === 'finale') { if (['Escape', 'Space', 'Enter'].includes(e.code) && finale.t > 1) { finale.t = 99; return true; } return false; }
  if (e.code === 'Escape' && screens.open) return screens.back();
  return false;
};
// Keyboard work without the mouse captured should still turn the view back on.
addEventListener('visibilitychange', () => { if (document.hidden) { save(); pause(); audio.pause(true); } else audio.pause(false); });
addEventListener('pagehide', () => save()); addEventListener('resize', () => { view.resize(); redraw(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => view.load(game));

/** Pass on what happened in the rules to eyes and ears. */
function drain() {
  for (const e of game.events.splice(0)) {
    try { audio.event(e); } catch (err) { console.error(err); } // A bad sound must not stop the mowing.
    view.react(e, game);
    switch (e.type) {
      case 'cash': if (e.why === 'bag') hud.float(`+${money(e.v)}`, 'big'); else if (!['letter', 'job', 'hole', 'find'].includes(e.why)) hud.cash(e.v); break;
      case 'empty': if (e.lucky) hud.float('Double!', 'big'); game.seen.empty = 1; hud.hush('bag'); break;
      case 'moan': hud.say(SMALL_TALK.full[Math.floor(Math.random() * SMALL_TALK.full.length)], 2.6, 'bag'); break;
      case 'whistle': hud.say(SMALL_TALK.gerald[Math.floor(Math.random() * SMALL_TALK.gerald.length)], 2.4, 'gerald'); break;
      case 'letter': hud.post(`<b>From the Greens Committee</b>${e.text}<i>Enclosed: ${money(e.v)}</i>`, 'letter', 10); break;
      case 'find': hud.post(`<b>Lost thing found</b>${FINDS[e.hole][e.i]}`, 'find', 6.5); break;
      case 'job': hud.post(`<b>${e.name}: done</b>${['snow', 'weeds'].includes(e.id) ? 'The last few tufts gave themselves up.' : 'Tick.'}`, 'news', 4); break;
      case 'holedone': startFinale(e); break;
    }
  }
}

// ---- The reward for finishing: watch the whole hole go from lost to found
function startFinale(e) { const rec = game.rec; rec.spent = game.recTime ?? rec.spent; mode = 'finale'; input.live = false; input.auto = false; finale = { t: 0, e }; input.release(); hud.show(false); save(); }
function pathAt(k) { const sp = game.hole.def.spine, L = []; let tot = 0; for (let i = 1; i < sp.length; i++) { const l = Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]); L.push(l); tot += l; } let d = clamp(k, 0, 1) * tot; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const s = Math.min(1, d / L[i]); return [lerp(sp[i][0], sp[i + 1][0], s), lerp(sp[i][1], sp[i + 1][1], s), tot]; } d -= L[i]; } }
function runFinale(dt) {
  const f = finale; f.t += dt; const h = game.hole;
  if (f.t < 1.6) return;
  const T = 10, k = (f.t - 1.6) / T, s = smooth(0, 1, k), [ax, az, tot] = pathAt(s * 0.7), [bx, bz] = pathAt(s * 0.7 + 0.32), up = 6 + Math.sin(Math.min(1, k) * Math.PI) * 6;
  cam.free = true; cam.noHands = true; cam.pos.set(ax * 0.8 + 1.5, h.farY(ax, az + 11) + up, az + 11 - s * 4); cam.look.set(bx, h.farY(bx, bz) + 0.5, bz - 6);
  gridUniforms.uSweep.value = Math.max(0, (k - 0.14) / 0.62) * (tot + 34) * 1.1; cine.textContent = `${h.def.name}, restored`; cine.classList.toggle('on', k > 0.55 && k < 1.04);
  if (k >= 1.08) { gridUniforms.uSweep.value = 1e6; cine.classList.remove('on'); game.celebrating = false; finale = null; showResult(); }
}

// ---- Putting out
const PUTT_LINES = ['', 'Hole in one putt. The Committee has checked the hole for magnets.', 'Two putts. Tidy.', 'Three putts. The gopher looked away, out of respect.', 'Four putts. It broke left, then right, then your heart.', 'Five putts. Gerald has started to graze.', 'Six putts. The Committee has called it "in".'];
function startPutt() { mode = 'putt'; putt = createPutt(game.hole); const b = putt.ball, c = putt.cup; input.yaw = Math.atan2(-(c.x - b.x), -(c.z - b.z)); input.pitch = -0.3; input.live = true; input.clear(); input.capture(); putt.p = 0; putt.charge = false; putt.yaw = input.yaw; hud.show(false); view.ball.visible = true; cam.free = true; cine.textContent = ''; ui.dataset.putt = '1'; say(input.canLock ? 'Hold to swing back, let go to putt' : 'Aim with the arrow keys or a drag. Hold Space to swing back.'); }
function say(text) { cine.style.fontSize = '24px'; cine.style.bottom = text ? '17vh' : ''; cine.textContent = text; cine.classList.toggle('on', !!text); if (!text) cine.style.fontSize = ''; }
function runPutt(dt) {
  const q = putt, b = q.ball, h = game.hole, using = input.using;
  if (!q.moving && !q.holed) {
    if (using && !q.block) { q.charge = true; q.c = (q.c ?? 0) + dt * 0.75; q.p = 1 - Math.abs(1 - (q.c % 2)); }
    else if (q.charge) { audio.event({ type: 'putt' }); game.rec.pending.putted = true; q.hit(input.yaw, q.p * q.p * 0.35 + q.p * 0.65); q.charge = false; q.c = 0; q.p = 0; say(''); }
    if (!using) q.block = false;
  } else if (using) q.block = true;
  const r = q.step(dt); if (r === 'lip') audio.event({ type: 'lip' });
  if (r === 'stopped') { const c = q.cup; input.yaw = Math.atan2(-(c.x - b.x), -(c.z - b.z)); say(Math.hypot(c.x - b.x, c.z - b.z) < 0.5 ? 'That one is a gimme anywhere else' : 'Again'); }
  if (r === 'holed') { audio.event({ type: 'cup' }); view.react({ type: 'find', x: q.cup.x, z: q.cup.z }, game); q.wait = 1.5; say(PUTT_LINES[q.putts]); }
  audio.roll(q.moving ? Math.hypot(b.vx, b.vz) : 0);
  if (q.holed && (q.wait -= dt) <= 0) { endPutt(false); return; }
  q.yaw = lerp(q.yaw, input.yaw, q.moving ? 0.02 : 0.35); const y = h.y(b.x, b.z), dist = 1.9;
  cam.pos.set(b.x + Math.sin(q.yaw) * dist, y + 1.05, b.z + Math.cos(q.yaw) * dist); cam.look.set(b.x - Math.sin(q.yaw) * 2.2, y + 0.1, b.z - Math.cos(q.yaw) * 2.2);
  view.ball.position.set(b.x, y + (q.holed && q.putts < 6 ? -0.03 : 0.045), b.z); const roll = Math.hypot(b.vx, b.vz) * dt / 0.045; view.ball.rotation.x -= roll; view.aimLine.visible = !q.moving && !q.holed; view.aimLine.position.set(b.x, y + 0.05, b.z); view.aimLine.rotation.y = input.yaw; view.aimLine.scale.z = 0.7 + q.p * 3;
  power.hidden = q.moving || q.holed; power.firstChild.style.width = `${q.p * 100}%`;
}
function endPutt(quit) {
  if (quit && putt.holed) return; // The ball is in. Let it be counted.
  view.ball.visible = view.aimLine.visible = false; power.hidden = true; audio.roll(0); input.live = false; input.release(); say(''); cine.style.bottom = ''; const e = game.rec.pending, rec = game.rec;
  if (quit && !putt.putts) { putt = null; showResult(); return; }
  const n = quit ? 6 : putt.putts, // Walking off counts as six
     pay = e.bonus * 0.5 * puttBonus(n); rec.best = Math.min(rec.best ?? 9, n); game.totals.putts += n; game.earnCash(pay, 'putt'); game.events.length = 0; putt = null; save(); showResult({ putt: { putts: n, pay, line: PUTT_LINES[n] } });
}

// ---- Hints: one at a time, only until they are not needed
function hints() {
  const s = game.seen, p = game.player, h = game.hole;
  if (!input.locked && input.canLock && !input.using && !input.x && !input.z) { hud.say('Click to look around with the mouse', 0.4, 'lock'); return; }
  if (moved < 2 && !s.cut) hud.say('<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to walk, mouse or arrow keys to look', 0.4, 'walk');
  else if (!s.cut) hud.say(input.canLock ? 'Hold the <b>left button</b> or <kbd>Space</kbd> and walk to mow' : 'Hold <kbd>Space</kbd> and walk to mow. Drag to look.', 0.4, 'mow');
  else if (game.bagFull() && !s.empty) hud.say('The bag is full. Walk it to the red trailer.', 0.4, 'bag');
  else if (game.bagWorth && !game.bagFull()) hud.say(`There is ${money(game.bag.value)} in the bag, enough for an upgrade. Take it to the trailer and press <kbd>E</kbd>.`, 0.4, 'worth');
  else if (!s.tree && tree.affordable()) hud.say('You can afford an upgrade. Press <kbd>Tab</kbd>.', 0.4, 'tree');
  else if (!s.auto && game.totals.time > 75) hud.say('Tired finger? <kbd>F</kbd> or a right click keeps the tool running.', 0.4, 'auto');
  else if (!s.rake && game.totals.time > 130 && h.jobs.leaves && !h.jobs.leaves.done) { hud.say('Press <kbd>2</kbd> to rake leaves. Pull them to your feet and they go in the bag.', 0.4, 'rake'); }
  if (game.rec.finished) { if (game.at < HOLES.length && !game.log[game.at + 1]?.done) hud.say(`This hole is done. Press <kbd>N</kbd> to walk to hole ${game.at + 1}.`, 0.4, 'next'); else if (game.at === HOLES.length && !game.ended) hud.say('The clubhouse door is right there. Press <kbd>N</kbd> to knock.', 0.4, 'next'); }
  if (input.auto) s.auto = 1; if (p.tool === 2) s.rake = 1; if (s.autoT === undefined && game.totals.time > 95) { s.autoT = 1; s.auto = 1; }
}
const v3 = new THREE.Vector3();
function toScreen(x, y, z) {
  v3.set(x, y, z).project(view.camera); const w = innerWidth, h = innerHeight; let a = v3.x, b = v3.y; const behind = v3.z > 1; if (behind) { a = -a; b = -1; }
  const off = behind || Math.abs(a) > 0.93 || Math.abs(b) > 0.86; if (off) { const m = Math.max(Math.abs(a) / 0.93, Math.abs(b) / 0.8, 1e-3); a /= m; b /= m; if (behind) b = -0.62; } return { x: (a + 1) / 2 * w, y: (1 - b) / 2 * h, off };
}
let messT = 0, mess = null;
function markers(dt) {
  const T = game.trailer, p = game.player, d = Math.hypot(T.x - p.x, T.z - p.z), want = (game.bagWorth || game.bag.units > game.stats.bag * 0.82) && d > 3;
  hud.mark('trailer', want ? toScreen(T.x, view.trailer.position.y + 1.7, T.z) : null, `${Math.round(d)} m`);
  if ((messT -= dt) < 0) {
    messT = 0.4; mess = null; const h = game.hole, id = Object.keys(h.jobs).find((k) => JOB_TOOL[k] === p.tool && !h.jobs[k].done && h.progress(k) > 0.7);
    if (id) {
      if (JOBS[id].kinds) { const b = h.nearestWork(JOBS[id].kinds, p.x, p.z); if (b) mess = Array.isArray(b) ? b : [b.x, b.z]; }
      else { let bd = 1e9; const see = (x, z) => { const q = Math.hypot(x - p.x, z - p.z); if (q < bd) { bd = q; mess = [x, z]; } }; if (id === 'leaves') { const L = game.leaves; for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) see(L.x[i], L.z[i]); } else for (const o of h.objects) if (o.hp > 0 && JOBS[id].types.includes(o.type)) see(o.x, o.z); }
    }
  }
  hud.mark('mess', mess && !want && Math.hypot(mess[0] - p.x, mess[1] - p.z) > 2.2 ? toScreen(mess[0], Math.max(0, game.hole.y(...mess)) + 0.35, mess[1]) : null);
}

function setTool(n) { const own = toolsOwned(game); if (!own.includes(n)) return; if (n === tool && n === 2 && leafModes(game.stats).length > 1) game.player.leafMode = 1 - game.player.leafMode; if (n !== tool || n === 2) audio.ui('tap'); tool = n; }
function play(dt) {
  input.turnKeys(dt); const p = game.player, own = toolsOwned(game);
  for (let i = 1; i <= 8; i++) if (input.hit(`Digit${i}`) || input.hit(`Numpad${i}`)) setTool(i);
  if (Math.abs(input.wheel) > 60) { const i = own.indexOf(tool), d = Math.sign(input.wheel); input.wheel = 0; const n = own[(i + d + own.length) % own.length]; tool = n; audio.ui('tap'); }
  if (input.hit('KeyQ')) { const i = own.indexOf(tool); tool = own[(i + own.length - 1) % own.length]; audio.ui('tap'); }
  if (input.hit('KeyF') || input.hit('Right')) { input.auto = !input.auto; audio.ui('tap'); }
  const using = input.using || (input.auto && tool !== 8), eye = view.eyeH ?? 1.62, aim = input.pitch < -0.12 ? eye / Math.tan(-input.pitch) : 12;
  const before = [p.x, p.z]; game.step(dt, { x: input.x, z: input.z, yaw: input.yaw, using, tool, sprint: input.down('ShiftLeft') || input.down('ShiftRight'), interact: input.hit('KeyE'), whistle: input.hit('KeyT'), aim });
  moved += Math.hypot(p.x - before[0], p.z - before[1]); game.rec.spent = (game.rec.spent ?? 0) + dt; if (game.totals.cells > 25) game.seen.cut = 1;
  cam.using = using; cam.pitch = input.pitch; cam.lean = lerp(cam.lean, input.x, 1 - Math.exp(-6 * dt)); cam.free = false; cam.noHands = false;
  if ((bleatIn -= dt) < 0) { bleatIn = 25 + Math.random() * 45; const T = game.trailer; if (Math.hypot(T.x - p.x, T.z - p.z) < 14 || game.helpers.goats.length) audio.event({ type: 'goat' }); }
  drain(); if (view.gopherNews) { view.gopherNews = false; audio.event({ type: 'gopher' }); }
  if ((saveIn -= dt) < 0) save(); if (mode !== 'play') return;
  hints(); markers(dt); hud.update(dt, game, { affordable: tree.affordable(), auto: input.auto });
}
function idle(dt) { // Title: a slow look down the hole
  const a = t * 0.05, [x, z] = pathAt(0.32 + Math.sin(a) * 0.12), [bx, bz] = pathAt(0.95), h = game.hole; cam.free = true; cam.noHands = true; cam.pos.set(x + 3 + Math.sin(a * 1.7) * 2.500, h.farY(x, z) + 3.4 + Math.sin(a * 1.3) * 0.5, z + 7); cam.look.set(bx - 3, h.farY(bx, bz) + 1.5, bz);
}

// ---- Keep it smooth on small laptops: draw fewer pixels before anything else
let slow = 0, fast = 0, win = 0, frames = 0, fps = 60, bad = 0;
function pace(dt) {
  win += dt; frames++; if (win < 1) return; fps = frames / win; win = frames = 0;
  if (fpsOn) hud.fps(`${Math.round(fps)} fps, ${view.renderer.info.render.calls} calls, ${(view.renderer.info.render.triangles / 1000).toFixed(0)}k tris, ${view.quality} x${view.dynamic.toFixed(2)}`);
  if (settings.quality !== 'auto' || document.hidden || mode === 'tree') return;
  slow = fps < 44 ? slow + 1 : 0; fast = fps > 57 ? fast + 1 : 0;
  if ((slow >= 2 || (slow && fps < 28)) && view.dynamic > 0.62) { view.dynamic = Math.max(0.6, view.dynamic - (fps < 28 ? 0.25 : 0.13)); view.resize(); slow = 0; } else if (slow >= 4 && view.quality === 'medium' && ++bad) { view.setQuality('low', game); slow = 0; } else if (fast >= 12 && view.dynamic < 1) { view.dynamic = Math.min(1, view.dynamic + 0.07); view.resize(); fast = 0; }
}
let manual = false, draw = true; // For the browser checks
function frame(now) {
  requestAnimationFrame(frame); if (manual) return; const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now; const dt = Math.min(raw, 0.1); t += dt; tick(dt); pace(raw);
}
function tick(dt) {
  if (mode === 'tree') { audio.update(dt, { player: game.player, using: false, stats: game.stats, tool, progress: 0, live: false }); return; }
  if (mode === 'play') play(dt); else if (mode === 'title') idle(dt); else if (mode === 'finale') { cam.using = false; runFinale(dt); } else if (mode === 'putt') { input.turnKeys(dt); runPutt(dt); }
  if (mode !== 'play') cam.using = false;
  if (mode === 'pause') return; cam.dx = input.dx; cam.dy = input.dy; input.dx = input.dy = 0; if (draw) view.frame(dt, game, cam);
  audio.update(dt, { player: game.player, using: cam.using, stats: game.stats, tool, mode: view.toolKey === 'jet' ? 'jet' : leafModes(game.stats)[game.player.leafMode] ?? 'rake', surface: game.hole.surfaceAt(game.player.x, game.player.z), snow: !!game.hole.def.snow, progress: game.overall(), live: mode === 'play' || mode === 'finale' || mode === 'putt' || mode === 'result', combo: game.combo.level });
}
idle(0); screens.title({ saved, notice }); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.lost = { get game() { return game; }, view, input, cam, tick, api, K, tree, screens, drain, get mode() { return mode; }, run(n, d = 0.05) { manual = true; draw = false; for (let i = 0; i < n; i++) tick(d); draw = true; view.draw = 1; tick(0.016); }, set tool(n) { tool = n; } };
