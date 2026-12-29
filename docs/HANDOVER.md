# What is left to do

Written on 29 December 2026 for whoever goes on, person or agent. It names every open piece, where it lies, what has been decided about it and when it is finished. **Delete a package here when it is done, and the file when it is empty.**

## Start here

1. Read `AGENTS.md`, `docs/CONVENTIONS.md`, and for the desert `docs/DUST-RUN.md` and the part "Dust Run" in `docs/PLACES.md`.
2. Merge in this order, each stands on the one before: **#65** lamps in The Storm, **#66** fair gold on three stages, **#67** the Daft and the Dafter, **#68** the Mud City. #68 was tested as a whole with the other three in it.
3. Then take packages from the table. Each is a branch and a pull request of its own. **Only the two owners merge.**

| | Package | Size | Where it starts | Can run beside |
|---|---|---|---|---|
| A | Dust Run in the career for grown-ups | medium | branch `feature/dust-run-career` | all but B |
| B | Gold on The Storm | small, tricky | `main` | C, D, E |
| C | The Mud City, last touches | medium | `main` after #68 | A, B, D |
| D | Three small things in the garage | small | `main` | all |
| E | Yardstick for gold, thumbs for the Daft | small | `main` after #67 | A, C, D |
| F | The front page with new pictures | small | `main`, **last of all** | nothing |
| G | Things only a person can try | an evening | the game itself | all |

With several agents: one on A, one on B and then E, one on C, one on D. F when the others are in. With one agent: D, B, A, E, C, F.

## A. Dust Run in the career for grown-ups

- **Branch** `feature/dust-run-career`, ee9c5052, on `main` as of #62. It merges with #65 to #68 without a conflict. Code: `src/shared/privateer/raid.ts`, `calendar.ts`, `events.ts`, `pace.ts`, `src/game/privateer.ts`, `src/ui/privateer/*`. Test: `test/privateer/raid.test.ts`.
- **Decided by the owner:** damage goes with you from stage to stage; every night there is a camp with little time for repairs; each road is driven once; nobody is ever out, they only lose time. A fee, in the calendar about every ten weeks, from the Club class on. In the normal game every stage starts fresh.
- **Built:** fee, eight stages driven once, camp, table, prize money, reference times for every class.
- **To do:** take `main` in; work out the reference times again, because The Storm, First Dunes and the Mud City have new ground (`tools/privateer.ts`); walk through all pages from the calendar to the prize with `tools/screens.ts` and look at the pictures; the page tool got as far as the camp; bring words and list into the shape the career has since #56 (one list on the left, L1/R1 for the headings).
- **Finished when** a careful driver in a plain car arrives and a wild one arrives late, a career saved in the middle of the journey goes on where it was, and the complete run is green.

## B. Gold on The Storm

- Gold goes by the best line for each machine (`tools/quickline.ts`, `tools/dust.ts`, rows in `src/shared/dustpace.ts`). On The Storm it is still the first version, for some machines too easy: `storm-1` stands on `OLD_ROWS` in `test/game/dust.test.ts`.
- **Why it is open:** with the new lamps the search either goes round every post (Vesper 139.5 s, 12 % too easy) or races blind across open country (112.0 s, 10 % harder, Settee 169 to 133 s). Neither is fair in dust in which one sees three lamps.
- **To do:** a search that keeps between the two rows of lamps, on both ways of the fork. Then the row for all 53 machines, and `storm-1` off the list. As a measure: one owner has silver there on a motorbike and is after gold; it should be hard and possible.
- Medals somebody has must stay.

## C. The Mud City, last touches

- `src/stage/place/medina.ts`, the kit of houses beside it, `docs/PLACES.md`. **The owner approved the houses and asked for a market one can believe in, and for a rhythm of wide and narrow** instead of walls an arm's length away for three kilometres.
- **To do, in this order:**
  1. Frame time on a weak card and in Firefox. On a strong card it takes 7.9 to 13.6 ms at 4K, less than Glen Corrie with 17.3; at the finish our own code takes 3.9 ms because of the crowd.
  2. Loading: 11 s to the start line, the old city took 6.
  3. Some streets are still wide and empty: about half of the way is 12 to 15 m from wall to wall. Bring stalls, carts, baskets and jars nearer that **give way when one hits them**; today nothing does. A clear way of 8 to 9 m stays.
  4. The finish of the whole journey: smoke and confetti when somebody arrives.
  5. Clumsy drivers with medium help are fetched more often than before (Vesper 5 times in 12 runs, before 0), because they arrive faster. With full help nobody is.
- **Leave alone:** the way itself, the quarters and the look of the houses.

## D. Three small things in the garage

1. The row of little padlocks has three lines since the trucks came, and overlaps the edge of its row.
2. "Buy this car" also stands there for a motorbike or a truck. The tile before the start says "Car" for them, too.
3. "Trucks are open! ..." on the results page pushes out "First time on the board"; there is room for both on a large screen.

Pictures before and after at 1920x1080, 1280x720 and 844x390.

## E. Yardstick for gold, thumbs for the Daft

- The test that compares each machine's gold with its own pace leaves out The Gorge, First Dunes and The Big Nothing (`FLAT_OUT` in `test/game/dust.test.ts`): where everybody is flat out it makes slow machines look too easy and quick ones too hard. **It needs a comparison by top speed.** It also can't see when a whole row is off.
- On The Pass gold is a little soft for several motorbikes. The Daft has a rule of its own in `tools/dust.ts` for that; look whether it should hold for all.
- The Daft has new gears since #67. Check the thumbs in the garage against the clock on every road (`suits` in `src/shared/fit.ts`).

## F. The front page

- **Asked for by an owner:** bring `README.md` up to date with everything that has come in, "including any photography updates". Last of all, and **show it to them before the pull request.**
- **Missing or out of date:** the Dust Run with its eight stages, classes and prizes; the trucks; the rallycross heat of one lap with the joker closed; motorbikes that lean first and turn afterwards; the garage and shed after today; the game in a window of its own (`bun native/run.ts`).
- **Pictures** with the game's own photo mode, in the size and format of those that are there: the gorge from its ledge; the Daft coming past on the salt; The Storm with its lamps; the market and the blue alley; the Carousel sideways with its boot down; the Settee leaning with its co-driver; five cars in a heat beside the crossed-out joker; the trucks in a row. Go through every old picture and take again what no longer shows the game as it is.
- Keep the tone and the layout. Give nothing away: the prize for gold with a motorbike is a secret and stays out.

## G. Things only a person can try

Nobody has driven, ridden or heard these yet: the new Mud City; The Storm with its lamps, above all on the Settee and the Tembo Twin without help; the Daft and the Dafter (are they stupid enough, and is the view from behind right?); the four trucks on ordinary roads; Tembo Twin, Tabby and Carousel; the rallycross heat; the horns, tricks and engines of all of them. On Linux: the quicker start and the native window with all of this.

**If you see it, say where:** The Storm was completely black in one test picture, just before the gate at metre 4990. It could not be repeated in ten tries.

## Decided, and not to be changed without asking

- **The Gorge** as it is. **The lamps:** one amber on the left, two white on the right, at least three in sight at any place; the storm stays as thick as it is.
- **The shape** of Daft and Dafter. The Daft is mighty and believable, the Dafter is as stupid as possible; neither has a boost button.
- **Serious machines stand in the garage, silly ones in the shed.** The joke of a serious one is only in its shape.
- **The Puddle Jumper and the Margherita** keep their design.
- Trucks: the Grandad comes with the class; Leek 20, Millepiedi 30, Kitchen Sink 35 coins; the Daft for gold on all eight stages with a truck.

## Traps we fell into, so that you need not

- **Stacked branches.** If a branch holds commits that reach `main` by another way as well, GitHub reports conflicts that are none. Merge `main` into it first; `git merge-base --all <branch> origin/main` must give one line.
- **`tools/medals.ts --check` only prints** and always ends with 0. Compare what it prints with the files. In our logs the words "all green" or "red:" count, not the exit code.
- **Drawn stages are exact only as far as `onward` reaches.** Make a road longer, and its end may stand on 64-metre squares, with a step across everything. `test/stage/journey.test.ts` asks for that now.
- **The scene on the salt cheats:** the van is told how fast to go (`src/game/passer.ts`). A test makes sure that the Daft can do the same.
- **`src/shared/dustpace.ts` has four tables** with the same names in them. A script that treats them as two mixes them up without any test noticing.
- **Measuring time** needs a quiet computer; pictures and tests do not mind each other.
- **Look at it.** Most faults of the last two days were found by a person driving or by looking at a picture, not by a test.

## Rules for every package

- A branch and a pull request for each, with what was checked and **what nobody has checked**.
- Complete run: `bun run check`, `bun run test`, `bun tools/shaders.ts`, `bun tools/build.ts`, the medals compared.
- Other roads, times and medals stay the same to the last bit. Saves live under `foc.v1.*` and survive everything.
- No real makers, badges, sponsors, drivers or places, not even in a comment. Nothing private in files, commits or authors' addresses.
- Words on screen are short and plain. Somebody who is just learning to read plays this.
