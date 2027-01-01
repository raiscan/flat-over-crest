# Twigg Cricket

An open buggy with one seat, long hind legs and a motorbike engine behind the driver. See `../rx/README.md` for how it is built.

- **Seat:** in the middle, eye x 0, y 1.02, z 0.03 (game axes). **Pipe:** one, x 0.258, y 0.905, z 1.335.
- **The joke is part of the car:** the rear arms are bent like the hind legs of an insect. They stand still and belong to `body`; the wheels move a few centimetres before them.
- **The co-driver** (`crew_codriver`, `outside()` in `interior.py`) perches on the engine, the wrong way round, and holds on to the roof bar. The belts are tied to the hoop, the knees are far apart because of the exhaust between them, and the head (`wobble_codriver`) nods at every bump. Stays at home in rallycross.
- The whip behind the seat is `wobble_aerial` and sways.
- The full model has 96,880 triangles. With the smaller models and its own pictures it adds 0.44 MB to the game.
