# The rallycross cars

`car_u` Biscuit, `car_v` Turnip, `car_w` Ladybird, `car_x` Flatpack, `car_y` Cricket, `car_z` Cabbage, `car_za` Moonster.
The approved shapes live in `../rx_clay`, one file per car. Each workshop assigns parts to the game, adds the cabin and paints the pictures. For `car_u` through `car_z`, `fittings()` in `design.py` mounts trim and hardware on those parts. `panelwork()` in `pictures.py` draws the same seams and fasteners in the decal and height maps so that plain paint keeps the metalwork. The build is that of the cars with a smooth skin (`../shell`).

```sh
sh art/rx/car.sh car_u biscuit                   # pictures, model, simpler models, checks, weight, a clay picture of the finished model, photographs in the game
python3 art/rx/pieces.py car_u .014 C.REAL_DOOR   # without Blender: which pieces the shut lines cut out, and where one of them is still open
python3 art/rx/near.py car_u                      # without Blender: what comes closer than 4 cm to a tyre
python3 art/rx/struts.py car_u                    # without Blender: do the tubes of the cage stay clear of skin and glass over their whole length
python3 art/rx/outside.py car_u                   # of the finished model: what of the cabin or the wheel housings comes out through the paint
bun art/rx/reach.ts biscuit                       # of the finished model: can the driver turn the wheel all the way round (as test/gfx/arms.test.ts asks), and where would the wheel have to stand
```

- `rxshape.py`: from clay to car: which colour of the clay becomes which material, node lists, shares of the simpler models.
- `rxparts.py`: wheels (also with other sizes behind, or a tractor's bars), wipers, flaps with their pivots.
- `rxcabin.py`: one plain racing cabin for all of them: cage, seats, board, dials, switches, levers, cards on the doors, gloves, driver and co-driver. The second seat and whoever sits in it are nodes of their own, for on a circuit the driver is alone; `OWN` in `rxshape.py` gives them their own triangles, so the rest of a car stays the same with and without them. An `interior.py` gives the eye, the hub of the wheel and a few measures.
- `rxpaint.py`: dials, lettering, plain colours of the cabin, table of materials.
- `weigh.ts` measures the model pack and the pictures unique to the car. The smaller shapes share the full model’s corners as in `tools/build.ts`. Allow at most 1.9 MB per car.

**To change something later:** the shape in `../rx_clay/<name>.py` (`real=True` marks what only the real car has), colours and stickers in `pictures.py`, the cabin in `interior.py`; then `car.sh`. A detail of the body takes about three minutes.

**What went wrong first, so that nobody repeats it:** cut edges with sharp corners stayed open by a millimetre and glued a door to the body (`EXACT` in `../shell/skin.py`, `pieces.py` finds it); thinning that spares every point of every edge leaves nothing for the panels (`FREE_EDGES`, budgets in `PANELS`); a lining pushed inwards from the skin folds at every edge, so it is the skin of a slightly smaller car; and below the belt stand flat cards, for a thinned lining came through the paint. Every other sheet of the cabin goes through `within`, which draws its corners in under the skin. The headlining is dark and matt: a pale one shines green over grass.
