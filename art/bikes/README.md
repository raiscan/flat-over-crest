# Motorbikes in clay, and one removal van

Shapes and figures to look at and to argue about. No game files, nothing in `src/`. Eleven bikes and the Daft.

**The rule for all of them** is that of `../rx_clay`: the joke is built into a real part of the machine. It is not an object stuck onto it. At second glance one smiles.

```sh
sh art/bikes/make.sh billycan                                    # shape and pictures: shots/bikes/billycan/side.jpg, front34.jpg
sh art/bikes/make.sh billycan,conker 900 side,left,rear34        # several, small; other views: front, back, top, low34, engine, nose, tail, high; with an L behind it from the left: front34L
KEEP=1 sh art/bikes/make.sh billycan 1600 side --rider           # do not build it again; somebody in the saddle; --colour: painted
sh art/bikes/lineup.sh [--rider] [--colour]                      # all of them from the side at one scale: shots/bikes/lineup.jpg
```

- `bikekit.py`: what they share, on top of `../rx_clay/claykit.py` and `../shell/skin.py`: steering geometry, tyres with their tread, wire and cast wheels, forks, spring legs, chains, finned cylinders, a big V-twin, pipes, saddles, lamps, bars, and a rider of 1.78 m who is the same everywhere. `daftkit.py`: what is only for the van.
- One file for each machine. A name like `slider/alu` means node `slider`, material `alu`. What moves by itself has a node of its own: `wheel_F`, `slider` (goes up and down with the front wheel), `steer` (turns with the bars), `swing`, `shock`, `wheel_R`, `chain`. The rider is the node `rider` and is left out unless one asks for him.
- `side` is exact: a lens without perspective, square from the right. `look.py` takes the pictures, `machines.json` holds names and works colours.
- Metres; x right, y nose, z up; the origin lies on the ground in the middle of the wheelbase.

## The line-up

| | Machine | Year | Line in the game | The joke, and where it is |
|---|---|---|---|---|
| 1 | **Tanigawa Billycan** | 1977 | One big cylinder, one big kick. Good for the desert, and for tea. | The polished tank is a camping can: wire handle, wooden grip |
| 2 | **Hollbach Elbows** | 1981 | One cylinder on each side. Mind the gateposts. | Each cylinder wears a stitched leather patch |
| 3 | **Honcho Lighthouse** | 1988 | Tall, striped and full of petrol. Bring a ladder. | Red and white bands, the big lamp on top, a gallery with a rail below it |
| 4 | **Kitami Conker** | 1971 | Small, brown and shiny. It leaves a little blue cloud. | The tank is a horse chestnut with its pale patch, the oil tank is the spiky shell |
| 5 | **Norrbo Mousetrap** | 1983 | Nothing. Nothing. Nothing. SNAP. | The tank is a wedge of cheese; the spring is far too big |
| 6 | **Kitami Teaspoon** | 1967 | A very small engine with fourteen gears. You will need them all. | From the side it is a teaspoon; the gearbox has a rib for each gear and is bigger than the engine |
| 7 | **Saetta Organetto** | 1975 | Six cylinders, six pipes. It only knows loud hymns. | The silencers are organ pipes: three lengths, each with a brass mouth |
| 8 | **Honcho Settee** | 1988 | Two armchairs, a radio and a lamp to read by. It even goes backwards. | The pillion has a buttoned leather armchair and a standard lamp |
| 9 | **Grumbold Carry-On** | 2022 | Two suitcases and no holiday. It races anyway. | The side boxes are cabin suitcases with ribs, straps, a label and little wheels |
| 10 | **Grumbold Long Weekend** | 1972 | The front wheel arrives on Friday. You arrive on Monday. | Two metres of fork; seat and backrest are a striped deckchair |
| 11 | **Tuppence Kettle** | 1912 | Put the kettle on. Wait. Now hold on. | The boiler is a copper kettle with spout and lid; the frame is its handle |
| 12 | **Plinth Daft** | 1987 | It moves sofas. It is also overtaking you. | A removal van: a sofa in the back, an ironing board for a wing, somebody left the iron on it |

New makers: **Grumbold** (large, loud, two cylinders) and **Plinth** (large, square). All the others are in the game already.
What each one salutes, in general terms: (1) the big desert singles of the late 1970s; (2) the flat twins of the early desert rallies; (3) the tall works twins of the late 1980s; (4) the first two-stroke trail bikes; (5) the five-hundred two-stroke crossers of the early 1980s; (6) the tiny grand prix racers of the 1960s, with the big full fairings of ten years earlier; (7) the six-cylinder road bikes of the 1970s; (8) the full-dress tourers with six cylinders; (9) today's racing baggers; (10) the choppers of the early 1970s; (11) the steam velocipedes; (12) the fastest desert race trucks there ever were.

## Figures

Kerb weight: with oil and a full tank, without a rider. Speeds in the gears are those at the rev limit; "top" is where the air stops it, reckoned from power and frontal area. Everything measured on the model (wheelbase, wheels, tyres, saddle, clearance) is what the script builds.

| | Weight, kg | Engine | Power, kW at rpm | Limit | Speeds in the gears, km/h | Top |
|---|---|---|---|---|---|---|
| Billycan | 155 | 499 cc, one cylinder, 4-stroke, air | 24 at 6500 | 7000 | 50, 75, 101, 126, 148 | 138 |
| Elbows | 205 | 798 cc, flat twin, 4-stroke, air | 37 at 6500 | 7200 | 62, 95, 131, 163, 189 | 165 |
| Lighthouse | 240 (59 litres) | 780 cc, V-twin, 4-stroke, water | 55 at 7000 | 8000 | 70, 104, 138, 170, 200 | 185 |
| Conker | 108 | 174 cc, one cylinder, 2-stroke, air | 12 at 7500 | 8200 | 36, 55, 75, 96, 116 | 112 |
| Mousetrap | 113 | 488 cc, one cylinder, 2-stroke, air | 41 at 6500 | 7200 | 62, 85, 110, 138 | 135 |
| Teaspoon | 64 | 49.8 cc, two cylinders, 2-stroke | 12.9 at 17300 | 18000 | 67, 73, 79, 85, 92, 99, 106, 114, 122, 131, 141, 152, 164, 177 | 176 |
| Organetto | 240 | 748 cc, six in a row, 4-stroke, air | 52 at 8500 | 9500 | 77, 113, 148, 180, 208 | 195 |
| Settee | 395 | 1520 cc, flat six, 4-stroke, water | 74 at 5200 | 5800 | 70, 106, 143, 180, 218; back: 1.5 | 180 |
| Carry-On | 281 | 2100 cc, V-twin 45 degrees, 4-stroke, air | 123 at 6600 | 7200 | 110, 150, 188, 224, 258, 290 | 265 |
| Long Weekend | 255 | 1207 cc, V-twin 45 degrees, 4-stroke, air | 43 at 5200 | 5700 | 72, 104, 142, 172 | 150 |
| Kettle | 165 with water and coal | steam, two cylinders, pushes both ways | 5 at 600 | 850 | no gears: 114 at the limit | 80 |
| Daft | 11,500 with sofa | 2 x 11.6 litres, two sixes in a row, turbo diesels | 895 at 2300, both together | 2500 | 22, 38, 58, 84, 116, 148, 176, 204 | 175 |

Torque in Nm at rpm:

| | Curve |
|---|---|
| Billycan | 1500: 26, 2500: 33, 3500: 36, 4500: 38, 5400: 39, 6000: 37, 6500: 35, 7000: 28 |
| Elbows | 1500: 42, 2500: 50, 3500: 55, 4250: 56, 5000: 57, 6000: 55.5, 6500: 54.5, 7200: 45 |
| Lighthouse | 2000: 55, 3000: 66, 4000: 74, 5000: 78, 5500: 79, 6000: 78.5, 7000: 75, 8000: 60 |
| Conker | 2000: 6, 3000: 8.5, 4000: 10.5, 5000: 13, 6000: 15.2, 6500: 15.6, 7500: 15.3, 8200: 10 |
| Mousetrap | 2500: 24, 3500: 33, 4250: 45, 5000: 61, 5500: 64, 6000: 63, 6500: 60, 7200: 42 |
| Teaspoon | 10000: 2.0, 13000: 3.2, 14500: 4.6, 15500: 6.0, 16500: 7.0, 17000: 7.2, 17500: 7.0, 18000: 5.5 |
| Organetto | 2000: 40, 3500: 50, 5000: 56, 6500: 60.5, 7500: 61, 8500: 58.5, 9000: 54, 9500: 45 |
| Settee | 1000: 105, 2000: 128, 3000: 143, 4000: 150, 4500: 146, 5200: 136, 5800: 112 |
| Carry-On | 2000: 165, 3000: 190, 4000: 210, 4500: 215, 5500: 205, 6600: 178, 7200: 150 |
| Long Weekend | 1000: 70, 1800: 86, 2600: 94, 3200: 95, 4000: 90, 5200: 79, 5700: 65 |
| Kettle | 0: 215, 100: 200, 200: 170, 300: 140, 450: 105, 600: 80, 750: 58, 850: 40 (at the back wheel itself) |
| Daft | 800: 1900, 1100: 3200, 1400: 4600, 1600: 4700, 1900: 4400, 2300: 3716, 2500: 2900 (both engines) |

| | Wheelbase | Wheel radius, front and rear | Tyre width | Saddle | Clearance | Travel, front and rear | Tyres |
|---|---|---|---|---|---|---|---|
| Billycan | 1.420 | .347, .325 | .082, .108 | .845 | .200 | .195, .160 | small blocks, half road |
| Elbows | 1.465 | .347, .330 | .084, .118 | .86 | .190 | .200, .170 | desert |
| Lighthouse | 1.570 | .350, .345 | .092, .140 | .97 | .305 | .280, .280 | desert |
| Conker | 1.340 | .340, .318 | .074, .094 | .80 | .190 | .150, .095 | small blocks, half road |
| Mousetrap | 1.490 | .347, .337 | .084, .128 | .955 | .300 | .300, .310 | motocross |
| Teaspoon | 1.190 | .285, .288 | .054, .062 | .625 | .105 | .100, .060 | thin road tyres, a ribbed one in front |
| Organetto | 1.460 | .326, .338 | .100, .122 | .81 | .160 | .120, .085 | road, a ribbed one in front |
| Settee | 1.690 | .320, .331 | .130, .160 | .74 | .155 | .140, .105 | road |
| Carry-On | 1.660 | .300, .332 | .120, .198 | .88 | .165 | .120, .115 | slicks |
| Long Weekend | 2.340 | .345, .330 | .076, .150 | .56 | .190 | .100, none | ribbed in front, fat balloon behind |
| Kettle | 1.500 | .355, .355 | .064, .068 | .91 | .150 | .040, none | bicycle tyres, pale rubber |
| Daft | 4.100 | .760, .760 | .500, .500 | driver's eyes at 3.1 | .53 below the axles | .350, .350 | desert, for trucks |

The Daft is 7.5 m long with its sofa, 2.54 wide (3.1 with mirrors), 4.74 high, 5.4 with its chimneys.

### How sure

- **Sure**, within about five per cent of what comparable machines had in tests and sales papers: Billycan, Elbows, Conker, Organetto, Settee, the engine of the Long Weekend; power, revs, speed and number of gears of the Teaspoon; weight of the Carry-On (it is the least their rules allow); weight and power of the Daft.
- **Fairly sure:** Lighthouse, Mousetrap (sources for the power of such crossers run from 37 to 50 kW, for the clearance up to .35), weight of the Teaspoon.
- **Guesses:** every torque curve away from its top (they are drawn through known tops in the shape such engines have); the power of the Carry-On (the teams do not tell; road engines tuned like that give 110 to 135 kW); chassis of the Long Weekend; the whole Kettle. That one is reckoned: two cylinders of 50 x 124 mm at 14 bar pull with 610 newtons from a standstill, then the small boiler runs out of steam at about 5 kW. The best real one before 1900 did about 64 km/h.
- **The speed of the Daft.** The trucks it salutes did over 200, some say 220, but they were under three metres high. A box this size needs all 895 kW for about 175 km/h. For the sake of the joke the game may allow it 200: its gears are long enough.

## What makes each one special to ride

| | On the road | Party trick |
|---|---|---|
| Billycan | Pulls from nowhere, one thump at a time. Soft, forgiving, brakes by appointment | Horn: a tin mug against a tin can |
| Elbows | Low weight in spite of its size. Rocks to the right when one opens the throttle standing; the tail rises when it pulls. The cylinders set down first in a deep lean | Aero button: warm hands. A puff of steam from the grips on snow |
| Lighthouse | Fast and calm over holes that stop the others. Heavy at the top with a full tank, livelier every ten kilometres | Horn: a fog horn, and the top lamp sweeps once round |
| Conker | The first bike for anybody. Slides early, slowly, and always comes back | Horn: two conkers, tock tock |
| Mousetrap | Asleep below 4500, then everything within 800 turns. The front wheel comes up in third. Not for the first day | Horn: a mouse |
| Teaspoon | Below 15,000 there is nothing. A gear every second, 64 kg, stops like a leaf, blows about like one | Horn: a spoon on a cup |
| Organetto | Smooth as a sewing machine, wide as a wardrobe. Turns in slowly, then stays | Horn: a full chord on six pipes |
| Settee | 395 kg that vanish at walking pace. Low, long, touches down early, never gets tired | Aero button: the screen goes up and down. Its reverse gear is real. The lamp lights with the headlamp |
| Carry-On | Everything a race bike has, only twice as heavy. Leans to 50 degrees, drinks its brakes | Horn: a bell and a voice without words, as at a gate; the handles pop up |
| Long Weekend | Straight on it is a sofa. For a hairpin book ahead: the front wheel turns, the rest thinks it over. No springs behind | Aero button: the deckchair goes back one notch |
| Kettle | No gears and no clutch. Strongest from a standstill, spins its wheel in silence. Steam runs short after a long hill and comes back downhill | Horn: the kettle whistle, which the game has already. The lid rattles when it is hot |
| Daft | Turns like a building. Between corners it is quicker than anything with that much roof has a right to be. Everybody else has to get out of its dust | Horn: two air trumpets. Aero button: the ironing board tips up as an air brake |

## How they sound

| | |
|---|---|
| Billycan | One cylinder, four-stroke: a beat every second turn, deep, dry, uneven at tickover. Rattle of the valve gear on top |
| Elbows | Two, four-stroke, 360 degrees apart, so an even beat of one a turn. Soft, a little agricultural, with a gear whine from the shaft |
| Lighthouse | Two, four-stroke, V with offset crank pins, fires at 235 and 485 degrees: a loping gallop, hoarse at the top |
| Conker | One, two-stroke: ring-a-ding at tickover with missed beats, then a clean buzz |
| Mousetrap | One, two-stroke, huge: slow pops like a drain, then a tearing howl all at once when the pipe comes in |
| Teaspoon | Two small two-strokes, 180 degrees apart, 580 bangs a second: a wasp in a tin. The note hardly changes, the gears do |
| Organetto | Six in a row, 1-5-3-6-2-4, even every 120 degrees: silk, then a tenor. Three notes from each side |
| Settee | Flat six, every 120 degrees, well muffled: a hum with tyre noise. Whirr of an electric motor in reverse |
| Carry-On | Two on one crank pin at 45 degrees, fires at 315 and 405: potato, potato, at racing revs a hard flat bark |
| Long Weekend | The same rhythm, slower, open pipes, a hiccup at tickover |
| Kettle | No engine note: four soft chuffs a turn that run together into a rush of air, clank of the rods, the fire breathing |
| Daft | Two sixes, 1-5-3-6-2-4, a little apart in speed, so they beat against each other. Low roar, four turbos whistling an octave above, a great sneeze at every change |

## What they may weigh

About 0.4 MB each, or 4.8 MB for twelve; that is too much of what is left. Sharing brings it down to about 3 MB (a guess until the first one is built):

- **One set of wheels.** Four tyres (blocks, desert, road, ribbed; the slick is the road tyre without its picture), two wire wheels, one cast wheel, sizes by scaling. Spokes far away are a picture with holes. Used by all but the Daft and the Kettle's pale tyres, which are only another colour.
- **One set of parts:** fork legs, spring legs, chain and chain wheels (the chain is a strip with a picture that runs), levers, grips, pegs, mirrors, round lamp, blinkers, tail lamp, clocks. All of it on one page of textures of 1024 pixels: cast metal, chrome, rubber, black paint, gold, leather.
- **Engines:** one finned cylinder with three heads (four-stroke, two-stroke fan, twin cam) does Billycan, Conker, Mousetrap, Teaspoon and Organetto. The big V-twin is the same for both Grumbolds. Fins close up are shape, from ten metres on a picture.
- **One rider** for all, bent into eleven places by the bones of the riders who are there already.
- Its own for each: tank, saddle, fairing, pipes, frame and the joke. About 0.12 to 0.2 MB. The Daft needs most (0.4) and shares only the rider; its box is flat and cheap, the sofa and the wheels are not.
- Sounds are models of cylinders and pipes, as for the cars: nothing to download. The Kettle needs a new one.

## Tried and left out

- The Daft as a loaf-shaped delivery van and as a block of flats with balconies: `daft_sketch.py`. The flats are the funnier outline, but nobody would believe a road under them, and one could not see that it was built for sofas.
- On paper only: a folding pocket bike ("Fits in the boot. Your knees do not."), a farm bike with two driven balloon tyres that floats, and a road bike with a helicopter's turbine, the Hairdryer.
