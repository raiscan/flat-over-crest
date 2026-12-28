# Motorbikes and trucks in clay

Shapes and figures to look at and to argue about: fourteen bikes (one of them a secret), four ordinary race trucks and the Daft. No game files in here.

**Three of them are in the game:** Billycan, Conker and Mousetrap, drawn in `art/range/` and described in `docs/SHED.md`. They stand in the garage, and what stands there has nothing on it that is only a gag: the tank has the shape of a horse chestnut, of a camping can, of a wedge of cheese, and is a tank. The clay here is older than that rule and still wears handle, spikes and holes.

They are meant for the base in `feature/shed`: read there `docs/SHED.md`, "The motorcycles". The finished bikes are drawn in TypeScript on top of `cycle()` in `art/range/motorcycle.ts`. **The clay here only decides what they look like**, and gives the figures in the terms of those files.

**The rule for all of them** is that of `../rx_clay`: the joke is built into a real part of the machine. It is not an object stuck onto it. At second glance one smiles.

```sh
sh art/bikes/make.sh billycan                                    # shape and pictures: shots/bikes/billycan/side.jpg, front34.jpg
sh art/bikes/make.sh billycan,conker 900 side,left,rear34        # several, small; other views: front, back, top, low34, engine, nose, tail, high; with an L behind it from the left: front34L
KEEP=1 sh art/bikes/make.sh billycan 1600 side --rider           # do not build it again; somebody in the saddle; --pillion: two of them (Conker); --colour: painted
sh art/bikes/lineup.sh [--rider] [--colour]                      # everything at one scale: shots/bikes/lineup.jpg, trucks.jpg
python3 art/bikes/figures.py                                     # writes the tables between the marks below from the shapes and machines.json
```

- `bikekit.py`: what the bikes share, on top of `../rx_clay/claykit.py` and `../shell/skin.py`, and a rider of 1.78 m who is the same everywhere. `truckkit.py`: wheels, axles, springs, frame, engine, cab, lamps and mirrors of the trucks. One file for each machine.
- A name like `slider/alu` means node `slider`, material `alu`. What moves by itself has a node of its own: `wheel_F`, `slider` (goes up and down with the front wheel), `steer`, `swing`, `shock`, `wheel_R`, `chain`; on the trucks `scales`, `pans`, `feeler_L`, `segment_1` to `segment_6`. The rider is the node `rider` and is left out unless one asks for him. Truck drivers are always there.
- `side` is exact: a lens without perspective, square from the right. Clay is metres, x right, y nose, z up. Their files count y up and z backwards from the middle: so do the tables below.

## The bikes

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| 1 | **Tanigawa Billycan** | 1977 | One big cylinder, one big kick. Good for the desert, and for tea. | The polished tank is a camping can: wire handle, wooden grip |
| 2 | **Hollbach Elbows** | 1981 | One cylinder on each side. Mind the gateposts. | Each cylinder wears a stitched leather patch |
| 3 | **Honcho Lighthouse** | 1988 | Tall, striped and full of petrol. Bring a ladder. | Red and white bands, one big lamp on top, a gallery with a rail; the air goes in at the door |
| 4 | **Kitami Conker** | 1971 | Small, brown and shiny. It leaves a little blue cloud. | The tank is a horse chestnut with its pale patch, the oil tank is the spiky shell |
| 5 | **Norrbo Mousetrap** | 1983 | Nothing. Nothing. Nothing. SNAP. | The tank is a wedge of cheese; the spring is far too big |
| 6 | **Kitami Teaspoon** | 1967 | A very small engine with fourteen gears. You will need them all. | From the side it is a teaspoon; the gearbox has a rib for each gear and is bigger than the engine |
| 7 | **Saetta Organetto** | 1975 | Six cylinders, six pipes. It only knows loud hymns. | The silencers are organ pipes: three lengths, each with a brass mouth |
| 8 | **Honcho Settee** | 1988 | Two armchairs, a radio and a lamp to read by. It even goes backwards. | The pillion has a buttoned leather armchair and a standard lamp |
| 9 | **Grumbold Carry-On** | 2022 | Two suitcases and no holiday. It races anyway. | The side boxes are cabin suitcases with ribs, straps, a label and little wheels |
| 10 | **Grumbold Long Weekend** | 1972 | The front wheel arrives on Friday. You arrive on Monday. | Two metres of fork; seat and backrest are a striped deckchair |
| 11 | **Tuppence Kettle** | 1912 | Put the kettle on. Wait. Now hold on. | The boiler is a copper kettle with spout and lid; the frame is its handle |
| 12 | **Wade Full English** | 2004 | Two eggs, three sausages, 2.3 litres. Don't ride it on an empty stomach. | Breakfast: eggs for lamps, sausages for silencers, a tin of beans for a tank, bacon over the wheels, mushrooms for mirrors, a tomato for a tail lamp, and a plate with knife and fork to lean on |
| 13 | **Norrbo Boil Wash** | 1990 | No pistons. Just a very fast spin. Mind your socks. | A washing machine: the round glass door with the rotor tumbling behind it, a sock in the seal, the powder drawer for the air, ribbed drain hoses, the dial at the back |

### The secret one

**Not in any list a player sees**, not in the garage, not under a sheet, not with a question mark. Nobody is told beforehand.

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| | **Honcho Toaster** | 1997 | Four slices, 500 cc. Sooner or later it pops you out. | The tank is a chrome toaster: four slices stand in its slots right under the rider's chin, lever and dial on its side, crumbs in the saddle and round the four pipes. The co-driver's seat is a slice with a bite out of it |

It is the prize for gold on all eight stages of the Dust Run with a bike. The event does not exist yet; this is only written down here. It is the fastest bike of all and the hardest machine in the game to ride. When it throws its rider off, that is the ping as well.

## The trucks

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| 14 | **Kitami Leek** | 1986 | Straight from the field. Then across the next one. | The small one, the Turnip's big brother: its back is a market stall with awning, crates and scales |
| 15 | **Wade Grandad** | 1954 | Older than the road. He knows a short cut. | Spectacles for lamps, a moustache for a bumper, a flat cap for a roof, a thermos flask for the air |
| 16 | **Brenta Millepiedi** | 1987 | Six wheels. It feels like more. | A millipede: feelers, eyes on the forehead, a body in segments |
| 17 | **Norrbo Kitchen Sink** | 1985 | It takes everything along. Guess what else. | The service truck. The side is open: sink, cooker, pans that swing, wheels on the roof |
| 18 | **Plinth Daft** | 1988 | It moves sofas. It is also overtaking you. | A removal van with two of everything: engines, coolers, scoops, pairs of chimneys, ironing boards. A sofa in the back, gold wheels |

New makers: **Grumbold** (large, loud, two cylinders) and **Plinth** (large, square). All the others are in the game already.

What each salutes, in general terms: (1) the big desert singles of the late 1970s; (2) the flat twins of the early desert rallies; (3) the tall works twins of the late 1980s; (4) the first two-stroke trail bikes; (5) the five-hundred two-stroke crossers of the early 1980s; (6) the tiny grand prix racers of the 1960s, with the full fairings of ten years earlier; (7) the six-cylinder road bikes of the 1970s; (8) the full-dress tourers with six cylinders; (9) today's racing baggers; (10) the choppers of the early 1970s; (11) the steam velocipedes; (12) the biggest triple that was ever sold; (13) the few road racers with a rotary engine around 1990; (14) the small four-wheel-drive lorries that finish desert races ahead of big ones; (15) the bonneted lorries of the 1950s that private teams still entered decades later; (16) the six-wheeled works racers of the 1980s; (17) the assistance trucks that race because they must be at the next camp anyway; (18) the fastest desert race trucks there ever were; the secret one the 500 cc two-stroke racers of the 1990s.

**Beside the machines that are there already.** The rally bike in the shed has two lamps one above the other in a clear tower. The Lighthouse had that too in its first clay; now it has one lamp, a gallery and a door. The Billycan and the Conker are nearest to that bike in kind; the outline (low, round lamp, long flat saddle, no nose) keeps them apart. The Kettle whistles with the horn that the Teatime has.

## Plain figures

Weight: ready to go with a full tank, without anybody on it. Speed: where the air stops it, reckoned with the `drag` below, or the last gear where that ends first.

| | Weight, kg | Engine | Power, kW at rpm | Top, km/h |
|---|---|---|---|---|
| Billycan | 155 | 499 cc, one cylinder, 4-stroke, air | 24 at 6500 | 138 |
| Elbows | 205 | 798 cc, flat twin, 4-stroke, air | 37 at 6500 | 160 |
| Lighthouse | 240 (59 litres) | 780 cc, V-twin, 4-stroke, water | 55 at 7000 | 185 |
| Conker | 108 | 174 cc, one cylinder, 2-stroke, air | 12 at 7500 | 112 |
| Mousetrap | 113 | 488 cc, one cylinder, 2-stroke, air | 41 at 6500 | 138, by its gears |
| Teaspoon | 64 | 49.8 cc, two cylinders, 2-stroke | 12.9 at 17300 | 176 |
| Organetto | 285 | 1400 cc, six in a row, 4-stroke, air | 89 at 8000 | 225 |
| Settee | 395 | 1520 cc, flat six, 4-stroke, water | 74 at 5200 | 180 |
| Carry-On | 281 | 2100 cc, V-twin 45 degrees, 4-stroke, air | 123 at 6600 | 260 |
| Long Weekend | 255 | 1207 cc, V-twin 45 degrees, 4-stroke, air | 43 at 5200 | 150 |
| Kettle | 165 with water and coal | steam, two cylinders, pushes both ways | 5 at 600 | 78 |
| Full English | 335 | 2300 cc, three in a row lengthwise, 4-stroke, water, shaft | 105 at 5750 | 215 |
| Boil Wash | 145 | two rotors, 600 cc by the way they are counted, water | 125 at 11500 | 300 |
| *Toaster* | 140 | 499 cc, V4, 2-stroke, water | 139 at 12600 | **315** |
| Leek | 6,200 | 7.4 litres, six in a row, turbo diesel | 220 (300 hp) at 2600 | 138 |
| Grandad | 7,400 | 11 litres, six in a row, turbo diesel out of something younger | 237 (320 hp) at 2100 | 137 |
| Millepiedi | 9,400 | 13 litres, V8, turbo diesel | 382 (500 hp) at 1900 | 162 |
| Kitchen Sink | 9,800 | 12 litres, six in a row, turbo diesel | 347 (460 hp) at 1900 | 140 |
| **Daft** | 12,000 with sofa | **2 x 17 litres**, two sixes in a row, four turbos | **1,490 (2 x 1,000 hp)** at 2000 | **218** |

The four have between 31 and 40 W for each kilogram with their crews, the Daft has 122. It needs them: 1,200 hp, about the most such trucks had, would leave a box of this size at 180 km/h. For well over 200 it takes two thousand. That is the punch line, and the sum is right.

Truck torque, Nm at rpm:

| | Curve |
|---|---|
| Leek | 800: 520, 1100: 760, 1400: 930, 1700: 960, 2000: 930, 2300: 880, 2600: 808, 2800: 640 |
| Grandad | 700: 780, 1000: 1060, 1300: 1220, 1500: 1240, 1800: 1200, 2100: 1080, 2250: 990, 2400: 760 |
| Millepiedi | 800: 1050, 1100: 1700, 1400: 2050, 1600: 2080, 1900: 1920, 2100: 1690, 2300: 1470, 2500: 1100 |
| Kitchen Sink | 700: 1150, 1000: 1750, 1300: 2060, 1500: 2080, 1700: 1950, 1900: 1720, 2000: 1615, 2300: 1100 |
| Daft, both engines | 800: 2600, 1100: 5200, 1400: 7600, 1600: 7900, 1800: 7500, 2000: 7120, 2200: 6460, 2400: 4900 |

Size with everything on it (long, wide with mirrors, high): Leek 5.5, 2.7, 3.4; Grandad 6.5, 2.9, 3.3; Millepiedi 6.9, 3.1, 3.5 with its feelers; Kitchen Sink 6.8, 3.2, 4.4; Daft 7.5, 3.2, 5.8 (its box 4.7).

## In the terms of the game's files

<!-- figures -->

**Weight and springs** (`chassis`, `steering`; `mass` with a rider of 75 kg; inertias and dampers are theirs, scaled by weight and size)

| | After | mass | front | cg | belly | yaw, pitch, roll inertia | spring, compression, rebound | droop, bump | drag | brake, frontBias | lock | leans to, degrees |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Billycan | puddle | 230 | .46 | .58 | .2 | 71, 89, 27 | 10159, 655, 989 | .06, .117 | .36 | 2530, .68 | .5 | 45 |
| Elbows | puddle | 280 | .47 | .56 | .19 | 93, 115, 31 | 11866, 781, 1179 | .063, .122 | .37 | 3360, .7 | .48 | 43 |
| Lighthouse | puddle | 315 | .47 | .66 | .305 | 120, 149, 49 | 8820, 714, 1078 | .095, .185 | .35 | 4100, .72 | .48 | 45 |
| Conker | puddle | 183 | .45 | .55 | .19 | 50, 63, 19 | 11712, 627, 947 | .042, .081 | .34 | 1830, .65 | .55 | 45 |
| Mousetrap | puddle | 188 | .47 | .64 | .3 | 64, 80, 27 | 4832, 408, 616 | .104, .201 | .36 | 2630, .72 | .5 | 48 |
| Teaspoon | puddle | 139 | .5 | .44 | .105 | 30, 37, 9 | 13622, 589, 890 | .027, .053 | .092 | 1530, .72 | .32 | 45 |
| Organetto | margherita | 360 | .47 | .55 | .16 | 118, 147, 39 | 27537, 1349, 2037 | .035, .068 | .31 | 4500, .72 | .5 | 40 |
| Settee | margherita | 470 | .46 | .52 | .155 | 208, 257, 45 | 30081, 1611, 2432 | .042, .081 | .5 | 5640, .66 | .55 | 36 |
| Carry-On | puddle | 356 | .5 | .58 | .165 | 152, 188, 43 | 23754, 1246, 1881 | .04, .078 | .27 | 5520, .74 | .42 | 50 |
| Long Weekend | margherita | 330 | .34 | .42 | .19 | 280, 346, 20 | 67443, 2021, 3052 | .017, .033 | .5 | 1980, 0 | .6 | 28 |
| Kettle | margherita | 240 | .45 | .6 | .15 | 83, 103, 31 | 49050, 1470, 2219 | .007, .013 | .4 | 1200, 0 | .6 | 32 |
| Full English | margherita | 410 | .49 | .5 | .165 | 182, 226, 36 | 28574, 1466, 2214 | .038, .074 | .42 | 4920, .68 | .5 | 38 |
| Boil Wash | puddle | 220 | .51 | .56 | .125 | 66, 82, 24 | 14680, 770, 1162 | .04, .078 | .19 | 3410, .76 | .4 | 52 |
| Toaster | puddle | 215 | .52 | .55 | .11 | 64, 79, 23 | 13760, 737, 1112 | .042, .081 | .182 | 3440, .78 | .38 | 55 |

**Engine** (`drive`; `speeds` begins with reverse, as theirs do: the bikes that have none are pushed with the feet)

| | limit | idle, launch, shiftDown, shiftUp, resume | speeds | torque, every 1000 rpm from 0 |
|---|---|---|---|---|
| Billycan | 7000 | 1200, 3200, 3600, 6400, 6700 | 14, 50, 75, 101, 126, 148 | 16.1, 22.7, 29.5, 34.5, 37, 38.6, 37, 28, 28 |
| Elbows | 7200 | 950, 3200, 3400, 6700, 6950 | 14, 62, 95, 131, 163, 189 | 26, 36.7, 46, 52.5, 55.7, 57, 55.5, 47.7, 45 |
| Lighthouse | 8000 | 1300, 3800, 4300, 7600, 7800 | 15, 70, 104, 138, 170, 200 | 34, 45, 55, 66, 74, 78, 78, 75, 60, 60 |
| Conker | 8200 | 1300, 4500, 5000, 7700, 7900 | 10, 36, 55, 75, 96, 116 | 3.7, 4.9, 6, 8.5, 10.5, 13, 15.2, 15.4, 11.5, 10 |
| Mousetrap | 7200 | 1500, 4600, 4600, 6700, 6950 | 14, 62, 85, 110, 140 | 15, 19, 22, 28, 41, 61, 63, 47, 42 |
| Teaspoon | 18000 | 6000, 15500, 15900, 17450, 17600 | 6, 67, 73, 79, 85, 92, 99, 106, 114, 122, 131, 141, 152, 164, 177 | 1.2, 1.3, 1.4, 1.5, 1.5, 1.6, 1.7, 1.8, 1.8, 1.9, 2, 2.4, 2.8, 3.2, 4.1, 5.3, 6.5, 7.2, 5.5, 5.5 |
| Organetto | 8800 | 1000, 3000, 4200, 8200, 8500 | 14, 92, 137, 178, 214, 246 | 48, 68, 87, 102, 110, 115, 118, 115, 106, 86 |
| Settee | 5800 | 800, 1800, 2300, 5400, 5600 | 1, 70, 106, 143, 180, 218 | 65, 105, 128, 143, 150, 139, 112 |
| Carry-On | 7200 | 1200, 3000, 4300, 6800, 7000 | 14, 110, 150, 188, 224, 258, 290 | 102, 134, 165, 190, 210, 210, 193, 159, 150 |
| Long Weekend | 5700 | 750, 1800, 2100, 5100, 5400 | 12, 72, 104, 142, 172 | 43, 70, 88, 95, 90, 81, 65 |
| Kettle | 850 | 0, 0, 0, 850, 850 | 30, 114 | 215, 200, 170, 140, 117, 97, 80, 65, 49, 40 |
| Full English | 6500 | 850, 1800, 2100, 6100, 6300 | 14, 80, 118, 156, 190, 225 | 102, 165, 192, 198, 193, 183, 164, 140 |
| Boil Wash | 12500 | 2500, 6500, 8600, 11900, 12200 | 14, 112, 150, 188, 226, 264, 308 | 30, 34, 39, 43, 48, 59, 70, 81, 92, 101, 107, 106, 95, 80 |
| Toaster | 13400 | 3000, 9000, 10000, 12900, 13150 | 14, 120, 160, 198, 236, 276, 320 | 17, 19, 22, 24, 26, 28, 36, 45, 55, 73, 94, 106, 107, 92, 70 |

**Shape** (`FRAME` and `CAR_SPEC`; heights and places behind the middle, as in their files)

| | rake | pivot | grip | wheelbase | radius, tyre | rear | size | eye | trail |
|---|---|---|---|---|---|---|---|---|---|
| Billycan | .515 | [.372, .205] | [.36, 1.132, -.177] | 1.42 | .347, .041 | [.325, .054] | [.84, 1.35, 2.16] | [0, 1.62, .01] | .133 |
| Elbows | .489 | [.435, .17] | [.39, 1.21, -.18] | 1.465 | .347, .042 | [.33, .059] | [.91, 1.43, 2.25] | [0, 1.64, .05] | .126 |
| Lighthouse | .489 | [.465, .205] | [.38, 1.29, -.187] | 1.57 | .35, .046 | [.345, .07] | [.87, 1.55, 2.32] | [0, 1.75, .08] | .116 |
| Conker | .506 | [.342, .19] | [.35, 1.083, -.183] | 1.34 | .34, .037 | [.318, .047] | [.81, 1.28, 2.05] | [0, 1.58, .02] | .126 |
| Mousetrap | .48 | [.452, .19] | [.365, 1.237, -.208] | 1.49 | .347, .042 | [.337, .064] | [.84, 1.25, 2.27] | [0, 1.69, -.14] | .118 |
| Teaspoon | .436 | [.282, .225] | [.123, .655, -.243] | 1.19 | .285, .027 | [.288, .031] | [.44, .89, 1.99] | [0, 1.03, -.15] | .083 |
| Organetto | .471 | [.335, .215] | [.32, 1.052, -.19] | 1.46 | .326, .05 | [.338, .061] | [.88, 1.28, 2.17] | [0, 1.55, -.07] | .108 |
| Settee | .524 | [.335, .3] | [.35, 1.034, -.11] | 1.69 | .32, .065 | [.331, .08] | [1.07, 1.86, 2.61] | [0, 1.55, .19] | .133 |
| Carry-On | .445 | [.35, .315] | [.375, 1.108, -.374] | 1.66 | .3, .06 | [.332, .099] | [.86, 1.25, 2.4] | [0, 1.49, -.12] | .105 |
| Long Weekend | .89 | [.33, 1.17] | [.33, 1.497, .43] | 2.34 | .345, .038 | [.33, .075] | [.84, 1.69, 3.19] | [0, 1.35, .75] | .275 |
| Kettle | .419 | [.355, .75] | [.32, 1.09, -.016] | 1.5 | .355, .032 | [.355, .034] | [.69, 1.14, 2.26] | [0, 1.69, .14] | .103 |
| Full English | .559 | [.345, .33] | [.425, 1.088, -.159] | 1.695 | .336, .075 | [.323, .12] | [.99, 1.3, 2.41] | [0, 1.55, .19] | .152 |
| Boil Wash | .41 | [.4, .21] | [.232, .821, -.285] | 1.4 | .3, .06 | [.318, .091] | [.55, 1.11, 2.04] | [0, 1.38, -.21] | .098 |
| Toaster | .393 | [.395, .2] | [.232, .821, -.285] | 1.39 | .3, .06 | [.325, .095] | [.55, 1.08, 2.01] | [0, 1.36, -.23] | .092 |

**The trucks** (`CAR_SPEC` and `tuning.ts`; `mass` with a crew of two and their tools; `diesel: true`; idle, launch, shiftDown, shiftUp, resume and the limit stand in `machines.json`)

| | wheelbase, track | radius, tyre | mass | front | cg | yaw, pitch, roll inertia | spring | droop, bump | drag | brake | rearShare | speeds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Leek | 3.4, 1.86 | .6, .18 | 6400 | .52 | 1.25 | 19333, 20933, 7040 | 125000 | .136, .204 | 2.6 | 48000 | .55 | 14, 20, 36, 56, 82, 112, 142 |
| Grandad | 4, 1.88 | .6, .18 | 7600 | .48 | 1.2 | 30558, 32458, 8360 | 181000 | .112, .168 | 2.8 | 57000 | .5 | 12, 18, 32, 50, 76, 106, 138 |
| Millepiedi | 3.6, 2 | .63, .2 | 9600 | .4 | 1.25 | 42888, 45288, 10560 | 188000 | .136, .204 | 2.9 | 72000 | .6 | 14, 17, 27, 40, 58, 82, 112, 140, 165 |
| Kitchen Sink | 3.9, 2 | .63, .19 | 10000 | .47 | 1.55 | 43533, 46033, 11000 | 208000 | .128, .192 | 4 | 75000 | .5 | 12, 16, 28, 44, 66, 94, 122, 148 |
| Daft | 4.1, 2.04 | .76, .25 | 12200 | .48 | 1.6 | 63287, 66337, 13420 | 226000 | .144, .216 | 5.3 | 91500 | .5 | 18, 34, 58, 88, 122, 160, 196, 236 |

<!-- end of figures -->

Notes for whoever builds them:

- `torque` has an entry every 1000 rpm and needs one beyond the limit: the game reads the next one too, and falls over its own feet without it. An entry every 1000 is too coarse for three kinds: the trucks (their whole life is between 800 and 2500), the Kettle (its row above is every **100** rpm, at the wheel itself) and, at the other end, the Teaspoon, whose power begins and ends within 2000 rpm. A `step` in `drive` would do for all.
- `rider()` knows two leans, .68 and .87 radians, and two tricks. Eleven bikes want a small record instead: how far it leans, how strongly the wheelie pulls, which trick.
- One `spring` serves both ends. The Long Weekend and the Kettle have none behind: their figure is stiff and the front is drawn softer than it is.
- The **Kettle** fits `electric` better than `drive`: full pull from a standstill, no gears, and `surge` is its steam: about 25 seconds of all it has, 60 to boil again, after that a third.
- The **Millepiedi** has three axles, the physics two. The wheelbase in the table runs to the middle of the hind pair; both of them turn and move with that one.
- The trucks need nothing new in the physics otherwise: four wheels, `rearShare` about half, tall `cg`. The Daft leans in bends until one looks away; `antiRollFront` and `antiRollRear` about 90000 to start with.

## What `cycle()` draws already, and what is missing

For every bike it can do: two wheels with crossed spokes or pressed discs, a straight fork at any rake, bars to the grips, levers, a stand, the rider in three shapes, the flat stand-in. It asks `id === 'puddle'` in many places (rims of 21 and 18 inches, blocks on the tyres, brake discs, width and height of the fork legs, clothes). Those must become entries of `FRAME` first: `rims`, `blocks`, `legs`, `brakes`, `clothes`.

| | After | There already | Missing |
|---|---|---|---|
| Billycan | Puddle Jumper | nearly all: wheels, fork, finned barrel, chain | drum brakes, a spring leg on each side, wire and grip on the tank |
| Conker | Puddle Jumper | the same | the same, a fan of ribs for the head, spikes (small lathes) |
| Mousetrap | Puddle Jumper | the same, its single spring too | hollows in the tank: `shell()` cannot, a few sunk lathes can; no lamps |
| Elbows | Puddle Jumper | wheels, fork, one brake disc | **two cylinders** lying across; **shaft**: one thick arm on the right, no chain |
| Lighthouse | Puddle Jumper | wheels, fork, chain, screen | **two cylinders** in a V; a **fairing** that stands still while the bars turn (theirs turns with them); bands in `bike_print.py` |
| Teaspoon | a third kind | chain, rider's bones | thin 18-inch rims, a **fairing** over the front wheel with openings, a rider who lies down (77 degrees), bars below the top of the fork |
| Organetto | Margherita for the road, wheels of the Jumper | fork, bars, chain | road tyres on 18-inch rims, six cylinders and six pipes (`rail()` does those), two discs in front |
| Settee | Margherita | fork behind the fairing | cast wheels, a **fairing** in two pieces, **panniers** and box, a **passenger** (the Sidekick's outfits have one, the solo bikes no seat for him), flat six |
| Carry-On | Jumper for the balance | bars, chain | cast wheels, a very wide hind tyre (`rear` does that), fork with the thick tubes on top, **panniers**, the big V |
| Long Weekend | Margherita (no wheelie) | rake goes through `stem()` | **a long fork**: its legs are cut off at a fixed height; high bars, no moving arm behind, a rider who leans back 21 degrees with his feet ahead |
| Full English | Margherita for the road | fork behind the eggs | cast wheels, a very wide hind tyre, fork with thick tubes on top, **shaft** as for the Elbows, three cylinders lengthwise, sausages (`rail()` with fat stations) |
| Boil Wash | a third kind, with the Teaspoon | chain | cast wheels, **fairing** that stands still, a rider who lies down, a rotor that turns (a node of its own, `rotor`, a third as fast as the engine), glass over it |
| *Toaster* | the same third kind | the same | the same, four pipes, slices as nodes `slice_1` to `slice_4` and `lever` |
| Kettle | Margherita (no wheelie) | wheels with spokes, saddle rider | a fork of flat blades with a spring above, puffs of steam, a voice without an engine |

Good order to build them in: Billycan, Conker, Mousetrap (each adds little), then Elbows and Lighthouse (the V and the shaft), then the V of the two Grumbolds, then the rest. The big V is one drawing for both.

The trucks are ordinary cars to the game, only large. They can be drawn with `press.ts` as well; the clay is all lathes, boxes, tubes and rounded boxes.

## What makes each one special to ride

The horn does the trick, as with everything in the shed. At most one each.

| | On the road | Trick |
|---|---|---|
| Billycan | Pulls from nowhere, one thump at a time. Soft and forgiving, brakes by appointment | Brew: the lid of the can lifts, a cloud of steam |
| Elbows | Low weight in spite of its size. Rocks sideways when one opens the throttle standing. The cylinders set down first in a deep lean, at 43 degrees | Elbow: a nudge to the side, half a metre, as in a queue |
| Lighthouse | Calm over holes that stop the others. Heavy at the top, livelier every ten kilometres | Beam: a fog horn, and the lamp sweeps once round |
| Conker | The first bike for anybody. Slides early, slowly, and always comes back | Bonk: two conkers on strings, tock tock |
| Mousetrap | Asleep below 4500, then everything within 800 turns. Not for the first day | Snap: the wheelie, but it comes at once and twice as hard |
| Teaspoon | A gear every second. 64 kg, stops like a leaf, blows about like one | Stir: a spoon in a cup; it changes down four gears at once |
| Organetto | Smooth as a sewing machine, wide as a wardrobe. Pulls hard in any gear, turns in slowly, then stays. The wide engine touches down at 40 degrees | Hymn: a full chord on six pipes |
| Settee | 395 kg that vanish at walking pace. Low, long, touches down early, never gets tired | Radio: the lamp goes on and a dance band plays for ten seconds |
| Carry-On | Everything a race bike has, only twice as heavy. Leans to 50 degrees, drinks its brakes | Handles: both pop up, a bell rings as at a gate |
| Long Weekend | Straight on it is a sofa. Hairpins are booked in advance | Recline: the deckchair goes back one notch. Again: one more |
| Kettle | No gears and no clutch. Strongest from a standstill. Steam runs short on a long hill and comes back downhill | Whistle: the kettle's, and the lid rattles |
| Full English | Pulls from walking pace in any gear and twists the whole bike to the right as it does. Heavy, honest, scrapes its pegs at 38 degrees | Sizzle: the sausages spit, two seconds of all 200 newton metres |
| Boil Wash | Smooth as nothing else, no engine braking, thirsty. Quick to turn, quick at everything | Spin: the drum screams up, flames from both hoses, a push |
| *Toaster* | Nothing below 9000, then a switch. No engine braking, no forgiveness: sliding out of a bend with the throttle open throws the rider over the top | Ping: four slices fly up. A fall is a ping too |
| Leek | Short and quick on its feet, turns inside all the others, runs out of breath on the plain | Two for one: a few leeks fly off to each side, for the crowd |
| Grandad | Long nose, everything takes its time, but he never gets stuck: the most pull at the lowest revs | Cap: he tips it. The peak goes up and down once |
| Millepiedi | The serious one: the fastest of the four on the straight and over holes, will not turn round in one go | Wave: a ripple runs through the segments from front to back, a small hop with it |
| Kitchen Sink | Tall and heavy, sways like a boat. It has a spare for everything, and one feels each of them | Dinner: the pans clang together |
| Daft | Turns like a building. Between corners nothing on four wheels has a right to be that quick, and nothing with that much roof | Kettle on, both of them: four chimneys spit fire, two irons steam, and for three seconds all two thousand horses pull at once |

## The co-driver rides pillion

With a co-driver chosen, somebody sits behind, holds on to the rider and reads the pacenotes from the rider's back, where they are pinned. It weighs nothing in the figures: times must not depend on who sits there. `pillion()` in `bikekit.py` draws it; the Conker has one.

| | Where |
|---|---|
| Billycan, Elbows, Lighthouse, Conker, Mousetrap, Organetto | On the back of the saddle or on the rack behind it, squeezed if need be. The Mousetrap's trap is right behind them |
| Teaspoon | On the flat end of the handle. There is a small pad |
| Settee | In the armchair, with the lamp on, legs crossed |
| Carry-On | Astride the two suitcases, a foot on each |
| Long Weekend | Standing on the back axle, both arms over the top of the deckchair |
| Kettle | On the rack, with the coal and the shovel. Somebody has to feed it |
| Full English | On a slice of black pudding, the plate as a backrest |
| Boil Wash | On a folded towel on the box, a drain hose on either side to hold on to |
| *Toaster* | On a slice of toast. Somebody has had a bite |

## How they sound

| | |
|---|---|
| Billycan | One cylinder, four-stroke: a beat every second turn, deep, dry, uneven at tickover. Rattle of the valve gear on top |
| Elbows | Two, four-stroke, 360 degrees apart, so an even beat of one a turn. Soft, a little agricultural, a gear whine from the shaft |
| Lighthouse | Two, four-stroke, V with offset crank pins, fires at 235 and 485 degrees: a loping gallop, hoarse at the top |
| Conker | One, two-stroke: ring-a-ding at tickover with missed beats, then a clean buzz |
| Mousetrap | One, two-stroke, huge: slow pops like a drain, then a tearing howl all at once when the pipe comes in |
| Teaspoon | Two small two-strokes, 180 degrees apart, 580 bangs a second: a wasp in a tin. The note hardly changes, the gears do |
| Organetto | Six in a row, 1-5-3-6-2-4, even every 120 degrees: silk, then a tenor. Three notes from each side |
| Settee | Flat six, every 120 degrees, well muffled: a hum with tyre noise. Whirr of an electric motor in reverse |
| Carry-On | Two on one crank pin at 45 degrees, fires at 315 and 405: uneven, a hard flat bark at racing revs |
| Long Weekend | The same rhythm, slower, open pipes, a hiccup at tickover |
| Kettle | No engine note: four soft chuffs a turn that run together into a rush of air, clank of the rods, the fire breathing |
| Full English | Three in a row, 1-2-3 every 240 degrees, very slow and very large: a tractor with manners, then a growl. Shaft whine |
| Boil Wash | Two rotors, a bang every half turn of the shaft, no valves: a tearing brrrap with no gaps in it, flat and very loud, pops and flames off the throttle |
| *Toaster* | Four, two-stroke, two and two nearly together: a hard uneven rasp, a chainsaw choir that jumps an octave when the pipes come in. Silence when the throttle shuts |
| Leek | A small busy six, 1-5-3-6-2-4, quick whistle of one turbo. Crates rattle |
| Grandad | A slow deep six, gears that sing in every ratio, a cough at each change |
| Millepiedi | V8 at 90 degrees, 1-5-4-2-6-3-7-8: a burble that grows into a drone; many tyres |
| Kitchen Sink | A long-legged six, muffled; over every hole a drawer of cutlery |
| Daft | Two sixes a little apart in speed, so they beat against each other. Low roar, four turbos whistling an octave above, a great sneeze at every change |

## How sure

- **Sure**, within about five per cent of what comparable machines had in tests and sales papers: Billycan, Elbows, Conker, Settee, the engine of the Long Weekend; power, revs, speed and number of gears of the Teaspoon; weight of the Carry-On (it is the least their rules allow).
- **Fairly sure:** Organetto (1400 cc by wish; the big sixes of the time had 1000 to 1300 cc, and its figures carry on from there), Lighthouse, Mousetrap (sources for the power of such crossers run from 37 to 50 kW, for the clearance up to .35), weight of the Teaspoon; weight, power and speed of the four trucks, which are typical of their classes and not of one truck.
- **Guesses:** every torque curve away from its top (drawn through known tops in the shape such engines have); the power of the Carry-On (the teams do not tell; road engines tuned like that give 110 to 135 kW); chassis of the Long Weekend; the whole Kettle. That one is reckoned: two cylinders of 50 x 124 mm at 14 bar pull with 610 newtons from a standstill, then the small boiler runs out of steam at about 5 kW. The best real one before 1900 did about 64 km/h.
- **Full English:** power, torque and weight as in the sales papers of such a triple. **Boil Wash:** power and revs are those of a much later racer with this kind of engine; the machines of 1990 had about a fifth less. Its weight is fairly sure, its `drag` a guess, so the 300 is a sum and not a record. **Toaster:** weight, power and revs are fairly sure for the late 1990s, the curve below 9000 is a guess, and the speed is a sum again; the real ones did a little over 300.
- **Reckoned, not measured:** all `drag`, inertias, springs and dampers, and `front` and `cg` with a rider. They are a place to start driving from.
- **The Daft** is made up. The trucks it salutes had about 1,200 hp and ten tonnes and did over 200, but they were under three metres high.

## What they may weigh

Up to about 1 MB where one can see it, and less where not. The two solo bikes in the shed take 2 MB each unpacked, of which the big half is the detailed model; the tyre, metal and saddle textures in their folders are the same files and could be shared.

- **Bikes:** one set of parts (fork legs, spring legs, chain wheels, levers, pegs, round lamp, blinkers, clocks), one page of textures for all, one finned cylinder with three heads (four-stroke, two-stroke fan, twin cam) for Billycan, Conker, Mousetrap, Teaspoon and Organetto, one V for both Grumbolds, one set of racing wheels, spars and back arm for Boil Wash and Toaster, one rider. Its own for each: tank, saddle, fairing, pipes, frame and the joke.
- **Trucks:** aim for 1.2 MB for all five together. One tyre and one wheel in two sizes (.60 to .63 and, a fifth larger, .76; gold is only another colour), one axle with springs, dampers and rods, one frame, one engine with turbo (twice in the Daft), one tank, one mirror, one round lamp, one driver, one inside of a cab in the size of the smallest; one page of textures: tyre, painted sheet, boards, chrome, black. That is about half of what one sees. Its own for each: the shape of the cab, the back and the joke, about 0.12 MB; the Daft about 0.25. In the crates and in the kitchen each thing exists once and is set down many times.
- Fins, spokes and planks are shape up close and a picture from ten metres on. Sounds are models of cylinders and pipes, as for the cars: nothing to download.

## Tried and left out

- The Daft as a loaf-shaped delivery van and as a block of flats with balconies: `daft_sketch.py`, pictures in `shots/bikes/daft-loaf`, `daft-flats`, `daft-luton`. The flats are the funnier outline, but nobody would believe a road under them, and one could not see that it was built for sofas.
- The Boil Wash was to be called "Spin Cycle", but a firm that makes stands for motorbikes has that name, and then "Quick Wash", which is a real cleaning spray for them. The Full English first had a toast rack behind the saddle; toast belongs to the Toaster now. The toaster itself first sat on the tail, where the co-driver has to sit.
- On paper only: a folding pocket bike ("Fits in the boot. Your knees do not."), a farm bike with two driven balloon tyres that floats, and a road bike with a helicopter's turbine, the Hairdryer.
