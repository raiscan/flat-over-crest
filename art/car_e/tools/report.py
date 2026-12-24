"""writes REPORT.md with the numbers of the current build"""
import json, os
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(H)
t = json.load(open('out/tris.json')); c = json.load(open('out/car.json')); m = json.load(open('out/tex/materials.json'))
mb = lambda f: '%.2f MB' % (os.path.getsize('out/' + f) / 1e6); tex = sum(os.path.getsize('out/tex/' + f) for f in os.listdir('out/tex')); whole = tex + sum(os.path.getsize('out/' + f) for f in ('car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb', 'car.json'))
rows = '\n'.join('| `%s` | %s | %s | %s |' % (n, *(format(t[k].get(n, 0), ',') for k in ('lod0', 'lod1', 'lod2'))) for n in t['lod0'])
open('REPORT.md', 'w').write(f'''# Brenta Lama

A tiny mid-engined wedge of 1974, 3.72 m long, built by scripts. It began as a copy of the Dorata's scripts (`art/car_d`); surfaces, panels, lamps, wheels, livery and cabin are new.

**Our own:** pairs of small amber and white lamps beside each round tail lamp in a black band, the name in raised letters where others wear a grille, two blunt exhausts in a cut-out, a mouth in three parts, dented five-spoke wheels, slots on the front haunches, a slanted intake behind the door, a llama as badge, wave bands instead of an arrow.

| File | Triangles | Limit | Size |
|---|---|---|---|
| `car.glb` | {t['lod0_total']:,} | 260,000 | {mb('car.glb')} |
| `car_lod1.glb` | {t['lod1_total']:,} | 70,000 | {mb('car_lod1.glb')} |
| `car_lod2.glb` | {t['lod2_total']:,} | 14,000 | {mb('car_lod2.glb')} |
| `car_proxy.glb` | {t['proxy']:,} | 600 | {mb('car_proxy.glb')} |
| everything | | 16 MB | {whole / 1e6:.2f} MB |

## For the game

- **Eye** {tuple(c['eye'])}, driver on the right.
- **Works colours** `#ece9df` white, `#1d6b43` green, `#d8352b` red.
- **Exhausts** {c['exhaust']}, the same places as in `car.json`: `pipes` in `src/contracts.ts` should say so too.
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
{rows}
''')
