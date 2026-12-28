# The Lost Nine: design

> **Updated 28 December 2026:** the person asked for "a 9 hole golf course with more holes to be added later" and "a good
> full demo build by the morning". Release 1 is therefore all nine holes, handed over together. Where a line below still
> says three holes, nine is meant. The holes: 1 First Light (weeds, leaves), 2 The Sands (bunkers, brambles), 3 Mirror
> Pond (algae), 4 The Tip (junk), 5 Molehill Moor (gopher), 6 Old Stone (pressure washing), 7 The Long Autumn (leaves by
> the thousand), 8 Cold Snap (snow), 9 The Last Green (everything, and the clubhouse). A tenth hole is one more entry in
> `src/data/holes.js`, plus its letters and lost things.

Working title. A first-person 3D incremental game about restoring an abandoned golf course.

## Intent

The person asked for a playable PC incremental game with solid graphics and structure, in the family of
the potato peeling, leaf clearing, hole digging, ball pit and can crusher games. They stressed
**upgrades that make the process easier**, asked for a golf theme, and chose "Lost Course" from a list. They then chose
**3D in the browser for now**, and
asked for: an **extensive upgrade tree that is a big part of the game**, all of it eventually buyable; creativity in
every area; good graphics, sound, movement and controls; and semi-funny ideas and visuals around what is still a
chore game. They will play on an **HP laptop**.

What those games share, and what this one must deliver: one tactile action, a mess that visibly
disappears, and upgrades that turn hard work into effortless chaos.

**Success:** someone starts it, understands it within a minute without reading instructions, keeps going
for "one more upgrade", and stops at the end of a hole to look back at what they made.

## Goals

- The clearing feels good with sound off, and better with sound on.
- Every upgrade is felt in the hands within seconds of buying it. No "+2%" upgrades.
- Before and after are dramatic: head-high weeds become striped fairway.
- Release 1 is all nine holes. About 80 to 120 minutes of play.
- The whole nine are handed over together as a demo.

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
4. Spend it at any time in the upgrade tree (Tab), which pauses the game.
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

**The ending:** finishing hole 9 opens the clubhouse door, with your totals.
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

## The upgrade tree

About 60 upgrades, many with several levels, on a **literal tree**: a bare old oak at Fernhollow. The trunk is your
rusty mower and six limbs grow from it. Buying an upgrade makes leaves and blossom sprout there, so the tree is
restored along with the course. Everything can be bought in the end; you only choose the order.

| Limb | Makes easier | Main line |
|---|---|---|
| Mowing | Cutting | rusty mower, engine, ride-on, combine harvester |
| Leaves | Leaves | rake, blower, vacuum, decommissioned jet engine |
| Clearing | Brambles, sand, pond | loppers, chainsaw, dynamite ("permit pending") |
| Hauling | Emptying the bag | bigger bag, Gerald the goat brings the trailer, Gerald follows, compost cannon |
| Staff | Doing it yourself | robot mowers all named Kevin, goats, leaf drones, union rep |
| Clubhouse | Earning | hot streak, lucky finds, green fees, a suspicious trophy |

You see what you own and what you could buy next. Further buds stay closed, so there is always something to
uncover. An upgrade that needs a later hole says which one. Hole 1 alone offers at least 30 upgrades.

The panel shows the current and next effect in plain words ("Cut width: 1.2 m to 1.6 m") and one dry line.
The full list lives in `games/lost-nine/src/data/tree.js`, the single source for names, costs and effects.

**Pacing targets**, for an average player: first purchase within 60 seconds; then one or two a
minute, and rarely more than 4 minutes apart; hole 1 in 10 to 14 minutes, hole 2 in 15 to 20, the rest 5 to 12 each as the machines get bigger.

A player who buys nothing must still finish each hole: at most 30, 75 and 75 minutes. These are limits for the
test, not an expected way to play.

## Humor

Semi-funny and dry. The chore is played straight and is always satisfying; the world around it is slightly off.

- The **Greens Committee**, which has not visited since 1987, sends typed letters at milestones with a cheque and
  a complaint: "We noticed a leaf."
- **Gerald** the goat is employed in Haulage. **Kevin** is a robot mower. So are the other Kevins.
- A gopher pops up to watch you work and is never explained.
- Signs, upgrade notes and finds carry the rest. No slapstick, no wacky voices, nothing that interrupts mowing.

## Look

Stylised and painterly rather than photoreal: rich light, soft shadows, long grass moving in wind, haze
in the distance, drifting pollen and falling leaves. Trees, props and tools are modelled in code, so there
are no outside assets or licences. Clearing throws clippings, dust and petals. As a hole is restored its
colours warm and birds and butterflies return.

The interface is small and quiet: job progress, bag, cash, combo and tool slots. Styled after an old
scorecard, readable at 1366 x 768. Nothing covers the middle of the screen during play.

## Sound

All generated in code: a mower that changes pitch with load, swishes, crunches, splashes, coins and
birdsong that grows as the hole recovers. Light music that can be turned off separately.

## Controls and comfort

WASD move, mouse look, Shift sprint, left button use tool, 1 to 5 or wheel change tool, E interact,
Tab upgrade tree, T whistle for the trailer, Esc pause.
For trackpads: F keeps the tool running without holding a button, and the arrow keys turn the view.
Movement has weight but answers at once; pushing a mower into tall weeds slows you, and upgrades remove that. Settings: mouse sensitivity, field of view, invert look, reduced camera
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
- A simulated player finishes all nine holes and must meet the pacing targets. A second one that buys
  nothing must still be able to finish.
- A real browser run: start, clear, empty, buy, complete a hole, putt, reload and continue, with no errors.
- Screenshots of every hole before, midway and after are looked at and improved until they hold up.
- The website still builds, with no changes to its files.
- **Frame rate:** target a smooth 60 a second on a laptop with built-in graphics. This build machine has no graphics card, so
  only the drawing workload can be measured here. Real speed must be confirmed on the person's own PC, using
  the F3 counter. To avoid guessing at their PC, the game lowers or raises its own graphics quality to hold a
  smooth rate, and the early hole 1 handover tests it.

## Left to the builder

Exact terrain and prop layout, story lines, music, prompt wording, tuning of all numbers within the pacing
targets, and the internal file structure.
