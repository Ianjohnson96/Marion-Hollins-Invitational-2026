import { HOLES } from '../data/holes.js';
import { FINDS, FINISHED } from '../data/letters.js';
import { money, time } from './format.js';

const KEYS = [['W A S D', 'walk'], ['Mouse or arrows', 'look'], ['Left button or Space', 'work'], ['F or right button', 'keep the tool on'], ['1 to 8, or scroll', 'change tool'], ['Tab', 'upgrade tree'], ['E', 'empty the bag'], ['T', 'whistle for Gerald'], ['Shift', 'hurry'], ['H', 'hole list'], ['Esc', 'pause']];
/** Title, pause, settings, hole list, results and the end. One at a time. */
export function createScreens(root, api) {
  let el = null, back = null;
  function open(cls, html, wire = {}, onBack = null) {
    close(); el = document.createElement('section'); el.className = `screen ${cls}`; el.setAttribute('role', 'dialog'); el.innerHTML = html; root.append(el); back = onBack;
    for (const k in wire) el.querySelectorAll(`[data-do="${k}"]`).forEach((b) => b.addEventListener('click', () => { api.sound('tap'); wire[k](b); }));
    el.querySelector('.go, button')?.focus({ preventScroll: true });
  }
  function close() { el?.remove(); el = null; back = null; }
  const S = {
    get open() { return !!el; }, close, back() { if (back) { back(); return true; } return false; },
    title({ saved, notice }) {
      open('title', `<div><h1>The<br>Lost Nine</h1><p>Fernhollow Golf Club closed for a fortnight in 1987. You have a rusty mower, nine holes and nobody stopping you.</p>
        <div class="row"><button class="go" data-do="play">${saved ? 'Carry on mowing' : 'Start mowing'}</button>${saved ? '<button class="plain" data-do="fresh">New game</button>' : ''}<button class="plain" data-do="settings">Settings</button></div>
        <p class="note">${notice ?? (saved ? `Hole ${api.game().at}, ${HOLES[api.game().at - 1].name}. ${money(api.game().cash)} in the tin.` : 'Best with sound on. Saves by itself.')}</p></div>`,
      { play: () => api.play(), fresh: () => S.confirmNew(() => S.title({ saved, notice })), settings: () => S.settings(() => S.title({ saved, notice })) });
    },
    confirmNew(cancel) { open('sheet', `<div><h2>Start again?</h2><p>This lets all nine holes grow back and hands the upgrades to Gerald. It cannot be undone.</p><div class="row"><button class="plain" data-do="no">Keep my game</button><button class="go" data-do="yes">Start a new game</button></div></div>`, { no: cancel, yes: () => api.newGame() }, cancel); el.querySelector('.plain').focus(); },
    pause() {
      open('sheet', `<div><h2>Tea break</h2><div class="row"><button class="go" data-do="play">Back to work</button><button class="plain" data-do="holes">Holes</button><button class="plain" data-do="tree">Upgrade tree</button><button class="plain" data-do="settings">Settings</button><button class="plain" data-do="title">Title screen</button></div><ul class="keys">${KEYS.map(([k, v]) => `<li><kbd>${k}</kbd> ${v}</li>`).join('')}</ul></div>`,
        { play: () => api.play(), holes: () => S.holes(), tree: () => api.tree(), settings: () => S.settings(() => S.pause()), title: () => api.toTitle() }, () => api.play());
    },
    settings(done) {
      const s = api.settings, range = (k, label, a, b, st) => `<label>${label}<input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`, tick = (k, label) => `<label>${label}<input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
      open('sheet', `<div><h2>Settings</h2><div class="set">${range('fx', 'Sound effects', 0, 1, 0.05)}${range('music', 'Music', 0, 1, 0.05)}${range('sensitivity', 'Look speed', 0.3, 3, 0.1)}${range('fov', 'Field of view', 60, 95, 1)}<label>Graphics<select data-k="quality">${[['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(([v, t]) => `<option value="${v}" ${s.quality === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${tick('calm', 'Less camera movement')}${tick('invert', 'Flip up and down')}</div><div class="row"><button class="go" data-do="done">Done</button></div></div>`, { done }, done);
      el.querySelectorAll('[data-k]').forEach((i) => i.addEventListener(i.type === 'range' ? 'input' : 'change', () => api.setting(i.dataset.k, i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value)));
    },
    holes() {
      const g = api.game(); g.stash();
      const rows = HOLES.map((h) => {
        const r = g.log[h.id], shut = h.id > g.open, here = h.id === g.at, n = r?.finds?.length ?? 0;
        const state = shut ? `Finish hole ${h.id - 1} first` : r?.finished ? 'Restored' : here ? `${Math.floor(g.overall() * 100)}% clear` : r?.done ? 'Grown back' : r ? 'Started' : 'Untouched';
        const act = shut ? '' : here ? (r?.finished ? '<button class="plain" data-do="again">Let it grow back</button>' : 'You are here') : `<button class="plain" data-do="go" data-n="${h.id}">Walk there</button>`;
        return `<tr class="${here ? 'here' : ''} ${shut ? 'shut' : ''}"><td>${h.id}</td><td>${h.name}</td><td>Par ${h.par}</td><td>${state}</td><td>${shut ? '' : `${n} of 5 found`}</td><td>${act}</td></tr>`;
      }).join('');
      open('sheet', `<div><h2>The nine</h2><table><thead><tr><th>Hole</th><th>Name</th><th>Par</th><th>State</th><th>Lost things</th><th></th></tr></thead><tbody>${rows}</tbody></table><div class="row"><button class="go" data-do="play">Back to work</button>${Object.values(g.log).some((r) => r.finds?.length) ? '<button class="plain" data-do="shelf">Lost things</button>' : ''}</div></div>`,
        { play: () => api.play(), go: (b) => api.travel(+b.dataset.n), again: () => S.confirmGrow(), shelf: () => S.shelf() }, () => api.play());
    },
    confirmGrow() { open('sheet', '<div><h2>Let it grow back?</h2><p>The weeds return overnight and you can clear the hole again with everything you own. You keep your cash and upgrades, and finishing it again pays a smaller bonus.</p><div class="row"><button class="go" data-do="yes">Let it grow</button><button class="plain" data-do="no">Leave it tidy</button></div></div>', { yes: () => api.growBack(), no: () => S.holes() }, () => S.holes()); },
    shelf() { const g = api.game(); open('sheet', `<div><h2>Lost things</h2><table><tbody>${HOLES.flatMap((h) => (g.log[h.id]?.finds ?? []).slice().sort().map((i) => `<tr><td>${h.id}</td><td>${FINDS[h.id][i]}</td></tr>`)).join('')}</tbody></table><div class="row"><button class="go" data-do="ok">Back</button></div></div>`, { ok: () => S.holes() }, () => S.holes()); },
    result({ n, bonus, last, putted, putt }) {
      const g = api.game(), rec = g.log[n];
      open('sheet result', `<div><h2>Hole ${n} is open</h2><div class="big"><div><b>${money(bonus)}</b><span>for the hole</span></div><div><b>${time(rec.spent ?? 0)}</b><span>on your feet</span></div><div><b>${rec.finds.length} of 5</b><span>lost things</span></div><div><b>${putt ? putt.putts : rec.best ?? 'None yet'}</b><span>${putt ? (putt.putts === 1 ? 'putt' : 'putts') : 'best putting'}</span></div></div>
        <blockquote>${putt ? `${putt.line} The Treasurer adds ${money(putt.pay)}.` : FINISHED[n]}</blockquote>
        <div class="row">${putt || putted ? '' : '<button class="go" data-do="putt">Putt for a bonus</button>'}${last && !g.ended ? `<button class="${putt || putted ? 'go' : 'plain'}" data-do="end">Knock on the clubhouse door</button>` : n < HOLES.length ? `<button class="${putt || putted ? 'go' : 'plain'}" data-do="next">Walk to hole ${n + 1}</button>` : ''}<button class="plain" data-do="stay">Stay and admire it</button></div></div>`,
      { putt: () => api.putt(), next: () => api.travel(n + 1), stay: () => api.seen(), end: () => S.end() }, () => api.seen());
    },
    end() {
      api.ending(); const g = api.game(), T = g.totals, found = Object.values(g.log).reduce((a, r) => a + (r.finds?.length ?? 0), 0);
      open('sheet result', `<div><h2>Fernhollow is open</h2><p>The door gives on the third pull. Eleven people, one biscuit and thirty-nine years of minutes. The Captain shakes your hand, then Gerald's hoof, then the mower's handle.</p><div class="big"><div><b>${time(T.time)}</b><span>start to finish</span></div><div><b>${money(T.earned)}</b><span>earned</span></div><div><b>${Math.round(T.leaves).toLocaleString('en-US')}</b><span>leaves noticed</span></div><div><b>${found} of ${HOLES.length * 5}</b><span>lost things</span></div></div>
        <blockquote>The Committee has voted, unanimously and for the first time, to say thank you. It then voted on the weather. We have a rusty sign for a tenth hole somewhere. Do not look for it yet.</blockquote><div class="row"><button class="go" data-do="play">Keep mowing</button><button class="plain" data-do="holes">See all nine</button></div></div>`, { play: () => api.play(), holes: () => S.holes() }, () => api.play());
    },
  };
  return S;
}
