# The Lost Nine, version 2: one connected course

Follows `2026-12-28-lost-nine-design.md`. Where the two disagree, this one wins.

## Why

The first version was nine levels in a row. The owner wants one place to restore, a slower and more earned
build-up that ends somewhere ridiculous, more to look at, and more jokes you can see. They named four weak
spots: mowing feel, upgrades that felt small, not enough to look at, and running slowly or looking rough.

## What was decided, and by whom

Owner's answers:

- One course, every hole open from the start. Some jobs need tools you do not have yet.
- 2 to 3 hours to finish. The feel to aim for is getting overpowered.
- New content: a clubhouse to rebuild, golfers who come back, creatures and events.
- Tools are bought in the upgrade tree, and the tree is a place you walk to.
- The late game is giant mowing machines and an army of helpers.
- After the end: an opening day, then carry on, and a next course with a small permanent bump to speed and cash.
  The owner means to add more courses later.
- Golfers and creatures are mostly funny. Nothing finished is ever undone.
- Humour: slapstick you can see, and running gags.
- One real course: same place and season, told apart by landmarks, layout and flowers.
- Hauling stays a chore early on and is automated later.

My calls:

- **Layout.** A round lawn in the middle holds the clubhouse and the oak. Holes run out from it and back in, so the
  tree is never far away. Trails join the lawn to each hole and each green to the next tee.
- **What stops you starting on the richest hole.** Its weeds are too thick for a poor mower. Each hole has a
  toughness from 1 to 4, and the mower has a matching grade.
- **Buying.** The tree can be read anywhere. Buying works beside the oak, until a late upgrade plants cuttings of it
  at every tee.
- **Clubhouse.** Ten repairs, bought at the clubhouse. Each one shows and each one does something.
- **Next course.** Courses are data. Until there is a second one, the next job is Fernhollow again, gone wild.
- **Old saves** cannot be carried over. They are kept aside, not deleted.

## Goals

- Walk from any hole to any other with no loading.
- Finishing a hole is unmistakable: flag, sprinklers, landmark, golfers, a mark on the map.
- About 100 purchases over 2 to 3 hours. Each one can be seen, heard or felt.
- Smooth on an ordinary laptop with built-in graphics, without going blurry.

## Not doing

- Losing progress, timers, or anything that punishes walking away.
- Real clubs, courses or people.
- A second course. The owner will ask for it.

## Approaches considered

1. **Nine grids inside one world (chosen).** Each hole keeps its own small grid. Ground, sky, trees and walking are
   shared. Only what changed is sent to the graphics card.
2. One huge grid. Simpler to reason about, but far too much to update every frame on a laptop.
3. Separate levels joined by hidden loading. Cheapest, and not what was asked for.

## The nine

| # | Name | Landmark | Flowers | Tough | Chores beyond weeds and leaves |
|---|---|---|---|---|---|
| 1 | First Light | Old gatehouse | Daisies | 1 | none |
| 2 | The Sands | Beached rowing boat | Poppies | 1 | bunkers, brambles |
| 3 | Mirror Pond | Boathouse and jetty | Yellow iris | 2 | pond, logs, brambles |
| 4 | The Tip | Tower of junk | Buddleia | 2 | junk, bunkers, brambles |
| 5 | Molehill Moor | Standing stones | Heather | 2 | molehills, bunkers, brambles |
| 6 | Old Stone | Ruined chapel | Foxgloves | 3 | paths, logs, brambles |
| 7 | The Beeches | Treehouse in a copper beech | Bluebells | 3 | very many leaves, logs, molehills |
| 8 | The Mill | Windmill that turns again when you finish | Sunflowers | 4 | mostly tall weeds, logs, brambles |
| 9 | The Last Green | Rose arch | Roses | 4 | everything |
