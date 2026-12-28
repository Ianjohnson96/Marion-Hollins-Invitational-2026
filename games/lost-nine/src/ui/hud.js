import { JOBS, doneAt } from '../sim/hole.js';
import { toolsOwned, leafModes } from '../sim/game.js';
import { svg } from './icons.js';
import { money } from './format.js';

const TOOL = { 1: ['mower', 'Mower'], 2: ['rake', 'Rake'], 3: ['loppers', 'Loppers'], 4: ['sandrake', 'Sand rake'], 5: ['net', 'Net'], 6: ['spray', 'Washer'], 7: ['hammer', 'Hammer'], 8: ['dynamite', 'Dynamite'] };
/** Which tool each job wants. */
export const JOB_TOOL = { weeds: 1, snow: 1, leaves: 2, brambles: 3, logs: 3, sand: 4, pond: 5, paths: 6, junk: 7, moles: 7 };

export function createHud(root) {
  const el = document.createElement('div'); el.className = 'hud';
  el.innerHTML = `<div class="card"><h2></h2><ul></ul></div>
    <div class="money"><strong></strong><span class="streak"><i></i><b></b></span><button type="button" class="treebtn" tabindex="-1">Upgrade tree <kbd>Tab</kbd><em hidden></em></button></div>
    <div class="dot"></div><div class="floats"></div><div class="prompt" role="status"></div><ol class="belt"></ol>
    <div class="bag"><svg viewBox="0 0 80 92" width="80" height="92"><defs><clipPath id="sack"><path d="M27 20C6 38 2 88 40 88S74 38 53 20z"/></clipPath></defs><path class="sackback" d="M27 20C6 38 2 88 40 88S74 38 53 20z"/><g clip-path="url(#sack)"><path class="fill" d="M-10 0q12.500-6 25 0t25 0t25 0t25 0v100h-100z"/></g><path class="line" d="M27 20C6 38 2 88 40 88S74 38 53 20zM27 20l-6-12q19 7 38 0l-6 12z"/></svg><p></p></div>
    <div class="mark trailer" hidden><span></span></div><div class="mark mess" hidden></div><aside class="letters"></aside><p class="fps" hidden></p>`;
  root.append(el);
  const $ = (s) => el.querySelector(s), jobs = $('.card ul'), belt = $('.belt'), floats = $('.floats'), prompt = $('.prompt'), letters = $('.letters');
  let key = '', shownCash = 0, promptKey = '', promptT = 0, pending = 0, pendT = 0, beltKey = '', flash = {};
  const queue = []; let letterOn = 0;

  return {
    el, onTree(f) { $('.treebtn').addEventListener('click', f); },
    reset() { key = ''; beltKey = ''; },
    update(dt, game, { affordable, auto }) {
      const h = game.hole, s = game.stats, ids = Object.keys(h.jobs), k = game.at + ids.join() + game.rec.done;
      if (k !== key) { key = k; $('.card h2').textContent = `${game.at}. ${h.def.name}`; jobs.innerHTML = ids.map((id) => `<li data-id="${id}"><span>${JOBS[id].name} <kbd>${JOB_TOOL[id]}</kbd></span><i><b></b></i><em></em></li>`).join(''); }
      for (const li of jobs.children) { const id = li.dataset.id, p = h.jobs[id].done ? 1 : Math.min(1, h.progress(id) / doneAt(id)); li.querySelector('b').style.width = `${p * 100}%`; const t = h.jobs[id].done ? 'Done' : `${Math.floor(p * 100)}%`, em = li.querySelector('em'); if (em.textContent !== t) em.textContent = t; li.classList.toggle('done', h.jobs[id].done); }
      shownCash += (game.cash - shownCash) * Math.min(1, dt * 9); if (Math.abs(game.cash - shownCash) < 0.05) shownCash = game.cash; $('.money strong').textContent = money(shownCash);
      const c = game.comboNow(); $('.streak').style.visibility = c > 1.04 ? '' : 'hidden'; $('.streak b').textContent = `x${c.toFixed(1)} streak`; $('.streak i').style.width = `${game.combo.level * 100}%`;
      const em = $('.treebtn em'); em.hidden = !affordable; em.textContent = String(affordable); $('.treebtn').classList.toggle('on', affordable > 0);
      const f = game.bag.units / s.bag; $('.bag .fill').style.transform = `translateY(${89 - f * 64}px)`; $('.bag').classList.toggle('full', f >= 1); $('.bag p').textContent = `${f >= 1 ? 'Full' : `${Math.floor(game.bag.units)} / ${Math.round(s.bag)}`}${game.bag.value >= 1 ? `, ${money(game.bag.value)}` : ''}`;
      const own = toolsOwned(game), p = game.player, mode = leafModes(s)[p.leafMode] ?? 'rake', bk = own.join() + p.tool + mode + s.chainsaw + s.jet + s.ride + auto;
      if (bk !== beltKey) { beltKey = bk; belt.innerHTML = own.map((n) => { let [i, t] = TOOL[n]; if (n === 2) { if (mode === 'vac') [i, t] = ['vacuum', 'Vacuum']; else if (s.jet) [i, t] = ['jet', 'Jet engine']; else if (s.blower) [i, t] = ['blower', 'Blower']; } if (n === 3 && s.chainsaw) [i, t] = ['chainsaw', 'Chainsaw']; if (n === 1 && s.ride) i = s.ride === 2 ? 'combine' : 'tractor'; return `<li class="${n === p.tool ? 'on' : ''}"><kbd>${n}</kbd>${svg(i, 26)}<span>${n === p.tool && auto ? `${t}, kept on` : t}</span></li>`; }).join(''); }
      if (own.includes(8)) belt.lastElementChild?.style.setProperty('--wait', String(Math.max(0, game.cool) / s.fuse));
      pendT -= dt; if (pending > 0 && pendT <= 0) { this.float(`+${money(pending)}`); pending = 0; pendT = 0.45; }
      promptT -= dt; if (promptT <= 0 && promptKey) { prompt.classList.remove('on'); promptKey = ''; }
      letterOn -= dt; if (queue.length && letterOn <= 0) { const q = queue.shift(); letterOn = q.secs; const d = document.createElement('article'); d.className = q.cls; d.innerHTML = q.html; letters.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('in'))); setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 500); }, q.secs * 1000 - 300); }
    },
    cash(v) { pending += v; },
    float(text, cls = '') { const d = document.createElement('span'); d.textContent = text; d.className = cls; d.style.left = `${(Math.random() - 0.5) * 70}px`; floats.append(d); setTimeout(() => d.remove(), 1100); if (floats.children.length > 7) floats.firstChild.remove(); },
    say(text, secs = 3, k = text) { if (promptKey === k) { promptT = Math.max(promptT, secs); return; } prompt.innerHTML = text; prompt.classList.add('on'); promptKey = k; promptT = secs; },
    hush(k) { if (promptKey === k) promptT = 0; },
    post(html, cls = 'letter', secs = 9) { queue.push({ html, cls, secs }); },
    mark(which, scr, text) { const m = $(`.mark.${which}`); if (!scr) { m.hidden = true; return; } m.hidden = false; m.style.transform = `translate(${scr.x}px, ${scr.y}px)`; m.classList.toggle('off', scr.off); if (text !== undefined) { const t = m.querySelector('span'); if (t && t.textContent !== text) t.textContent = text; } },
    fps(t) { const f = $('.fps'); f.hidden = !t; f.textContent = t || ''; },
    show(on) { el.classList.toggle('away', !on); },
  };
}
