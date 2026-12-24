"""writes out/REPORT.md with the numbers of the current build"""
import json
t = json.load(open('out/tris.json')); c = json.load(open('out/car.json')); m = json.load(open('out/tex/materials.json'))
rows = '\n'.join('| `%s` | %s | %s | %s |' % (n, *(format(t[k].get(n, 0), ',') for k in ('lod0', 'lod1', 'lod2'))) for n in t['lod0'])
mats = ', '.join('`%s`' % k for k in m if k != 'needles')
open('out/REPORT.md', 'w').write(f'''# Saetta Dorata

The golden wedge. 4.55 x 1.98 x 1.22 m, wheelbase 2.62 m, mid engine, own design with an invented badge (a lightning bolt in a hexagon).

| File | Triangles | Limit |
|---|---|---|
| `car.glb` | {t['lod0_total']:,} | 260,000 |
| `car_lod1.glb` | {t['lod1_total']:,} | 70,000 |
| `car_lod2.glb` | {t['lod2_total']:,} | 14,000 |
| `car_proxy.glb` | {t['proxy']:,} | 600 |

## For the game

- **Eye** at (0.36, 0.918, -0.045), the driver looks 2.1 m down at 20 m (`gaze` in `src/contracts.ts`). All dials are visible through the wheel, below the top of the rim.
- **Scissor doors**: `car.json` -> `scissor` -> `door_FL`, `door_FR`: `pivot`, `axis`, `angle` (radians, turn by +angle about the axis, all in game axes). `carries` names the mirror that has to turn with the door. The side windows (material `glass`) and the inner door trim are part of the door nodes, so they go up too; the node `glass` holds only the windscreen.
- **Start number**: five places in `tex/number.json` (both doors, bonnet, both wing end plates). The digits in the pictures here (63) are painted in for the proof renders only.
- **Needles** and **hands** as asked: `materials.json` -> `needles`; `hands` has the origin and axes of `steering_wheel`.
- **Paint** is metal; `materials.json` -> `paint` -> `metals.gold`. Mask: red = polished gold, green = satin gold, blue = pale gold lines.
- Nodes the brief leaves out for this car: `door_RL`, `door_RR`, `wiper_R`.

## Nodes

| Node | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
{rows}

## Materials

{mats}

Eight of them carry pictures (tyre, interior, dash, fabric, suit, plate, mesh, flap), the most the game takes.

## What is still weak

- Seen from behind under a pale sky, roof and engine cover reflect the sky at a flat angle and turn cream instead of gold; sides, tail and nose stay gold. The lacquer strength of the paint is fixed at 1 in the game's `carmodel.ts`; a lower value there might bring the colour back (not tried).
- LOD2 shows soft dents in the reflections of doors and wings when it is looked at from close by.
- Bonnet and engine cover have no inner side: they are not made to be opened.
- The footwell and the pedals are very dark and hardly visible.
- The roof is low: only at the highest movement of the head (a hard landing) does its edge come into the cockpit view at the top right, and the corner of the picture can cut into the lining for a moment.
- Seen from inside, the game's view cuts through the padded tube beside the driver's head when it turns far to the right.

## Rebuilding

`./rebuild.sh` makes textures, car, simpler models, proxy and `car.json`; `./rebuild.sh renders ship` also makes the picture set in `out/renders/` and copies the result to `assets/car/dorata/`. The picture set needs the skies and the gravel picture named in SOURCES.md in `cache/car_d/`. Fine grain in four cockpit textures comes from unseeded noise, so those files differ slightly from run to run. Shape numbers are in `design.py`, body and panels in `masters.py`, `loft.py`, `body.py`, parts in `parts.py`, cockpit in `interior.py`, pictures in `textures.py`. Sources: [SOURCES.md](../SOURCES.md).
''')
