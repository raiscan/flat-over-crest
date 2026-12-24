# Flat Over Crest: house rules

A realistic point-to-point rally game that runs in a normal browser tab. One car, one road, start to finish against
the clock, with a co-driver calling the corners. The target is **photographic realism**: the player should wonder for a
second whether a screenshot is a photo. The mood is mid-1990s rallying on television, made with today's graphics.

It is also friendly. Somebody who is just learning to read must be able to find their way through the menus and enjoy
driving. Nobody can ever be hit or hurt, and nothing in it is rude.

## Rules

1. **Judge it by looking.** Take a picture of the real game, criticise it, fix it, repeat. Numbers alone do not count.
2. **No real brands**, badges, sponsors, teams or drivers, and no copy of one real car's design. A fan may recognise the
   legend a car salutes, but the name, badge, lamps, grille, vents and livery are our own.
3. **Outside material only if it is CC0** (Poly Haven, ambientCG and the like). Write every source into the `SOURCES.md` of
   its folder: name, page, author, licence. Whoever gave something to the game is thanked in `docs/CREDITS.txt`.
4. **No runtime dependencies.** The game is our own code from the shaders to the menus.
5. **Same input, same output.** No `Math.random` and no clock in the simulation or the stage generator. Ghosts, medals and
   shared stages depend on it.
6. **Every megabyte must be visible on screen.** The whole game is downloaded into a browser tab.
7. Words on screen are short and plain, with a picture beside them wherever there can be one.
8. Test browsers run without a window and without sound, and `navigator.getGamepads` returns `[]`, or a real controller on
   the desk steers the test.

## Units and axes

- Metres, seconds, kilograms, radians. Right-handed. **Y up** in the game and in every GLB.
- Heading `psi`: 0 faces **-Z**, positive turns **left** (counter-clockwise seen from above).
  forward = (-sin psi, 0, -cos psi), right = (cos psi, 0, -sin psi).
- Road coordinates: `s` = metres along the centre line from the start line; `d` = metres to the **right** of the
  centre line. Curvature is positive for a **left** turn. Bank = rise in metres per metre towards the right.
- In Blender: Z up, the car's nose points to **+Y**, its right side is **+X**. The standard glTF exporter
  (`export_yup=True`) then gives nose -Z, right +X, up +Y, which is what the game uses.
- Colours: albedo textures are sRGB. Everything else is linear.
- Normal maps are OpenGL style (green up, +Y).

## Texture files

Web-friendly formats only: `.webp` or `.jpg` for colour, `.png` only when small. **No KTX, DDS, EXR, TIFF, AVIF or
HDR in `assets/`.** Colour maps may be lossy WebP. Normal maps must be JPEG with 4:4:4 chroma (quality 88 to 92).
Sizes are powers of two.

## Shaders

They run on three very different compilers: Mesa or NVIDIA on Linux, Firefox, and Chrome on Windows, which turns everything
into Direct3D 11. `bun tools/shaders.ts` compiles them all and also knows two things Direct3D refuses (it then drops the whole
graphics connection): `textureLod` on a shadow sampler in a vertex shader (use `SHADOW_AT`), and indexing into a vector that
itself comes out of an indexed array (use `part(v, i)`). At most 15 textures per program. GLSL written on one line uses `/* */`, never `//`.

## Places in the game

| id | name | look |
|---|---|---|
| `glen` | Glen Corrie | Wet Scottish forestry gravel on a misty late-autumn morning. Dark spruce and pine, birch here and there, moss, rusty bracken and ferns, puddles, dry-stone walls, timber stacks. Soft grey light, sometimes a pale sun through mist. |
| `jarvi` | Järvilinna | Very fast Finnish-style gravel in golden evening sun. Yellow birch and tall pine, smooth pale sandy gravel, crests and jumps, lakes, red barns. Long shadows, dust hanging in the light. |
| `fjell` | Norrfjäll | Snow and ice at blue dusk and at night. Snow banks, spruce heavy with snow, headlights, falling snow, northern lights. |
| `col` | Col des Aigles | Alpine tarmac in the rain. Hairpins, rock faces, stone parapets and steel barriers, larch and pine, cloud on the hillsides, road like a mirror. |
| `terra` | Terra Rossa | Dry red and ochre dirt under a hard low sun. Scrub, thorny bushes, olive-like trees, dry grass, broken rock, big dust clouds. |

