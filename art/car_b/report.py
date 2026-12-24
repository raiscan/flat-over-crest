"""Write the integration notes using the actual exported mesh counts."""

from collections import defaultdict
from datetime import datetime, timezone

from verify import GLB, MATERIALS, NODES, OUT

def triangles(asset,node):
    return sum(asset.doc["accessors"][p["indices"]]["count"]//3 for p in asset.primitive(node))

def write_atomic(path,text):
    temporary=path.with_name("."+path.name+".build")
    temporary.write_text(text+"\n")
    temporary.replace(path)

files=("car.glb","car_lod1.glb","car_lod2.glb","car_proxy.glb")
entries=[]
for name in files:
    asset=GLB(OUT/name)
    count=sum(triangles(asset,node) for node in asset.nodes.values())
    size=asset.path.stat().st_size/(1024*1024)
    entries.append(f"| [{name}]({name}) | {count:,} | {len(asset.nodes)} | {size:.2f} MiB |")

hero=GLB(OUT/"car.glb")
counts=defaultdict(int)
for name,node in hero.nodes.items():
    if name.startswith(("body","bonnet","boot","bumper","door","wing","mirror")):
        group="body and trim"
    elif name.startswith(("wheel","caliper")):
        group="wheels and steerable brake assemblies"
    elif name.startswith(("steering","interior","crew","hands","needle")):
        group="cockpit and crew"
    else:
        group="lamps, glazing, wipers, flaps and underbody"
    counts[group]+=triangles(hero,node)
counts_text=", ".join(f"{count:,} in the {group}" for group,count in counts.items())
node_list=", ".join(f"`{name}`" for name in sorted(NODES))
material_list=", ".join(f"`{name}`" for name in sorted(MATERIALS))
rows="\n".join(entries)

report=f"""# Corran Tarn · Builder B

Original mid-1990s four-door rally saloon with a right-hand-drive cabin, articulated panels and running gear, and an ivory, plum and amber works livery. The colour mask carries three independent player-colour weights.

## Exports

| File | Triangles | Nodes | Size |
| --- | ---: | ---: | ---: |
{rows}

LOD0 uses {counts_text}. Counts come from exported GLB indices. The two distance models use smaller embedded preview maps and share the same full-resolution game textures and material names.

The car uses +Y up and −Z forward in GLB. Wheel pivots are ±0.765 m across the car, ±1.275 m longitudinally and 0.325 m above ground. Wheels roll about local X and the steering wheel turns about its local Z. The single closed `car_proxy` mesh is for reflections and shadows.

## Node and material names

{node_list}.

{material_list}.

[Material parameters and texture filenames](tex/materials.json). Every mesh primitive carries `COLOR_0`. R is baked assembled-car AO, G is mud affinity, B is convex-edge wear and A is 1. The renderer should treat these channels as data.

## Race number and cockpit integration

- Read [number.json](tex/number.json) for the left door, right door and roof placements, in that order. Centres, sizes and angles follow the exported GLB UV0 convention. [digits.png](tex/digits.png) is a white digit atlas on transparency with ten equal-width cells, from 0 through 9. The fixed decals leave the three number areas blank. The supplied proofs show 27 as a sample. The optional `paint_nrm.jpg` adds fine surface relief to the livery.
- Apply the needle rotations to their respective local Z axes. The geometry points at the zero mark at rest. `materials.json` records zero and full-scale rotations as offsets from rest, in radians. Both dials sweep clockwise by 3π/2 radians. Full scale is 9,000 RPM and 240 km/h.
- Show `hands` in the cockpit and use the same local Z steering rotation as `steering_wheel`. The two nodes share an origin and rotation. Hide the crew in cockpit mode and hide `hands` in exterior views. The cockpit proof uses Blender eye point (0.36, −0.25, 1.12) and 75° horizontal field of view.
- The [chase proof](renders/15_chase.png) is 5.5 m behind the origin, 1.6 m up and 65° horizontal field of view. [Source credits](../SOURCES.md).

## Rebuild and verification

```bash
bash art/car_b/rebuild.sh
```

The script uses Blender 5.2, Python 3 with Pillow and installed DejaVu fonts. The CC0 environment files live in the ignored cache. The build writes a staged package, verifies the exports and fifteen 1920 × 1080 proofs, then exchanges directories with the live package. Setting `CORRAN_OUTPUT` builds and verifies only that stage. The prior live package is retained under `cache/car_b/`.

The verifier checks triangle limits, nodes, materials, wheels and steering pivots, local needle axes and the shared steering-hand transform. It checks the closed proxy, sampled paint UV overlap, number atlas, texture dimensions and render files. A headless Chromium smoke test loaded all four exports through Three.js and exercised the steering and needle rotations. Cycles reads the exported hero GLB for the proof set. The proofs use an offline glass and lighting setup, so driving, crash separation and the game’s material shaders still need in-game verification.

The hand and sleeve shapes and the lamp mouldings show their construction in close views. The fine bonnet and bumper gaps are modelled for an assembled vehicle, with independent part separation left to the game. LOD2 is intended for distance.
"""
write_atomic(OUT/"REPORT.md",report.rstrip())
write_atomic(OUT/"STATUS.txt",f"Tarn final {datetime.now(timezone.utc):%Y-%m-%d %H:%M:%S UTC}")

