# assets/fx — where the files come from

Nothing here was downloaded. Both files are made by `art/fx/bake_puffs.ts` (run `bun art/fx/bake_puffs.ts`, about 3 seconds):
it builds sixteen small clouds as 3D noise, lights each from six directions with a ray-marcher in headless Chromium and
writes the two atlases. Own work, free to use.

| file | what | made by |
|---|---|---|
| `puff_a.webp` | 4×4 clouds of 256². RGB = light from the right, from above, from behind (square-root coded); A = how solid | `art/fx/bake_puffs.ts` |
| `puff_b.webp` | the same clouds. RGB = light from the left, from below, from the front | `art/fx/bake_puffs.ts` |

Tiles 0–11 are billows (dust, powder, mist), 12–15 are torn wisps (spray, steam). Tile 0 is the top left one.
