# A place of its own

The first five places (`FIRST`) are written into the tables of the files that need them. Every later one has files of its own, so that it can be built without touching the others.

| File | What is in it |
|---|---|
| `src/contracts.ts` | its id in `PLACES`, its two lights in `LOOKS`, and `UNFINISHED` as long as it is being built |
| `src/stage/place/<id>.ts` | `Later`: the numbers of its road and land, its plants and stones, its two roads, names for random roads, `dress` |
| `src/gfx/place/<id>.ts` | `LaterLook`: ground, lights, colours of dust and dirt, animals, birds, clothes, houses, `things`, `lay`, `extras` |
| `src/shared/places.ts` | `FACTS`: its words in the menus, what the team fits to the car, echo, background sound |

`like: 'fjell'` says whose rules hold wherever the code asks "is this the snow place, the pass, the lake land?".

## What only this place has
- **Things beside the road.** `dress(kit, when)` in the stage file puts them down: `'first'` before walls, people and houses look for room, `'last'` when all that is there. `Kit` in `src/stage/props.ts` has the tools: `free`/`take` for stretches of roadside, `add` (its last number keeps trees away), `zones`, `run` for lines, `out.circle` and `out.segment` for what is solid. Its die `kit.rng` is its own: throwing it changes nothing else. Species of plants and stones go into `species`, their models into `assets/plants` and `assets/rocks` like all others.
- **Their models.** `things: { models: 'noel', picture: 'noel' }` loads `assets/props/noel.glb` (nodes `<name>/0` near, `/1`, `/2` far) and `assets/props/noel.webp`. A thing is drawn with the model called like its type; `lay(p, add, ground, rng)` can make several models out of one thing. Without `picture` they are painted from the common sheet.
- **What moves, glows or flows** (a sea, lava, fairy lights, petals): `extras: r => [new Sea(r)]`. An `Extra` is made once, when its place is loaded for the first time, and asks for its programs then, for that is where `tools/shaders.ts` looks. `load` and `unload` run once per stage, `update` once per picture. With `draw` it is drawn with everything solid, into the mirrors and shadows too; `veils` are see-through layers over the lit picture (`src/gfx/veil.ts`).
- **Light on solid things** from a veil (fairy lights, lava): `c.solid` holds what they are made of.
- **Smoke**: `chimneys(props, usual)` names the tops of the chimneys. **Seen from afar**: `things.reach` in metres, by name.
- **Sound.** `assets/audio/<id>.mp3`; as long as there is none, `bed` in its facts borrows that of another place. A second sound (`heard` in its facts: a file of its own or a common one, its speed and tone) is as loud as the `loud` of its `Extra` says, 0 to 1, frame by frame: sleigh bells overhead, steam beside the road, surf.

- **A road drawn by hand** (`drawn` in the stage file): the lap of the island, `src/stage/lap.ts`. No dice look for it; it is a list of points and bends, and it may end where it began. Then start and finish are the same metres of road, under one arch. The island is a `Coast` with the sea all round, so water, surf, boats and birds are those of `src/gfx/sea`.
- **For very fast roads**: `sight` in the look says how many times farther than usual walls, hedges and bushes are drawn; `lap` in the facts puts the car back at once and already rolling after a big crash, gives a rival a head start, and holds the medal times, which are round figures somebody has thought of. On its page in the menu such a place has no second stage but the choice between "By day", "Evening" and "Catch ..."; the dice (`RANDOM` in `src/contracts.ts`), the cars' own medals and `tools/medals.ts` (`MEASURED`) leave it out.
- **Between walls** speed comes from what is near: walls without a gap, poles, gates, trees and people close behind them, small crests and long dips (`crests` in the plan of the lap; a dip has to be longer than a crest, its far edge throws the car up twice as hard). A field gate (`gate` in `src/stage/place/island-dress.ts`) shuts every opening where a track leaves the road, so nobody gets out and nobody wins time outside: `test/stage/island.test.ts` tries every opening with every other one.
- **A town** (`src/stage/place/island-dress.ts`): `LANDMARKS` (church, pub) and the grandstand look for their places first, then rows of terraces, and a narrow house where a row does not follow the bend. Lamps, red boxes and bunting come when everything else stands. People in a stand have a `floor`; they stay there and need not run.
- **The same road under another sky**: `dusk` in the facts of a lap names a second look. It may differ only in the air (`airs`), never in rain or ground, for medals, records and ghosts are the same; `test/game/lap.test.ts` holds it to that.
- **Gravel round houses, footpaths, kerbs**: `kit.yards` (`src/stage/yard.ts`) says where; it is painted into the ground when everything stands, and wheels, dust and sound go by it. What is planted on such a road keeps out of walls by the reach of its model (`Species.reach`, `src/stage/built.ts`).

## A circuit for rallycross
A circuit is a place like any other, listed in `CIRCUITS` instead of `OPEN`: no cup, no random roads, no part in the RWC. `src/stage/circuit.ts` makes it, `src/stage/place/soggy.ts` is the simplest example.

- **The lap** is a list of straights and bends that ends where it began (`CircuitPlan`: length of a lap, laps of a final, the line, bends, jumps, what is under the wheels, and the `joker`, a longer way from one metre of the lap to another). It is driven as one long road that lies on itself: `road.lap` is the length of a lap, `stage.once` the lap by itself (for the picture and the map), `stage.joker` the same long road over the longer way. Bot, splits, films and "to go" know nothing about laps; only `follow` in `src/sim/vehicle.ts` adds the laps before to where the ground says the car is, and knows which of the two ways it is on.
- **A heat** ("Qualifying: one lap" on the screen) is the same road, cut after one lap, and its longer way is shut: `heatOf`. For the laps, the drivers of the computer, the help and the map there is no joker then, and no crossing. `stage.whole` says how long the road would have been.
- **What shuts it** is `stage.shut`, kept apart from `props` and `colliders`, so that the circuit stays what it is: `dressCircuit` lays a row of plastic barriers across each end (red and white, `Hit.Block`: they give way and take some speed with them), tape before it, and a red cross over every board that speaks of the joker. The picture loads it with everything else and `world.shut(true)` lets it be seen, so one goes from the heat to the final without loading. Whoever gets through is fetched back after three seconds (`offLimits` in `src/game/rescue.ts`).
- **The joker** should cost 3.5 to 5.5 seconds, leave the road before a bend and come back behind it. `src/game/laps.ts` counts it when its middle is passed; whoever has not taken it gets `FORGOTTEN` seconds. Full help takes it in the second lap, or a child could never do without the penalty. In a heat nobody takes it.
- **Five cars** need room: at least ten metres at the line, eight elsewhere, and a first bend that is wide on the outside. `GRID` in `src/game/field.ts` has their places.
- **Dressing** is shared (`src/stage/place/circuit-dress.ts`): walls of tyres, boards for the joker, stands, and what shuts the joker in a heat. The models are `assets/props/rallycross.glb`, made by `art/rallycross/props.py`.
- **One that crosses the road.** Instead of running beside the road (`out` metres from it, below zero to the left) the longer way may have points of its own (`through`) and go over the road on the level: The Kettle. `stage.crossing` says where. Near it a car always stays on the road it came on (`follow`); `src/game/crossing.ts` is how the drivers of the computer, and a car with help, look out there: the road has the right of way, and nobody waits longer than two seconds.
- **What it is made of.** `earth`, `damp` and `ruts` in the plan are for its loose parts; `pond`, `bridge` and `floor` put water, planks or a house on the longer way. `beside()` in `src/stage/place/circuit-land.ts` tells the land and the wood how far they are from the road. `tarred()` and `loosened()` in `src/gfx/place/circuit.ts` lay tar over a loose road, or earth over a hard one, without touching the shader of the place it is borrowed from.
- Afterwards: `bun tools/medals.ts --circuits` (the computer’s time for a whole race: from it the others learn how quick somebody is), `bun tools/privateer.ts --times <id>` (a lap in every class of the career), `bun tools/circuit.ts <id>` (pretended people race: is it good company? With `heat` at the end: over the one lap), `test/stage/circuit.test.ts`.

## Open country
Four of the eight stages of Dust Run (`dunes-1`, `salt-1`, `storm-1`, and `gorge-1` between its walls): a faint track, and beside it a band in which everybody may go where they like. `src/stage/place/open.ts` has the tools to draw such a stage with, `dunes.ts`, `salt.ts` and `storm.ts` are the examples.

- **The track** is drawn by hand like the lap of the island, but it leads from here to there: `way()` in `src/stage/lap.ts`, points and bends, x to the east and north the way one goes. Nothing solid and nothing soft may lie on it: whoever follows it arrives.
- **The band** is `open.wide` in the stage file and `road.wide` in the data: metres to the left and to the right, up to 160 each. The ground is laid in squares of a metre as far as that; how far away the road is it only knows up to a hundred metres, beyond that the car works it out by itself (`follow()` in `src/sim/vehicle.ts`). Ask `room()` in `src/game/rescue.ts` how far somebody may be from the middle; rescue, "off the road" and the finish do. A road without a band ends where it always did.
- **The land** (`sheer: 'exact'`) is what `land` says at every point, without squares, rivers or small folds. At the edge of the band it rises. No wall.
- **What lies in the open** is put down in `dress` on purpose, and is solid there; `scatter` makes nothing solid beyond 25 metres. `open.soft` says where the sand is soft: other wheels (`Surface.SoftSand`), other colour.
- **A fork** (`open.forks`, as many as one likes) is a second track, the machinery of the joker without laps: `stage.joker` without `road.lap`; all the forks of a stage lie on the one second road. Nobody has to take it. The rough way should gain about two seconds for somebody who drives it well, and lose something for whoever goes straight on: let it wind round drifts of soft sand that lie across the short line, and measure it with little help, for strong help lifts the foot by itself.
- **Jumps** (`open.jumps`) are the kickers of the other roads, put down by hand on the straights between two bends. From the edge one must see the place where one lands. The ground is as level as the track for a dozen metres to both sides (`carve.ts`); let the crest of the dune run square to the track (its skew), or one wheel takes off before the other. `level()` in `test/stage/desert.ts` drives over every jump beside the track, slow and fast, light and heavy.
- **Medals** go by the quickest sensible line, not by the track: `tools/quickline.ts` looks for it (over First Dunes it is 15 % quicker), `tools/dust.ts` measures gold on it.
- **The calls** go by how much of the speed has to go, not by the radius: in the open one arrives half as fast again. Six is flat out and nothing else. A sign comes up 380 metres before its place (`from` in the note), for the next one may be a mile away.
- **The driving help** (`src/sim/band.ts`) does not know the track there: it looks where the car would leave the band if it went on like this, and slows only so far that the turn back still fits. Only full help follows the track.
- **Water** (`open.wet`): from 0.75 on it stands on the ground, a hand deep. Below that the ground only shines, which makes the mirror of The Big Nothing.
- **Things that move or are odd** (`src/gfx/desert`): wrecks, the huge van that comes past (`src/game/passer.ts`) or lies on its side, a wall of sand, lamps, and air that grows thick and thin along the way. The stage file puts them down with `put()`; the comment on the class says which words it knows. They are numbers in code, not files: exchange `vanPart()` and `VAN` when the real van is there.
- Is it worth leaving the track? `bun tools/desert.ts dunes-1 --search 500` drives the track, both ways of the fork, straight ahead, and looks for the best line; `tools/clumsy.ts --stages dunes-1` says who arrives.

## Dust Run
Eight places with one stage each, listed in `DUST` (`src/contracts.ts`) in the order in which they are driven: no cup, no random roads, no part in the RWC. The event is `src/shared/dust.ts` (docs/DUST-RUN.md).

- **A road drawn from here to there** (`drawn.leads`) is not a ring: château, pass, harbour and city. **The land comes with it**: `carpet()` in `src/stage/place/carpet.ts` takes the points of the road and how high it lies, and says for every point of the map how far the road is, on which side, how high it lies there, and whatever else goes along with it (how far away the walls of the gorge stand). It has to be asked by functions only: the files need each other while they are being read.
- `LONG` has to be the length of the drawn line, or the map is stretched and everything that stands on it stands in the wrong place.
- **Buildings** are plain pieces (`src/stage/place/masonry.ts`): a box, a gable, a round tower, so wide, so high, made of stone, mud, steel. `src/gfx/desert/masonry.ts` paints them in the shader, joints, windows and lit rooms, so they weigh nothing. **What links two stages** stands in `src/stage/place/links.ts` and in both of them: the ship, the petrol pump, the gate of the city.
- **Water** up to a level: `sea`. The land has to go down a little below it, 30 or 40 centimetres are enough.
- Other things a stage may put down: `glow` (a light that shines on what is round it; `n` metres), `lights` (points of light far away, `path` = x y z).
- **After any change** to one of the eight: `bun tools/dust.ts`, for the medal times of every machine (`src/shared/dustpace.ts`).

## Driving it before it is finished
An unfinished place is not in the menus, not among the random roads and has no cup. Everything else knows it: `http://127.0.0.1:5199/?stage=noel-1` with `bun run dev`, `game.start('noel-1')` in the console of the browser, `tools/tour.ts --stages noel-1`, `tools/stage-map.ts noel-1` or `noel:17`, `test/stage/seeds.ts noel 0 10`, `test/stage/fixed.ts noel-1`, `tools/medals.ts --one noel-1`.

## Opening it
1. Two roads that are good, their times from `tools/medals.ts` in `src/game/medals.ts`.
2. A photograph of each, `assets/ui/stages/<road>.webp`, then `bun tools/thumbs.ts <id>` for the small one in the list.
3. Its id out of `UNFINISHED`. Menus, random roads and cups count for themselves; the cup of a later place brings coins and no car.
4. `tsc --noEmit`, `bun tools/shaders.ts`, `bun run test test/stage test/gfx test/props test/animals test/game test/ui`, `bun test/stage/seeds.ts <id> 0 40`.

The roads of the other places must stay what they are to the last bit: people have their best times on them.
