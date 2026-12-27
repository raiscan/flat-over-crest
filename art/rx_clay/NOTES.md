# Rallycross cars in clay

Shapes to look at and to argue about, before the real models are built. No paint, no cabins, no game files.

**The rule for all of them:** the joke is built into a real part of the car; it is not an object stuck onto it. At second glance one smiles.

```sh
sh art/rx_clay/make.sh biscuit                          # shape and pictures: shots/rx-clay/biscuit/front34.jpg, side.jpg, rear34.jpg
sh art/rx_clay/make.sh biscuit 700 front34 .012         # small and coarse, for a quick look
sh art/rx_clay/make.sh biscuit:lift 1400 rear34 keep    # the same shape in a pose of its own; keep: do not build the shape again
sh art/rx_clay/all.sh                                   # all of them side by side, one scale
```

- `claykit.py`: what they share, on top of `../shell/skin.py`: bodies of flat panels (`solid`), sunk panes (`sunk`), arches (`flare`), wheels with blocks on their tyres, round lamps, mirrors, flaps, tow loops, a seated driver, poses, and a check of the air round the tyres.
- One file per car. `whole()` is the body before the wheels get their room, `body()` what is cut into it, `bits()` what is bolted on. A name like `parcel_1/card` means part `parcel_1`, material `card`: what will move or fall off by itself is a part of its own already.
- The real cars (`../car_u` and after) take their shape from here: `body(h, real=True)` and `bits(add, real=True)` leave out what is only for the clay, and cut the holes and lids that a car needs.
- Light, lens and distance are those of `../shell/clay.py`, the same as for the cars with a fan. Only the Moonster stands farther from the camera, or it would not fit.

| Car | Long, wide, high | Wheelbase | Tyres | What is ours, not the legend's |
|---|---|---|---|---|
| Tuppence Biscuit | 3.00, 1.48, 1.34 | 2.03 | 0.51 | roof like the lid of a tin with a rolled edge; pressed grille with rows of holes in a scalloped frame; wheels with ten holes |
| Folk Ladybird | 4.01, 1.74, 1.42 | 2.40 | 0.64 | eyes in barrels under a brow, a smile for the cooler, engine lid in two wing cases, three spots of light on each back wing, wheels with seven holes |
| Norrbo Flatpack | 4.82, 1.77, 1.45 (1.65 with parcels) | 2.65 | 0.65 | grille and lamps in one shelf, indicators beside the grille, tail lamps like a bookcase, wheels with twelve slots |
| Kitami Turnip | 3.28, 1.45, 1.74 (1.86 with turnips) | 1.90 | 0.57 | eyes in a dish, a small round mouth |
| Twigg Cricket | 2.68, 1.59, 1.45 | 1.95 | 0.52 and 0.60 | high knees on the long back arms, short nose |
| Wade Cabbage | 4.55, 1.72, 1.71 (1.80 with its lamp) | 2.85 | 0.66 | grille that is narrower at its foot, veins pressed into the bonnet, wings of their own |
| Lambkin Moonster | 4.57, 2.89, 2.57 | 3.00 | 1.45 | a cow's muzzle with a ring, horns, ears for mirrors, a bell, a tail; the frame, spokes and brass lamps of the tractor |

**Flatpack's parcels** are `parcel_1` to `parcel_4`, their origins in the middle of their feet (`PARCELS`). They come off in this order: the second lies on the fourth. The pose `empty` shows the rack without them.

**Moonster** was changed after its clay pictures: `DROP` sinks the engine 16 cm into the bonnet, `LEAN` leans the pipes out, and the horns start lower, so that one sees the road from the seat.

**Cabbage** steers by 60 degrees inside and 46 outside (poses `steer` to the right and `left`).
