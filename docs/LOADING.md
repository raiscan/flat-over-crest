# How long until one can drive

Measured with `tools/load.ts` (read its head first): the finished web build behind a small server that behaves like the hosted page, lets through only so much over all requests together and answers each after a delay. Seconds from opening the page.

Before a version goes to people, `bun tools/gate.ts` runs this and everything else that has to pass, one step after the other, and writes `shots/gate/summary.md`.

- **title**: it can be clicked. The stopwatch clicks it at once, as a six-year-old does.
- **car**: the player's own car stands in the garage.
- **scenery**: the landscape behind the menu is ready.
- **drive**: from choosing `jarvi-1` (another place than the one behind the menu) to its start line.

## Before any change (24 December 2026, commit e9902d9)

Chromium on this computer (Radeon RX 9070 XT, 1600x900, High), other work running beside it. The server forbade the browser to keep anything (`no-store`), which is the worst a host can do: we do not know what the real one does.

| line | visit | runs | title | car | scenery | drive | MB until car | MB until scenery | MB for drive | longest time blocked |
|---|---|---|---|---|---|---|---|---|---|---|
| 100 Mbit/s, 20 ms | 1 | 2 | 0.2 | 3.0 | 11.2 | 7.1 | 8.6 | 54.0 | 27.7 | 0.7 |
| 100 Mbit/s, 20 ms | 2 | 2 | 0.3 | 3.0 | 11.9 | 7.3 | 8.6 | 54.0 | 27.7 | 0.8 |
| 30 Mbit/s, 40 ms | 1 | 1 | 0.5 | 5.1 | 22.2 | 13.6 | 8.6 | 54.0 | 27.7 | 1.1 |
| 30 Mbit/s, 40 ms | 2 | 1 | 0.4 | 4.1 | 19.6 | 13.2 | 8.6 | 54.0 | 27.7 | 0.8 |
| 10 Mbit/s, 60 ms | 1 | 1 | 1.0 | 8.4 | 46.6 | 28.8 | 8.6 | 54.0 | 27.7 | 0.92 |

Not measured yet: the second visit at 10 Mbit/s (the run was cut off), Windows Chrome, and a stage chosen while the first is still on its way (`--hurry`).

What the numbers say:

- At 100 Mbit/s the line is busy for 0.6 of the 3.0 seconds before the car and for 4.2 of the 11 before the scenery. The rest is files asked for one group after another, making the road, decoding, unpacking and uploading.
- At 10 Mbit/s it is the megabytes. Of the 8.6 MB before the car, 5.5 are the car (2.8 of them its shape, about 1.5 the bumps of its materials), 2 are sounds and music that start on the first click and share the line with it, 1 is the program.
- A second visit fetches everything again when the host lets the browser keep nothing.
- Making a stage (`src/stage`) takes 5 to 11 seconds of one processor core for its 900 squares of ground, spread over up to 8 helpers. Kept ready-made it would weigh about 50 MB a stage, so that is not the way.

## With 74 MB off the page (28 December 2026)

The page before (260.0 MB) and the lighter one (185.8 MB) by turns, so that both met the same busy computer. First visits, medians, Rory as co-driver.

| line | page | runs | title | car | car in full | scenery | drive | MB until scenery | MB in all |
|---|---|---|---|---|---|---|---|---|---|
| 100 Mbit/s, 20 ms | before | 8 | 0.2 | 2.05 | 2.65 | 5.75 | 3.2 | 34.5 | 44.1 |
| 100 Mbit/s, 20 ms | after | 8 | 0.2 | 2.3 | 2.3 | 5.2 | 3.05 | 26.9 | 35.15 |
| 10 Mbit/s, 60 ms | before | 3 | 1.2 | 3.4 | 6.7 | 29.2 | 6.8 | 34.5 | 44.1 |
| 10 Mbit/s, 60 ms | after | 3 | 1.3 | 3.6 | 4.6 | 23 | 6.1 | 26.9 | 35.1 |
| 100 Mbit/s, 20 ms, Chrome for Windows (Wine, five cores) | before | 6 | 0.2 | 6.6 | 9.55 | 14.8 | 5.8 | 34.5 | 44.6 |
| 100 Mbit/s, 20 ms, Chrome for Windows (Wine, five cores) | after | 6 | 0.2 | 6.65 | 9.35 | 14.25 | 5.65 | 26.9 | 35.2 |

- A car's three shapes come out of one pack now, so it stands there complete at once and not in two steps. They are unpacked beside the car's table of materials, not after it, and the full shape is built after the first picture (`CarModel`).
- With fewer megabytes on the line the plants of the first landscape were there so early that they unpacked and went to the graphics card while the car's shaders were still being put together. On a busy computer that cost the car about a second. Now they are fetched as before but wait until the car can be seen (`World.expect`). Later landscapes don't wait.
- On a slow line it is still the megabytes, and there are fewer of them.
- Whenever something else works on the graphics card, the car waits for its shaders and takes 3 to 6 seconds, whichever page it is. One run of each says nothing: measure by turns.
- What everything weighs on the card at 1600x900: 2088 MB instead of 2256 at Glen Corrie, 1885 instead of 2105 on Tembo Plains, 1872 instead of 1932 in Norrfjäll, 1798 instead of 1844 at Carrick Head.

## A long lap

The island has 5,300 squares of ground instead of 900 and takes 10 seconds from "Go!" to the start line on this computer (26 December 2026), the coast road 4.5. More than 8 helpers do not make it quicker, they only get in each other's way.
So it is begun as soon as somebody looks at it (`Stages.foresee`): the helpers raise the hills, lay the road and dig, and the page is held up for 26 ms at the most. What this thread has to do itself waits for "Go!", which then takes 3.9 seconds, or 6 after a short look.
Not on Low and not with little memory. Whoever looks at another road or goes back to the menu stops it. Nothing is drawn behind the loading page any more, which helps every road.

## What stays on the graphics card

The plants and rocks of a place weigh 220 to 530 MB there. The card keeps those of the place on the road and of the one before it, so that going back and forth is quick, and never more: a tour of the first five places peaks at 730 MB instead of 1000. On Low only those of the place on the road stay (290 MB instead of 570). They go while the next stage is being loaded, never while somebody drives. Reading a place's plants again from the browser's own store and unpacking them takes 0.1 to 0.4 seconds on two cores (without the way to the graphics card), and that happens while the road is being made. `test/gfx/plants.test.ts` watches over it.

## While the title waits (28 December 2026)

The photograph drifts, the words move and somebody may press a button, so the page must not stand still for long. What stopped it, by the browser's own record of every thread (Edge on Windows, Radeon RX 7900 XTX, 1600x900; "first" is a browser that has never seen the game):

- **At every start** the page raised the hills of the stage itself, beside its helpers. One of them now sends its copy, and the wood is planted in portions.
- **At every start** loading asked for programs and used them in the same breath, and asked the card a question whose answer came after everything it still had to do. `Renderer.foresee` now asks for all that while the road is being made.
- **At every start** the garage waited for `car:probe`, which shows other cars in our paint and our mirrors and is never drawn with in there. A browser keeps only what has been drawn with (Edge about 6 MB of it, so a few others drop out by turns), so this one was compiled again each time, for one and a half to two seconds. `Hall.programs` no longer has it.
- **At the first start after shaders have changed** Direct3D has a program ready for one picture when it is linked. One that writes three (`GBUFFER_WRITE`, everything solid) it makes again when it is first drawn with, on the one thread that puts all pages on the screen: about 1.5 seconds for the car, 0.8 for the ground, 0.4 for all others together.
  That stays. Drawing with them earlier, on a picture of one dot, only moves the wait to where it also holds up the helpers, and no single part of the two shaders costs the time. But nobody has to watch it: the photograph used to stand there for 1.7 seconds after it was told to go, and then made way in one jump. Now it stays until the card has finished the first pictures (`WorldView.settled`), the film stands still behind it, and then it melts.

@@TABLE@@

Half a second of the first start is the browser opening the card and taking in the shaders. That is left, too. Firefox links on the page's own thread and stands still for ten seconds at the first start; it did so before.

