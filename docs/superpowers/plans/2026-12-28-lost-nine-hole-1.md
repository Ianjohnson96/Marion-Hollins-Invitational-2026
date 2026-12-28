# The Lost Nine: Implementation Plan

> **Status:** written for hole 1, then carried through for all nine when the person asked for a nine-hole demo. All eight tasks are built.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A polished, playable hole 1 with the whole upgrade tree, published as a private page, for the person to judge before holes 2 and 3.

**Architecture:** Pure rules in `src/sim` and `src/data` (no DOM, no Three). `src/render`, `src/audio`, `src/ui` read the sim and the events it emits. `src/main.js` owns the loop.

**Tech Stack:** JavaScript modules, Three.js 0.188, Vite 8, Vitest 5, Playwright (pre-installed), fontsource fonts.

**Spec:** `docs/superpowers/specs/2026-12-28-lost-nine-design.md`

## Global Constraints

- Everything lives in `games/lost-nine/`. No tournament website file changes; no `.ts` files.
- No outside art or audio. No real clubs, courses or people.
- `src/sim` and `src/data` never import Three or touch the DOM.
- A job completes at 95%. Bag full stops the tool. Combo drains after 3 s idle.
- Readable at 1366 x 768. Works without a held mouse button and without mouse capture.
- Starting tools alone can finish the hole in 30 minutes or less.

## Review Focus

- Storage blocked or a damaged save: game starts, says so, keeps the damaged copy (Task 4).
- Tab hidden or a long frame: nothing jumps, no tunnelling through the boundary (Task 3).
- Mouse capture refused by the page frame: drag and arrow keys still look around (Task 7).
- Bag full while the only cash source is the bag: always able to reach and use the trailer (Task 3).
- Last leaves stuck against the boundary or under props: 95% still reachable (Task 5).

## Tasks

### Task 1: Project and hole grid
**Files:** `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/sim/rng.js`, `src/sim/hole.js`, `src/data/hole1.js`, `tests/hole.test.js`
**Produces:** `createHole(def, saved?) -> Hole` with `W,H,cell,x0,z0,surface,base,stage,dir,time`, `idx(x,z)`, `inside(x,z)`, `cutAt(x,z,angle,width,length,power,now) -> {cells,units,tall}`, `progress()`, `nearestWork(x,z,preferTall)`; `terrainY(x,z)`.
- [ ] Tests: playable area 900 to 1,200 m2; about 40% tall; tall needs 2 passes at power 0 and 1 at power 1; cutting outside does nothing; same seed gives same hole.
- [ ] Implement, pass, commit.

### Task 2: Upgrade tree
**Files:** `src/data/tree.js`, `src/sim/upgrades.js`, `tests/tree.test.js`
**Produces:** `NODES[]` `{id,name,limb,req,ranks,cost,growth,hole,icon,joke,show(rank)}`; `cost(node,rank)`, `nodeState(owned,node,holesOpen) -> 'owned'|'open'|'poor'|'gated'|'bud'`, `buy(game,id) -> boolean`, `deriveStats(owned) -> Stats`.
- [ ] Tests: about 60 nodes; ids unique; every `req` exists; all reachable from the root; at least 30 buyable on hole 1; every hole-1 rank changes `deriveStats` or is marked `cosmetic`; cannot buy without cash, prerequisite or past the last rank.
- [ ] Implement, pass, commit.

### Task 3: Game rules
**Files:** `src/sim/game.js`, `src/sim/leaves.js`, `src/sim/helpers.js`, `src/data/letters.js`, `tests/game.test.js`
**Produces:** `createGame(save?) -> Game`; `game.step(dt, input)`, `input={x,z,yaw,using,tool,interact,whistle}`; `game.events[]` drained by the caller; `game.movement(...)` for speed and boundary.
- [ ] Tests: bag fills and stops the tool; emptying pays with combo and compost; combo drains after 3 s and not beside the trailer; helpers pay base value; milestones pay once; 95% completes; finds pay once; a 5 s frame is clamped; grow-back resets mess and keeps finds.
- [ ] Implement, pass, commit.

### Task 4: Saves
**Files:** `src/sim/save.js`, `tests/save.test.js`
**Produces:** `serialize(game) -> string`, `restore(text) -> data`, `loadFrom(storage) -> {data, notice}`, `saveTo(storage, game) -> boolean`.
- [ ] Tests: round trip keeps cash, tree, cut cells, leaves; damaged text is moved to a second key and reported; throwing storage is reported, not fatal; under 300 KB.
- [ ] Implement, pass, commit.

### Task 5: Balance
**Files:** `tests/bot.js`, `tests/balance.test.js`
- [ ] Tests: average bot first purchase within 60 s, hole done in 10 to 14 min, no gap over 150 s; no-purchase bot done in 30 min.
- [ ] Tune `tree.js` until they pass, commit.

### Task 6: World
**Files:** `src/render/{scene,sky,terrain,grass,trees,props,leaves,particles,actors,tools,textures}.js`
- [ ] Grass reads the grid on the GPU, stripes depend on view direction, before/after sweep uniform.
- [ ] Screenshots at start, midway and restored are looked at and improved. Draw calls under 150, triangles under 900k on Medium.
- [ ] Commit.

### Task 7: Hands, sound and interface
**Files:** `src/player.js`, `src/input.js`, `src/audio.js`, `src/ui/{hud,tree,menus,icons}.js`, `src/ui/style.css`, `src/sim/putting.js`, `tests/putting.test.js`, `src/main.js`
- [ ] Putting tests: ball stops, drops at low speed, lips out at high speed, six putts counts as holed.
- [ ] Browser check: start, mow, empty, buy, reload and continue, finish, putt; no console errors; mouse capture refused still playable.
- [ ] Commit.

### Task 8: Ship
- [ ] Fresh reviewer over the branch; fix what matters.
- [ ] Website still builds with none of its files changed.
- [ ] Publish the private page, check it, README, commit, push.
