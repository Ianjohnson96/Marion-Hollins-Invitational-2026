/** The photographs in the album: one of each hole before anybody touched it, and one when it is finished. Kept apart from the saved game, one at a time, so losing them loses nothing else. */
const NAME = 'lost-nine.photo.', id = (course, n, when) => `${NAME}${course}.${n}.${when}`;
export function createPhotos(store) {
  const have = new Map(); try { for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k?.startsWith(NAME)) have.set(k.slice(NAME.length), 1); } } catch { /* no album photographs in this browser */ }
  return {
    has: (course, n, when) => have.has(`${course}.${n}.${when}`),
    get(course, n, when) { const v = have.get(`${course}.${n}.${when}`); if (typeof v === 'string') return v; if (!v) return null; try { return store.getItem(id(course, n, when)); } catch { return null; } },
    put(course, n, when, url) { have.set(`${course}.${n}.${when}`, url); try { store.setItem(id(course, n, when), url); } catch { /* full up: it lasts until the page is closed */ } },
    /** A new game is a new album. */
    clear() { for (const k of have.keys()) { try { store.removeItem(NAME + k); } catch { /* it was never kept */ } } have.clear(); },
  };
}
