# Dust Run

**This was the design; steps 1 to 5 are built** (see Steps): the event can be driven from beginning to end. What the owner has decided stands first; what is marked *proposed* counts as agreed.

## What it is for

One big journey instead of single roads: eight stages from a frosty park in Europe to a city of mud in Africa, in one machine, with one time at the end. It should feel far. Whoever arrives has been somewhere.

What must not happen:

- Nobody gets lost and nobody is stuck. A six-year-old arrives, too.
- The roads, times and medals there are stay as they are, to the last bit.
- Small, because it loads faster. The limit of the hosted page (268.4 MB) no longer decides, now that the game gets a window of its own.
- Nobody is hurt, not even beside a wreck.

## Decided by the owner

- The name. The eight stages, in this order. Each begins where the one before ended: with its scenery, or with a landmark.
- They can be driven only as part of the event, until it has been finished once with any trophy. From then on they stand among the roads of the rallies, for single drives. They count for no cup and are no part of the RWC.
- The event itself lives on the page with the cups.
- The long journey, about 41 km, kept after every stage.
- **Arriving opens nothing.** Whoever arrives gets a sticker for the machine: "Dust Run '27", a shield with the outline of their class flying up a dune.
- **A medal of any colour on each of the eight stages, all with bikes or all with cars, opens the class of trucks and brings the first of them, the Grandad.** Nobody can enter with a truck before, and nobody sees one.
- **From then on the other three stand in the garage with a padlock and a price**, by what they can do: Leek 20 coins, Millepiedi 30, Kitchen Sink 35. Whoever had them before that rule keeps them.
- **Gold on each of the eight with a truck brings the Daft.**
- **Gold on each of the eight with a bike brings the Honcho Toaster.** That is a secret: the game does not tell anybody beforehand.
- Bikes earn medals like cars.
- Forks in some stages, open desert in others. The open desert leads one way only, with obstacles in it, and has **no hairpins**.
- Three classes, bikes, cars and trucks, each with a table and a trophy of its own.
- The Daft can be driven. It comes past in the desert only if somebody else drives it, and then lies wrecked near the start of The Storm.
- In the grown-up career damage goes with you from stage to stage, and every night there is a camp with little time for repairs. Nobody is ever out, they only lose time. In the normal game every stage starts fresh.

## The eight stages

Lengths, ground and light are *proposed*. Together about 41 km: some 35 minutes of driving for somebody quick, an hour for a child.

| | Stage | km | Ground, light | Begins | Ends | Ways | Remembered for |
|---|---|---|---|---|---|---|---|
| 1 | The Château | 2.5 | frozen mud and gravel, first light | on the lawn, among thousands | snowy mountains straight ahead | one | the crowd |
| 2 | The Pass | 5 | tar, snow higher up, noon | first bends up to that snow | harbour lights far below, dusk | one | the only hairpins of the journey |
| 3 | The Night Ferry | 4.5 | tar, then cobbles, night | above those lights | on the quay, and up the ramp into the ship | one | driving into a ship |
| 4 | The Gorge | 5.5 | gravel, fords, red rock, morning | the bow door opens | the last petrol pump, a dune behind it | two forks: an island of rock in the river, a table mountain on the plain | along the river bend by bend, up a ledge with the drop beside it, over the rim |
| 5 | First Dunes | 5.6 | sand, a faint track, afternoon | at the pump | the shore of the salt lake | two forks, open between them | bends in bowls of sand, a dry river, a ridge to follow, the eye of the needle at the foot of the Thumb |
| 6 | The Big Nothing | 7.3 | salt, hard and flat, white noon | out onto the white | a wall of sand on the horizon | open, and one fork: round the broken salt or through it | flat out in long sweeping bends, and what comes past |
| 7 | The Storm | 5 | sand, one can hardly see | before that wall, beside a wreck (the Daft) | the air clears: towers | one fork | a bend every ten seconds, and the lights of the posts |
| 8 | The Mud City | 3.2 | hard earth, gold evening | at the gate | the great square | one | the market under its cloths, the town wall into the sun, a garden, four short alleys, then all that room |

What links two stages is built once and stands in both: the ship, the pump, the wall of sand, the towers. Behind the finish the robot holds the wheel anyway (`homeward` in `src/sim/driver.ts`), so the clock stops on the quay and the machine rolls up the ramp by itself.

## What there is already, and what there is not

**Cheap**

- **A wide valley of ground.** Within 90 m on both sides of a road the land is known metre by metre today (`REACH` in `src/stage/tiles.ts`); a car can drive there now. Measured on Snappy Crossing: with 160 m instead of 90 the land takes no longer to make and 12 % more memory. 8 km take 14 seconds of one core, shared among eight helpers as always.
- **Knowing how far somebody is.** `follow` in `src/sim/vehicle.ts` goes by the nearest metre of the road, at any distance. Splits, ghosts, films and rivals work beside the track as they do on it, as long as the track never comes back towards itself. "No hairpins" is therefore also what keeps it simple.
- **Forks.** A circuit has a second road that lies metre for metre beside the first (`stage.joker`). It may differ in as many places as we like, so two forks need no new idea.
- **A road drawn by hand** (`src/stage/lap.ts`), dunes (`redLand` in `src/stage/place/dust.ts`), sand under the wheels, storm air and dust devils (`outback_dust`), a ford, night, snow, rows of houses close to the road (`island-dress.ts`).
- **Damage, camp and table.** A rally in the grown-up career already has several roads with a service park between them, a time in minutes, and seven others whose times are added up (`src/game/privateer.ts`, `service.ts`, `table` in `events.ts`). Dust Run is a rally with eight roads.
- **Hidden roads.** Circuits already show the way: a list of their own in `src/contracts.ts` keeps places out of the menus, the dice, the cups and the RWC.
- **Co-drivers.** On a road they do not know they put the calls together from what they have recorded for random roads (`stageBank` in `src/audio/voice.ts`). Recordings of their own would weigh about 18 MB for eight stages and fourteen voices: not possible.

**Dear**

- **What stands in the open.** Stones and trees are solid only within 25 m of the road (`src/stage/scatter.ts`). Out in the desert one would drive through them. Obstacles there have to be put down on purpose.
- **Leaving the road without being fetched back.** More than 20 m beside it a car counts as lost after three seconds (`src/game/rescue.ts`), and the finish counts only within 15 m.
- **The city and the ship**: the two things that nothing in the game looks like. New models, new textures.
- **Somebody at the wheel who understands a fork.** The computer driver keeps to one line. In a race on a circuit it is told when to turn off; here every rival has to choose.
- **The storm.** Seeing almost nothing must still be fun. That is trying it out, not writing it.

## Three ways to build the open ground

1. **A very wide road.** Set `halfL` and `halfR` to 80 m. One line of work, and wrong everywhere else: 23 files go by that width. The ground would be painted as a road 160 m wide, tape and people would stand at its edge, rivals would spread out over all of it. No.
2. **Real open country**: points on a map, and everybody finds their own way between them. Progress, rescue, rivals, times, the map and the co-driver would all have to be thought of anew, and a child gets lost. No.
3. **A faint track with a wide band round it.** ***Proposed.*** There is still one drawn line, gently swinging, that is always free of obstacles: whoever follows it arrives. Beside it lies a new pair of numbers for every metre, `wide`: how far one may stray, up to 90 m on each side, and 160 in The Big Nothing: at 200 km/h ninety metres are gone in a second and a half. Rescue, finish and "off the road" ask for that instead of the edge of the road. The land rises to dunes or rock at the edge of the band and leads everybody back without a wall. Forks are second lines, as on a circuit.

With the third way the desert rewards looking ahead. The track swings, the straight line across is shorter, and in it lie soft sand, stones, old wrecks, camel grass and blind crests. The quickest way is a choice, and never the only one.

What has to change for it, outside the new places: `wide` in `RoadData`; `rescue.ts`, `recovery` and the finish in `game/index.ts`; soft sand in `ground.ts`; the drawn road without a ring; `drawn` for more than one road in a place. And one trap: today a stage with a second road and no laps gives everybody ten seconds for a forgotten joker (`penalty` in `src/game/laps.ts`).

## Who is on the road *(proposed)*

- **The table.** Seven others in every class, with times and mishaps of their own, as in the career. A trophy for the total: gold, silver and bronze for the first three. Everybody else who arrives has the sticker, and a reason to go again.
- **Gold on a stage**, *proposed*: every stage has medal times for each class, like every other road. The medals are kept from journey to journey, and in the normal game a stage can be driven again before going on, so they can be collected one by one. All eight have to be of the same class. Only stages driven as part of Dust Run count, not single drives afterwards.
- **On the road** one meets one to three of them, from any class: they start earlier or later, drive the real physics (`FoeDriver`) and can be bumped. Each picks its side of a fork by the number of the journey, so it is not always the same.
- **The Daft** comes from behind in The Big Nothing: horn first, then the shadow, then the dust. It is quicker than anything else there and does not wait. It lies on its side right beside the start of The Storm, its lamps towards whoever stands there, wheels turning, its driver on top, waving.
- **Whoever drives the Daft** meets neither. Somebody absurd overtakes them, and there is no wreck.
- **Without the bikes and the Daft** (they land on their own): the event runs with the cars. The other two doors are not shown, what comes past is the quickest of the seven, and before the storm lies an old lorry, half buried, that has been there for years. Nothing here waits for them; they need times for their class and a line in the table.

## The normal game and the career

| | Normal game | Grown-up career |
|---|---|---|
| Entry | from Race, any car one has | in the calendar for a fee, every ten weeks from the Club class |
| Damage | every stage starts fresh | carries over, with 14 minutes in camp between stages and ten seconds for each minute late |
| Once more? | *(proposed)* as often as one likes before going on; the better time stays | never: the road is driven once, as in every rally there |
| Break | kept after every stage, goes on any day | the same |
| Prize | the trophy of the class and the sticker; the roads with the first trophy; the Grandad, the Daft and the Toaster by the medals on all eight stages; some coins | the place in the table, money |

- **Kept** in a place of its own (`foc.v1.dust`): the journey under way, the best trophy of each class. The rules beside those of the RWC, not in them: there a road must be gold before the next one comes, here it goes on whatever the place.
- **Afterwards** the eight roads stand in the list of the rallies, each with medal times of its own. The cups and the RWC do not look at them, so nobody's season grows while they are in it.

## For young drivers *(proposed)*

The track is always clear, and full help steers along it, at a fork to the easier side. Tall posts with flags show the way, one every hundred metres, and in the storm they have lamps: one amber flame on the left of the way, two white ones above each other on the right, a red one at the foot along the rough way, and from every metre one sees three of them, because one says where the way is, two where it goes, and three whether it bends. Something to aim for is always in sight. A fork has two big pictures: a smooth hill and a rough one. Whoever leaves the band is set back on the track, already rolling. In the storm it is never quite blind: the stronger the help, the thinner the sand.

## What it may weigh

**Budget: 5 MB for everything.**

| | MB | Borrowed |
|---|---|---|
| Château, Pass | 0.5 | ground, trees, crowd of the glen and the pass; one house front |
| Night Ferry | 0.6 | coast and harbour; the ship, seen again in the next stage |
| Gorge | 0.4 | red rock, cliffs and ford of the outback |
| Dunes, Nothing, Storm | 0.8 | sand and dead trees of the outback, thorn and dust of the savanna, in lighter colours; pump, wrecks, posts |
| Mud City | 1.6 | nothing: gate, houses, towers, stalls, one set of walls |
| Eight photographs, two skies | 1.1 | the other skies, tinted |

For comparison, in the finished page: the outback weighs 1.2 MB beside its ground, the savanna 2.2, Hanamori 4.1.

## Steps

Each ends with something to drive. If a step does not reach its mark, we stop and talk.

1. **Two kilometres of desert.** Open ground with one fork, plain dunes, no scenery, one car. *Mark: the owner drives it five times in a row because it is fun, finds a quicker line than the track, and a clumsy driver (`tools/clumsy.ts`) arrives nine times in ten without being fetched.* Everything else hangs on this.
   *Built; the owner has driven it.* It is the first part of First Dunes now. The way of the band is the one proposed above, `wide` in `RoadData`. How it is made: `docs/PLACES.md`, Open country; what it is worth: `bun tools/desert.ts`.
2. **The Big Nothing and The Storm**, with something that comes past. *Mark: being overtaken makes people laugh, and the storm is tense, not annoying.*
   *Built.* The van is the Daft itself, number 17; a stand-in of simple shapes takes its place only in previews and in the race of two.
3. **The event**: page, eight stages in plain dress, times, table, trophies, breaks. *Mark: a whole journey from start to finish, by the computer and by the owner.*
   *Built:* `src/shared/dust.ts`, `src/game/dust.ts`, `src/ui/dust.ts`; how the stages are made: `docs/PLACES.md`, Dust Run. Medal times go by the machine, like those of the cars elsewhere, and the others in the table drive a machine like yours. `bun tools/screens.ts --only dust` drives the whole journey in the real game, all but the middle of every stage.
4. **Scenery**, stage by stage, the ship and the city last. *Mark: every end is recognised in the next beginning, and it weighs what it may.*
   *Built:* `src/stage/place/decor.ts` and `links.ts`, plain pieces that the shader paints. It weighs nothing but code.
5. **The career**: fee, camp, damage. *Mark: a careful driver in a plain car arrives, a wild one arrives late.*
   *Built.* The calendar and the camp use `src/shared/privateer/raid.ts`. The programme, job card and album are in `src/ui/privateer/`. Run `bun tools/screens.ts --only privateer-raid` to go from the calendar to the prize with a break in camp. It drives the first and last stages in part and writes the six between into the book. For the whole drive see `docs/PRIVATEER.md`.
6. **Bikes and trucks.** *Built.* Which truck comes with the class and what the others cost: `FIRST_TRUCK` and `TRUCK_PRICE` in `src/shared/prizes.ts`.

## What could go wrong

| Danger | How it shows | What then |
|---|---|---|
| Open ground is empty and dull | step 1 | more shape in the land, a narrower band, more forks |
| People drive in the band as if it were a road | step 1 | the straight line has to be worth more |
| One side of a fork is always better | measured by the bot, seen in the times | lengths and ground until both are within two seconds |
| The city costs too much | step 4 | shorter alleys, fewer kinds of houses, the square from afar |
| Eight stages are too long for one evening | step 3 | they are kept one by one; nobody has to |
| It runs into the maintainer's next version | before step 3 | new files wherever possible; the menu and the career last |
