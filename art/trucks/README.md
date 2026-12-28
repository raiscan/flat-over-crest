# The trucks

Five trucks in clay, for looking at and for measuring from. The Daft is in the game as well: its drawing for the game is `daft.ts`, see below.

```
sh art/trucks/make.sh leek                        # shape and two pictures: shots/trucks/leek/
sh art/trucks/make.sh leek 900 side,rear34        # small, other views: side, left, front, back, top, front34, rear34, low34, nose, tail
sh art/trucks/lineup.sh --colour                  # all five at one scale (after make.sh has built them)
```

`truckkit.py` holds what they share, on top of `../rx_clay/claykit.py`; each truck has a file; `machines.json` has the figures and the colours; `look.py` takes the pictures with Blender. Metres, x to the right, y to the nose, z up.

| | Year | Line in the game | The joke, and where it is |
|---|---|---|---|
| **Kitami Leek** | 1986 | Straight from the field. Then across the next one. | The small one, the Turnip's big brother: its back is a market stall with awning, crates and scales |
| **Wade Grandad** | 1954 | Older than the road. He knows a short cut. | Spectacles for lamps, a moustache for a bumper, a flat cap for a roof, a thermos flask for the air |
| **Brenta Millepiedi** | 1987 | Six wheels. It feels like more. | A millipede: feelers, eyes on the forehead, a body in segments |
| **Norrbo Kitchen Sink** | 1985 | It takes everything along. Guess what else. | The service truck. The side is open: sink, cooker, pans that swing, wheels on the roof |
| **Plinth Daft** | 1988 | It moves sofas. It is also overtaking you. | A removal van with two of everything: engines, coolers, scoops, pairs of chimneys, ironing boards. A sofa in the back, gold wheels |

They salute, in general terms: the small four-wheel-drive lorries that finish desert races ahead of big ones; the bonneted lorries of the 1950s that private teams still entered decades later; the six-wheeled works racers of the 1980s; the assistance trucks that race because they must be at the next camp anyway; the fastest desert race trucks there ever were.

## Figures

| | Weight, kg | Engine | Power, kW at rpm | Top, km/h |
|---|---|---|---|---|
| Leek | 6,200 | 7.4 litres, six in a row, turbo diesel | 220 (300 hp) at 2600 | 138 |
| Grandad | 7,400 | 11 litres, six in a row, turbo diesel out of something younger | 237 (320 hp) at 2100 | 137 |
| Millepiedi | 9,400 | 13 litres, V8, turbo diesel | 382 (500 hp) at 1900 | 162 |
| Kitchen Sink | 9,800 | 12 litres, six in a row, turbo diesel | 347 (460 hp) at 1900 | 140 |
| **Daft** | 12,000 with sofa | **2 x 17 litres**, two sixes in a row, four turbos | **1,490 (2 x 1,000 hp)** at 2000 | **218** |

The four have between 31 and 40 W for each kilogram with their crews, the Daft has 122. It needs them: 1,200 hp, about the most such trucks had, would leave a box of this size at 180 km/h.

In the terms of `CAR_SPEC` and `tuning.ts` (`mass` with a crew of two and their tools; limit, idle, launch, gear changes and torque stand in `machines.json`):

| | wheelbase, track | radius, tyre | mass | front | cg | yaw, pitch, roll inertia | spring | droop, bump | drag | brake | rearShare | speeds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Leek | 3.4, 1.86 | .6, .18 | 6400 | .52 | 1.25 | 19333, 20933, 7040 | 125000 | .136, .204 | 2.6 | 48000 | .55 | 14, 20, 36, 56, 82, 112, 142 |
| Grandad | 4, 1.88 | .6, .18 | 7600 | .48 | 1.2 | 30558, 32458, 8360 | 181000 | .112, .168 | 2.8 | 57000 | .5 | 12, 18, 32, 50, 76, 106, 138 |
| Millepiedi | 3.6, 2 | .63, .2 | 9600 | .4 | 1.25 | 42888, 45288, 10560 | 188000 | .136, .204 | 2.9 | 72000 | .6 | 14, 17, 27, 40, 58, 82, 112, 140, 165 |
| Kitchen Sink | 3.9, 2 | .63, .19 | 10000 | .47 | 1.55 | 43533, 46033, 11000 | 208000 | .128, .192 | 4 | 75000 | .5 | 12, 16, 28, 44, 66, 94, 122, 148 |

The Millepiedi has three axles, the physics two: the wheelbase runs to the middle of the hind pair, and both of them turn and move with that one.

Size with everything on it (long, wide with mirrors, high): Leek 5.5, 2.7, 3.4; Grandad 6.5, 2.9, 3.3; Millepiedi 6.9, 3.1, 3.5 with its feelers; Kitchen Sink 6.8, 3.2, 4.4; Daft 7.5, 3.2, 5.8 (its box 4.7).

Weight, power and speed of the four are typical of their classes, not of one truck. The Daft is made up. The trucks it salutes had about 1,200 hp and ten tonnes and did over 200, but they were under three metres high.

## What makes each one special

| | To drive | Its trick | Sound |
|---|---|---|---|
| Leek | Short and quick on its feet, turns inside all the others, runs out of breath on the plain | Two for one: a few leeks fly off to each side, for the crowd | A small busy six, 1-5-3-6-2-4, the quick whistle of one turbo. Crates rattle |
| Grandad | Long nose, everything takes its time, but he never gets stuck: the most pull at the lowest revs | Cap: he tips it. The peak goes up and down once | A slow deep six, gears that sing in every ratio, a cough at each change |
| Millepiedi | The serious one: the fastest of the four on the straight and over holes, will not turn round in one go | Wave: a ripple runs through the segments from front to back, a small hop with it | V8 at 90 degrees, 1-5-4-2-6-3-7-8: a burble that grows into a drone; many tyres |
| Kitchen Sink | Tall and heavy, sways like a boat. It has a spare for everything, and one feels each of them | Dinner: the pans clang together | A long-legged six, muffled; over every hole a drawer of cutlery |
| Daft | Turns like a building. Between corners nothing on four wheels has a right to be that quick, and nothing with that much roof | Kettle on, both of them: four chimneys spit fire, two irons steam, and for three seconds all two thousand horses pull at once | Two sixes a little apart in speed, so they beat against each other. Low roar, four turbos whistling an octave above, a great sneeze at every change |

## What the other four can share

One tyre and one wheel in two sizes (.60 to .63 and, a fifth larger, .76), one axle with springs, dampers and rods, one frame, one engine with turbo (twice in the Daft), one mirror, one round lamp, one driver, one inside of a cab in the size of the smallest. That is about half of what one sees. Its own for each: the shape of the cab, the back and the joke. In the crates and in the kitchen each thing exists once and is set down many times.

Tried and left out: the Daft as a loaf-shaped delivery van and as a block of flats with balconies (`daft_sketch.py`). The flats are the funnier outline, but nobody would believe a road under them, and one could not see that it was built for sofas.
