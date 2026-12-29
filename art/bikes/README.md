# Motorbikes and trucks in clay

Shapes and figures to look at and to argue about: seventeen bikes (one of them a secret), four ordinary race trucks and the Daft. No game files in here.

The five [quads](../../docs/SHED.md#the-quads) are drawn directly in [art/range](../range/README.md#quads).

The finished bikes are drawn in TypeScript on top of `cycle()` in `../range/motorcycle.ts`, with what `../range/bodywork.ts` adds: `docs/SHED.md`, "The motorcycles". **The clay here only decides what they look like**, and gives the figures in the terms of those files. Power, torque, gears and top speed in `machines.json` are those of the game: a test in `test/sim/bikes.test.ts` holds the two together.

**Two rules.** What stands in the garage is a motorcycle of its time in real materials, with nothing on it that is only a gag: the joke is a line one notices at the second look. What stands in the shed may be silly. For both, the joke is built into a real part of the machine and not stuck onto it.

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

For the garage:

| | Machine | Year | Line in the game | At the second look |
|---|---|---|---|---|
| 1 | **Tanigawa Billycan** | 1977 | One big cylinder, one big kick. Good for the desert, and for tea. | The polished tank has the square shoulders of a camping can |
| 2 | **Hollbach Elbows** | 1981 | One cylinder on each side. Mind the gateposts. | With its two cylinders it takes up as much room as somebody in a queue |
| 3 | **Honcho Lighthouse** | 1988 | Tall, striped and full of petrol. Bring a ladder. | Tall, in red and white bands, with one very big lamp at the top |
| 4 | **Kitami Conker** | 1971 | Small, brown and shiny. It leaves a little blue cloud. | The tank is as round, brown and shiny as a horse chestnut, with its pale patch |
| 5 | **Norrbo Mousetrap** | 1983 | Nothing. Nothing. Nothing. SNAP. | The yellow tank is a wedge, and the spring looks as if it could go off |
| 6 | **Kitami Teaspoon** | 1967 | A very small engine with fourteen gears. You will need them all. | From the side it is a teaspoon; the gearbox has a rib for each gear and is bigger than the engine |
| 7 | **Saetta Organetto** | 1975 | Six cylinders, six pipes. It only knows loud hymns. | Six silencers in three lengths stand on its sides like the pipes of an organ |
| 8 | **Honcho Settee** | 2018 | The best seat in the house. It even goes backwards. | With its deep cushion, its wings and its padded arms the seat behind has the outline of an armchair |
| 9 | **Grumbold Carry-On** | 2022 | Two suitcases and no holiday. It races anyway. | The side cases have the ribs, corners, straps and handles of suitcases |

| 19 | **Honcho Tembo Twin** | 2021 | It goes anywhere, and it never forgets the way. | The line from the beak to the tank is that of an elephant, with small eyes beside the trunk and large ears behind |
| 20 | **Wade Tabby** | 2022 | It purrs, then it sings. It does not like dirty paws. | A ginger cat: two narrow lamps, a pale chin, a few stripes |
| 21 | **Grumbold Carousel** | 1979 | Round and round, and always sideways. There is no brake in front. | Only the name: it was built to go round and round |

For the shed:

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| 10 | **Grumbold Long Weekend** | 1972 | The front wheel arrives on Friday. You arrive on Monday. | Two metres of fork; seat and backrest are a striped deckchair |
| 11 | **Tuppence Kettle** | 1912 | Put the kettle on. Wait. Now hold on. | The boiler is a copper kettle with spout and lid; the frame is its handle |
| 12 | **Wade Full English** | 2004 | Two eggs, three sausages, 2.3 litres. Don't ride it on an empty stomach. | Breakfast: eggs for lamps, sausages for silencers, a tin of beans for a tank, bacon over the wheels, mushrooms for mirrors, a tomato for a tail lamp, and a plate with knife and fork to lean on |
| 13 | **Norrbo Boil Wash** | 1990 | No pistons. Just a very fast spin. Mind your socks. | A washing machine: the round glass door with the rotor tumbling behind it, a sock in the seal, the powder drawer for the air, ribbed drain hoses, the dial at the back |

### One more

The **Honcho Toaster**, 1997. It stands in no list a player sees, not even with a question mark, and nobody is told how one gets it: leave it out of texts and pictures. No trick and no gag on it either. It is the fastest bike of all and the hardest to ride.

## The trucks

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| 14 | **Kitami Leek** | 1986 | Straight from the field. Then across the next one. | The small one, the Turnip's big brother: its back is a market stall with awning, crates and scales |
| 15 | **Wade Grandad** | 1954 | Older than the road. He knows a short cut. | Spectacles for lamps, a moustache for a bumper, a flat cap for a roof, a thermos flask for the air |
| 16 | **Brenta Millepiedi** | 1987 | Six wheels. It feels like more. | A millipede: feelers, eyes on the forehead, a body in segments |
| 17 | **Norrbo Kitchen Sink** | 1985 | It takes everything along. Guess what else. | The service truck. The side is open: sink, cooker, pans that swing, wheels on the roof |
| 18 | **Plinth Daft** | 1988 | It moves sofas. It is also overtaking you. | A removal van with two of everything: engines, coolers, scoops, pairs of chimneys, ironing boards. A sofa in the back, gold wheels |

New makers: **Grumbold** (large, loud, two cylinders) and **Plinth** (large, square). All the others are in the game already.

What each salutes, in general terms: (1) the big desert singles of the late 1970s; (2) the flat twins of the early desert rallies; (3) the tall works twins of the late 1980s; (4) the first two-stroke trail bikes; (5) the small two-stroke crossers of the early 1980s; (6) the tiny grand prix racers of the 1960s, with the full fairings of ten years earlier; (7) the six-cylinder road bikes of the 1970s; (8) the large luxury tourers since about 2010; (9) today's racing baggers; (10) the choppers of the early 1970s; (11) the steam velocipedes; (12) the biggest triple that was ever sold; (13) the few road racers with a rotary engine around 1990; (14) the small four-wheel-drive lorries that finish desert races ahead of big ones; (15) the bonneted lorries of the 1950s that private teams still entered decades later; (16) the six-wheeled works racers of the 1980s; (17) the assistance trucks that race because they must be at the next camp anyway; (18) the fastest desert race trucks there ever were; (19) today's large travel bikes with a twin and spoked wheels; (20) the sporting tourers with three cylinders; (21) the dirt-track twins that have raced on ovals for half a century.

**Beside the machines that are there already.** The rally bike in the shed has two lamps one above the other in a clear tower. The Lighthouse had that too in its first clay; now it has one lamp, a gallery and a door. The Billycan and the Conker are nearest to that bike in kind; the outline (low, round lamp, long flat saddle, no nose) keeps them apart. The Kettle whistles with the horn that the Teatime has.

## Plain figures

Weight: ready to go with a full tank, without anybody on it. Speed: where the air stops it, reckoned with the `drag` below, or the last gear where that ends first.

| | Weight, kg | Engine | Power, kW at rpm | Top, km/h |
|---|---|---|---|---|
| Billycan | 155 | 499 cc, one cylinder, 4-stroke, air | 23 at 6000 | 134 |
| Elbows | 205 | 798 cc, flat twin, 4-stroke, air | 35 at 6600 | 153 |
| Lighthouse | 240 (59 litres) | 780 cc, V-twin, 4-stroke, water | 55 at 7000 | 181 |
| Conker | 108 | 174 cc, one cylinder, 2-stroke, air | 11.3 at 7000 | 105 |
| Mousetrap | 90 | 149 cc, one cylinder, 2-stroke, air | 23 at 11000 | 119 |
| Teaspoon | 64 | 49.8 cc, two cylinders, 2-stroke | 12.8 at 17000 | 169 |
| Organetto | 285 | 1400 cc, six in a row, 4-stroke, air | 89 at 8000 | 221 |
| Settee | 380 | 1830 cc, flat six, 4-stroke, water | 93 at 6000 | 202 |
| Carry-On | 281 | 2100 cc, V-twin 45 degrees, 4-stroke, air | 121 at 6000 | 258 |
| Tembo Twin | 230 | 1080 cc, two side by side, 4-stroke, water | 75 at 7150 | 195 |
| Tabby | 214 | 800 cc, three side by side, 4-stroke, water | 84 at 11000 | 214 |
| Carousel | 140 | 750 cc, V-twin 45 degrees, 4-stroke, air | 66 at 8400 | 191 |
| Long Weekend | 255 | 1207 cc, V-twin 45 degrees, 4-stroke, air | 42 at 5000 | 149 |
| Kettle | 165 with water and coal | steam, two cylinders, pushes both ways | 7.8 at 500 | 85 |
| Full English | 335 | 2300 cc, three in a row lengthwise, 4-stroke, water, shaft | 103 at 6000 | 207 |
| Boil Wash | 145 | two rotors, 600 cc by the way they are counted, water | 100 at 11000 | 300 |
| *Toaster* | 140 | 499 cc, V4, 2-stroke, water | 136 at 12000 | **316** |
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
| Mousetrap | puddle | 165 | .47 | .62 | .3 | 53, 66, 22 | 4241, 358, 541 | .104, .201 | .36 | 2310, .72 | .5 | 48 |
| Teaspoon | puddle | 139 | .5 | .44 | .105 | 30, 37, 9 | 13622, 589, 890 | .027, .053 | .092 | 1530, .72 | .32 | 45 |
| Organetto | margherita | 360 | .47 | .55 | .16 | 118, 147, 39 | 27537, 1349, 2037 | .035, .068 | .31 | 4500, .72 | .5 | 40 |
| Settee | margherita | 455 | .47 | .52 | .19 | 203, 252, 44 | 30360, 1592, 2404 | .04, .078 | .42 | 6140, .66 | .52 | 39 |
| Carry-On | puddle | 356 | .5 | .58 | .165 | 152, 188, 43 | 23754, 1246, 1881 | .04, .078 | .27 | 5520, .74 | .42 | 50 |
| Carousel | puddle | 215 | .49 | .52 | .23 | 67, 83, 20 | 11625, 677, 1022 | .049, .096 | .37 | 1500, 0 | .6 | 48 |
| Tembo Twin | puddle | 305 | .49 | .62 | .25 | 116, 144, 42 | 10628, 771, 1164 | .077, .148 | .39 | 4120, .71 | .47 | 45 |
| Tabby | puddle | 289 | .5 | .57 | .19 | 96, 119, 33 | 15362, 902, 1363 | .05, .097 | .33 | 4480, .73 | .46 | 50 |
| Long Weekend | margherita | 330 | .34 | .42 | .19 | 280, 346, 20 | 67443, 2021, 3052 | .017, .033 | .5 | 1980, 0 | .6 | 28 |
| Kettle | margherita | 240 | .45 | .6 | .15 | 83, 103, 31 | 49050, 1470, 2219 | .007, .013 | .4 | 1200, 0 | .6 | 32 |
| Full English | margherita | 410 | .49 | .5 | .165 | 182, 226, 36 | 28574, 1466, 2214 | .038, .074 | .42 | 4920, .68 | .5 | 38 |
| Boil Wash | puddle | 220 | .51 | .56 | .125 | 66, 82, 24 | 14680, 770, 1162 | .04, .078 | .136 | 3410, .76 | .4 | 52 |
| Toaster | puddle | 215 | .52 | .55 | .11 | 64, 79, 23 | 13760, 737, 1112 | .042, .081 | .155 | 3440, .78 | .38 | 55 |

**Engine** (`drive`; `speeds` begins with reverse, as theirs do: the bikes that have none are pushed with the feet)

| | limit | idle, launch, shiftDown, shiftUp, resume | speeds | torque, every 1000 rpm from 0 |
|---|---|---|---|---|
| Billycan | 7000 | 1200, 3300, 3500, 6350, 6650 | 14, 50, 75, 101, 126, 148 | 14.3, 23, 30, 35, 37.3, 39, 37, 28, 28 |
| Elbows | 7200 | 950, 3200, 3400, 6650, 6950 | 14, 62, 95, 131, 163, 189 | 22.8, 36.7, 46, 52.5, 55.7, 57, 55.5, 47.7, 43 |
| Lighthouse | 8000 | 1300, 3900, 4300, 7550, 7800 | 15, 70, 104, 138, 170, 200 | 28, 45, 55, 66, 74, 78, 78, 75, 62, 62 |
| Conker | 8200 | 1300, 4500, 4700, 7600, 7900 | 10, 36, 55, 75, 96, 116 | 3, 4.9, 6.4, 9, 11.4, 13.6, 15.4, 15.4, 11.5, 10.8 |
| Mousetrap | 12000 | 1800, 9900, 8700, 11550, 11800 | 12, 48, 62, 77, 92, 107, 121 | 1.5, 2.4, 2.9, 3.4, 4, 4.7, 5.6, 7.6, 12.4, 17.8, 20.2, 19.7, 14, 14 |
| Teaspoon | 18000 | 6500, 16400, 14500, 17500, 17700 | 6, 42, 50, 58, 66, 74, 83, 92, 101, 111, 121, 132, 145, 160, 177 | .8, 1.3, 1.4, 1.5, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.2, 2.5, 3, 3.6, 4.7, 5.8, 6.8, 7.2, 5.6, 5.6 |
| Organetto | 8800 | 1000, 3000, 4200, 8150, 8500 | 14, 92, 137, 178, 214, 246 | 42, 68, 87, 102, 110, 115, 118, 115, 106, 61 |
| Settee | 6300 | 700, 1900, 2400, 5850, 6100 | 8, 72, 106, 140, 172, 206, 240 | 79, 128, 150, 164, 168, 166, 148, 125 |
| Carry-On | 7200 | 1200, 3000, 4300, 6750, 7000 | 14, 110, 150, 188, 224, 258, 290 | 83, 134, 165, 190, 210, 210, 193, 159, 143 |
| Carousel | 9200 | 1300, 3700, 4600, 8300, 8950 | 14, 92, 132, 172, 212 | 29, 46, 57, 67, 75, 80, 82, 82, 79, 70, 62 |
| Tembo Twin | 8200 | 1250, 3500, 3900, 7600, 7950 | 15, 90, 124, 156, 186, 214, 240 | 36, 58, 78, 92, 99, 103, 105, 102, 88, 78 |
| Tabby | 11500 | 1300, 4300, 5900, 10500, 11250 | 15, 92, 128, 162, 194, 222, 250 | 27, 44, 56, 66, 73, 77, 80, 82, 84, 84, 80, 73, 56 |
| Long Weekend | 5700 | 750, 1900, 2200, 5050, 5400 | 12, 72, 104, 142, 172 | 43, 70, 88, 95, 90, 81, 52 |
| Kettle | 850 | 1, 2, 0, 2000, 830 | 12, 114 | 193, 312, 276, 232, 186, 146, 112, 84, 60, 51 |
| Full English | 6500 | 850, 1900, 2200, 6050, 6300 | 14, 80, 118, 156, 190, 225 | 102, 165, 192, 198, 193, 183, 164, 117 |
| Boil Wash | 12500 | 2500, 6800, 7900, 11850, 12200 | 14, 106, 146, 186, 226, 268, 321 | 17, 28, 32, 36, 40, 49, 57, 66, 76, 83, 88, 87, 78, 60 |
| Toaster | 13400 | 3000, 9800, 8600, 12850, 13150 | 14, 80, 112, 150, 198, 258, 336 | 7, 11, 13, 15, 17, 20, 25, 34, 50, 76, 100, 109, 108, 94, 75 |

**Shape** (`FRAME` and `CAR_SPEC`; heights and places behind the middle, as in their files)

| | rake | pivot | grip | wheelbase | radius, tyre | rear | size | eye | trail |
|---|---|---|---|---|---|---|---|---|---|
| Billycan | .515 | [.372, .205] | [.36, 1.132, -.177] | 1.42 | .347, .041 | [.325, .054] | [.84, 1.35, 2.16] | [0, 1.62, .01] | .133 |
| Elbows | .489 | [.435, .17] | [.39, 1.21, -.18] | 1.465 | .347, .042 | [.33, .059] | [.91, 1.43, 2.25] | [0, 1.64, .05] | .126 |
| Lighthouse | .489 | [.465, .205] | [.38, 1.29, -.187] | 1.57 | .35, .046 | [.345, .07] | [.87, 1.55, 2.32] | [0, 1.75, .08] | .116 |
| Conker | .506 | [.342, .19] | [.35, 1.083, -.183] | 1.34 | .34, .037 | [.318, .047] | [.81, 1.28, 2.05] | [0, 1.58, .02] | .126 |
| Mousetrap | .48 | [.452, .19] | [.365, 1.237, -.188] | 1.45 | .347, .038 | [.334, .052] | [.84, 1.25, 2.27] | [0, 1.69, -.14] | .118 |
| Teaspoon | .436 | [.282, .225] | [.123, .655, -.243] | 1.19 | .285, .027 | [.288, .031] | [.44, .89, 1.99] | [0, 1.03, -.15] | .083 |
| Organetto | .471 | [.335, .215] | [.32, 1.052, -.19] | 1.46 | .326, .05 | [.338, .061] | [.88, 1.28, 2.17] | [0, 1.55, -.07] | .108 |
| Settee | .506 | [.335, .3] | [.35, 1.041, -.125] | 1.7 | .32, .065 | [.325, .1] | [1.13, 1.45, 2.64] | [0, 1.55, .14] | .125 |
| Carry-On | .445 | [.35, .315] | [.375, 1.108, -.374] | 1.66 | .3, .06 | [.332, .099] | [.86, 1.25, 2.39] | [0, 1.49, -.12] | .105 |
| Carousel | .445 | [.398, .205] | [.405, 1.024, -.203] | 1.42 | .343, .064 | [.343, .07] | [.93, 1.06, 2.1] | [0, 1.52, -.12] | .095 |
| Tembo Twin | .48 | [.45, .215] | [.387, 1.135, -.239] | 1.57 | .347, .045 | [.334, .075] | [.92, 1.48, 2.29] | [0, 1.66, .12] | .113 |
| Tabby | .428 | [.425, .205] | [.352, 1.08, -.236] | 1.47 | .3, .06 | [.316, .09] | [.82, 1.29, 2.09] | [0, 1.61, .02] | .1 |
| Long Weekend | .89 | [.33, 1.17] | [.33, 1.497, .43] | 2.34 | .345, .038 | [.33, .075] | [.84, 1.69, 3.19] | [0, 1.35, .75] | .275 |
| Kettle | .419 | [.355, .75] | [.32, 1.09, -.016] | 1.5 | .355, .032 | [.355, .034] | [.69, 1.14, 2.26] | [0, 1.69, .14] | .103 |
| Full English | .559 | [.345, .33] | [.425, 1.088, -.159] | 1.695 | .336, .075 | [.323, .12] | [.99, 1.3, 2.41] | [0, 1.55, .19] | .152 |
| Boil Wash | .41 | [.4, .21] | [.232, .821, -.285] | 1.4 | .3, .06 | [.318, .091] | [.55, 1.11, 2.04] | [0, 1.38, -.21] | .098 |
| Toaster | .393 | [.395, .2] | [.232, .821, -.285] | 1.39 | .3, .06 | [.325, .095] | [.55, 1.09, 2.01] | [0, 1.36, -.26] | .092 |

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

- `torque` has an entry every 1000 rpm and needs one beyond the limit: the game reads the next one too, and falls over its own feet without it. An entry every 1000 is too coarse for three kinds: the trucks (their whole life is between 800 and 2500), the Kettle (its row above is every **100** rpm, at the wheel itself) and, at the other end, the Teaspoon, whose power begins and ends within 2000 rpm. `step` in `drive` is the distance between two entries, `bite` lets the clutch hand hold the revs of the Teaspoon.
- One `spring` serves both ends. The Long Weekend and the Kettle have none behind: their figure is stiff and the front is drawn softer than it is.
- The **Millepiedi** has three axles, the physics two. The wheelbase in the table runs to the middle of the hind pair; both of them turn and move with that one.
- The trucks need nothing new in the physics otherwise: four wheels, `rearShare` about half, tall `cg`. The Daft leans in bends until one looks away; `antiRollFront` and `antiRollRear` about 90000 to start with.

## How to draw a truck

The trucks are ordinary cars to the game, only large. They can be drawn with `press.ts` as well; the clay is all lathes, boxes, tubes and rounded boxes.

## What makes each one special to ride

In the shed the horn does the trick, one each. In the garage a horn is a horn.

| | On the road | Trick |
|---|---|---|
| Billycan | Pulls from nowhere, one thump at a time. Soft and forgiving, brakes by appointment | |
| Elbows | Low weight in spite of its size. Rocks sideways when one opens the throttle standing. The cylinders set down first in a deep lean, at 43 degrees | |
| Lighthouse | Calm over holes that stop the others. Heavy at the top, livelier every ten kilometres | |
| Conker | The first bike for anybody. Slides early, slowly, and always comes back | |
| Mousetrap | Nothing, nothing, nothing up to 7500, then all of it at once, and soon after 11,000 it is over. Light, quick to turn, and it wants to be kept screaming | |
| Teaspoon | A gear every second. 64 kg, stops like a leaf, blows about like one | |
| Organetto | Smooth as a sewing machine, wide as a wardrobe. Pulls hard in any gear, turns in slowly, then stays. The wide engine touches down at 40 degrees | |
| Settee | 380 kg that vanish at walking pace. Low, long, touches down early, never gets tired. There is a screen with a map in the dashboard | |
| Carry-On | Everything a race bike has, only twice as heavy. Leans to 50 degrees, drinks its brakes | |
| Tembo Twin | Goes anywhere. Calm over holes and jumps, strong from the middle, heavy at the top; it wants room to turn | |
| Tabby | Smooth and quick to rev, turns in as if it had thought of the bend itself. At home on tarmac, nervous where it is loose | |
| Carousel | Pulls hard from low down, slides early and stays there. It has no brake in front: slow down with the back wheel, with the engine and by going sideways, and begin early on tarmac | |
| Long Weekend | Straight on it is a sofa. Hairpins are booked in advance | Recline: the deckchair goes back one notch. Again: one more |
| Kettle | No gears and no clutch. Strongest from a standstill. Steam runs short on a long hill and comes back downhill | Whistle: the kettle's, and the lid rattles |
| Full English | Pulls from walking pace in any gear and twists the whole bike to the right as it does. Heavy, honest, scrapes its pegs at 38 degrees | Sizzle: the sausages spit, two seconds of all 200 newton metres |
| Boil Wash | Smooth as nothing else, no engine braking, thirsty. Quick to turn, quick at everything | Spin: the drum screams up, flames from both hoses, a push |
| *Toaster* | Nothing below 9000, then a switch. No engine braking, no forgiveness: sliding out of a bend with the throttle open throws the rider over the top | |
| Leek | Short and quick on its feet, turns inside all the others, runs out of breath on the plain | Two for one: a few leeks fly off to each side, for the crowd |
| Grandad | Long nose, everything takes its time, but he never gets stuck: the most pull at the lowest revs | Cap: he tips it. The peak goes up and down once |
| Millepiedi | The serious one: the fastest of the four on the straight and over holes, will not turn round in one go | Wave: a ripple runs through the segments from front to back, a small hop with it |
| Kitchen Sink | Tall and heavy, sways like a boat. It has a spare for everything, and one feels each of them | Dinner: the pans clang together |
| Daft | Turns like a building. Between corners nothing on four wheels has a right to be that quick, and nothing with that much roof | Kettle on, both of them: four chimneys spit fire, two irons steam, and for three seconds all two thousand horses pull at once |

## The co-driver rides pillion

With a co-driver chosen, somebody sits behind, holds on to the rider and reads the pacenotes from the rider's back, where they are pinned. It weighs nothing in the figures: times must not depend on who sits there. `pillion()` in `bikekit.py` draws it; the Conker has one.

| | Where |
|---|---|
| Billycan, Elbows, Lighthouse, Conker, Mousetrap, Organetto | On the back of the saddle or on the rack behind it, squeezed if need be |
| Tembo Twin, Tabby | On the seat behind, as it was meant to be |
| Carousel | On the hump of the tail, feet on two small pegs beside the pipes. Nobody planned for that |
| Teaspoon | On the flat end of the handle. There is a small pad |
| Settee | In the seat behind, an arm on either side. Nobody travels better |
| Carry-On | Astride the two suitcases, a foot on each |
| Long Weekend | Standing on the back axle, both arms over the top of the deckchair |
| Kettle | On the rack, with the coal and the shovel. Somebody has to feed it |
| Full English | On a slice of black pudding, the plate as a backrest |
| Boil Wash | On a folded towel on the box, a drain hose on either side to hold on to |
| *Toaster* | On a small pad on the racing tail, holding on by a strap |

## How they sound

| | |
|---|---|
| Billycan | One cylinder, four-stroke: a beat every second turn, deep, dry, uneven at tickover. Rattle of the valve gear on top |
| Elbows | Two, four-stroke, 360 degrees apart, so an even beat of one a turn. Soft, a little agricultural, a gear whine from the shaft |
| Lighthouse | Two, four-stroke, V with offset crank pins, fires at 235 and 485 degrees: a loping gallop, hoarse at the top |
| Conker | One, two-stroke: ring-a-ding at tickover with missed beats, then a clean buzz |
| Mousetrap | One, two-stroke, small and very quick: bubbles and misses low down, then a high tearing scream all at once when the pipe comes in |
| Teaspoon | Two small two-strokes, 180 degrees apart, 580 bangs a second: a wasp in a tin. The note hardly changes, the gears do |
| Organetto | Six in a row, 1-5-3-6-2-4, even every 120 degrees: silk, then a tenor. Three notes from each side |
| Settee | Flat six, every 120 degrees, well wrapped up: a hum that becomes a breath. Whirr of an electric motor in reverse |
| Carry-On | Two on one crank pin at 45 degrees, fires at 315 and 405: uneven, a hard flat bark at racing revs |
| Tembo Twin | Two side by side, crank pins a quarter turn apart, fires at 270 and 450 degrees: two beats, a breath, two beats, deep and round |
| Tabby | Three side by side, crank pins 120 degrees apart, 1-2-3 every 240 degrees, quite even: hoarse low down, a loud breath, a howl that sings above 7000 |
| Carousel | Two on one crank pin at 45 degrees like the Carry-On, but short, light and with next to nothing in the pipes: dry, loud, quick, and it spits when the hand closes |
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
- **Fairly sure:** Organetto (1400 cc by wish; the big sixes of the time had 1000 to 1300 cc, and its figures carry on from there), Lighthouse, Mousetrap (such crossers of 125 cc had 20 to 23 kW, those of 175 a little more), weight of the Teaspoon; weight, power and speed of the four trucks, which are typical of their classes and not of one truck.
- **Guesses:** every torque curve away from its top (drawn through known tops in the shape such engines have); the power of the Carry-On (the teams do not tell; road engines tuned like that give 110 to 135 kW); chassis of the Long Weekend; the whole Kettle. That one is reckoned: two cylinders of 50 x 124 mm at 14 bar pull with 610 newtons from a standstill, then the small boiler runs out of steam at about 5 kW. The best real one before 1900 did about 64 km/h.
- **Full English:** power, torque and weight as in the sales papers of such a triple. **Boil Wash:** power and revs are those of a much later racer with this kind of engine; the machines of 1990 had about a fifth less, and that is what it has in the game: 100 kW. Its weight is fairly sure, its `drag` a guess, so the 300 is a sum and not a record. **Toaster:** weight, power and revs are fairly sure for the late 1990s, the curve below 9000 is a guess, and the speed is a sum again; the real ones did a little over 300.
- **Reckoned, not measured:** all `drag`, inertias, springs and dampers, and `front` and `cg` with a rider. They are a place to start driving from.
- **Tembo Twin, Tabby, Carousel:** power, torque, revs and weight are within a few per cent of what such machines have in sales papers and tests, and they are the figures of the game. Guesses: the curves away from their tops, and the `drag` of the Carousel.
- **The Daft** is made up. The trucks it salutes had about 1,200 hp and ten tonnes and did over 200, but they were under three metres high.

## What they may weigh

Up to about 1 MB where one can see it, and less where not. The two solo bikes in the shed take 2 MB each unpacked, of which the big half is the detailed model; the tyre, metal and saddle textures in their folders are the same files and could be shared.

- **Bikes:** one set of parts (fork legs, spring legs, chain wheels, levers, pegs, round lamp, blinkers, clocks), one page of textures for all, one finned cylinder with three heads (four-stroke, two-stroke fan, twin cam) for Billycan, Conker, Mousetrap, Teaspoon and Organetto, one V for both Grumbolds, one set of racing wheels, spars and back arm for Boil Wash and Toaster, one rider. Its own for each: tank, saddle, fairing, pipes, frame and the joke.
- **Trucks:** aim for 1.2 MB for all five together. One tyre and one wheel in two sizes (.60 to .63 and, a fifth larger, .76; gold is only another colour), one axle with springs, dampers and rods, one frame, one engine with turbo (twice in the Daft), one tank, one mirror, one round lamp, one driver, one inside of a cab in the size of the smallest; one page of textures: tyre, painted sheet, boards, chrome, black. That is about half of what one sees. Its own for each: the shape of the cab, the back and the joke, about 0.12 MB; the Daft about 0.25. In the crates and in the kitchen each thing exists once and is set down many times.
- Fins, spokes and planks are shape up close and a picture from ten metres on. Sounds are models of cylinders and pipes, as for the cars: nothing to download.

## Tried and left out

- The Daft as a loaf-shaped delivery van and as a block of flats with balconies: `daft_sketch.py`, pictures in `shots/bikes/daft-loaf`, `daft-flats`, `daft-luton`. The flats are the funnier outline, but nobody would believe a road under them, and one could not see that it was built for sofas.
- The Boil Wash was to be called "Spin Cycle", but a firm that makes stands for motorbikes has that name, and then "Quick Wash", which is a real cleaning spray for them.
- The first clay of the bikes for the garage wore its jokes on the outside: a wire handle on the can, holes in the wedge, a spiky shell, wheels on the suitcases. They are gone. A motorcycle one buys has to look as if one could ride it home.
- On paper only: a folding pocket bike ("Fits in the boot. Your knees do not."), a farm bike with two driven balloon tyres that floats, and a road bike with a helicopter's turbine, the Hairdryer.
