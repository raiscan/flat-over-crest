# Cars with a smooth skin

`car_r` (Midge), `car_s` (Gale) and `car_t` (Peregrine) are not built panel by panel like the others: their body is one formula, a sum of rounded sections along the car, softly joined and carved.

- `skin.py`: the formulas (`loft`, `join`, `carve`, `wells`), the net laid over them, labels and shut lines cut into it, and simple solids for what is bolted on. Plain Python with numpy.
- `clay.py`: pictures in plain clay, also of several cars side by side, or at night.
- `body.py`, `fit.py`: from the skin to panels, wheels, stickers and lining, inside Blender. The build itself is `../car_p/build.py` with `FOC_CAR` set to the folder of the car; wheels, driver, gloves and seat come from `../car_p` and `../cockpit`.
- `layout.py`, `brush.py`: where the paint lies in its picture, and the brushes for all pictures.
- `make.sh car_r [ship]`: pictures, car, simpler models, shadow, checks, and a copy into `assets/car/<name>`. `check.py` measures the finished file: air round the tyres, height above the road, view from the seat.

A car's folder holds `design.py` (the shape, what is bolted on, and which piece becomes which part), `parts.py`, `interior.py`, `pictures.py`. A name like `fan_?/cage` in `design.bits()` means: part `fan_R` or `fan_L`, material `cage`. For a look at a new shape: `python3 art/car_r/design.py 0.012 && blender -b -t 3 --python art/shell/clay.py -- shots/x/a car_r`.
