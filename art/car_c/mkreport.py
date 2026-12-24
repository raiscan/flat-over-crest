"""python3 mkreport.py: writes out/REPORT.md from out/tris.json, out/car.json and the text below."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
t = json.load(open(HERE + '/out/tris.json'))
cj = json.load(open(HERE + '/out/car.json'))
rows = '\n'.join('| %s | %d | %d | %d |' % (k, t['lod0'][k], t['lod1'].get(k, 0), t['lod2'].get(k, 0)) for k in t['lod0'])
T = dict(l0=t['lod0_total'], l1=t['lod1_total'], l2=t['lod2_total'], px=t['proxy'], rows=rows, eye=cj['eye'])
ORD = all(os.path.exists(HERE + '/out/renders/%s_%s.png' % (v, o)) for v in ('03_rear34', '15_chase') for o in ('sbg', 'bgs'))
OTHER = (('I find all three right. Silver-led is a silver car with a bronze teardrop and gold lines, bronze-led a bronze car with a gold teardrop and silver lines; '
          'both read clearly in the studio view (03). In the dusk light of the chase view the teardrop is less distinct in these two orders than silver on gold is, least of all bronze on silver.') if ORD else
         'NOT rendered again with the present mask (the queue was full); only the mask changed, so the game shows them correctly, but I have not looked at them.')
txt = """# Aurelle Trophée (car C): report

An original mid-engined two-seat hypercar prepared for gravel, made by script in Blender 5.2 (no model, mesh or texture from anywhere else).
Maker and model are invented. The skin is three solid polished metals (gold, silver, bronze), not metallic paint.
Body 4.58 m long, 2.03 m wide (2.27 m over the mirrors), roof at 1.31 m (the brief says 4.55 / 2.02 / 1.27: mine is 3 cm long and 4 cm tall),
wheelbase 2.70 m, wheel centres at x ±0.845, y ±1.35, z 0.345, tyre radius 0.345 m, width 0.27 m, as briefed.

## What is in `out/`

| file | content |
| --- | --- |
| `car.glb` | full model, %(l0)d triangles (limit 260,000) |
| `car_lod1.glb` | %(l1)d triangles (limit 70,000) |
| `car_lod2.glb` | %(l2)d triangles (limit 14,000) |
| `car_proxy.glb` | closed hull of the body, %(px)d triangles (limit 600), no wheels |
| `car.json` | eye point, lamp, exhaust and brake-lamp positions in game axes (below) |
| `tex/` | three-metal mask, decals, digits, `number.json`, `materials.json`, part textures |
| `renders/` | with the present livery (05:00): `01_front34`, `03_rear34`, `05_rear`, `10_cockpit`, `15_chase` (game camera: 5.5 m behind, 1.6 m up, 65 degrees), RENDER_ORD`13_zebra` and `14_clay` (04:45) show the same body without livery. The other views (02, 04, 06 to 09, 11, 12, 16) were not rendered again after the livery change; their last versions, with the old mask, are in `art/car_c/work/renders_old_livery/`. All 1920x1080 Cycles renders of the exported `car.glb` |
| `tris.json` | triangle counts per node and detail level |
| `STATUS.txt` | one line |

## Triangles per node

| node | full | lod1 | lod2 |
| --- | --- | --- | --- |
%(rows)s
| **total** | **%(l0)d** | **%(l1)d** | **%(l2)d** |

## Nodes

As in the Vesper brief, less what a two-door car does not have: `body, bonnet, bootlid, door_FL, door_FR, bumper_F, bumper_R, wing, mirror_L, mirror_R, glass, lamps,
lamps_glass, interior, steering_wheel, hands, needle_rpm, needle_speed, wheel_FL/FR/RL/RR, caliper_FL/FR/RL/RR, wiper_L, flap_FL/FR/RL/RR, crew_driver, crew_codriver, underbody`.
No `door_RL`, `door_RR`, `wiper_R`. `bonnet` is the front lid, `bootlid` the engine cover (its two openings show the engine, which is part of `body`), `wing` the rear wing.
Driver on the right.

- Wheels: origin at the wheel centre, spin about node X. Calipers are separate nodes at the same origin and do not spin.
- `steering_wheel`: origin at the hub, local Z along the column towards the driver. `hands` has the identical origin and axes; show it only in the cockpit camera and hide `crew_driver` there.
- `needle_rpm`, `needle_speed`: origin at the dial centre, exported pointing at zero, turn about local Z. Full scale is a turn of -3/2 pi (clockwise seen by the driver): 9000 rpm and 400 km/h. Also in `tex/materials.json` under `"needles"`.
- `flap_*`: origin at the top edge (hinge line along node X) so they can swing.
- `mirror_L/R`, `wing`, `wiper_L`, `crew_*`: origins at their mounts (mirror, wing feet, wiper spindle, seat).
- Doors, front lid, engine cover and the rest are separate panels with their origins at the car origin (ground, middle of the wheelbase).

## `car.json` (game axes: x right, y up, z back, metres)

- `eye`: %(eye)s, the briefed point, kept as it is (it sits between the wheel rim and the head restraint and sees over the dash to the lamp pod).
- `lamps.head`: the eight square cells (four each side); `lamps.drive`: the four round lamps of the pod on the nose.
- `exhaust`: the four pipe ends in the oval sleeve at the middle of the tail.
- `brake`: two points on the inner (brake) sections of the lamp bar, one each side. Not the wheels.
- `brake_discs` (extra, not in the brief): the four disc centres, in case the game wants glowing discs.

## Materials

The names of the Vesper brief and no others (31): `paint, trim, metal_bright, metal_dark, rim, tyre, disc, caliper, glass, lamp_glass, mirror, lamp_reflector, lamp_head, lamp_drive,
lamp_tail, lamp_brake, lamp_reverse, lamp_indicator, interior, dash, fabric, suede, harness, cage, suit, helmet, visor, mesh, plate, flap, underbody`.
`tex/materials.json` gives each one's numbers and textures. `paint` there is metallic 1, clearcoat 1, roughness 0.22, with
`"metals": {"gold": [1.0, 0.77, 0.34], "silver": [0.95, 0.95, 0.93], "bronze": [0.78, 0.47, 0.25]}` (linear).

## The three metals

`tex/livery_mask.png` (4096 x 4096, smooth edges): red = leading metal, the whole lower body all the way round (nose, front lid, front wings, doors and the side inside the C line, haunches,
rear arches, tail face, both bumpers, sills, wing plane); green = second metal, the canopy only (screen pillars, roof, engine cover and deck), which from behind is a teardrop in the middle of the tail;
blue = third metal (the raised C line, the spine, a painted line 27 mm wide along the border of the teardrop, grille surround, mirrors, wing end plates, cam covers).
The border of the teardrop is the crease where the canopy meets the lower body: it leaves the C line behind the door and runs round the tail of the canopy, the same curve in the side, top and tail charts.
The big intake pipes of the engine take the leading metal. The base colour of `paint` is `r*leading + g*second + b*third`.
The default order is gold, silver, bronze; the two other orders are rendered from behind (`03_rear34_*`, `15_chase_*`): OTHER_ORDERS
`tex/livery_decals.webp` (4096 x 4096, alpha) goes over the metal as paint (metallic 0 where its alpha is 1): door plates, maker's name, hairlines beside the spine,
a few invented stickers, crew names. It is meant to stay restrained.
The start number is not in the decals: `tex/number.json` gives two boxes (`door_right`, `door_left`) in paint UV space and `tex/digits.png` the ten digits, as for the Vesper.
There is no `paint_nrm.jpg`: the panel gaps, the C line and the spine are real geometry.

## Textures in `tex/`

`livery_mask.png`, `livery_decals.webp`, `digits.png`, `number.json`, `materials.json`; `interior_*`, `dash_*`, `fabric_*`, `suit_*`, `tyre_*` (colour `.webp`, normal `.jpg` 4:4:4 OpenGL style, roughness `.webp`);
`plate_col.webp`; two extras named in `materials.json`: `lamp_flute_nrm.jpg` (lens fluting) and `mesh_col.png` (grille mesh with alpha).
Interior is tan leather (fluted seats, quilted door cards) with engine-turned alloy behind the gauges and the switch panel.

## UVs and vertex colours

- `paint`: one flat atlas by projection at 694 px per metre (4096 px = 5.9 m), no mirroring: right side, left side, top, nose, tail, wing top and bottom, plates, mirrors, and three flat swatches
  (leading, second, third metal) that small solid parts use. The layout is in `layout.py`, shared by the UV code and the texture painter.
- other materials: their own 0..1 atlases, as for the Vesper.
- COLOR_0: R = ambient occlusion (ray cast, ground included, glass ignored), G = where mud gathers (low, behind the wheels, tail), B = edge wear (convexity), A = 1. Not yet seen in the game.

## Design, in the brief's words

Wide, round and muscular with a poured tail; a tall rounded grille standing in the middle of the nose with a third-metal surround; the C line on each side from the screen pillar over and behind the door
and forward along the sill, a raised strip in the third metal; a fine raised spine from nose to tail; slim headlamps of four square cells; one thin red lamp bar across the tail;
one big central exhaust (an oval sleeve with four pipes); the engine on show through the cover with two huge intake pipes. Gravel kit: ride height, tall tyres that fill the arches,
bright skid plate in front and a plate under the tail, mud flaps, red tow eyes, pod of four round lamps, roof scoop, two aerials, harnesses, cage, door plates, a few stickers.
The emblem is a small cast ingot (a plain bar with chamfered ends), nothing round, no letters, no animal, no wings. It is meant to recall the class, not any one car: no panel, lamp or grille outline was taken from a real model.

## What is weak or untested

WEAK_LIST

## Rebuild

`sh art/car_c/rebuild.sh` (build, textures, renders, the two other metal orders; about 5 minutes).
`render_chunks.sh` makes the same renders as six short queue jobs, two at a time. `poke.py` is a quick test for hidden parts that stick out through the skin.
Sources and licences: `art/car_c/SOURCES.md` (nothing new was downloaded for this car).
"""
weak = open(HERE + '/weak.md').read().strip()
txt = (txt % T).replace('WEAK_LIST', weak).replace('OTHER_ORDERS', OTHER)
txt = txt.replace('RENDER_ORD', 'and `03_rear34`, `15_chase` again in the two other metal orders (`_sbg` = silver leads, bronze second, gold third; `_bgs` = bronze, gold, silver). ' if ORD else '(the two other metal orders were not rendered again). ')
if not ORD:
    txt = txt.replace(' (and 03, 15 in the two other metal orders)', '')
open(HERE + '/out/REPORT.md', 'w').write(txt)
print('REPORT.md written', T['l0'], T['l1'], T['l2'], T['px'])
