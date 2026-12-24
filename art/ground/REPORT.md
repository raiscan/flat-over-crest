# Flat Over Crest ground assets

The game reads the ID-keyed manifests in `assets/ground/ground.json`, `assets/rocks/rocks.json` and `assets/sky/sky.json`. Source credits are in [SOURCES.md](SOURCES.md).

## Delivery and verification

The first Glen Corrie handoff included ten materials, eight pebble variants, two boulders and `glen_mist`. The complete pack contains 24 ground materials, 12 boulders, two cliff faces, three 2 m wall modules and a broken end, one GLB with eight pebbles, and ten skies.

| Place | Ground | Rocks | Skies | Stage download |
| --- | ---: | ---: | ---: | ---: |
| Glen Corrie | 20.66 MB | 3.50 MB | 0.88 MB | 25.04 MB |
| Järvilinna | 21.22 MB | 2.12 MB | 0.80 MB | 24.14 MB |
| Col des Aigles | 13.44 MB | 6.93 MB | 0.89 MB | 21.27 MB |
| Terra Rossa | 9.45 MB | 6.11 MB | 0.49 MB | 16.06 MB |
| Norrfjäll | 14.66 MB | 3.20 MB | 1.20 MB | 19.06 MB |

The complete deduplicated download is **68.42 MB** across 147 packaged files. Stage figures include both skies, the three manifests and each shared atlas once.

The asset validator passed JPEG sampling and channel checks, schema and texture resolution checks, GLB triangle and ground-line checks, and upward irradiance and exposure checks. The project's three.js `GLTFLoader` loaded 19 GLBs and 62 mesh nodes with vertex colours and UVs. I reviewed every tile against both lights at 0.72 m camera height and every LOD in Blender. The finished stage renderer still needs an in-game pass.

Glen's compacted gravel depends on wetness and puddles for the strongest wet-road effect. The wall joins show narrow seams at exact 2 m spacing, and the furthest wall LOD is visibly angular in close-up. Heath and dry grass use the same withered-grass scan with place-specific grading. Fjell night is deliberately very dark and uses a brighter contact-sheet exposure to show the star field. The bright skies retain their broad atmospheric glow around the cutout sun.

| Ground reviews | Rock and sky reviews |
| --- | --- |
| [Glen](renders/ground_glen.jpg) | [Glen boulders](renders/rocks_glen.jpg) |
| [Järvilinna](renders/ground_jarvi.jpg) | [Alpine rock and cliffs](renders/rocks_alpine.jpg) |
| [Col des Aigles](renders/ground_col.jpg) | [Terra Rossa boulders](renders/rocks_terra.jpg) |
| [Terra Rossa](renders/ground_terra.jpg) | [Wall LODs](renders/rocks_walls.jpg) and [assembled walls](renders/rocks_wall_join.jpg) |
| [Norrfjäll](renders/ground_fjell.jpg) | [Pebbles](renders/rocks_pebbles.jpg) and [all skies](renders/skies.jpg) |

## Loading

- Ground tiles use sRGB WebP albedo, linear 4:4:4 JPEG normals and height in RGB, and linear JPEG roughness and occlusion in RG. Unpack tangent XY with `xy = nrh.rg * 2 - 1` and reconstruct positive Z with `sqrt(max(0, 1 - dot(xy,xy)))`. UVs repeat at `sizeMeters`. Multiply the blue channel by `heightMeters` for the full displacement amplitude. Apply wetness and standing water separately in the stage shader.
- Rock GLBs are Y-up, in metres. Select one LOD node per instance. Pebble nodes are independent variants to instance individually at ground level. The texture paths are relative to `assets/rocks/`. Occlusion is in the packed material green channel and in vertex colour red. The remaining vertex-colour components are 1. The wall modules run along X from −1 to +1, have ground-line origins and can be placed at 2 m intervals.
- Sky JPEGs use `linear = pow(base, 2.2) * exp2(gain * gainRange + gainMin)` on normalized raw JPEG samples. Upload the maps as linear sample data so WebGL does not apply sRGB decoding. Wrap U and clamp V. Azimuth is in radians, positive toward +X from −Z. Elevation is positive toward +Y. The centre column faces −Z. Fog horizon colours start at −Z and move in 45° clockwise increments toward +X. The eight bins average the first 5° above the horizon.
- Sky irradiance SH is RGB, real orthonormal through degree two, convolved with the cosine kernel (band factors π, 2π/3, π/4). For a unit normal `(x,y,z)` the exact stored order is `[.2820947918, .4886025119*y, .4886025119*z, .4886025119*x, 1.0925484306*x*y, 1.0925484306*y*z, .3153915653*(3*z*z-1), 1.0925484306*x*z, .5462742153*(x*x-y*y)]`. The degree-zero coefficient is calibrated to match the independently integrated upward irradiance. Evaluate at `(0,1,0)` to reproduce `skyIrradiance`. The result is irradiance before division by π for Lambertian exitance.
- `sunIrradiance` is directional luminance in the same units, and `sunColor` has unit luminance when a disc was isolated. Multiplying the two gives `sunIrradianceRgb`. An overcast sky with zero direct irradiance uses the brightest broad region for direction. A sunless sky records zero direct irradiance. `exposure` is calibrated for an upward unit-white Lambertian surface when lit by sky and sun. Fjell targets 0.085 at dusk and 0.004 at night.

## Rebuild

Run from the Flat Over Crest project root. Keep all generated working files under `cache/ground/` and run Blender in background mode.

```sh
mkdir -p cache/ground art/ground/renders assets/ground assets/rocks/tex assets/sky
curl -fsSL -A asset-fetch/1.0 https://api.polyhaven.com/assets -o cache/ground/catalog.json
python3 -m venv --system-site-packages cache/ground/venv
cache/ground/venv/bin/python -m pip install numpy opencv-python-headless Pillow
```

```sh
export OPENBLAS_NUM_THREADS=2
cache/ground/venv/bin/python art/ground/fetch.py glen,jarvi,col,terra,fjell
for stage in glen jarvi col terra fjell; do
  cache/ground/venv/bin/python art/ground/build_maps.py "$stage" --missing
done
blender -b -t 4 --python-exit-code 1 --python art/ground/build_rocks.py -- first glen col terra
cache/ground/venv/bin/python art/ground/pack_rock_maps.py
cache/ground/venv/bin/python art/ground/build_maps.py glen,jarvi,col,terra,fjell --sheets
cache/ground/venv/bin/python art/ground/rock_sheets.py --prepare
blender -b -t 4 --python-exit-code 1 --python art/ground/render_rocks.py -- glen walls alpine terra pebbles wall_join
cache/ground/venv/bin/python art/ground/rock_sheets.py
cache/ground/venv/bin/python art/ground/validate.py
```
