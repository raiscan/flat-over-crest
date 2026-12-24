## How it is made

`rebuild.sh` makes everything again from the scripts: pictures (`textures.py`), car and its simpler models (`build.py`), checks, this report. `design.py` holds the curves, `body.py` cuts the panels, `aero.py` what stands off the body, `parts.py` and `parts_wheel.py` the small things, `interior.py` the cabin, `layout.py` where each painted face looks into the picture of the livery.

- Smooth panels are thinned out and their points put back on the design surface, so that reflections stay clean (`body.py`, `thin_out`).
- Wheels of one side are stored once in the file (`build.py`, `slim`).
- Big names carry a thin line of the opposite colour: the game recolours lettering that is too close to a player's own paint, but only thin strokes, so thick letters would break up without it.
- Inside the scoops and behind the boxes over the wheels faces get a plain colour, or half words would look out (`build_uv.py`).
- `tools/leak.py` looks all round from the driver's seat for paint that should not be seen from inside.

## Known weak points

- The foam of the cage shows a coarse grain when the light falls along it; the shared cabin picture has no finer one.
- The cage has the woven look the game gives everything in a cabin.
- With the suspension pushed 8 cm up the tyres touch the arches; up to 4 cm they are free.
- On the farthest model the exhaust and the tyres are visibly angular.
