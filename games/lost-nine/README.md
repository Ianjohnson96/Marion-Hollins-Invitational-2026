# The Lost Nine

A first-person chore game about bringing a lost golf course back to life. One connected course: eighteen holes, a lawn
with a maintenance yard where every upgrade is bought, six club buildings to repair, and cart paths that earn money from hire carts once cleared. It runs in a browser and is separate from the
website in this repo. The design is in [the connected course design](../../docs/superpowers/specs/2026-12-28-lost-nine-connected-course-design.md).

```bash
npm install
npm run dev       # play while changing it
npm test          # rules, saves, putting, and a simulated round of all eighteen
npm run build     # finished game in dist/
```

| Folder | What is in it |
|---|---|
| `src/data` | The course, upgrades, specials (one choice of two per station), what Grubb says, repairs, letters. Most changes to the game are here. |
| `src/sim` | The rules. No drawing, no browser, so tests can run them. |
| `src/render` | Everything you see in 3D |
| `src/ui`, `src/audio.js`, `src/input.js` | Scorecard, the yard's price lists, menus, sound, controls |
| `tests/bot.js` | The simulated player that checks pacing |

**Adding a hole or a course:** a hole is an entry in `src/data/holes.js`, placed on the land in
`src/data/course.js` with the side its cart path runs down (the route finds its own way), plus its letters, finishing note and five lost things in `src/data/letters.js`. A course is an entry in
`COURSES` in `src/data/course.js`. Starting the next course carries over a small, permanent bump to speed and cash. The tests check that everything
on a hole can be reached and finished.

Each hole also has repairs: sprinklers, bare ground to turf, bridges and fences that want planks, and a cup to cut. `src/sim/gags.js` sends something silly past
every minute or so; it never costs the player anything. `src/sim/day.js` works out the time of day and showers from time played, for looks only.

**How it is drawn:** `src/render/finish.js` is the last pass (glow, sunbeams, colour). `QUALITY` in `src/render/scene.js`
holds the three picture settings; on Automatic the game steps down by itself if it runs slowly.

Add `?debug` to the address for `window.lost`, used by browser checks. F3 shows the frame rate.
