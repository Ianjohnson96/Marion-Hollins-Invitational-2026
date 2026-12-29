/**
 * What Grubb pins to the board in the yard. `key` is something the game already counts; the number asked for is about a
 * minute of it at the best pace you have shown. `floor` is the least it asks for, `cap` the most.
 */
const left = (g, f) => g.holes.some((h) => !g.logOf(h.def.id).finished && f(h)), kin = (h) => !h.def.path;
export const ODD = {
  clip: { icon: 'scissors', key: 'cells', per: 16, unit: 'square metres', floor: 6, can: (g) => left(g, (h) => kin(h) && ((h.jobs.weeds?.left > 0 && h.def.tough <= g.stats.grade) || h.jobs.growth?.left > 0)), title: (n) => `Cut ${n} square metres of grass`,
    says: ['Any grass. I am not fussy. The grass is not fussy either.', 'It was knee high in 1994. I have lost the knee it was high to.', 'Somebody asked what colour the fairway was. Find out.'] },
  bags: { icon: 'bag', key: 'bags', per: 1, unit: 'loads', floor: 3, cap: 8, can: (g) => left(g, kin) && !g.stats.pipe, title: (n) => `Empty ${n} loads into a compost bin`,
    says: ['The compost is lonely. That is not a joke, it needs the nitrogen.', 'Bring it here, bring it there, I do not mind. Just stop leaving it in your pockets.', 'My compost took second at the county show. There were two.'] },
  leaves: { icon: 'leaf', key: 'leaves', per: 1, unit: 'leaves', floor: 15, can: (g) => left(g, (h) => h.jobs.leaves && h.jobs.leaves.left > 40), title: (n) => `Pick up ${n} leaves`,
    says: ['One at a time or all at once. They come back either way.', 'The trees are doing it on purpose.', 'I counted them last year. I would rather not talk about last year.'] },
  fell: { icon: 'axe', key: 'felled', per: 1, unit: 'cut down', floor: 1, cap: 25, can: (g) => left(g, (h) => h.objects.some((o) => o.hp > 0 && (o.type === 'bush' || o.type === 'sapling'))), title: (n) => (n > 1 ? `Cut down ${n} bushes or young trees` : 'Cut down a bush or a young tree'),
    says: ['One of them has been looking in my window.', 'That is not a hazard, that is a hedge with ambitions.', 'If it says it is a protected species, it is lying.'] },
  mend: { icon: 'hammer', key: 'mended', per: 1, unit: 'mended', floor: 1, cap: 6, can: (g) => left(g, (h) => h.mends.some((o) => !o.done && o.type !== 'cup')), title: (n) => (n > 1 ? `Mend ${n} broken things` : 'Mend one broken thing'),
    says: ['Bench, fence, bridge, sprinkler. If it wobbles, hit it.', 'It worked when I last looked at it. I last looked at it in March. A March.', 'Do not say "good as new". It was never that good.'] },
  finds: { icon: 'ball', key: 'finds', per: 1, unit: 'found', floor: 1, cap: 2, can: (g) => left(g, (h) => g.logOf(h.def.id).finds.length < h.def.finds.length), title: (n) => (n > 1 ? `Find ${n} lost things` : 'Find one lost thing'),
    says: ['Something shiny in the long stuff. If it is a teaspoon, say nothing to the Committee.', 'I dropped it. I will not say what. You will know.', 'The lost property box is empty. That is worse than it being full.'] },
  hole: { icon: 'flag', per: 1, unit: 'percent', floor: 2, cap: 20, needs: 'hole', can: (g) => !!far(g), title: (n, d) => `Get ${d.grounds ? 'the lawn' : `hole ${d.id}, ${d.name},`} on by ${n} percent`,
    says: ['It is the one I can see from the shed. It upsets my tea.', 'The Committee drove past it. They have not stopped writing since.', 'Not all of it. I am not a monster.'] },
  visit: { icon: 'map', per: 1, unit: '', floor: 1, cap: 1, needs: 'visit', less: 0.5, can: (g) => !!away(g), title: (_, d) => `Go and look at hole ${d.id}, ${d.name}`,
    says: ['Just look at it. It does it good to be looked at.', 'I thought I heard it move.', 'Come back and tell me it is still there. Or do not come back, and I will know.'] },
};
const pick = (l) => l[Math.floor(Math.random() * l.length)];
/** An unfinished hole with some way to go: the one you are on if it will do. */
export const far = (g) => { const ok = (h) => kin(h) && g.percent(h.def.id) < 78, here = ok(g.hole) ? g.hole : null; return here ?? pick(g.holes.filter((h) => ok(h) && h.def.tough <= g.stats.grade)) ?? null; };
/** Somewhere you have not been for a while. */
export const away = (g) => pick(g.holes.filter((h) => kin(h) && !h.def.grounds && h.def.id !== g.at && h.def.id <= Math.max(6, g.done * 2 + 4))) ?? null;
/** What he says when you have done it. */
export const ODD_DONE = ['Done already? I had you down for Thursday.', 'It will do. That is the highest mark I give.', 'I looked. You did it. I am as surprised as you are.', 'Money is in the tin. Mind the biscuit, it is load-bearing.', 'There is another one pinned up. There is always another one pinned up.', 'My nephew would have taken a week and a van.'];
