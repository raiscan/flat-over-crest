# Brenta Lama

A tiny mid-engined wedge of 1974, 3.72 m long, built by scripts. It began as a copy of the Dorata's scripts (`art/car_d`); surfaces, panels, lamps, wheels, livery and cabin are new.

**Our own:** pairs of small amber and white lamps beside each round tail lamp in a black band, the name in raised letters where others wear a grille, two blunt exhausts in a cut-out, a mouth in three parts, dented five-spoke wheels, slots on the front haunches, a slanted intake behind the door, a llama as badge, wave bands instead of an arrow.

| File | Triangles | Limit | Size |
|---|---|---|---|
| `car.glb` | 253,775 | 260,000 | 10.06 MB |
| `car_lod1.glb` | 67,995 | 70,000 | 3.45 MB |
| `car_lod2.glb` | 12,943 | 14,000 | 0.80 MB |
| `car_proxy.glb` | 530 | 600 | 0.01 MB |
| everything | | 16 MB | 15.93 MB |

## For the game

- **Eye** (0.32, 0.9, 0.02), driver on the right.
- **Works colours** `#ece9df` white, `#1d6b43` green, `#d8352b` red.
- **Exhausts** [[-0.072, 0.404, 1.855], [0.072, 0.404, 1.855]], the same places as in `car.json`: `pipes` in `src/contracts.ts` should say so too.
- **Start number:** both doors and the roof (`tex/number.json`).
- Rear tyres are 4 cm wider than the front ones.
- Not on this car: `door_RL`, `door_RR`, `wiper_R`.

## Weak points

- With the wheels turned right in, 54 mm of air are left to the lining of the front arch instead of 60. Nothing touches, not even with the springs 4 cm further in.
- The simplest model has dents in its lamps and doors; the game shows it from about 48 m on.
- Lid and engine cover have no inner side of their own.
- The name at the back is not lit at night; it is readable, but dim.

## Making it again

`sh rebuild.sh` (Blender, Python with Pillow, ImageMagick), with `ship` also the copy into `assets/car/lama`. `tools/quick.sh` gives a look within seconds without the graphics card, `tools/lods.py` the simpler models side by side, `tools/see.ts` the car in the running game from every side and in a crash, `tools/paints.ts` other colours and tyres.

## Triangles per node

| Node | Full | LOD1 | LOD2 |
|---|---|---|---|
| `body` | 55,685 | 17,823 | 3,279 |
| `bonnet` | 7,276 | 2,346 | 418 |
| `bootlid` | 20,029 | 6,536 | 1,208 |
| `door_FL` | 15,351 | 4,371 | 798 |
| `door_FR` | 15,352 | 4,373 | 797 |
| `bumper_F` | 10,775 | 4,200 | 760 |
| `bumper_R` | 9,038 | 2,933 | 542 |
| `wing` | 1,236 | 442 | 78 |
| `mirror_L` | 952 | 309 | 57 |
| `mirror_R` | 952 | 309 | 57 |
| `glass` | 1,552 | 302 | 56 |
| `lamps` | 14,400 | 5,117 | 1,431 |
| `lamps_glass` | 2,848 | 928 | 173 |
| `interior` | 30,265 | 1,761 | 292 |
| `steering_wheel` | 5,264 | 309 | 57 |
| `hands` | 5,004 | 154 | 151 |
| `needle_rpm` | 116 | 20 | 18 |
| `needle_speed` | 116 | 20 | 18 |
| `wheel_FL` | 10,274 | 3,251 | 540 |
| `wheel_FR` | 10,274 | 3,251 | 545 |
| `wheel_RL` | 10,274 | 3,251 | 541 |
| `wheel_RR` | 10,274 | 3,251 | 544 |
| `caliper_FL` | 456 | 74 | 20 |
| `caliper_FR` | 456 | 74 | 20 |
| `caliper_RL` | 456 | 74 | 20 |
| `caliper_RR` | 456 | 74 | 20 |
| `wiper_L` | 304 | 99 | 20 |
| `flap_FL` | 300 | 50 | 20 |
| `flap_FR` | 300 | 50 | 20 |
| `flap_RL` | 300 | 50 | 20 |
| `flap_RR` | 300 | 50 | 20 |
| `crew_driver` | 3,944 | 643 | 133 |
| `crew_codriver` | 3,164 | 516 | 95 |
| `underbody` | 6,032 | 984 | 175 |
