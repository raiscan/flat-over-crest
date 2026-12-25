# Sources (Hollbach Teatime)

Everything in `out/` was made by the scripts in this folder. Nothing was fetched for this car: no drawing or model of a real car was downloaded or used. Photographs of real cars were looked at to judge the proportions of the body and of the spoiler; none was traced, and none is part of the project. The car, its maker, its badge (a goat's head with one big horn), the lamps, the wheels, the cup of tea, the biscuit tin and all stickers are invented.

- Lettering: number plates, tyres, dials and stickers use the system's Fira Sans (SIL Open Font License), turned into pictures. The name on the tailgate, the word under the spoiler and the badge are drawn by `parts.py`, `parts_wheel.py` and `layout.py` themselves. No font file is part of the game files.
- Pictures shared with the Honcho Citizen, another car of this game, byte for byte (so that nobody fetches them twice): tyres, bright metal, overalls, learner plate, mesh, start numbers, and the relief and shine of the cabin. `textures.py` copies them from `assets/car/citizen/tex`.
- Scripts that began as copies from the other cars of this game and were changed or written anew: `common.py`, `builder.py`, `build_uv.py`, `glbq.py`, `body.py`, `parts.py`, `parts_wheel.py`, `interior.py`, `textures.py`, `build.py`, `look.py`, `raw.py`, `tools/`. The shared cabin kit in `art/cockpit` is used as it is.
