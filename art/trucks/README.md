# The trucks

Five trucks for the desert. Each exists twice: as an honest race truck for the garage, and in fancy dress for the shed. The five for the garage are in the game: `daft.ts`, `leek.ts`, `grandad.ts`, `millepiedi.ts` and `kitchensink.ts` draw them. The fancy dress came first, as clay; those scripts (`leek.py` and so on) and the pictures they make show it.

```
sh art/trucks/make.sh leek                        # clay in fancy dress: shape and two pictures, shots/trucks/leek/
sh art/trucks/make.sh leek 900 side,rear34        # small, other views: side, left, front, back, top, front34, rear34, low34, nose, tail
sh art/trucks/lineup.sh --colour                  # all five at one scale (after make.sh has built them)
```

`truckkit.py` holds what the clay shares, on top of `../rx_clay/claykit.py`; each truck has a file; `machines.json` has the figures and the colours; `look.py` takes the pictures with Blender. Metres, x to the right, y to the nose, z up.

**The rule for the garage:** a believable truck of its time in real materials. The joke is at most in its shape and its name, for those who look twice. No props, no tricks, no push, a horn that is a horn.

| | Year | Line in the game | In the garage | For those who look twice | In fancy dress |
|---|---|---|---|---|---|
| **Kitami Leek** | 1986 | Straight from the field. Then across the next one. | A small farm truck, short, tall and square, on portal axles: a canvas tilt, a spare wheel behind the cab, planks for soft sand | White at the bottom, pale green, dark green at the top | A market stall with awning, crates and scales |
| **Wade Grandad** | 1954 | Older than the road. He knows a short cut. | A long round nose, wings, a split pane, planks in an iron frame, a spare wheel at its side | A peak over the panes, three bright lines on either cheek | Spectacles for lamps, a moustache for a bumper, a flat cap, a thermos flask for the air |
| **Brenta Millepiedi** | 1987 | Six wheels. It feels like more. | A six-wheeled racer: low cab, a big V8 in the open behind it, a low flat body, the radiator at the back | Six lamps in a row, six stripes that lean into the wind | A millipede: feelers, eyes on the forehead, a body in segments |
| **Norrbo Kitchen Sink** | 1985 | It takes everything along. Guess what else. | A service truck: a closed workshop with shutters, on its roof wheels, cans, chests and planks; a winch | Nothing. One has to believe the name | The side is open: sink, cooker, pans that swing |
| **Plinth Daft** | 1988 | It moves sofas. It is also overtaking you. | The same two engines and the same box as tall as a house, its tail lift up and shut, its roof flat, one chimney to a side | It is a removal van | A sofa in the back, scoops, ironing boards, two of everything |

They salute, in general terms: the small four-wheel-drive lorries that finish desert races ahead of big ones; the bonneted lorries of the 1950s that private teams still entered decades later; the six-wheeled works racers of the 1980s; the assistance trucks that race because they must be at the next camp anyway; the fastest desert race trucks there ever were.

## Figures

| | Weight, kg | Engine | Power, kW at rpm | Top, km/h |
|---|---|---|---|---|
| Leek | 6,200 | 7.4 litres, six in a row, turbo diesel | 226 (307 hp) at 2600 | 138 |
| Grandad | 7,400 | 11 litres, six in a row, turbo diesel out of something younger | 270 (367 hp) at 2000 | 139 |
| Millepiedi | 9,400 | 13 litres, V8, turbo diesel | 330 (448 hp) at 2000 | 154 |
| Kitchen Sink | 9,800 | 12 litres, six in a row, turbo diesel | 353 (481 hp) at 1800 | 138 |
| **Daft** | 10,300 | **2 x 11.6 litres**, two sixes in a row with three turbos each, six in all; one drives the front axle, the other the rear | **1,490 (2 x 1,000 hp)** from 1600 to 2250 | **300** |

The four have 34 to 36 W for each kilogram with their crews, the Daft has 142. It is to do by its own engine what it does when it comes past on the salt, 76 m/s (170 mph; `test/stage/salt.test.ts`), and a box of this size could not: so its drag is that of something much lower. The longest straight there is 1.4 km, and the computer gets to 154 mph on it. Six long gears change under load (`through` in `tuning.ts`: three quarters of the pull get through, and the pressure stays up), and in a long bend its foot stays down (`liftStart`, `liftFull`, `liftStick`), where the usual help takes the power away from sixty miles an hour on. Before that the turbochargers were asleep half the time, and it was no quicker than a small hatchback.

In the terms of `CAR_SPEC` and `tuning.ts` (`mass` with a crew of two and their tools; limit, idle, launch, gear changes and torque stand in `machines.json`):

| | wheelbase, track | radius, tyre | mass | front | cg | yaw, pitch, roll inertia | spring | droop, bump | drag | brake | rearShare | speeds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Leek | 3.4, 1.86 | .6, .18 | 6400 | .52 | 1.25 | 19333, 20933, 7040 | 125000 | .136, .204 | 2.6 | 48000 | .55 | 14, 20, 36, 56, 82, 112, 142 |
| Grandad | 4, 1.88 | .6, .18 | 7600 | .48 | 1.2 | 30558, 32458, 8360 | 181000 | .112, .168 | 2.8 | 57000 | .5 | 12, 18, 32, 50, 76, 106, 138 |
| Millepiedi | 3.6, 2 | .63, .2 | 9600 | .4 | 1.25 | 42888, 45288, 10560 | 188000 | .136, .204 | 2.9 | 72000 | .6 | 14, 17, 27, 40, 58, 82, 112, 140, 165 |
| Kitchen Sink | 3.9, 2 | .63, .19 | 10000 | .47 | 1.55 | 43533, 46033, 11000 | 208000 | .128, .192 | 4 | 75000 | .5 | 12, 16, 28, 44, 66, 94, 122, 148 |

The Millepiedi has three axles, the physics two: the wheelbase runs to the middle of the hind pair, and both of them turn and move with that one.

Size with everything on it (long, wide with mirrors, high): Leek 5.5, 2.7, 3.3; Grandad 6.4, 2.9, 3.2; Millepiedi 6.7, 3.1, 3.0; Kitchen Sink 6.8, 3.1, 4.1; Daft 6.9, 3.2, 5.1 (its box 4.7).

Weight, power and speed of the four are typical of their classes, not of one truck. The Daft is made up. The trucks it salutes had about 1,200 hp and ten tonnes and did over 200, and they were under three metres high.

## What makes each one special

They drive like any other vehicle. What the fancy dress has that moves (scales, pans, feelers) moves by itself, on rough ground, and is only for the eye.

| | To drive | Sound |
|---|---|---|
| Leek | Short and quick on its feet, turns inside all the others, runs out of breath on the plain | A small busy six, 1-5-3-6-2-4, the quick whistle of one turbo |
| Grandad | Long nose, everything takes its time, but it never gets stuck: the most pull at the lowest revs | A slow deep six, straight gears that sing in every ratio |
| Millepiedi | The serious one: the fastest of the four on the straight and over holes, will not turn round in one go | V8 at 90 degrees, 1-5-4-2-6-3-7-8: a burble that grows into a drone |
| Kitchen Sink | Tall and heavy, sways like a boat. It has a spare for everything, and one feels each of them | A long-legged six, muffled by the house behind the cab |
| Daft | Turns like a building. Between corners nothing on four wheels has a right to be that quick, and nothing with that much roof | Two sixes a little apart in speed, so they beat against each other. Low roar, six turbos whistling an octave above, a great sneeze at every change |

## What they share

One tyre and one wheel in two sizes (.60 to .63 and, a fifth larger, .76), one axle with springs, dampers and rods, one frame, one engine with turbo (twice in the Daft), one mirror, one round lamp, one driver, one inside of a cab in the size of the smallest. That is about half of what one sees. Its own for each: the shape of the cab, the back and the joke. In the crates and in the kitchen each thing exists once and is set down many times.

Tried and left out: the Daft as a loaf-shaped delivery van and as a block of flats with balconies (`daft_sketch.py`). The flats are the funnier outline, but nobody would believe a road under them, and one could not see that it was built for sofas.

## Shapes and download sizes

```
bun art/trucks/leek.ts                             # as for the Daft; --shape leaves the pictures out, --count says where the triangles are
bun tools/carphotos.ts --cars leek --port <port>
```

| Truck | Near triangles | Middle triangles | Far triangles | Adds to the download |
|---|---:|---:|---:|---:|
| Daft | 103,727 | 28,243 | 8,366 | 0.35 MB |
| Leek | 127,099 | 36,765 | 9,608 | 0.37 MB |
| Grandad | 137,071 | 39,087 | 11,612 | 0.44 MB |
| Millepiedi | 152,717 | 47,471 | 12,122 | 0.39 MB |
| Kitchen Sink | 148,575 | 41,819 | 12,204 | 0.44 MB |
| Dafter | 99,813 | 29,617 | 8,296 | 0.39 MB |
| Market Day | 196,905 | 68,441 | 13,912 | 0.67 MB |
| Great-Grandad | 149,403 | 42,925 | 11,582 | 0.50 MB |
| Centopiedi | 167,031 | 55,213 | 13,986 | 0.45 MB |
| Soup Kitchen | 147,949 | 45,565 | 13,880 | 0.45 MB |

The last column estimates each truck’s size with `art/rx/weigh.ts`. It counts all four packed shapes and the texture files used only by that truck.

- `shape.ts` has the clay's formulas and cuts sheets out of them: `sheet` looks at a shape from one side and lays a skin between two outlines, so that a window is a clean hole with round corners. `facing` divides a round body among six such sheets. A wheel arch is a circle that is left out, never carved into the formula: along a carved edge no side is in charge, and the sheets fray. What a corner hides from the place a sheet starts at needs a sheet of its own (the cheeks of the Leek's snout).
- `parts.ts` has what they share: frame and running gear, portal axles, engine, tanks, mirrors, a cab with doors, panes and lining, and what one takes along: spare wheels, cans, chests, planks for sand, a winch, lamps on a bar, straps, canvas over hoops. `make` writes all files.
- `kit.ts` keeps the steering trim on the wheel and measures the seats' leather from the driver's eye. The Wades have tan leather and brass rings. The newer trucks have black vinyl and bright metal. The rolled wheel rims, lamp reflectors, switches and stitching show up close by.
- `wade.ts` makes the two Wades' bonnet fittings. `norrbo.ts` makes the Norrbos' lockers, spare wheel clamps and access ladders. The workshop ladder bends out past the spares. Both ladders measure their rungs on the finished rails at each distance.
- `sheets.json` says where each side lies on the truck's sheet of 4096 dots. `prints.py` prints them and `print.py` does the same for the two Plinths. The player picks all three colours. The number goes on the Dust Run card at play time.
- `fittings.py` shares the sheet with the dials. Oil and air sit to the right of the main pair on the sheet. The speedometer reads its scale from the needle in `materials.json`. It goes to 320 km/h on the two Plinths and 180 on the others. The wood grain, enamel names and reflective stripes use the spaces around the switches and registration plates. On the truck those parts use `plate`, so only the instruments light up in the dark.
- In Privateer the road rim colour lives in `rim.road`. The hinges, pulls and seams are part of the model so they stay when the paint is plain. Each flap carries its own bolts and weight. The Daft's reflective stripes and badge go with its lift when it comes off.
- **The Millepiedi's third axle** is `wheel_ML`, `wheel_MR`, `caliper_M*` and `axle_M`: they do what the last axle does. Tyre marks and dust come from the middle of the pair.
- **Not as in the table of figures above:** the weight lies lower (.70, .78, .84 and .78 m; at the heights of real ones they fall over in the first bend on tarmac), the gears lie closer together at the bottom and change up early enough to climb out of deep snow, and the axles let the box lean further than its springs would. The first number of `speeds` is the reverse gear.
- Dust Run brings them (docs/DUST-RUN.md): a medal on all eight stages with cars or with bikes gives the Grandad and puts a price on the Leek (20 coins), the Millepiedi (30) and the Kitchen Sink (35); gold on all eight with a truck gives the Daft. `tools/dust.ts` works out their medal times.

### Each has its ground

The computer drove all of them over the 29 roads and circuits and the first three stages in the desert, as well as it can. The Daft is ahead everywhere, by 4 % in the mountains and by 37 % on the salt. The four lie 1.6 % apart on average, 5.5 % at most (the Leek on the salt), and each of them wins somewhere:

| | Quickest of the four on | What does it (`tuning.ts`) |
|---|---|---|
| Leek | 13 roads: all six circuits, the mountains, wherever it is narrow | the most grip for its weight and the most lock |
| Kitchen Sink | 7: Glen Corrie, lava, rough gravel | `rough`: its long soft springs keep the wheels down, the rougher the better |
| Grandad | 6: dunes, sandstorm, dust and savanna | `rolling`: its tyres roll a fifth easier, which is worth most where the ground is soft |
| Millepiedi | 6: the salt, the island, the long straights | the smallest front for its power, and two more gears |

None of the four falls over on a flat road, whatever is done with the wheel, at any speed and with any level of help. The Daft does when the wheel is held right over for long, one way and then the other: from 140 km/h without help, from 60 with some of it, never with full help. The Dafter does so more easily, and never with full help either.

## In fancy dress

```
bun art/trucks/dressed/marketday.ts                # greatgrandad, centopiedi, soupkitchen
bun art/trucks/daft.ts --dressed                   # the Dafter
```

| In the garage | In the shed | Its trick, on the button of the horn |
|---|---|---|
| Daft | **Plinth Dafter** (`dafter`) | Two irons on its roof let off steam |
| Leek | **Kitami Market Day** (`marketday`) | Six bunches of leeks fly to the crowd, three to a side |
| Grandad | **Wade Great-Grandad** (`greatgrandad`) | He tips his cap |
| Millepiedi | **Brenta Centopiedi** (`centopiedi`) | A ripple runs from its head to its tail |
| Kitchen Sink | **Norrbo Soup Kitchen** (`soupkitchen`) | All pans clang together |

They are the clay as it was meant, with cabs and backs of their own on the same axles, frame and wheels. `TWIN` in `src/shared/dressed.ts` says whose brother each is: figures (`src/sim/trucks.ts`) and engine (`src/audio/trucks.ts`) exist once for both, so they drive alike to the last digit. Only the Dafter has got out of hand (`DAFTER` there): nine tons, a little more of everything, softer springs, a cannonade when the foot comes off. **A trick pushes nothing**, not even the Dafter; it is only for the eye and the ear (`src/sim/shed/trucks.ts`, `src/gfx/shed/trucks.ts`).

They stand in the shed like every other machine there, each with a small deed and a word of its own (docs/SHED.md), and have nothing to do with how one gets the serious ones. The shed is drawn half as large again round a truck (`roomFor` in `src/shared/shed.ts`), for its beams hang at four metres.

## The Daft in the game

```
bun art/trucks/daft.ts                             # three shapes, the block for shadows, car.json, materials and, with print.py, the pictures: assets/car/daft/
bun art/rx/weigh.ts daft                           # what it adds to the download
bun tools/carphotos.ts --cars daft --port <port>   # its photograph for the shelf
```

`kit.ts` holds what the other four use too: wheel, live axle, bent pipes, slabs, and mud that reaches as high as on a truck. Driver, steering wheel, gloves and needles come from the works cabin, the co-driver from the Pip (`seats` there), and so do all pictures but three: livery, lettering, dials. One sheet of 4096 dots holds the whole truck at .105 of the sheet to a metre; `daft.ts` and `print.py` share that number.

Two pieces are nodes of their own, because the career for grown-ups sells the Daft as a van and lets one build the rest: `twin` is the front engine with its turbo and chimney (in the Dafter with both of its chimneys), `lift` the tail lift. `lookOf` in `src/shared/privateer/parts.ts` says when they are left out.

**Driving one without winning it.** On the development server `http://127.0.0.1:<port>/?car=daft` lends it, `?car=daft&stage=savanna-1` goes straight to a road; on any page `game.lend('daft')` in the console does the same. From then on nothing is saved until the page is loaded again: no time, no medal, no coins, no setting. `leek`, `grandad`, `millepiedi` and `kitchensink` work in the same way.

### As somebody who comes past, and as a wreck

In Dust Run it does both (`legend` in `src/shared/dust.ts`, `src/game/passer.ts`): it is drawn like any other car on the road.

```ts
await world.rival({ id: 'daft', livery: { ...CAR_SPEC.daft.works, number: 17, wrap: 'none' }, metal: 0 });   // once, while the stage loads
scene.rival = { car, id: 'daft', livery, metal: 0, tyres: 'gravel', ringed: false, lights, horn, hornKind: 'own', events, jumped };   // every picture
```

- **Coming past:** let it drive. `createVehicle(stage, ground, 'daft')` with `createBot(stage, 1, 'daft')` gives a `car` that leans, hops and throws up dust by itself, and its chimneys smoke by its throttle and boost. On a flat plain it does about 290 km/h on gravel and 280 on firm sand, and needs kilometres for that: put it down already at speed, `place(s, d, true, 50)`. For a script instead of a driver fill `pos`, `quat`, `vel`, `speed`, `rpm` (700 to 2400), `throttle`, `boost` and for each wheel `spin`, `spinRate`, `contact`, `px`, `py`, `pz`. `horn: true` sounds the ship. Tell our own car about it with `vehicle.meet(car, 'daft')`, or one drives through it.
- **Its shadow first:** nothing to do, the block `car_proxy.glb` and the three shapes cast it. It is 5.1 metres high.
- **On its side:** the same call with a `car` that stands still. Heading `h`, lying on its right: `quat = [-sin(h/2) * k, sin(h/2) * k, -cos(h/2) * k, cos(h/2) * k]` with `k = Math.SQRT1_2`, and `pos` 1.3 metres above the sand (the box is 1.27 to each side; two chimneys go in). `contact` false on all wheels, or they leave marks; count up `spin` of all four and they turn. Everything on it stays as it is. Its wall on the ground is 2.5 by 6.4 metres on the side of the roof, from 1.5 to 4.75 metres from the wheels' ground line: give the drive a wall of its own there, the picture has none. For the driver with the cup of tea use somebody from the crowd, `floor` 2.6 metres up.
- One such truck in sight costs 8,400 triangles far off, 28,200 near and 103,700 close by.

### What does not fit

The Daft is 4.74 metres high at the box and 5.14 at the chimneys, 2.54 wide and 3.1 with its mirrors. The computer drove it over all 22 roads and the six circuits, carefully, well and very well, and twice round the island: it never fell over, stood still, left the road or knocked anything down. The narrowest road has 5.7 metres. Nothing on the old roads was changed for it.

- **Arches** at start and finish leave 3.5 metres. They are full of air, so for a truck they are pumped up to 6.2 (`roomOver` in `src/gfx/world.ts`).
- **The red gates** over the road in Sakura (one on the first road at 994 metres, twelve near the end of the second) leave 2.9 metres. It drives through their beams as if they were not there.
- **Strings of lights** in the Christmas villages and the bunting on the island hang at 4.7 to 5 metres and go through its chimneys. The drive notices none of it.
- **Leaves** reach over 10 metres of the first and 40 metres of the second road in Sakura. There the camera behind it also hangs between the blossoms for a few seconds; the one on the bonnet sees more.
- **Stickers** are measured for cars: the large ones find little free paint between lettering, chimneys and coolers.
