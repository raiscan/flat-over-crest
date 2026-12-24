# Flat Over Crest vegetation

The catalogue contains 55 unique GLBs and 81 shared textures. The three LODs share a ground-level origin. The game files total 29.62 MB, including 13.44 MB of geometry and 16.13 MB of textures. Scots pine is shared between Glen and Järvilinna. The Glen plantation spruce and saplings are also available in Norrfjäll.

| Place | Available variants |
| --- | ---: |
| Glen Corrie | 26 |
| Järvilinna | 11 |
| Norrfjäll | 9 |
| Col des Aigles | 7 |
| Terra Rossa | 9 |

| Kind | Largest LOD0 | Largest LOD1 | Largest LOD2 |
| --- | ---: | ---: | ---: |
| Tree | 10,948 | 3,983 | 704 |
| Sapling | 5,312 | 1,712 | 366 |
| Bush, fern or cover | 1,412 | 234 | 92 |
| Grass | 344 | 132 | 26 |
| Woody debris, log or stump | 3,988 | 988 | 250 |

## Loading the assets

Read `assets/plants/plants.json` and select a single node from `lod0`, `lod1` and `lod2` for each instance. Texture paths are relative to `assets/plants/`. Foliage uses double-sided alpha testing at 0.5. Sample the colour atlas as sRGB and sample the normal and material maps as linear data.

`COLOR_0` is packed plant data. Apply red as the local occlusion and crown-depth multiplier. Use green for branch sway, blue for leaf flutter and alpha for wind phase. The runtime material needs to intercept Three.js vertex-colour multiplication so the packed wind phase leaves opacity controlled by the atlas alpha. The material map stores roughness, translucency and occlusion in RGB.

## Render checks

`render.py -- full HIP` makes a forest edge and a verge detail, which show the same 60 × 60 m test area at 1920 × 1080. The camera is 1.2 m above the terrain. All vegetation and woody debris in both images come from the shipped GLBs. The ground mesh, gravel and standing water form the test fixture. The tall conifer instances are seated against the slope at the root flare. Each variant has a validation sheet in [renders](renders), arranged left to right at 2 m, 25 m and 70 m. The close tree panels show the trunk and nearby branching. The small-plant panels use a longer lens for visibility.

The Scottish scene captures the plantation spacing, wet gravel and late-autumn colour. At close range the branch-card layering is still visible in some crowns, and the low ground cover, water edges and some shallow root flares still read as rendered. Birch, olive and snow clumps are simplified. The snow load, texture mip coverage and wind require gameplay checks once the stage renderer is wired up. The offline checks cover Three.js GLTFLoader parsing, material names, texture encoding, LOD bounds, triangle budgets and the download cap.

## Rebuilding

Use Python with Pillow and Blender 5.2. Rebuild from the project root.

```bash
python art/plants/fetch_sources.py
python art/plants/textures.py
blender -b -t 4 --python-exit-code 1 --python art/plants/bake_twigs.py -- CPU
python art/plants/textures.py --baked
blender -b -t 4 --python-exit-code 1 --python art/plants/reduce_scans.py
blender -b -t 4 --python-exit-code 1 --python art/plants/reduce_trunks.py
python art/plants/build.py all
python art/plants/validate.py all
blender -b -t 4 --python-exit-code 1 --python art/plants/render.py -- full HIP
blender -b -t 4 --python-exit-code 1 --python art/plants/render.py -- sheets HIP
```

The sheet renderer skips existing PNGs. Move a sheet out of `art/plants/renders/` to regenerate it. [SOURCES.md](SOURCES.md) has the download credits.

## Added on 24 December 2026

The catalogue now contains 58 GLBs and the same 81 textures, 38.04 MB together (limit 40 MB). The tables above describe the first 55.

| Plant | LOD0 / LOD1 / LOD2 triangles | What it is for |
| --- | ---: | --- |
| scots_pine_open_01 | 8,172 / 2,775 / 1,063 | a pine that grew in the open: boughs far down the trunk, plates of needles. Stands wherever a tree has no close neighbours |
| olive_umbrella_01 | 4,976 / 1,714 / 708 | flat, wide crown for Terra Rossa |
| bracken_rust_02 | 432 / 204 / 44 | second shape of the low, arching bracken |

Rebuilt: bracken_rust and fern_green (fronds arch over instead of standing up like a funnel), snow_spruce_01 and snow_spruce_02 (snow lies on the boughs as small roofs of twig pictures that the shader whitens and softens, instead of solid pads).

One plant alone: `python3 art/plants/build.py <name>`. A plant's seed is its place in the catalogue, so new plants belong at the end.
