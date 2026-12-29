import * as people from './render/people.js';
import '@fontsource/caprasimo/latin-400.css';
import '@fontsource-variable/familjen-grotesk/wght.css';
import '@fontsource/special-elite/latin-400.css';
import './ui/style.css';
import * as THREE from 'three';
import { createGame, toolsOwned, leafModes } from './sim/game.js';
import { greenOf, JOBS, K, MENDS } from './sim/hole.js';
import { readyForFlag, undone } from './sim/mends.js';
import { MENDED, SOAKED } from './data/mends.js';
import { buy, byId, fitSpecial, wants } from './sim/upgrades.js';
import { KEY, loadFrom, saveTo } from './sim/save.js';
import { createPutt, puttBonus } from './sim/putting.js';
import { KEVIN_NAMES } from './sim/helpers.js';
import { clamp, lerp, smooth } from './sim/rng.js';
import { dayAt, DRY_SAYS, SHOWER_SAYS } from './sim/day.js';
import { MOWERS, NODES, STALLS } from './data/upgrades.js';
import { STEPS } from './data/golf.js';
import { pickTool } from './sim/pick.js';
import { KEEPER, MINUTES } from './data/clubhouse.js';
import { golfLine } from './sim/golf.js';
import { REPAIRS } from './data/club.js';
import { STAMPS } from './data/album.js';
import { createPhotos } from './photos.js';
import { takePhoto } from './render/photo.js';
import { trinket } from './ui/trinkets.js';
import { svg } from './ui/icons.js';
import { SMALL_TALK } from './data/letters.js';
import { View } from './render/scene.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createHud, JOB_TOOL } from './ui/hud.js';
import { createCounter } from './ui/yard.js';
import { createScreens } from './ui/screens.js';
import { money } from './ui/format.js';
import { HELD } from './render/models.js';
import { lesson, suggest } from './ui/hints.js';
import { ODD_DONE } from './data/oddjobs.js';
import { createPace, guess } from './pace.js';
import { ON_WHEELS, byHand, look } from './data/ladders.js';

const canvas = document.getElementById('view'), ui = document.getElementById('ui'), SETTINGS = 'lost-nine.settings';
const store = (() => { try { const s = window.localStorage; s.getItem('x'); return s; } catch { return { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} }; } })();
const settings = { fx: 0.8, music: 0.5, sensitivity: 1, fov: 72, invert: false, hints: true, swap: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, quality: 'auto' };
try { Object.assign(settings, JSON.parse(store.getItem(SETTINGS) ?? '{}')); } catch { /* defaults will do */ }
// Growing eighteen holes takes a second or two, so let the page draw its loading line first.
await Promise.race([document.fonts.load('400 40px Caprasimo'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); // The signboards are painted in it
await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 30)); setTimeout(r, 400); });

const loaded = loadFrom(store), pick = (l) => l[Math.floor(Math.random() * l.length)];
let game = createGame(loaded.data), saved = !!loaded.data, notice = loaded.notice, saveWarned = false;
let mode = 'title', t = 0, last = 0, tool = 1, saveIn = 15, show = null, putt = null, fpsOn = false, bleatIn = 20, moved = 0, bought = null;
const audio = createAudio(); audio.setVolume(settings);
const input = createInput(canvas, settings);
let view;
try { view = new View(canvas, settings.quality); } catch (e) {
  ui.innerHTML = '<section class="screen sheet"><div><h2>The mower will not start</h2><p>This browser could not open a 3D view. Turn on hardware acceleration in its settings, or try Chrome or Edge, then reload.</p></div></section>'; throw e;
}
const cam = { pitch: -0.2, lean: 0, dx: 0, dy: 0, fov: settings.fov, using: false, calm: settings.calm, free: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
view.load(game);

const photos = createPhotos(store), hud = createHud(ui), fade = document.createElement('div'), cine = document.createElement('p'), power = document.createElement('div');
fade.className = 'fade'; cine.className = 'cine'; power.className = 'power'; power.innerHTML = '<i></i>'; power.hidden = true; ui.append(cine, power, fade); hud.show(false); hud.reset(game);
const counter = createCounter(ui, { game: () => game, sound: (k) => audio.ui(k), onClose: () => closeShop(), onBoard: () => openBoard(), onFit(limb, id) { if (game.shopAt().d > 0 || !fitSpecial(game, limb, id)) return false; drain(); save(); return true; }, onBuy(id) { const n = byId.get(id); if (game.shopAt().d > 0 || !buy(game, id)) return false; if (n.big) bought = id; drain(); save(); return true; },
  onOrder(b) { if (!game.order(b)) return false; audio.ui('buy'); drain(); save(); return true; }, onDay: (id) => { if (game.shopAt().d <= 0) api.pickDay(id); }, onLift() { counter.hide(); api.travel(game.course.lawn); } });
hud.onShop(() => openShop()); hud.onAlbum(() => openAlbum());

function save() { saveIn = 15; const ok = saveTo(store, game); saved = saved || ok; if (!ok && !saveWarned) { saveWarned = true; hud.post('<b>Not saved</b>This browser is not letting the game save. You can play on, but progress will be lost when you close the page.', 'news', 9); } }
const later = (ms) => new Promise((r) => setTimeout(r, ms));
async function curtain(f) { fade.classList.add('on'); await later(320); f(); view.frame(0.016, game, cam); await later(60); fade.classList.remove('on'); }
function fresh(data) { game = createGame(data); tool = 1; hud.reset(game); view.load(game); input.yaw = game.player.yaw; input.pitch = -0.2; api.play(); save(); cleanAt = null; }

const api = {
  game: () => game, photos, ground: () => view.ground, settings, sound: (k) => audio.ui(k),
  pickDay(id) { if (game.pickDay(id)) audio.ui('buy'); drain(); save(); },
  takeJob(i) { if (game.board.take(i)) audio.ui('buy'); save(); api.play(); },
  /** What the automatic graphics have settled on, in words */ looks() { const c = view.renderer.domElement; return `${settings.quality === 'auto' ? `Keeps a steady 60. Now: ${view.quality}, ` : ''}${c.width} by ${c.height}`; },
  setting(k, v) { settings[k] = v; try { store.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* kept for this visit only */ } audio.setVolume(settings); cam.fov = settings.fov; cam.calm = settings.calm; if (k === 'quality') { if (v === 'auto') { view.setQuality(knew?.tier ?? first.tier, game, true); autoStart(); } else view.setQuality(v, game); } redraw(); },
  play() { screens.close(); audio.start(); mode = 'play'; cam.free = false; input.live = true; input.clear(); input.capture(); hud.show(true); if (notice) { hud.post(`<b>Saved game</b>${notice}`, 'news', 8); notice = null; } },
  shop: (page) => { screens.close(); openShop(page); },
  toTitle() { save(); mode = 'title'; cam.free = true; hud.show(false); screens.title({ saved: true, notice: null }); },
  newGame() { photos.clear(); try { store.removeItem(KEY); } catch { /* nothing saved */ } screens.close(); curtain(() => fresh(null)); },
  /** Do it all again, a little quicker, keeping the running jokes. */
  nextCourse() { const { courses, seen } = game, legacy = game.legacy + (game.owned.tin ?? 0); screens.close(); curtain(() => { fresh({ courses: courses + 1, legacy, seen: { ...seen, boss: false, enter: null } }); hud.banner(game.course.words.title, game.course.words.closed, 6); }); },
  /** A lift to a tee, once there is a cart. */
  travel(n) { screens.close(); input.live = false; curtain(() => { const d = game.holes[n - 1].def, p = game.player, [x, z] = d.grounds ? game.course.start : d.tee; p.x = x; p.z = z; p.vx = p.vz = 0; game.at = n; input.yaw = d.grounds ? 0 : d.turn; if (game.stats.gerald) { game.trailer.x = x + 3; game.trailer.z = z + 3; game.trailer.path = []; } api.play(); arrive(n); save(); }); },
};
const screens = createScreens(ui, api);
function redraw() { if (mode !== 'pause') return; if (!cam.free) view.camera.fov = settings.fov; view.camera.updateProjectionMatrix(); view.frame(0.0001, game, cam); }

/** Step up to a station, or open the whole list from a locker, by telephone, or just to look. */
function openShop(limb = null) { if (mode !== 'play' && mode !== 'pause') return; mode = 'shop'; input.live = false; input.auto = false; input.release(); hud.show(false); hud.hush('shop'); hud.speech([]); if (game.shopAt().d <= 0) game.seen.shop = 1; if (limb === 'golf' && game.stats.golf) game.seen.golf = 1; audio.ui('open'); counter.show(limb); shotOf = null; }
function closeShop() { counter.hide(); audio.ui('open'); api.play(); if (bought) { const n = byId.get(bought); hud.banner(n.name, n.joke, 5, 'new'); view.fx.confetti(game.player.x, game.player.z, 60); if (n.limb === 'mowing' && !n.silly) { tool = 1; game.player.snip = false; } else if (n.id === 'gilt') { tool = 1; game.player.snip = true; } else if (n.tool) tool = n.tool; else if (['dustpan', 'raker', 'blower', 'vac', 'jet'].includes(bought)) { tool = 2; if (bought === 'vac') game.player.leafMode = 1; } bought = null; } }
let shotOf = null; const shotAt = new THREE.Vector3(), shotTo = new THREE.Vector3();
/** While you are at the counter, the view draws back to show the station you are spending on. */
function atCounter(dt) {
  view.yard.shot(counter.view, shotAt, shotTo); cam.noHands = true;
  if (!shotOf) { const c = view.camera; cam.pos.copy(c.position); cam.look.set(0, 0, -5).applyQuaternion(c.quaternion).add(c.position); cam.free = true; if (cam.pos.distanceTo(shotAt) > 26) { cam.pos.copy(shotAt); cam.look.copy(shotTo); } }
  shotOf = counter.view; const k = settings.calm ? 1 : 1 - Math.exp(-4.5 * dt); cam.pos.lerp(shotAt, k); cam.look.lerp(shotTo, k);
}
function openBoard() { if (mode !== 'play' && mode !== 'shop') return; if (mode === 'shop') closeShop(); game.seen.board = 1; mode = 'pause'; input.live = false; input.auto = false; input.release(); hud.show(false); audio.ui('open'); screens.board(); }
function openAlbum(page) { if (mode !== 'play') return; mode = 'pause'; input.live = false; input.auto = false; input.release(); hud.show(false); audio.ui('open'); screens.album(page); }
function pause() { if (mode !== 'play') return; mode = 'pause'; input.live = false; input.auto = false; input.release(); hud.show(false); save(); screens.pause(); setTimeout(() => { if (mode === 'pause' && rate.heavy) { lighten(); redraw(); } }, 120); }
input.onUnlock = () => pause();
input.onKey = (e) => {
  if (e.code === 'F3') { fpsOn = !fpsOn; if (!fpsOn) hud.fps(''); return true; }
  // A held key must not flick screens open and shut or press what appears under it.
  if (e.repeat && ['Tab', 'Escape', 'Enter', 'Space', 'KeyP', 'KeyH', 'KeyM', 'KeyE', 'KeyB'].includes(e.code) && mode !== 'putt' && !(mode === 'play' && ['Space', 'KeyE'].includes(e.code))) return true;
  if (mode === 'shop') { if (e.code === 'Tab' || e.code === 'Escape' || e.code === 'KeyE') { closeShop(); return true; } return counter.key(e.key); }
  if (mode === 'play') { if (e.code === 'Tab') { openShop(); return true; } if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return true; } if (e.code === 'KeyG' && golfLine(game)) { openShop('golf'); return true; } if (e.code === 'KeyH' || e.code === 'KeyM') { pause(); screens.map(); return true; } if (e.code === 'KeyB') { openAlbum(); return true; } return false; }
  if (mode === 'putt') { if (e.code === 'Escape') { endPutt(true); return true; } return false; }
  if (mode === 'show') { if (['Escape', 'Space', 'Enter'].includes(e.code) && show.t > 3) { show.t = 99; return true; } return false; }
  if ((e.code === 'KeyM' || e.code === 'KeyH' || e.code === 'KeyB') && screens.open && mode === 'pause') { api.play(); return true; }
  if (e.code === 'Escape' && screens.open) return screens.back();
  return false;
};
addEventListener('visibilitychange', () => { if (document.hidden) { save(); pause(); audio.pause(true); } else audio.pause(false); });
addEventListener('pagehide', () => save()); addEventListener('resize', () => { view.resize(); redraw(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => view.load(game));

let cleanAt = /** @type {any} */ (null); const CLEAN = ['Clean cut', 'Lovely', 'Like butter', 'Textbook', 'Oh, nice'], TIMBER = ['Timber!', 'Timber! Sort of.', 'Mind your toes', 'It went that way'];
/** Comes in by itself all day. The running total says so; it only pops up when you are there to see it. */
const paid = /** @type {any[]} */ ([]); // Money changing hands, over whoever paid it
const STEADY = new Set(['fee', 'fare', 'loop']);
const LOUD = new Set(['pile', 'letter', 'job', 'hole', 'find', 'staff', 'skill', 'pipe', 'oddjob']);
/** Pass on what happened in the rules to eyes and ears. */
function drain() {
  const p = game.player;
  for (const e of game.events.splice(0)) {
    if (e.type === 'holedone' && mode === 'play' && !e.played && e.n !== game.course.lawn && Math.hypot(greenOf(game.holes[e.n - 1].def)[0] - p.x, greenOf(game.holes[e.n - 1].def)[1] - p.z) < 6) { opening = e; startPutt(); say('The first putt in forty years. No pressure.'); continue; }
    const far = e.x === undefined ? 0 : Math.hypot(e.x - p.x, e.z - p.z);
    try { audio.event(e, far); } catch (err) { console.error(err); } // A bad sound must not stop the mowing.
    view.react(e, game);
    if (e.clean && game.time - (cleanAt ?? -9) > 0.7) { cleanAt = game.time; hud.float(pick(CLEAN), 'clean'); }
    switch (e.type) {
      case 'pile': hud.float(`${e.n > 60 ? 'Mountain' : e.n > 30 ? 'Big heap' : 'Heap'} of ${e.n}, +${money(e.v)}`, 'heap'); break;
      case 'broke': if (e.what === 'sapling' && far < 6) hud.float(pick(TIMBER), 'neat'); break;
      case 'stripe': if (e.n > 1) hud.float(e.n > 5 ? 'Perfect stripes' : `Clean stripe x${e.n}`, 'neat'); break;
      case 'cash': if ((e.why === 'fee' || e.why === 'fare') && far < 45) paid.push({ x: e.x, z: e.z, text: `+${money(e.v)}`, t: 2.2 }); if (e.why === 'bag' || (STEADY.has(e.why) && far > 30)) break; if (!LOUD.has(e.why) || e.why === 'pipe') hud.cash(e.v); break;
      case 'empty': hud.pour(e.v, e.lucky, e.full ? 'Full load, 10% extra' : ''); if (game.stats.trumpet) audio.event({ type: 'trumpet' }); game.seen.empty = 1; hud.hush('bag'); break;
      case 'parade': if (game.stats.trumpet) audio.event({ type: 'trumpet' }); if (game.stats.trumpet || game.stats.ticker) hud.pour(e.v, false, 'Up the tube, lately', false); break;
      case 'combo': hud.banner(e.combo.name, `${e.combo.text}. ${e.combo.joke}`, 6, 'new'); view.fx.confetti(p.x, p.z, 50); break;
      case 'moan': hud.say(pick(SMALL_TALK.full), 2.6, 'bag'); break;
      case 'tough': hud.say(`${byHand(game) && game.stats.cutter < 4 ? 'Not with those.' : 'This grass is winning.'} It wants a ${MOWERS[e.need - 1].toLowerCase()} or better. Holes 1 and 2 are kinder.`, 3.4, 'tough'); break;
      case 'valet': if (!game.seen.valet) { game.seen.valet = 1; hud.say('The big ones wait outside. Hold the button to call it in.', 4.5, 'valet'); } break;
      case 'whistle': hud.say(pick(SMALL_TALK.gerald), 2.4, 'gerald'); break;
      case 'letter': hud.post(`<b>${game.course.words.from}</b>${e.text}<i>Enclosed: ${money(e.v)}</i>`, 'letter', 10); break;
      case 'find': hud.post(`${trinket(game.course.words.things[e.hole][e.i], 54)}<b>Lost thing found</b>${game.course.words.finds[e.hole][e.i]}`, 'find', 6.5); break;
      case 'stamp': { const s = STAMPS.find((q) => q.id === e.id); hud.post(`<span>${svg(s?.icon ?? 'ball', 34)}</span><b>${e.name}</b><i>${s?.how ?? 'A full set of lost things'}</i><em>New stamp: everything pays 2% more</em>`, 'stuck', 5.5); break; }
      case 'chapter': hud.post(`<b>${game.course.words.year}, part ${e.i + 1}</b>The lost things are starting to add up: "${game.course.words.chapters[e.i].title}". It is in the album.`, 'news', 6); break;
      case 'album': hud.post(`<b>The keeper has started an album</b>It already has ${e.n} stamp${e.n === 1 ? '' : 's'} in it, and each one makes everything pay 2% more. Press B to look.`, 'letter', 10); break;
      case 'news': hud.post(`<b>${e.title || 'News'}</b>${e.text}`, 'news', 5.5); break;
      case 'job': hud.post(`<b>${e.name}: done</b>${e.id === 'weeds' ? 'The last few tufts gave themselves up.' : 'Tick.'}`, 'news', 3.4); break;
      case 'enter': arrive(e.n); break;
      case 'holedone': hud.banner(e.n === game.course.lawn ? game.course.words.lawn : `${game.holes[e.n - 1].def.name}, restored`, `${money(e.bonus)} from the Committee. ${e.n === game.course.lawn ? '' : game.stats.golf ? `Open for play: about ${money(game.guests.rate(e.n))} a minute here, ${money(game.guests.rate())} from all ${e.done}.${STEPS.some((q) => q.at === e.done) ? ` ${STEPS.find((q) => q.at === e.done).name}: every hole pays more.` : ''}` : 'Open a pro shop at the clubhouse and people will pay to play it.'}`, 6.5, 'won'); hud.post(`<b>${game.course.words.from}</b>${game.course.words.finished[e.n]}`, 'letter', 10); view.shake = Math.max(view.shake, 0.3); save(); break;
      case 'legdone': { const s = game.stats.hire, all = game.paths === game.course.legs.length; hud.banner(e.loop ? 'A whole loop' : `Cart path, ${game.holes[e.n - 1].def.name.replace(/^Cart path, /, '')}: clear`, `${money(e.bonus)}. ${all ? 'Every path is open. It goes everywhere now.' : e.loop ? 'The hire carts can go all the way round, and pay extra for it.' : e.joined ? (s ? 'The hire carts are on their way.' : 'Reopen cart hire at the buggy stand to earn from it.') : 'The hire carts will use it once it joins up with the rest.'}`, 5.5, 'won'); hud.post(`<b>${game.course.words.from}</b>${game.course.words.legs[(e.leg - 1) % game.course.words.legs.length]}`, 'letter', 8); save(); break; }
      case 'scaffold': if (mode === 'play') hud.say('Hold <kbd>E</kbd> to hammer. It goes up by itself too, only slower.', 4.5, 'build'); save(); break;
      case 'built': hud.banner(e.job.did, e.job.id === 'proshop' ? `Golfers now pay about ${money(game.guests.rate())} a minute, wherever you are. More holes, more money.` : e.job.gives, e.job.id === 'proshop' ? 7 : 5, 'won'); hud.post(`<b>${REPAIRS[e.building].name}</b>${game.course.words.notes?.[e.job.id] ?? e.job.note}`, 'letter', 8); save(); break;
      case 'openshop': openShop(e.limb); break;
      case 'openboard': openBoard(); break;
      case 'opencounter': openShop('golf'); break;
      case 'oddgone': hud.post(`<b>Grubb</b>Never mind "${e.text.toLowerCase()}". Somebody got there first.`, 'news', 5); break;
      case 'oddjob': hud.banner('Odd job done', e.text, 3.2, 'won'); hud.pour(e.v, false, 'From Grubb, in a biscuit tin'); hud.post(`<b>Grubb</b>${pick(ODD_DONE)}`, 'news', 5); view.fx.confetti(p.x, p.z, 24); save(); break;
      case 'putt': startPutt(); break;
      case 'burst': if (e.you) { if (!settings.calm) hud.soak(); hud.say(pick(SOAKED), 2.6, 'soaked'); } break;
      case 'mended': if (e.by === 'mend' && MENDED[e.what]) hud.post(`<b>One ${e.what}, mended</b>${pick(MENDED[e.what])}`, 'news', 4); break;
      case 'bonked': hud.say('A golf ball has found you.', 2.5, 'bonked'); break;
    }
  }
}
/** The first time on a hole you get its name and its story; after that, just a nod on the card. */
function arrive(n) { const s = (game.seen.enter ??= {}), d = game.holes[n - 1].def; if (d.path) { if (!s.path) { s.path = 1; hud.say('An old cart path. Mow it clear, leg by leg from the buggy stand, and hire carts can use it.', 6, 'path'); } return; } if (s[n]) return; s[n] = 1; hud.banner(d.grounds ? d.name : `${n}. ${d.name}`, d.note, 5.5); }

// ---- Opening day: a flight over the whole course, and everybody on the lawn
function openingDay() {
  mode = 'show'; input.live = false; input.auto = false; input.release(); hud.show(false); game.ended = true; save();
  const pts = [new THREE.Vector3(2, 9, 22)]; for (const d of game.course.holes) { const m = d.spine[Math.floor(d.spine.length / 2)], g = d.spine[d.spine.length - 1]; for (const q of [m, g]) pts.push(new THREE.Vector3(q[0], game.world.y(q[0], q[1]) + 13, q[1])); } pts.push(new THREE.Vector3(-12, 13, 26), new THREE.Vector3(-3.4, 5.2, 7), new THREE.Vector3(-2.2, 3.5, 1));
  show = { t: 0, T: 70, path: new THREE.CatmullRomCurve3(pts, false, 'centripetal') }; view.cast.party(game); audio.event({ type: 'holedone' }, 0);
}
function runShow(dt) {
  const f = show; f.t += dt; const k = clamp(f.t / f.T, 0, 1), s = smooth(0, 1, k) * 0.35 + k * 0.65; cam.free = cam.noHands = true; f.path.getPointAt(s, cam.pos); const ahead = f.path.getPointAt(Math.min(1, s + 0.035)), end = smooth(0.9, 0.99, k); cam.look.set(lerp(ahead.x, 1.5, end), lerp(ahead.y - 6, 2.6, end), lerp(ahead.z, -17, end)); if (s > 0.97) cam.look.set(1.5, 2.6, -17);
  let near = null, bd = 34; for (const d of game.course.holes) { const m = d.spine[Math.floor(d.spine.length / 2)], q = Math.hypot(m[0] - cam.pos.x, m[1] - cam.pos.z); if (q < bd) { bd = q; near = d; } } const text = k > 0.93 ? game.course.words.open : near ? near.name : ''; if (text) cine.textContent = text; cine.classList.toggle('on', !!text);
  if (Math.random() < dt * 3 && k > 0.92) view.fx.confetti(1.5 + (Math.random() - 0.5) * 12, -8, 30, 5);
  if (f.t >= f.T + 5) { cine.classList.remove('on'); show = null; mode = 'result'; screens.end(); }
}

// ---- Putting out
/** A finished hole waits to be announced until its first putt is over. */
let opening = /** @type {any} */ (null);
const PUTT_LINES = ['', 'Hole in one putt. The Committee has checked the hole for magnets.', 'Two putts. Tidy.', 'Three putts. The gopher looked away, out of respect.', 'Four putts. It broke left, then right, then your heart.', 'Five putts. Gerald has started to graze.', 'Six putts. The Committee has called it "in".'];
function startPutt() { mode = 'putt'; hud.action(''); putt = createPutt(game.hole); const b = putt.ball, c = putt.cup; input.yaw = Math.atan2(-(c.x - b.x), -(c.z - b.z)); input.pitch = -0.3; input.live = true; input.clear(); input.capture(); putt.p = 0; putt.charge = false; putt.yaw = input.yaw; hud.show(false); view.ball.visible = true; cam.free = true; say(input.canLock ? 'Hold to swing back, let go to putt' : 'Aim with the arrow keys or a drag. Hold Space to swing back.'); }
function say(text) { cine.style.fontSize = '24px'; cine.style.bottom = text ? '17vh' : ''; cine.textContent = text; cine.classList.toggle('on', !!text); if (!text) cine.style.fontSize = ''; }
function runPutt(dt) {
  const q = putt, b = q.ball, h = game.hole, using = input.using;
  if (!q.moving && !q.holed) {
    if (using && !q.block) { q.charge = true; q.c = (q.c ?? 0) + dt * 0.75; q.p = 1 - Math.abs(1 - (q.c % 2)); }
    else if (q.charge) { audio.event({ type: 'stroke' }, 0); q.hit(input.yaw, q.p * q.p * 0.35 + q.p * 0.65); q.charge = false; q.c = 0; q.p = 0; say(''); }
    if (!using) q.block = false;
  } else if (using) q.block = true;
  const r = q.step(dt); if (r === 'lip') audio.event({ type: 'lip' }, 0);
  if (r === 'stopped') { const c = q.cup; input.yaw = Math.atan2(-(c.x - b.x), -(c.z - b.z)); say(Math.hypot(c.x - b.x, c.z - b.z) < 0.5 ? 'That one is a gimme anywhere else' : 'Again'); }
  if (r === 'holed') { audio.event({ type: 'cup' }, 0); view.react({ type: 'find', x: q.cup.x, z: q.cup.z }, game); q.wait = 2; say(PUTT_LINES[q.putts]); }
  audio.roll(q.moving ? Math.hypot(b.vx, b.vz) : 0);
  if (q.holed && (q.wait -= dt) <= 0) { endPutt(false); return; }
  q.yaw = lerp(q.yaw, input.yaw, q.moving ? 0.02 : 0.35); const y = h.y(b.x, b.z), dist = 1.9;
  cam.pos.set(b.x + Math.sin(q.yaw) * dist, y + 1.05, b.z + Math.cos(q.yaw) * dist); cam.look.set(b.x - Math.sin(q.yaw) * 2.2, y + 0.1, b.z - Math.cos(q.yaw) * 2.2);
  view.ball.position.set(b.x, y + (q.holed && q.putts < 6 ? -0.03 : 0.045), b.z); const roll = Math.hypot(b.vx, b.vz) * dt / 0.045; view.ball.rotation.x -= roll; view.aimLine.visible = !q.moving && !q.holed; view.aimLine.position.set(b.x, y + 0.05, b.z); view.aimLine.rotation.y = input.yaw; view.aimLine.scale.z = 0.7 + q.p * 3;
  power.hidden = q.moving || q.holed; power.firstChild.style.width = `${q.p * 100}%`;
}
/** The first round on a hole pays by how well it went; after that you are playing for pride. */
function endPutt(quit) {
  if (quit && putt.holed) return; // The ball is in. Let it be counted.
  const n = putt.holed ? putt.putts : 0, rec = game.rec, first = rec.putt === undefined; view.ball.visible = view.aimLine.visible = false; power.hidden = true; audio.roll(0); say(''); cine.style.bottom = ''; putt = null;
  if (n) { game.totals.putts += n; if (first) game.earnCash(90 * game.payOf(game.hole) * game.stats.income * puttBonus(n), 'putt', game.player.x, game.player.z); const best = first || n < rec.putt; rec.putt = Math.min(rec.putt ?? 9, n); hud.post(`<b>${n} putt${n > 1 ? 's' : ''}${best && !first ? ', a new best' : ''}</b>${PUTT_LINES[n]}`, 'news', 5); save(); }
  api.play(); if (opening) { game.events.push({ ...opening, played: true }); opening = null; drain(); }
}

// ---- Hints: a few lessons at the start, then one small suggestion you can ignore
let tip = /** @type {any} */ (null), tipT = 0;
function hints(dt, shop, ready) {
  const s = game.seen, p = game.player;
  if (!input.locked && input.canLock && !input.using && !input.x && !input.z) hud.say('Click to look around with the mouse', 0.4, 'lock');
  else { const q = lesson(game, { moved, ready, shop, canLock: input.canLock }); if (q) hud.say(q.html, 0.4, q.key); }
  if (input.auto) s.auto = 1; if (p.tool === 2 && game.totals.leaves > 3) s.rake = 1; if (p.tool === 3 && input.using) s.chop = 1; if (game.totals.time > 420) s.map = s.auto = 1;
  if ((tipT -= dt) < 0) { tipT = 0.4; tip = settings.hints && s.cut && s.empty && s.shop ? suggest(game, { ready, shop }) : null; }
}
const shopAtYard = () => !!game.shopAt().yard; let readyN = 0;
function prompts() {
  const a = game.action, p = game.player; if (!a || p.cart > 0.5) { hud.action(''); return; }
  const E = '<kbd>E</kbd> ', H = 'Hold <kbd>E</kbd> ';
  if (a.id === 'build') hud.action(`${H}to work<small>${a.job.name}</small>`, a.done);
  else if (a.id === 'repair') hud.action(a.locked ? `${a.job.name}: finish ${a.job.needs} hole${a.job.needs > 1 ? 's' : ''} first` : `${a.ok ? E : ''}${a.job.name}, <b class="${a.ok ? '' : 'short'}">${money(a.job.cost)}</b><small>${a.job.gives}</small>`);
  else if (a.id === 'bin') hud.action(game.bag.value >= 1 ? `${E}Empty the bag, ${money(game.bag.value)}` : ''); else if (a.id === 'shop') hud.action(a.limb ? `${E}${STALLS[a.limb].name}${offers[a.limb] ? `<small>${offers[a.limb]} you can afford</small>` : ''}` : shopAtYard() ? `${E}Upgrades${readyN ? `<small>${readyN} you can afford</small>` : ''}` : `${E}Open the locker`); else if (a.id === 'counter') hud.action(`${E}Pro shop<small>Today: ${game.day().name}</small>`); else if (a.id === 'board') hud.action(`${E}${game.board.now ? 'Look at the odd jobs' : 'See the odd jobs'}`); else if (a.id === 'putt') hud.action(`${E}${a.best === undefined ? 'Putt out for a bonus' : `Putt again. Your best is ${a.best}`}`); else if (a.id === 'planks') hud.action(`${E}Pick up the planks`); else if (a.id === 'turf') hud.action(`${H}and walk to roll out turf`, a.done);
  else if (a.id === 'mend') hud.action(a.need ? `This ${MENDS[a.what].name.slice(7)} needs planks<small>There is a stack nearby</small>` : a.what === 'cup' ? `${H}to cut the cup and plant the flag` : `${H}to mend the ${MENDS[a.what].name.slice(7)}`, a.need ? -1 : a.done);
  else if (a.id === 'pull') hud.action(`${H}to pull them out`, a.done); else hud.action('');
}
const v3 = new THREE.Vector3(), clampY = (a, b) => Math.min(b, a < 0 ? -0.04 : 0.34); // Below the scorecard on the left, below the money on the right
function toScreen(x, y, z) {
  v3.set(x, y, z).project(view.camera); const w = innerWidth, h = innerHeight; let a = v3.x, b = v3.y; const behind = v3.z > 1; if (behind) { a = -a; b = -1; }
  const off = behind || Math.abs(a) > 0.86 || Math.abs(b) > 0.8; if (off) { const m = Math.max(Math.abs(a) / 0.86, Math.abs(b) / 0.74, 1e-3); a /= m; b /= m; if (behind) { a = Math.sign(a || 1) * 0.86; b = -0.12; } else if (Math.abs(a) > 0.8) b = clampY(a, b); } return { x: (a + 1) / 2 * w, y: (1 - b) / 2 * h, off };
}
let wasWet = false, mendT = 0, toMend = /** @type {any} */ (null), messT = 0, mess = null, offers = {};
function markers(dt, shop, ready) {
  const B = game.bin, p = game.player, y = game.world.y, want = !game.stats.pipe && (game.bagWorth || game.bag.units > game.stats.bag * 0.82) && B.d > 3;
  hud.mark('bin', want ? toScreen(B.x, y(B.x, B.z) + 1.7, B.z) : null, `${B.goat ? 'Gerald, ' : ''}${Math.round(B.d)} m`);
  hud.mark('shop', !want && ready && shop.d > 6 && (shop.d < 60 || !game.seen.shop) ? toScreen(shop.x, y(shop.x, shop.z) + 2.6, shop.z) : null, `${shop.limb ? "Upgrades" : "Locker"}, ${Math.round(shop.d)} m`);
  if ((messT -= dt) < 0) {
    messT = 0.4; mess = null; const h = game.hole, id = Object.keys(h.jobs).find((k) => JOB_TOOL[k] === p.tool && !h.jobs[k].done && h.progress(k) > 0.7);
    if (id) {
      if (JOBS[id].kinds) { const b = h.nearestWork(JOBS[id].kinds, p.x, p.z); if (b) mess = Array.isArray(b) ? b : [b.x, b.z]; }
      else { let bd = 1e9; const see = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; mess = [x, z]; } }; if (id === 'leaves') { const L = h.leaves; for (let i = 0; i < L.n; i++) if (L.state[i] !== 2) see(L.x[i], L.z[i]); } else for (const o of h.objects) if (o.hp > 0 && JOBS[id].types.includes(o.type)) see(o.x, o.z); }
    }
  }
  hud.mark('mess', mess && !want && Math.hypot(mess[0] - p.x, mess[1] - p.z) > 2.2 ? toScreen(mess[0], Math.max(0, y(...mess)) + 0.35, mess[1]) : null);
  if ((mendT -= dt) < 0) { // Point at the next broken thing: the planks you are carrying have somewhere to be, and the cup is always worth finding
    mendT = 0.3; toMend = null; const h = game.hole, flag = readyForFlag(h) && !h.jobs.flag.done, open = !h.def.path && !h.def.grounds && !game.rec.finished; if (open) {
      const others = Object.keys(h.jobs).some((id) => JOB_TOOL[id] === p.tool && !h.jobs[id].done), all = undone(h).filter((o) => !game.arms || MENDS[o.type].wood).map((o) => { const f = MENDS[o.type].wood && !game.arms && !game.stats.belt && o.pile; return { x: f ? o.pile[0] : o.x, z: f ? o.pile[1] : o.z, text: f ? 'Planks' : { cup: 'Cut the cup', bridge: 'Bridge', fence: 'Fence', bench: 'Bench', sprinkler: 'Sprinkler' }[o.type] }; });
      if (h.jobs.turf && !h.jobs.turf.done) { const b = h.nearestWork([K.BARE], p.x, p.z); if (b) all.push({ x: b[0], z: b[1], text: 'Bare patch' }); }
      for (const q of all) q.d = Math.hypot(q.x - p.x, q.z - p.z); all.sort((a, b) => a.d - b.d); const q = all[0]; if (q && q.d > 2.4 && (flag || game.arms || !others || q.d < 14)) toMend = q;
    }
  }
  hud.mark('mend', toMend && !want ? toScreen(toMend.x, y(toMend.x, toMend.z) + 1.5, toMend.z) : null, toMend ? `${toMend.text}, ${Math.round(Math.hypot(toMend.x - p.x, toMend.z - p.z))} m` : '');
  // What people are saying
  const says = [], over = (o, h, text, cls, range) => { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d > range || says.length > 3) return; const s = toScreen(o.x, y(o.x, o.z) + h, o.z); if (!s.off) says.push({ ...s, text, cls }); };
  for (const g of game.guests.list) if (g.sayFor > 0 && g.say) over(g, g.flop > 0 ? 0.9 : 2.05, g.say, '', 26);
  for (const c of game.hire.list) if (c.sayFor > 0 && c.say) over(c, 2.2, c.say, '', 24);
  for (let i = paid.length - 1; i >= 0; i--) { const q = paid[i]; if ((q.t -= dt) <= 0 || paid.length > 6) { paid.splice(i, 1); continue; } over(q, 2.3 + (2.2 - q.t) * 0.5, q.text, 'pay', 45); }
  const room = game.room(); if (room) { // Somebody in here has something to say
    const c = game.course.buildings.club, n = Math.floor(game.time / 6), quiet = game.time % 6 > 4; if (!quiet && (room === 'shop' || room === 'lockers') && !game.built.door && n % 2) over({ x: c.x + 1.2, z: c.z + 1 }, 1.9, MINUTES[(n * 5 + 3) % MINUTES.length], 'wide', 9); else if (!quiet && room === 'shop') over({ x: c.x + 6.2, z: c.z + 0.95 }, 2.2, KEEPER[(n * 5 >> 1) % KEEPER.length], 'wide', 6);
  }
  const gag = game.gags.now; if (gag?.sayFor > 0) over({ x: gag.x, z: gag.z }, gag.size + gag.up, gag.say, gag.up ? 'wide' : '', 40);
  const gb = game.grubb; if (gb.sayFor > 0 && gb.say) over(gb, 2.15, gb.say, 'wide', 13);
  for (const n of game.helpers.menders) over(n, 2, 'Nigel', 'name', 7);
  game.helpers.kevins.forEach((k, i) => { if (!k.wild) over(k, k.big ? 3 : 0.9, KEVIN_NAMES[i % KEVIN_NAMES.length], 'name', k.big ? 9 : 3.2); }); hud.speech(says);
}

function setTool(n) { const own = toolsOwned(game); if (!own.includes(n)) return; if (n === 1 && tool === 1 && game.stats.gilt && game.stats.cutter >= ON_WHEELS) { game.player.snip = !game.player.snip; audio.ui('tap'); return; } if (n === tool && n === 2 && leafModes(game.stats).length > 1) game.player.leafMode = 1 - game.player.leafMode; if (n !== tool || n === 2) audio.ui('tap'); if (n === 1 && tool !== 1 && game.stats.engine) audio.start(game.stats.ride); tool = n; }
let right = 0, rightIn = 0, wasTool = 3, nowTool = 1, idleFor = 0; const using0 = () => input.using || input.auto;
function play(dt) {
  input.turnKeys(dt); const p = game.player, own = toolsOwned(game);
  for (let i = 1; i <= 8; i++) if (input.hit(`Digit${i}`) || input.hit(`Numpad${i}`)) setTool(i);
  if (Math.abs(input.wheel) > 60) { const i = own.indexOf(tool), d = Math.sign(input.wheel); input.wheel = 0; tool = own[(i + d + own.length) % own.length]; audio.ui('tap'); }
  const look = input.pitch < -0.12 ? (view.eyeH ?? 1.62) / Math.tan(-input.pitch) : 2; if ((rightIn -= dt) < 0) { rightIn = 0.15; right = p.cart > 0.5 || game.room() ? 0 : pickTool(game, look); }
  // Q takes the tool for what is in front of you, or failing that the one you had before.
  if (input.hit('KeyQ')) { const to = right && right !== tool ? right : own.includes(wasTool) && wasTool !== tool ? wasTool : own[(own.indexOf(tool) + 1) % own.length]; if (right) game.seen.pick = 1; setTool(to); }
  if (settings.swap && using0() && right && right !== tool && tool !== 8) { if ((idleFor += dt) > 0.35) { idleFor = 0; const to = pickTool(game, look, tool); if (to && to !== tool) setTool(to); } } else idleFor = 0; if (tool !== nowTool) { wasTool = nowTool; nowTool = tool; }
  if (input.hit('KeyF') || input.hit('Right')) { input.auto = !input.auto; audio.ui('tap'); }
  const using = input.using || (input.auto && tool !== 8), eye = view.eyeH ?? 1.62, aim = input.pitch < -0.12 ? eye / Math.tan(-input.pitch) : 12;
  const before = [p.x, p.z]; game.step(dt, { x: input.x, z: input.z, yaw: input.yaw, using, tool, sprint: input.down('ShiftLeft') || input.down('ShiftRight'), interact: input.hit('KeyE'), holding: input.down('KeyE'), whistle: input.hit('KeyT'), aim });
  moved += Math.hypot(p.x - before[0], p.z - before[1]); if (game.totals.cells > 25) game.seen.cut = 1;
  cam.using = using && p.cart < 0.5; cam.pitch = input.pitch; cam.lean = lerp(cam.lean, input.x, 1 - Math.exp(-6 * dt)); cam.free = false; cam.noHands = !!game.room() && !input.using;
  if ((bleatIn -= dt) < 0) { bleatIn = 25 + Math.random() * 45; const T = game.trailer; if (Math.hypot(T.x - p.x, T.z - p.z) < 14 || game.helpers.goats.length) audio.event({ type: 'goat' }, 0); }
  drain(); if ((saveIn -= dt) < 0) save(); if (mode !== 'play') return;
  if (game.ready() && !game.ended && Math.hypot(p.x - 1.5, p.z + 14) < 16) { openingDay(); return; }
  offers = wants(game); const best = Object.keys(offers).filter((l) => game.course.stations[l]).sort((a, b) => game.shopAt(a).d - game.shopAt(b).d)[0], shop = game.shopAt(best ?? null), ready = readyN = counter.affordable(); hints(dt, shop, ready); prompts(); markers(dt, shop, ready); hud.update(dt, game, { right, affordable: ready, auto: input.auto, shop, tip });
}
/** The album's photographs. Each hole is taken once before anybody touches it, a few seconds apart, and again when it is done and has had time to bloom. */
let snapIn = 3;
function snaps(dt) {
  if ((snapIn -= dt) > 0) return; snapIn = 1.2; const n = game.courses, mine = game.holes.filter((h) => !h.def.path), won = (h) => game.logOf(h.def.id).finished;
  const done = mine.find((h) => won(h) && !photos.has(n, h.def.id, 'after') && view.areas[h.def.id - 1].k > 0.97), h = done ?? mine.find((q) => !won(q) && !photos.has(n, q.def.id, 'before') && q.share() < 0.12); if (!h || (view.weather.rain > 0.1 && done)) return;
  photos.put(n, h.def.id, done ? 'after' : 'before', takePhoto(view, game, h.def)); if (done && photos.has(n, h.def.id, 'before')) { game.album.fresh.photos++; if (mode === 'play') { audio.event({ type: 'shutter' }, 0); hud.post(`<b>One for the album</b>${h.def.name}, before and after.`, 'news', 4); } }
}
function idle() { // Title: a slow turn above the lawn, with the clubhouse in it
  const a = -0.5 + Math.sin(t * 0.05) * 0.5, y = game.world.y; cam.free = true; cam.noHands = true; cam.pos.set(6 + Math.sin(a) * 19, y(6, 14) + 4.4 + Math.sin(t * 0.07) * 0.7, Math.cos(a) * 22); cam.look.set(-6, 3.4, -13);
}

// ---- Keep it smooth on small laptops: draw a little less, long before it would show
const first = guess(view.gpu), knew = settings.pace?.gpu === view.gpu ? settings.pace : null, rate = createPace({ at: knew ? knew.at : first.at }); let told = 0;
function autoStart() { rate.reset(knew ? knew.at : first.at); view.setStep(rate.at); }
function pace(dt) {
  if (document.hidden || mode === 'pause') return; const auto = settings.quality === 'auto', turned = rate.frame(dt); if (auto && turned) { view.setStep(rate.at); remember(); }
  if ((told -= dt) < 0) { told = 1; if (fpsOn) hud.fps(`${Math.round(rate.fps)} fps, ${view.renderer.info.render.calls} calls, ${(view.renderer.info.render.triangles / 1000).toFixed(0)}k tris, ${view.quality} step ${auto ? rate.at : 0}, ${view.renderer.domElement.width}x${view.renderer.domElement.height}`); }
}
function remember() { settings.pace = { gpu: view.gpu, tier: view.quality, at: rate.at }; try { store.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* it will find its feet again next time */ } }
/** Changing to the lighter course takes a second, so it waits for a moment when nobody is mowing. */
function lighten() { if (settings.quality !== 'auto' || !rate.heavy || view.quality === 'low') return; view.setQuality('low', game, true); rate.reset(3); view.setStep(3); remember(); }
let manual = false, draw = true; // For the browser checks
function frame(now) {
  requestAnimationFrame(frame); if (manual) return; const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now; const dt = Math.min(raw, 0.1); t += dt; pace(raw); tick(dt);
}
function tick(dt) {
  if (mode === 'shop') { game.grubb.step(dt); atCounter(dt); counter.live(); if (draw) view.frame(dt, game, cam); audio.update(dt, { player: game.player, using: false, stats: game.stats, tool, progress: 0, live: false }); return; }
  cam.dry = mode === 'title' || mode === 'show'; const falling = view.weather.rain; audio.rain(mode === 'play' || mode === 'putt' ? falling : 0);
  if (falling > 0.5 && !wasWet) { wasWet = true; if (mode === 'play') hud.post(`<b>A shower</b>${pick(SHOWER_SAYS)}`, 'news', 5); } else if (falling < 0.02 && wasWet) { wasWet = false; if (mode === 'play') hud.post(`<b>That was nice</b>${pick(DRY_SAYS)}`, 'news', 5); }
  if (mode === 'play') play(dt); else if (mode === 'title') idle(); else if (mode === 'show') runShow(dt); else if (mode === 'putt') { input.turnKeys(dt); runPutt(dt); }
  if (mode !== 'play') cam.using = false;
  if (mode === 'pause') return; cam.dx = input.dx; cam.dy = input.dy; input.dx = input.dy = 0; if (draw) { if (mode === 'play' || mode === 'title') snaps(dt); view.frame(dt, game, cam); }
  audio.update(dt, { player: game.player, using: cam.using, stats: game.stats, tool, mode: look(game, 2).key, hand: byHand(game) || game.player.off, surface: game.surfaceAt(game.player.x, game.player.z), shore: game.course.shore ? Math.min(1, Math.max(0, (6 - game.world.edge(game.player.x, game.player.z)) / 20)) : null, progress: game.hole.overall(), live: ['play', 'show', 'putt', 'result'].includes(mode), combo: game.combo.level, game });
}
if (settings.quality === 'auto') { if (knew && knew.tier !== view.quality) view.setQuality(knew.tier, game, true); autoStart(); }
idle(); document.getElementById('loading')?.remove(); screens.title({ saved, notice }); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.lost = { dayAt, HELD, people, get game() { return game; }, view, input, cam, tick, api, K, counter, /** everything there is, for the browser checks */ buyAll() { for (let k = 0; k < 40; k++) for (const n of NODES) buy(game, n.id); },  openShop, closeShop, hud, screens, drain, snap() { snapIn = 0; snaps(0.01); }, openingDay, get mode() { return mode; }, get show() { return show; }, run(n, d = 0.05) { manual = true; draw = false; for (let i = 0; i < n; i++) tick(d); draw = true; view.draw = 1; tick(0.016); }, set tool(n) { tool = n; } };
