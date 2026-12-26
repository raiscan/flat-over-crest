# Six rallycross cars in clay

Shapes to look at and to argue about, before the real models are built. No paint, no cabins, no game files.

```sh
sh art/rx_clay/make.sh biscuit                          # shape and pictures: shots/rx-clay/biscuit/front34.jpg, side.jpg, rear34.jpg
sh art/rx_clay/make.sh biscuit 700 front34 .012         # small and coarse, for a quick look
sh art/rx_clay/make.sh biscuit:lift 1400 rear34 keep    # the same shape in a pose of its own; keep: do not build the shape again
sh art/rx_clay/all.sh                                   # all six side by side, one scale
```

- `kit.py`: what they share, on top of `../shell/skin.py`: bodies of flat panels (`solid`), sunk panes (`sunk`), arches (`flare`), wheels with blocks on their tyres, round lamps, mirrors, flaps, tow loops, a seated driver, poses.
- One file per car. `whole()` is the body before the wheels get their room, `body()` what is cut into it, `bits()` what is bolted on. A name like `wobble_box/card` means part `wobble_box`, material `card`: what will move or fall off by itself is a part of its own already.
- Light, lens and distance are those of `../shell/clay.py`, the same as for the cars with a fan.

| Car | Long, wide, high | Wheelbase | Tyres | What is ours, not the legend's |
|---|---|---|---|---|
| Tuppence Biscuit | 3.00, 1.48, 1.34 | 2.03 | 0.51 | roof like the lid of a tin with a rolled edge, grille a biscuit, straps with buckles, wheels with ten holes |
| Folk Ladybird | 4.01, 1.74, 1.42 | 2.40 | 0.64 | eyes in barrels under a brow, a smile for the cooler, engine lid in two wing cases, three spots of light on each back wing, wheels with seven holes |
| Norrbo Flatpack | 4.82, 1.77, 1.45 (1.87 with its box) | 2.65 | 0.65 | grille and lamps in one shelf, indicators beside the grille, tail lamps like a bookcase, wheels with twelve slots |
| Kitami Turnip | 3.30, 1.45, 1.74 (1.86 with turnips) | 1.90 | 0.57 | eyes in a dish, a small round mouth |
| Twigg Cricket | 2.68, 1.59, 1.45 | 1.95 | 0.52 and 0.60 | an insect's head, knees at the back, feelers |
| Wade Cabbage | 4.55, 1.76, 1.71 (1.80 with its lamp) | 2.85 | 0.66 | grille like a leaf, ruffled arches, indicators like buds on the wings |
