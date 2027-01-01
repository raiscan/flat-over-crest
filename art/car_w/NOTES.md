# Folk Ladybird

A round car of the 1950s with its engine behind, as rallycross drivers used it. See `../rx/README.md` for how it is built.

- **Seat:** eye x 0.33, y 1.12, z 0.16 (game axes). **Pipes:** two, x -0.092 and 0.092, y 0.346, z 2.26.
- The game draws the twelve earned spots on the roof, bonnet, wings and tail. Keep the trim clear of their centres and radii in `src/gfx/dots.ts`.
- The engine lid is gone; the flat engine and its fan housing are to be seen (`engine`).
- The full model has 185,680 triangles. With the smaller models and its own pictures it adds 0.83 MB to the game.
