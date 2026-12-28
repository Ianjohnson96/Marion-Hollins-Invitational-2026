# The Lost Nine

A first-person chore game about giving a lost golf course back its nine holes. Mow, rake, cut, scoop and
wash; empty the bag; spend it on the upgrade tree. It runs in a browser and is separate from the website in this repo.

```bash
npm install
npm run dev       # play while changing it
npm test          # rules, saves, putting, and a simulated round of all nine
npm run build     # finished game in dist/
```

| Folder | What is in it |
|---|---|
| `src/data` | Holes, upgrade tree, letters. Most changes to the game are here. |
| `src/sim` | The rules. No drawing, no browser, so tests can run them. |
| `src/render` | Everything you see in 3D |
| `src/ui`, `src/audio.js`, `src/input.js` | Scorecard, tree, menus, sound, controls |
| `tests/bot.js` | The simulated player that checks pacing |

**Adding a hole:** add an entry to `src/data/holes.js` and its letters, finishing note and five lost things to
`src/data/letters.js`. The tests then check that everything on it can be reached and finished.

Add `?debug` to the address for `window.lost`, used by browser checks. F3 shows the frame rate.
