# The Lost Nine: design

Working title. A first-person 3D incremental game about restoring an abandoned golf course.

## Intent

The person asked for a playable PC incremental game with solid graphics and structure, in the family of
the potato peeling, leaf clearing, hole digging, ball pit and can crusher games. They stressed
**upgrades that make the process easier**, asked for a golf theme, and chose "Lost Course" from a list. They then chose
**3D in the browser for now**.

What those games share, and what this one must deliver: one tactile action, a mess that visibly
disappears, and upgrades that turn hard work into effortless chaos.

**Success:** someone starts it, understands it within a minute without reading instructions, keeps going
for "one more upgrade", and stops at the end of a hole to look back at what they made.

## Goals

- The clearing feels good with sound off, and better with sound on.
- Every upgrade is felt in the hands within seconds of buying it. No "+2%" upgrades.
- Before and after are dramatic: head-high weeds become striped fairway.
- Release 1 is holes 1 to 3, finished to a high polish. About 45 to 60 minutes of play.
- Hole 1 is handed over on its own first, so the feel and speed can be judged before holes 2 and 3 are built.

## Non-goals for release 1

A Windows download (possible later; nothing here should prevent it), holes 4 to 9, prestige or restart bonuses, multiplayer, accounts, leaderboards, gamepad, touch or phone
play, full-swing golf. The save format and hole data must allow holes 4 to 9 to be added later.

## Anti-goals

- A clicker with a 3D backdrop. The player's own movement does the clearing.
- Waiting. Helpers and green fees do earn while you stand still, but playing is always far faster: together
  they never exceed a third of what active clearing earns.
- Hunting for the last blade of grass.
- Getting stuck. Starting tools can always finish every hole; upgrades only make it faster.
- Real clubs, courses or people. The course is fictional ("Fernhollow").
- Any change to the tournament website's files or behaviour.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **3D in the browser (picked by the person)** | Playable from a link, testable here. Grass must be drawn cleverly. |
| Godot | Better built-in tools and lighting. Each update is a download; visuals harder to check here. |
| 2D top-down | Quickest, runs on anything. Loses the feeling of standing in the overgrowth. |

## The loop

1. Clear mess with the tool in hand. Clippings, leaves and debris fly into your bag.
2. When the bag is full, the tool stops and a marker points to the compost trailer.
3. Empty the bag at the trailer. Cash counts up.
4. Spend it at any time in the upgrade shop (Tab), which pauses the game.
5. When every job on the hole reaches 95%, the rest finishes itself in a sweep of colour, and a camera
   flyover shows before and after.
6. The gate to the next hole opens. Putting out on the restored green for a bonus is optional.

**Combo:** continuous clearing fills a meter that raises the value of what you collect, up to x1.5
(x2.5 fully upgraded). It drains after 3 seconds idle. It does not drain while walking to or using the trailer.

**Helpers** work directly on the hole, need no bag, and pay full base value without the combo, so buying one
never costs you money. They can finish a hole alone, slowly.

**Green fees:** each finished hole pays a small steady income. Nothing is earned while the game is closed.

**Finds:** five hidden objects a hole (old balls, a hickory club, a scorecard). Each pays a bonus and adds
one line to the story of why Fernhollow closed. Optional for finishing. They remain collectable afterwards.

**The ending:** finishing hole 3 plays a short closing scene over all three restored holes, with your totals.
The gate beyond says "Hole 4: still lost". Then every finished hole's sign offers **"Let it grow back"**: the
hole overgrows and can be cleared again for full pay with your late-game gear. This is what the last upgrades
are for. It resets that hole's mess only, and never takes away its finished status or finds.

## The holes

| Hole | Shape | Jobs | New idea |
|---|---|---|---|
| 1. First Light | Par 3, about 90 x 36 m | 900 m² of weeds, leaves | Mowing, bag and trailer |
| 2. The Sands | Par 4, dogleg, about 150 x 45 m | 1,800 m² of weeds, leaves, brambles, 4 buried bunkers | Cutting brambles, digging and raking sand, ride-on mower |
| 3. Mirror Pond | Par 3 over water, about 120 x 50 m | 1,300 m² of weeds, leaves, brambles, 500 m² of clogged pond, fallen trees | Netting algae, chainsaw, leaf vacuum |

Areas are what must be cleared. The rest of each hole is woodland and thicket that frames it and is not
playable. About 40% of the weeds are the tall kind, placed where you first walk in.

Each has its own light: sunrise, bright midday, golden hour. Finished holes stay finished (unless you let one grow back) and walkable
through the gates. Greens and tees are mown shorter and read as different surfaces.

## Tools

One tool in hand at a time, by number keys or mouse wheel.

- **Mower** (start): push over weeds. The tallest weeds need 2 passes at the start and 1 later. It leaves
  light and dark stripes that follow the direction of travel. Becomes powered, then ride-on.
- **Rake** (start): pulls leaves into piles; walk over a pile to bag it. The **blower** then pushes leaves in
  a cone, and the **vacuum** sucks them straight into the bag.
- **Loppers** (given at hole 2): cut brambles in a few hits. The **chainsaw** cuts through on contact.
- **Sand rake** (given at hole 2): strips weeds from bunkers and leaves clean raked lines.
- **Net** (given at hole 3): scoops algae and lost balls from the bank or by wading.

Fallen trees on hole 3 take many lopper hits, or a few seconds of chainsaw.

## Upgrades: 24

Cost of a level = base x growth^level. 65 levels in all, about 97,000 to buy everything. An average player should
own about 80% of them at the ending, and the rest soon after by letting holes grow back. Numbers are starting
points for the balance test to tune.

| Group | Upgrade | Levels | Base | Growth | Effect |
|---|---|---|---|---|---|
| Mowing | Sharper blade | 3 | 20 | 2.6 | Tall weeds in 1 pass, then no slowdown in them |
|  | Wider deck | 5 | 35 | 2.4 | Cut width 1.2 m to 3.2 m |
|  | Power mower | 1 | 250 | - | Full walking speed while cutting |
|  | Ride-on mower | 1 | 2,500 | - | Drive it: twice as fast, wider. From hole 2 |
|  | Tuned engine | 3 | 400 | 2.5 | Mower speed. Needs power mower |
| Leaves | Bigger rake | 3 | 25 | 2.4 | Rake width |
|  | Leaf blower | 1 | 400 | - | Unlocks the blower |
|  | Blower power | 3 | 300 | 2.5 | Longer, wider cone. Needs blower |
|  | Leaf vacuum | 1 | 6,000 | - | Unlocks the vacuum. From hole 3 |
| Clearing | Keener edge | 3 | 200 | 2.5 | Fewer hits on brambles and trees. From hole 2 |
|  | Chainsaw | 1 | 3,500 | - | Unlocks the chainsaw. From hole 2 |
|  | Wider sand rake | 3 | 200 | 2.4 | Sand rake width. From hole 2 |
|  | Bigger net | 3 | 800 | 2.4 | Scoop size. From hole 3 |
| Hauling | Bigger bag | 5 | 15 | 2.4 | Capacity x1.7 a level |
|  | Better compost | 4 | 60 | 2.8 | +30% price a level |
|  | Tow-along cart | 1 | 3,000 | - | Trailer follows you. From hole 2 |
|  | Good boots | 3 | 40 | 2.4 | Walking speed |
| Helpers | Robot mower | 4 | 600 | 2.4 | +1 robot a level |
|  | Robot tuning | 3 | 800 | 2.5 | Robot speed and width. Needs a robot |
|  | Goats | 3 | 1,200 | 2.6 | +1 goat; eats brambles, then weeds. From hole 2 |
|  | Leaf drones | 3 | 1,500 | 2.6 | +1 drone; collects leaves and algae. From hole 2 |
| Course | Green fees | 3 | 500 | 2.6 | Income from finished holes. From hole 2 |
|  | Hot streak | 3 | 150 | 2.8 | Higher combo ceiling |
|  | Lucky eye | 2 | 300 | 3.0 | Finds glint from further; bigger bonus |

An upgrade stays locked until there is something for it to improve.

The shop shows the current and next effect in plain words ("Cut width: 1.2 m to 1.6 m"), and marks what
is affordable. Items locked to a later hole show which hole opens them.

**Pacing targets**, for an average player: first purchase within 60 seconds; then about one a
minute, and never more than 2.5 minutes apart; hole 1 in 10 to 14 minutes, hole 2 in 15 to 20, hole 3 in 18 to 25.

A player who buys nothing must still finish each hole: at most 30, 75 and 75 minutes. These are limits for the
test, not an expected way to play.

## Look

Stylised and painterly rather than photoreal: rich light, soft shadows, long grass moving in wind, haze
in the distance, drifting pollen and falling leaves. Trees, props and tools are modelled in code, so there
are no outside assets or licences. Clearing throws clippings, dust and petals. As a hole is restored its
colours warm and birds and butterflies return.

The interface is small and quiet: job progress, bag, cash, combo and tool slots. Styled after an old
scorecard. Nothing covers the middle of the screen during play.

## Sound

All generated in code: a mower that changes pitch with load, swishes, crunches, splashes, coins and
birdsong that grows as the hole recovers. Light music that can be turned off separately.

## Controls and comfort

WASD move, mouse look, Shift sprint, left button use tool, 1 to 5 or wheel change tool, E interact,
Tab shop, M map, Esc pause. Settings: mouse sensitivity, field of view, invert look, reduced camera
motion, separate volumes, and Low / Medium / High graphics.

The first minute teaches by short prompts that vanish once the action is done.

## Putting

Aim with the mouse, hold and release for power. The green has gentle slopes and the ball rolls true to
them. One hole-out per completed hole, from about 8 m, with a cash bonus: most for one putt, least for four
or more. Always finishable: after six putts the ball counts as holed. Can be replayed for fun, unpaid.

## Saving

Autosave every 15 seconds, on every purchase, on hole completion and on leaving. One slot, with "New game"
behind a confirmation. The save carries a version number. A damaged save is set aside, not deleted, and the
player is told. If storage is unavailable, the game runs and says that progress will not be kept.

Saves live in the player's own browser, and must survive updates to the game.

## How it is built

- Location: `games/lost-nine/`, with its own `package.json`, dependencies and ignore file.
- Plain JavaScript modules, not TypeScript. The website's build type-checks every `.ts` file in the
  repository, so TypeScript here could break the site. Types come from JSDoc, checked by the game's own config.
- Three.js for 3D, Vite to build, Vitest for tests, Playwright for browser checks.
- **Game rules are separate from drawing.** Economy, upgrades, clearing grid, hole progress, helpers and
  saves are pure code that runs with no screen. Drawing, sound and interface read from them.
- Each hole is data: size, terrain, surfaces, mess, props, light. Adding hole 4 should mean adding data and
  at most one new job type.
- The ground is a grid of 0.25 m cells holding weed height, surface and mow direction. Grass blades are
  drawn in batches that read this grid on the graphics card, so cutting is a small update, not a rebuild.
- Leaves are batched and simulated simply, up to about 4,000 a hole.

**Delivered as:** a private playable page on claude.ai, visible only to its owner until they share it. Mouse
capture and saving are tested on that page at the start, since it runs games in a restricted frame. If mouse
capture is refused, dragging looks around instead.

## Checks before calling it done

- Tests cover the rules: costs, effects, bag and payout, combo, completion at 95%, saves and damaged saves.
- A simulated player finishes all three holes and must meet the pacing targets. A second one that buys
  nothing must still be able to finish.
- A real browser run: start, clear, empty, buy, complete a hole, putt, reload and continue, with no errors.
- Screenshots of every hole before, midway and after are looked at and improved until they hold up.
- The website still builds, with no changes to its files.
- **Frame rate:** target 60 a second at 1080p on a mid-range PC. This build machine has no graphics card, so
  only the drawing workload can be measured here. Real speed must be confirmed on the person's own PC, using
  the F3 counter. To avoid guessing at their PC, the game lowers or raises its own graphics quality to hold a
  smooth rate, and the early hole 1 handover tests it.

## Left to the builder

Exact terrain and prop layout, story lines, music, prompt wording, tuning of all numbers within the pacing
targets, and the internal file structure.
