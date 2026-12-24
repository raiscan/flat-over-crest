# Tanigawa Oni

A look-alike of a famous red and white four-door rally saloon with a giant wing (about 1999), drawn as our own car: own maker, name, badge, sponsors, crew and livery.

## Making it
`rebuild.sh` makes everything: the pictures, the four models, the check, the copy into `assets/car/oni/`.

| file | holds |
| --- | --- |
| `design.py` | the curves of the body |
| `body.py` | panels, gaps, glass |
| `parts.py` | lamps, wheels, wing, mouth, vents, small things |
| `interior.py` | cabin, crew, hands (with the shared tools in `art/cockpit/`) |
| `layout.py`, `textures.py`, `livery.py` | paint sheet, pictures, lettering and claw marks |
| `build.py` | puts it together, bakes the shade, makes the two far versions and the shadow shape |
| `audit.py` | sizes, parts, materials, triangles against the limits |
| `render_set.py`, `rend.py`, `sheet.py`, `stage_shape.py` | pictures for looking at it |
| `common.py`, `builder.py`, `mats.py`, `proj.py` | tools |

## Our own car, not a copy
1. Headlamps: a dark wedge with three round eyes that shrink towards the nose.
2. Nose: two slanted nostrils with a horned mask between them instead of a badge in a grille.
3. Two white fangs in the corners of the mouth.
4. Tail lamps: three bright claw marks in dark red.
5. Wing plates cut to a horn, bolted blisters, white pillar with the mask, claw-torn livery; all names and sponsors are invented.

## Sizes
| file | triangles | limit | bytes |
| --- | --- | --- | --- |
| `car.glb` | 256,324 | 260,000 | 8,601,760 |
| `car_lod1.glb` | 68,277 | 70,000 | 2,964,192 |
| `car_lod2.glb` | 12,906 | 14,000 | 809,016 |
| `car_proxy.glb` | 536 | | 13,096 |

The folder is 15.11 MB with its pictures. Driver's eye 0.36, 1.12, 0.20 (right-hand drive). Works colours `#d32a26`, `#f1efe6`, `#23242a`.

## Known weak points
- From a hand's breadth away: a small step in the bumper gap by the inner ends of the nostrils, slightly angular corners on some gaps, a flat-looking floor in the bonnet vents.
- The far version (more than about 50 m) has a small dark triangle on the rear blister.
- Room round the tyres: 5.8 cm or more to the body, bumpers and flaps at full lock; 2.1 cm to the struts and sump guard; 2 cm between the inner side of the rear tyre and the cabin floor.
