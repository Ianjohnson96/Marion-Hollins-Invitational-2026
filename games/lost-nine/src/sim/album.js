import { STAMPS } from '../data/album.js';
export { STAMP } from './upgrades.js';

/**
 * The club album: a stamp for every milestone and for every full set of lost things, and the story of why the club closed, which the lost things
 * give away bit by bit. `fresh` counts what has been added to each page since you last turned to it.
 */
export function createAlbum(game, data = null, old = false) {
  const CHAPTERS = game.course.words.chapters, own = game.holes.filter((h) => !h.def.path), pages = () => ({ things: 0, stamps: 0, story: 0, photos: 0 }); let look = 0, first = /** a game from before there was an album fills it in without a fuss */ old;
  const A = {
    stamps: { ...(data?.stamps ?? {}) }, chapters: data?.chapters ?? 0, seenThings: data?.things ?? 0, fresh: { ...pages(), ...(data?.fresh ?? {}) }, sets: own.length,
    get count() { return Object.keys(this.stamps).length; }, get all() { return STAMPS.length + own.length; }, get news() { return Object.values(this.fresh).reduce((a, b) => a + b, 0); },
    found() { return own.reduce((a, h) => a + game.logOf(h.def.id).finds.length, 0); }, total: own.reduce((a, h) => a + h.def.finds.length, 0),
    /** Every milestone, with how far along it is. */
    list() { return STAMPS.map((s) => { const n = s.now(game), done = !!A.stamps[s.id]; return { ...s, n, done, part: done ? 1 : Math.min(1, n / s.want) }; }); },
    look(page) { A.fresh[page] = 0; },
    check() {
      const won = [], had = A.count, things = A.found();
      for (const s of STAMPS) if (!A.stamps[s.id] && s.now(game) >= s.want) won.push([s.id, s.name, s.says]);
      for (const h of own) { const d = h.def, id = `set${d.id}`; if (!A.stamps[id] && game.logOf(d.id).finds.length >= d.finds.length) won.push([id, d.grounds ? 'Everything from the lawn' : `Everything from ${d.name}`, 'All five lost things, found. The keeper has made room on the shelf.']); }
      for (const [id, name, text] of won) { A.stamps[id] = 1; if (!first) { A.fresh.stamps++; game.events.push({ type: 'stamp', id, name, text, n: A.count }); } }
      if (!first && things > A.seenThings) A.fresh.things += things - A.seenThings; A.seenThings = things;
      while (A.chapters < CHAPTERS.length && things >= CHAPTERS[A.chapters].at) { if (!first) { A.fresh.story++; game.events.push({ type: 'chapter', i: A.chapters }); } A.chapters++; }
      if (first && (A.count || things)) game.events.push({ type: 'album', n: A.count, things }); first = false;
      if (A.count !== had) game.refresh();
    },
    step(dt) { if ((look -= dt) < 0) { look = 0.5; A.check(); } },
    save() { return { stamps: A.stamps, chapters: A.chapters, things: A.seenThings, fresh: A.fresh }; },
  };
  return A;
}
