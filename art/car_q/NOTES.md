## How it is made

`rebuild.sh` makes everything again from the scripts: ribbons (`tools/ribbons.sh`, only when the shape or the way of the ribbons has changed), pictures (`textures.py`), car and its simpler models (`build.py`), checks, this report. `design.py` holds the curves, `body.py` cuts the panels, `aero.py` the skirts, arches, scoop and lamp row, `parts.py` and `parts_wheel.py` the small things, `interior.py` the cabin, `layout.py` where each painted face looks into the picture of the livery.

## The ribbons

- `ribbons.py` lays two bands on the finished body, from points along the car, and measures for every pixel of the livery how far it is from the middle of each band. Where they meet, one lies on top, the next time the other. Its results are grey pictures in `work/`; `textures.py` turns them into paint and light.
- Paint: the second and the third colour of the livery mask. So the ribbons take whatever colours a player chooses.
- Light: the third and the fourth channel of `paint_nrm.webp`, an arrow per pixel (128 = none). Its length says how strongly this place glows, its direction how far along the ribbon it lies, once round per pulse. `src/gfx/ribbons.ts` turns that arrow with time: forward when the motors push, back and greener when they charge.
- Boards and stickers stay dark: no light under a word.
- The same file throws the light of the ribbons on the ground beside the car, in the dark and in the garage only.
- One flash when the clock starts, a slow breath in the garage, at most two and a half pulses a second flat out.

## The drive (`src/sim/motors.ts`)

One reduction, no gears, no idle speed. The table in `src/sim/tuning.ts` says how much push is left at which motor speed. With the foot off, and more so on the brake, the motors charge. For the sound: `car.rpm` is the speed of the motors (0 to 14,000), `car.power` what they do (1 all the push, -1 all the charging).

## Good to know

- Smooth panels are thinned out and their points put back on the design surface, so that reflections stay clean (`body.py`, `thin_out`).
- Wheels of one side are stored once in the file (`build.py`, `slim`).
- Big names carry a thin line of the opposite colour: the game recolours lettering that is too close to a player's own paint, but only thin strokes, so thick letters would break up without it.
- `needle_rpm` shows the power, not revs: 0 stands in the middle, 1 on the right, -1 on the left.
- The tail lamps cross the gap of the tailgate: their middle belongs to `bootlid` and goes up with it, their ends to `lamps`.
- `wobble_maypole` stands on its own foot, so that the game can let it lean in corners.
- `tools/leak.py` looks all round from the driver's seat for paint that should not be seen from inside.
- `tools/drive.ts` drives sprints, coasting, braking and whole roads beside other cars, without a picture.
