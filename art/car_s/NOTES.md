# Fairweather Gale: notes

A small light coupe with its engine behind the driver, who sits in the middle. Calm round surfaces; only the wheels show teeth.

- **Shape** (`design.py`): 4.20 m long, with fin and wing 4.46 m, 1.90 m wide, roof 1.15 m; wheelbase 2.70 m, wheels 0.69 m high and 0.26 m wide, their middles 1.56 m apart. The hard floor stands 12 cm above the road. The hull alone draws the outline seen from above; the swells over the wheels only lift its shoulders.
- **Steering:** room for 33 degrees.
- **Nodes that move by themselves:** `fan` (axis along the car), `wobble_sock` (the windsock on the fin), `door_FL`, `door_FR` (they turn about a line from the foot of the windscreen to the middle of the roof, up and outwards; the mirror goes along).
- **Cabin:** rev counter to 14,000, red from 12,100; speedometer; a barometer whose needle has made up its mind; an umbrella on the wall, the board of the fan with BREEZE, WIND, STORM, GALE and CALM.
- Three lines of wind run along the flanks. Two finer strokes sweep back from the lamps to the vents. The weather mark on the doors matches FORCE 8 on the wing.
- **The second seat** (`seat_codriver`, `crew_codriver`) stands on the right, for the umbrella is on the left, 35 cm behind the driver's and lower, and bends towards the middle further back: only there do two helmets fit under the roof and two seats between the walls.
- **Build:** `sh art/shell/make.sh car_s ship`. See `../shell/README.md`.
