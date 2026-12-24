# Hollbach Bock (car G): report

A short, upright two-door rally coupé of the eighties between two enormous wings; our own design, name and badge (a billy goat in profile, "Bock" is German for billy goat).
Everything is built by the scripts in this folder. No model, picture or badge of a real car was used, and all sponsors are invented.

| file | content | size |
| --- | --- | --- |
| `car.glb` | full model, 222,222 triangles (limit 260,000) | 8.38 MB (limit 11) |
| `car_lod1.glb` | 67,617 triangles (limit 70,000) | 3.26 MB |
| `car_lod2.glb` | 12,702 triangles (limit 14,000) | 0.84 MB |
| `car_proxy.glb` | closed hull, 532 triangles (limit 600) | 0.01 MB |
| `tex/` | 23 files | 2.67 MB |
| all together | | 15.17 MB (limit 16) |

Eye (game axes): (0.36, 1.1, 0.28). Exhaust: [[0.5, 0.243, 2.03]].
Works colours, first / second / third: `#ECE9DF` white, `#F2B51D` yellow, `#23242A` near-black (the values the game already holds). Wheels white.

## What makes it a car of its own
- nose: four square lamps with round bowls and an amber block at each end; a grille of upright slats with the goat; two wide mouths and a yellow framed brake duct at each end
- tail: one tall grille with upright bars in each corner, lamps with ribbed lenses round the plate, `BOCK` in big letters on the bumper
- bonnet: three louvre fields in a row, one long slot and two small scoops; roof scoop
- wheels: white discs with 16 square slots and an open hub; mirrors, fins, wing stays and splitter ends are our own shapes
- livery: slanted blocks that crowd together towards the tail, in three colours the player can change

## Triangles per node

| node | full | lod1 | lod2 |
| --- | --- | --- | --- |
| body | 64498 | 23802 | 4341 |
| bonnet | 14227 | 5254 | 958 |
| bootlid | 6079 | 2245 | 408 |
| door_FL | 6356 | 2347 | 427 |
| door_FR | 6356 | 2347 | 427 |
| bumper_F | 8577 | 3167 | 577 |
| bumper_R | 5550 | 2049 | 373 |
| wing | 2378 | 878 | 160 |
| mirror_L | 508 | 187 | 34 |
| mirror_R | 508 | 187 | 34 |
| glass | 4558 | 1683 | 307 |
| lamps | 8482 | 2722 | 535 |
| lamps_glass | 3599 | 1328 | 242 |
| interior | 31496 | 2742 | 498 |
| steering_wheel | 5014 | 234 | 112 |
| hands | 4996 | 142 | 142 |
| needle_rpm | 116 | 24 | 24 |
| needle_speed | 116 | 24 | 24 |
| wheel_FL | 8792 | 3247 | 592 |
| wheel_FR | 8792 | 3247 | 592 |
| wheel_RL | 8792 | 3247 | 592 |
| wheel_RR | 8792 | 3247 | 592 |
| caliper_FL | 348 | 64 | 24 |
| caliper_FR | 348 | 64 | 24 |
| caliper_RL | 348 | 64 | 24 |
| caliper_RR | 348 | 64 | 24 |
| wiper_L | 206 | 76 | 24 |
| wiper_R | 206 | 76 | 24 |
| flap_FL | 156 | 57 | 24 |
| flap_FR | 156 | 57 | 24 |
| flap_RL | 156 | 57 | 24 |
| flap_RR | 156 | 57 | 24 |
| crew_driver | 2284 | 759 | 134 |
| crew_codriver | 2296 | 762 | 135 |
| underbody | 6684 | 1110 | 202 |

Rebuild: `sh art/car_g/rebuild.sh`, then `bash art/car_g/publish.sh`. Sources and licences: `SOURCES.md`. Checks (size, names, air round the tyres): `check.py`.

## What is right

- Shape, panels and wings hold together from every side, in daylight and at night; no folded faces, no holes, no spikes at the corners.
- The four lamps, the goat, the names and the numbers are readable and not mirrored. The names have thin outlines, so they stay readable whatever colours a player picks.
- Cockpit: clear view over the bonnet, working needles and wheel, instruments lit at night.
- Seen in the game: from four sides in the works colours and in a red and teal scheme; at night from behind and from the driver's seat.

## What is weak

- The name on the bonnet is hard to read from low in front, and stands upside down in the bonnet camera (it is meant to be read from the front).
- The roof edge with its sun strip takes about a sixth of the picture in the cockpit view.
- Driver and co-driver are simple: smooth arms and bodies, good enough through the glass, not for a close look.
- The damper inside the wheel arch comes within 24 mm of the front tyre at full steering lock. Nothing touches, but it is the tightest place on the car.
- Sprung up by 6 cm the tyres clear the arches by only a few millimetres.
- The simplest model has slightly ragged tyres where they meet the ground. It is only used far away.
- A few inner faces look the wrong way round (0.8 % of the rays in `holes.py`). The game draws both sides, so nothing shows; a program that hides back faces would show small gaps.

## Not checked

- Holes and the air round the tyres were measured on the full model of an earlier build; on the final build only on the second model (58 mm at rest, nothing touches).
- The outlined names were looked at flat on five colours, not yet on the car in the game.
- Night pictures come from the previous version of the game, not from the current one.
- The garage page and the car's photograph for the menu.
- Speed on a weak computer. The triangle counts and file sizes keep to the limits.
