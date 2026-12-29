# One body, one file

Start with [Making a monster truck body](../../../../docs/MONSTERS.md). The first page has a complete example. [Pickup](pickup.ts) fits all three frames.

Export a default object with `id`, `name`, `frames` and `draw(k)`. The filename is the id followed by `.ts`. Keep your drawing in this folder. The viewer and test find it without any change to the game.

From the project root, substitute your frame and filename.

```sh
bun tools/monster-check.ts pickup
bun art/range/look.ts pogo --body pickup --proof --size 420x300 --out shots/pickup.jpg
bun test ./test/gfx/monster-bodies.test.ts
```
