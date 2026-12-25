# Sources (Folk Bogey)

Everything in `out/` was made by the scripts in this folder. No picture, drawing or model of a real car was downloaded or used; the car, its maker, its badge (two stick figures dancing hand in hand, with nothing round them), the wheels, the tyres and the stickers are invented.

- Lettering: number plates, tyres, instruments and stickers use the system's Fira Sans (SIL Open Font License), rasterised into textures. The name on the tailgate, the badge, the digits and the L are drawn by `parts.py`, `badge.py` and `textures.py` themselves.
- Scripts copied from the other cars of this project and changed: `common.py`, `builder.py`, `sheet.py`, `rend.py`, `render_set.py`, `build.py`, `body.py`, `interior.py`, `look.py`, `tools/`. The shared cabin kit in `art/cockpit` is used as it is.

The renders (not the game files) are lit and staged with these files; nothing new was fetched for this car. `tools/renders.sh` reads them from the folder named in `FOC_CACHE`, else from `cache/car_a`.

| asset | file | page | author | licence |
| --- | --- | --- | --- | --- |
| Studio Small 08 (HDRI) | `studio_small_08_2k.hdr` | https://polyhaven.com/a/studio_small_08 | Sergej Majboroda | CC0 |
| Qwantani Dusk 2 (HDRI) | `qwantani_dusk_2_2k.hdr` | https://polyhaven.com/a/qwantani_dusk_2 | Greg Zaal (photography), Jarod Guest (processing) | CC0 |
| Rocky Trail (ground: colour, normal, roughness) | `rocky_trail_*_2k.jpg` | https://polyhaven.com/a/rocky_trail | Amal Kumar | CC0 |
