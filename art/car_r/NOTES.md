# Thimble Midge: notes for the later rounds

The smallest car in the game, for one, electric: a toy that bites. A midge is a tiny fly of the Highlands that nobody forgets.

- **Shape** (`design.py`): body 3.24 m, with sting and wing 3.67 m, 1.58 m wide, roof 1.08 m, wing 1.22 m; wheelbase 2.00 m, wheels 0.66 m high and 0.25 m wide, their middles 1.28 m apart.
- **Height above the road:** the hard floor stands 11.5 cm up, a ring of brushes hangs from it down to 5 cm. Brushes may scrape and bend; that keeps the look of a car sucked to the road.
- **Steering:** measured on the shape, a front tyre has 6 cm of air straight ahead, 10 mm at 27 degrees and 6 mm at 33, standing still; steered by 27 degrees it stays under the skin up to 10 cm of travel. With so short a wheelbase, 27 to 28 degrees turn as tightly as 33 do on the Teatime. The bonnet's edges are as high as they are for this reason.
- **Nodes that move by themselves:** `fan_L`, `fan_R` (axis along the car; their blades are open to the eye, so that one sees how fast they turn), `key` (the wind-up key between them, turning slowly), `canopy` (the whole helmet opens in one piece, with windscreen and lining, hinge behind the head), the wing, if it is to move.
- **One seat, in the middle:** eye about x 0, y 0.95, z 0.28 (game axes). There is no room for a co-driver: whoever calls the corners sits at home in a deckchair and does it by radio. One hears the sea, and now and then a cup.
- **Wheels** are simple here; the gravel tyre with its blocks comes with the parts.
- `paint_nrm.webp` holds the panel detail in red and green. Blue and alpha carry the two waves of the running lights. The small flashes on the front wings stay still.
- The clubs on the wings are what flies steer with (halteres); here they carry the mirrors.
