# Sources (Honcho Citizen)

Everything in `out/` was made by the scripts in this folder. No picture, drawing or model of a real car was downloaded or used; the car, its maker, its badge (a bowler hat over a moustache, in two strokes), the wheels, the tyres, the cup, the stickers and the waving cat are invented.

- Lettering: number plates, tyres, instruments and stickers use the system's Fira Sans (SIL Open Font License), turned into pictures. The name on the tailgate and the badge are drawn by `parts.py`, `parts_wheel.py` and `layout.py` themselves. No font file is part of the game files.
- Scripts copied from the other cars of this project and changed: `common.py`, `builder.py`, `build_uv.py`, `glbq.py`, `body.py`, `parts.py`, `interior.py`, `textures.py`, `build.py`, `look.py`, `raw.py`, `sheet.py`, `rend.py`, `render_set.py`, `tools/`. The shared cabin kit in `art/cockpit` is used as it is.

The studio pictures (not the game files) are lit and staged with these files; nothing was fetched for this car. `tools/renders.sh` reads them from the folder named in `FOC_CACHE`, else from `cache/car_a`.

| asset | file | page | author | licence |
| --- | --- | --- | --- | --- |
| Studio Small 08 (HDRI) | `studio_small_08_2k.hdr` | https://polyhaven.com/a/studio_small_08 | Sergej Majboroda | CC0 |
| Qwantani Dusk 2 (HDRI) | `qwantani_dusk_2_2k.hdr` | https://polyhaven.com/a/qwantani_dusk_2 | Greg Zaal (photography), Jarod Guest (processing) | CC0 |
| Rocky Trail (ground: colour, normal, roughness) | `rocky_trail_*_2k.jpg` | https://polyhaven.com/a/rocky_trail | Amal Kumar | CC0 |
