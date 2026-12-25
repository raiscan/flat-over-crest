# Sources (Wade Big Dripper, Wade Errand)

Everything in `out/` was made by the scripts in this folder. No picture, drawing or model of a real van was downloaded or used; both vans, their maker, its badge (an apple pip in two strokes), the ices on the menu, the newspaper, the sponsors and the tyres are invented.

- Lettering: number plates, tyres, instruments, stickers, menu and the names on the walls start from the system's Fira Sans (SIL Open Font License) and are drawn into textures; the melting letters, the stars, the writing in the dirt and the digits are drawn by `dripper/livery.py`, `errand/livery.py` and `common/tex.py` themselves.
- Scripts copied from the other cars of this project and changed: `common.py`, `builder.py`, `sheet.py`, `rend.py`, `render_set.py`, `build.py`, `body.py`, `interior.py`, `look.py`, `tools/`. The shared cabin kit in `art/cockpit` is used as it is.

The renders (not the game files) are lit and staged with these files; nothing new was fetched. `tools/renders.sh` reads them from the folder named in `FOC_CACHE`, else from `cache/car_a`.

| asset | file | page | author | licence |
| --- | --- | --- | --- | --- |
| Studio Small 08 (HDRI) | `studio_small_08_2k.hdr` | https://polyhaven.com/a/studio_small_08 | Sergej Majboroda | CC0 |
| Qwantani Dusk 2 (HDRI) | `qwantani_dusk_2_2k.hdr` | https://polyhaven.com/a/qwantani_dusk_2 | Greg Zaal (photography), Jarod Guest (processing) | CC0 |
| Rocky Trail (ground: colour, normal, roughness) | `rocky_trail_*_2k.jpg` | https://polyhaven.com/a/rocky_trail | Amal Kumar | CC0 |
