"""Writes out/REPORT.md from the finished files, so that every number in it is measured.   python3 mkreport.py"""
import json, os, struct
H = os.path.dirname(os.path.abspath(__file__)); O = H + '/out/'
t = json.load(open(O + 'tris.json')); c = json.load(open(O + 'car.json')); kb = lambda f: os.path.getsize(O + f) / 1e6
tex = sorted(os.listdir(O + 'tex')); tt = sum(kb('tex/' + f) for f in tex); cars = ['car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb', 'car.json']; tot = tt + sum(kb(f) for f in cars)
def count(f):
    b = open(O + f, 'rb').read(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); return sum(j['accessors'][p['indices']]['count'] // 3 for n in j['nodes'] if 'mesh' in n for p in j['meshes'][n['mesh']]['primitives'])
s = {'lod0': count('car.glb'), 'lod1': count('car_lod1.glb'), 'lod2': count('car_lod2.glb')}
px = t.get('proxy', 0); px = sum(px.values()) if isinstance(px, dict) else px
L = [f'''# Hollbach Bock (car G): report

A short, upright two-door rally coupé of the eighties between two enormous wings; our own design, name and badge (a billy goat in profile, "Bock" is German for billy goat).
Everything is built by the scripts in this folder. No model, picture or badge of a real car was used, and all sponsors are invented.

| file | content | size |
| --- | --- | --- |
| `car.glb` | full model, {s.get('lod0', 0):,} triangles (limit 260,000) | {kb('car.glb'):.2f} MB (limit 11) |
| `car_lod1.glb` | {s.get('lod1', 0):,} triangles (limit 70,000) | {kb('car_lod1.glb'):.2f} MB |
| `car_lod2.glb` | {s.get('lod2', 0):,} triangles (limit 14,000) | {kb('car_lod2.glb'):.2f} MB |
| `car_proxy.glb` | closed hull, {px} triangles (limit 600) | {kb('car_proxy.glb'):.2f} MB |
| `tex/` | {len(tex)} files | {tt:.2f} MB |
| all together | | {tot:.2f} MB (limit 16) |

Eye (game axes): {tuple(c['eye'])}. Exhaust: {c['exhaust']}.
Works colours, first / second / third: `#ECE9DF` white, `#F2B51D` yellow, `#23242A` near-black (the values the game already holds). Wheels white.

## What makes it a car of its own
- nose: four square lamps with round bowls and an amber block at each end; a grille of upright slats with the goat; two wide mouths and a yellow framed brake duct at each end
- tail: one tall grille with upright bars in each corner, lamps with ribbed lenses round the plate, `BOCK` in big letters on the bumper
- bonnet: three louvre fields in a row, one long slot and two small scoops; roof scoop
- wheels: white discs with 16 square slots and an open hub; mirrors, fins, wing stays and splitter ends are our own shapes
- livery: slanted blocks that crowd together towards the tail, in three colours the player can change

## Triangles per node

| node | full | lod1 | lod2 |
| --- | --- | --- | --- |''']
for n in t['lod0']: L.append(f"| {n} | {t['lod0'][n]} | {t['lod1'].get(n, 0)} | {t['lod2'].get(n, 0)} |")
L.append('\nRebuild: `sh art/car_g/rebuild.sh`, then `bash art/car_g/publish.sh`. Sources and licences: `SOURCES.md`. Checks (size, names, air round the tyres): `check.py`.\n')
if os.path.exists(H + '/weak.md'): L.append(open(H + '/weak.md').read())
open(O + 'REPORT.md', 'w').write('\n'.join(L)); print('\n'.join(L)[:1900])
