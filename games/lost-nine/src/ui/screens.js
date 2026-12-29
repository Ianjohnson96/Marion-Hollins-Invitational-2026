import { svg } from './icons.js';
import { ODD } from '../data/oddjobs.js';
import { FINDS } from '../data/letters.js';
import { REPAIRS } from '../data/club.js';
import { STALLS } from '../data/upgrades.js';
import { DAYS, STEPS } from '../data/golf.js';
import { golfOffers, nextStep } from '../sim/golf.js';
import { drawMap } from './map.js';
import { money, time } from './format.js';

const KEYS = [['W A S D', 'walk'], ['Mouse or arrows', 'look'], ['Left button or Space', 'work'], ['E', 'use what is in front of you'], ['F or right button', 'keep the tool on'], ['1 to 8, or scroll', 'change tool'], ['Tab', 'upgrades'], ['M', 'map'], ['Shift', 'hurry, or drive the cart'], ['T', 'whistle for Gerald'], ['Esc', 'pause']];
/** Title, pause, settings, map, club and the end. One at a time. */
export function createScreens(root, api) {
  let el = null, back = null;
  function open(cls, html, wire = {}, onBack = null) {
    close(); el = document.createElement('section'); el.className = `screen ${cls}`; el.setAttribute('role', 'dialog'); el.innerHTML = html; root.append(el); back = onBack;
    for (const k in wire) el.querySelectorAll(`[data-do="${k}"]`).forEach((b) => b.addEventListener('click', () => { api.sound('tap'); wire[k](b); }));
    el.querySelector('.go, button:not([data-quiet])')?.focus({ preventScroll: true });
  }
  function close() { el?.remove(); el = null; back = null; }
  const S = {
    get open() { return !!el; }, close, back() { if (back) { back(); return true; } return false; },
    title({ saved, notice }) {
      const g = api.game();
      open('title', `<div><h1>The<br>Lost Nine</h1><p>Fernhollow Golf Club closed for a fortnight in 1987. You have some kitchen scissors, eighteen holes, a clubhouse full of committee and nobody stopping you.</p>
        <div class="row"><button class="go" data-do="play">${saved ? 'Carry on mowing' : 'Start snipping'}</button>${saved ? '<button class="plain" data-do="fresh">New game</button>' : ''}<button class="plain" data-do="settings">Settings</button></div>
        <p class="note">${notice ?? (saved ? `${g.done} of ${g.course.holes.length} holes restored, ${g.total()}% of the course. ${money(g.cash)} in the tin.` : 'Best with sound on. Saves by itself.')}</p></div>`,
      { play: () => api.play(), fresh: () => S.confirmNew(() => S.title({ saved, notice })), settings: () => S.settings(() => S.title({ saved, notice })) });
    },
    confirmNew(cancel) { open('sheet', `<div><h2>Start again?</h2><p>This lets the whole course grow back and hands the upgrades to Gerald. It cannot be undone.</p><div class="row"><button class="plain" data-do="no">Keep my game</button><button class="go" data-do="yes">Start a new game</button></div></div>`, { no: cancel, yes: () => api.newGame() }, cancel); el.querySelector('.plain').focus(); },
    pause() {
      const g = api.game();
      open('sheet', `<div><h2>Tea break</h2><div class="row"><button class="go" data-do="play">Back to work</button><button class="plain" data-do="map">Map</button><button class="plain" data-do="club">The club</button><button class="plain" data-do="shop">Upgrades</button><button class="plain" data-do="settings">Settings</button><button class="plain" data-do="title">Title screen</button>${g.ended ? '<button class="plain" data-do="next">Start the next course</button>' : ''}</div><ul class="keys">${KEYS.map(([k, v]) => `<li><kbd>${k}</kbd> ${v}</li>`).join('')}</ul></div>`,
        { play: () => api.play(), map: () => S.map(), club: () => S.club(), shop: () => api.shop(), settings: () => S.settings(() => S.pause()), title: () => api.toTitle(), next: () => S.next(() => S.pause()) }, () => api.play());
    },
    settings(done) {
      const s = api.settings, range = (k, label, a, b, st) => `<label>${label}<input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`, tick = (k, label) => `<label>${label}<input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
      open('sheet', `<div><h2>Settings</h2><div class="set">${range('fx', 'Sound effects', 0, 1, 0.05)}${range('music', 'Music', 0, 1, 0.05)}${range('sensitivity', 'Look speed', 0.3, 3, 0.1)}${range('fov', 'Field of view', 60, 95, 1)}<label>Graphics<select data-k="quality">${[['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(([v, t]) => `<option value="${v}" ${s.quality === v ? 'selected' : ''}>${t}</option>`).join('')}</select><small data-looks>${api.looks()}</small></label>${tick('hints', 'Suggestions')}${tick('calm', 'Less camera movement')}${tick('invert', 'Flip up and down')}</div><div class="row"><button class="go" data-do="done">Done</button></div></div>`, { done }, done);
      el.querySelectorAll('[data-k]').forEach((i) => i.addEventListener(i.type === 'range' ? 'input' : 'change', () => { api.setting(i.dataset.k, i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value); el.querySelector('[data-looks]').textContent = api.looks(); }));
    },
    /** Three notes on a board. Take one, or put the one in your pocket back. */
    board() {
      const B = api.game().board, note = (n, i) => `<li style="--tilt:${[-1.6, 1.1, -0.5][i % 3]}deg"><button type="button" data-do="take" data-n="${i}">${svg(ODD[n.id].icon, 30)}<h3>${n.text}</h3><p>${n.says}</p><b>${money(n.pay)}</b></button></li>`, J = B.now;
      open('sheet odd', `<div><h2>Odd jobs</h2><p>${J ? 'You have one on the go. Swap it for another whenever you like, it costs nothing.' : 'Take a note. There is no hurry, and Grubb pays cash.'}</p>${J ? `<div class="mine">${svg(ODD[J.id].icon, 26)}<div><h3>${J.text}</h3><i><b style="width:${B.progress() * 100}%"></b></i></div><b>${money(J.pay)}</b><button class="plain" data-do="drop" data-quiet>Put it back</button></div>` : ''}<ul>${B.notes.map(note).join('')}</ul><div class="row"><button class="go" data-do="ok">${J ? 'Back to it' : 'Not now'}</button></div></div>`,
        { ok: () => api.play(), take: (b) => { api.takeJob(+b.dataset.n); }, drop: () => { B.drop(); S.board(); } }, () => api.play());
    },
    /** The pro shop counter: what golf brings in, who plays today, and what would bring in more. */
    golf(done = () => api.play()) {
      const g = api.game(), now = g.day(), st = nextStep(g.done), all = g.course.holes.length, more = golfOffers(g).slice(0, 4), left = st ? st.at - g.done : 0;
      const day = (d) => { const on = d === now, shut = d.needs > g.done; return `<li><button type="button" data-do="day" data-id="${d.id}" class="${on ? 'on' : ''}" ${shut ? 'disabled' : ''} aria-pressed="${on}">${svg(d.icon, 28)}<span><b>${d.name}</b>${shut ? `When ${d.needs} holes are restored` : `${d.text}<q>${d.joke}</q>`}</span>${on ? '<em>Today</em>' : ''}</button></li>`; };
      open('sheet wide golf', `<div><h2>Pro shop</h2><p class="till"><b>${money(g.guests.rate())}</b> a minute from ${g.done} open hole${g.done > 1 ? 's' : ''}</p>
        <div class="step"><span>${st ? `<b>${st.name}</b> Open ${left} more hole${left > 1 ? 's' : ''} and every hole pays ${Math.round(st.by * 100 - 100)}% more` : '<b>All eighteen</b> There is nothing left to open'}</span><i>${STEPS.map((q) => `<u style="left:${q.at / all * 100}%" class="${g.done >= q.at ? 'on' : ''}">${q.at}</u>`).join('')}<b style="width:${g.done / all * 100}%"></b></i></div>
        <div class="two"><section><h3>Who plays today</h3><ul>${DAYS.map(day).join('')}</ul></section><section><h3>What would bring in more</h3>${more.length ? `<ol>${more.map((o) => `<li><span><b>${o.name}</b>${o.building ? `Build it at the ${REPAIRS[o.building].name.toLowerCase()}` : `Buy it ${STALLS[o.limb].at}`}</span><span class="${o.price > g.cash ? 'short' : ''}">${money(o.price)}<small>+${money(o.gain)} a min</small></span></li>`).join('')}</ol>` : ''}<p>Every hole you restore brings more people to all of the others.</p></section></div><div class="row"><button class="go" data-do="ok">Done</button></div></div>`,
        { ok: done, day: (b) => { const y = el.querySelector('div').scrollTop; api.pickDay(b.dataset.id); S.golf(done); el.querySelector(`[data-id="${b.dataset.id}"]`).focus({ preventScroll: true }); el.querySelector('div').scrollTop = y; } }, done);
    },
    map() {
      api.game().seen.map = 1;
      const g = api.game(), ride = !!g.built.doors;
      const row = (d) => { const r = g.logOf(d.id), n = g.percent(d.id), here = d.id === g.at; return `<li class="${here ? 'here' : ''} ${r.finished ? 'won' : ''}"><b>${d.grounds ? '' : d.id}</b><span>${d.name}${r.finds.length ? `<small title="Lost things found">${r.finds.length}/5</small>` : ''}</span>${g.guests.rate(d.id) ? `<small class="earns">${money(g.guests.rate(d.id))} a min</small>` : `<i><b style="width:${n}%"></b></i><em>${n}%</em>`}${here ? '<u>You</u>' : ride ? `<button class="plain" data-do="go" data-n="${d.id}" aria-label="Drive to ${d.name}">Drive</button>` : '<u></u>'}</li>`; };
      const lawn = g.holes[g.course.lawn - 1].def, rows = [lawn, ...g.course.holes].map(row).join(''), cars = g.stats.hire, path = Math.floor(g.course.legs.reduce((a, d) => a + g.percent(d.id), 0) / g.course.legs.length);
      open('mapscreen', `<div><canvas></canvas><aside><h2>${g.course.name}, ${g.total()}%</h2><p class="paths"><span>${g.stats.golf ? 'Open for play' : 'Holes restored'}, ${g.done} of ${g.course.holes.length} holes</span><i><b style="width:${g.done / g.course.holes.length * 100}%"></b></i><small>${!g.done ? 'Finish a hole, open a pro shop, and golfers will pay to play.' : g.stats.golf ? `Golfers pay about ${money(g.guests.rate())} a minute` : 'Golfers are waiting. Open the pro shop at the clubhouse.'}</small></p><p class="paths"><span>Cart paths, ${g.paths} of ${g.course.legs.length} legs</span><i><b style="width:${path}%"></b></i><small>${cars ? g.hire.rate() ? `${cars} hire carts, about ${money(g.hire.rate() * 60)} a minute` : `${cars} hire carts, waiting for a clear leg from the buggy stand` : 'Reopen cart hire at the buggy stand to earn from them.'}</small></p><ul>${rows}</ul><p>${ride ? 'Kevin drives. Hold on to something.' : 'Hang the cart barn doors and you can drive to any tee from here.'}</p><div class="row"><button class="go" data-do="play">Back to work</button>${g.stats.golf ? '<button class="plain" data-do="golf">Pro shop</button>' : ''}<button class="plain" data-do="shelf">Lost things</button></div></aside></div>`, { play: () => api.play(), go: (b) => api.travel(+b.dataset.n), shelf: () => S.shelf(), golf: () => S.golf(() => S.map()) }, () => api.play());
      drawMap(el.querySelector('canvas'), g, api.ground());
    },
    club() {
      const g = api.game(); open('sheet wide', `<div><h2>The club</h2><p>Walk up to a building and press E at its notice to start a job. Then hold E to do the work.</p><div class="works">${Object.entries(REPAIRS).map(([, b]) => `<section><h3>${b.name}</h3><ol>${b.jobs.map((j, i) => { const done = g.built[j.id], now = !done && (i === 0 || g.built[b.jobs[i - 1].id]), part = g.sites[j.id]; return `<li class="${done ? 'done' : now ? 'now' : ''}"><b>${j.name}</b><span>${done ? j.gives : part !== undefined ? `${Math.floor(part / j.work * 100)}% built. ${j.gives}` : now ? `${j.needs > g.done ? `After ${j.needs} finished hole${j.needs > 1 ? 's' : ''}` : money(j.cost)}. ${j.gives}` : j.gives}</span></li>`; }).join('')}</ol></section>`).join('')}</div><div class="row"><button class="go" data-do="ok">Back</button></div></div>`, { ok: () => S.pause() }, () => S.pause());
    },
    shelf() { const g = api.game(), rows = [...g.course.holes, g.holes[g.course.lawn - 1].def].flatMap((d) => g.logOf(d.id).finds.slice().sort().map((i) => `<tr><td>${d.grounds ? 'Lawn' : d.id}</td><td>${FINDS[d.id][i]}</td></tr>`)).join(''); open('sheet', `<div><h2>Lost things</h2>${rows ? `<table><tbody>${rows}</tbody></table>` : '<p>Nothing yet. Look for the glint in the long grass.</p>'}<div class="row"><button class="go" data-do="ok">Back</button></div></div>`, { ok: () => S.map() }, () => S.map()); },
    next(cancel) { open('sheet', `<div><h2>The next course</h2><p>There is a letter from Fernhollow Lower. It also closed for a fortnight. By some coincidence it is laid out exactly like this one, and somebody has let it go completely.</p><p>You start again with the kitchen scissors and an empty tin. You keep your reputation: you walk ${Math.round((api.game().courses + 1) * 8)}% faster and earn ${(api.game().courses + 1) * 25}% more, for good.</p><div class="row"><button class="go" data-do="yes">Take the job</button><button class="plain" data-do="no">Stay here</button></div></div>`, { yes: () => api.nextCourse(), no: cancel }, cancel); },
    end() {
      const g = api.game(), T = g.totals, found = g.holes.filter((h) => !h.def.path).reduce((a, h) => a + g.logOf(h.def.id).finds.length, 0);
      open('sheet result', `<div><h2>Fernhollow is open</h2><p>It was a pull door. Eleven people come out, blinking, with one biscuit and thirty-nine years of minutes. The Captain shakes your hand, then Gerald's hoof, then each Kevin in turn, which takes a while.</p><div class="big"><div><b>${time(T.time)}</b><span>start to finish</span></div><div><b>${money(T.earned)}</b><span>earned</span></div><div><b>${T.golfers}</b><span>rounds played</span></div><div><b>${T.rides ?? 0}</b><span>cart hires</span></div><div><b>${found} of 95</b><span>lost things</span></div></div>
        <blockquote>The Committee has voted, unanimously and for the first time, to say thank you. It then voted on the weather. The gopher abstained.</blockquote><div class="row"><button class="go" data-do="play">Stay and keep mowing</button><button class="plain" data-do="next">Start the next course</button></div></div>`, { play: () => api.play(), next: () => S.next(() => S.end()) }, () => api.play());
    },
  };
  return S;
}
