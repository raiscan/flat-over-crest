# Flat Over Crest

A point-to-point rally game that runs in a browser tab: one car, one road, start to finish against the clock, with a
co-driver calling the corners. It's a hobby project, made for fun.

| | |
|---|---|
| ![Low sun, tall pines and a cloud of dust](assets/ui/stages/jarvi-1.webp) | ![Northern lights over a frozen forest](assets/ui/stages/fjell-2.webp) |
| ![Sun through mist in a Scottish forest](assets/ui/stages/glen-1.webp) | ![Red dirt and thorn trees](assets/ui/stages/terra-2.webp) |
| ![A hairpin in the rain](assets/ui/stages/col-2.webp) | ![Blue dusk on snow](assets/ui/stages/fjell-1.webp) |

Those pictures are the game itself, taken with its own photo mode.

- **Five places, two stages each:** wet forest gravel, fast gravel in evening sun, snow and ice, Alpine tarmac in the rain, dry red dirt.
- **Random stages:** every road, hill, forest and pace note grows from a number, so there is always another one.
- **Four cars** with their own cabins, engines and ways of driving, and more on the way.
- **Medals, ghosts, replays, photo mode**, five cameras, keyboard, controller or touch.
- **Its own WebGL2 renderer**, with no engine and no runtime dependencies.

## Run it

You need [bun](https://bun.sh), a recent browser and a proper graphics card.

```sh
git clone https://github.com/raiscan/flat-over-crest.git
cd flat-over-crest
bun install
bun run dev          # http://127.0.0.1:5199, always the live source
```

| | |
|---|---|
| `bun run build` | `dist/web` for hosting, `dist/offline` and `dist/Flat-Over-Crest.zip` to double-click (the zip needs python3) |
| `bun run check` | types |
| `bun test` | the tests; some generate whole stages and need a few minutes and about 6 GB of memory. `bun test test/ui test/game` is quick |
| `bun tools/shaders.ts` | every shader through the compiler, half a second (needs `glslangValidator`) |

## Where things are

| | |
|---|---|
| `src/contracts.ts` | what the parts promise each other; read this first. Most folders below hold a `NOTES.txt` |
| `src/stage` | seed → road, land, forest, water, pace notes, medal times (runs in a worker) |
| `src/sim` | the car: tyres, suspension, engine, damage, driving help (off, a little, normal, a lot); `driver.ts` drives by itself |
| `src/gfx` | the renderer: sky and air, ground, plants, car, water, reflections, lamps, dust, rain, snow, film look |
| `src/audio` | engine, tyres, weather, co-driver, music; all mixed live |
| `src/game` | rules, cameras, controls, records, ghost, replay |
| `src/ui` | menus, display, photo mode |
| `art` | how each asset is made (Python, Blender) and where the scans and recordings come from |
| `assets` | the finished assets |

## Joining in

1. [docs/CONVENTIONS.md](docs/CONVENTIONS.md) has the house rules, the axes and the units. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) says how the parts fit together.
2. Want another car? [docs/CARS.md](docs/CARS.md) goes from an empty folder to a car in the garage.
3. Work on a branch and open a pull request. If it changes how something looks, put a picture in it.

If a coding agent does the typing, [AGENTS.md](AGENTS.md) is for it.

## Looking at it without playing

All of these drive the real game with the bot and write pictures to `shots/`. The dev server has to be running, and Chromium has to be
at `/usr/bin/chromium` or wherever `CHROMIUM` says:

| tool | shows |
|---|---|
| `tools/tour.ts` | many stages from the driver's camera |
| `tools/toggle.ts` | the same moment with something switched on and off |
| `tools/scenes.ts` | a list of photographs, also the ones in the stage menu |
| `tools/album.ts` | every camera, a crash, the finish, the replay |
| `tools/states.ts` | a whole run in seconds, then its ghost; a car in the lake |
| `tools/screens.ts` | every menu page |
| `tools/speed.ts` | how long the graphics card needs, part by part |
| `tools/endurance.ts` | stage after stage in one sitting: does memory stay level, is a file missing |
| `tools/foxshot.ts` | the same game photographed inside Zen or Firefox |
| `tools/publish-check.ts` | the finished build, hosted and offline |

Two tools look at the driving instead of the picture: `tools/medals.ts --check` (is every medal within reach) and
`tools/clumsy.ts` (four clumsy drivers, a child among them, on all ten stages).

In the browser console, `game` offers the same handles: `game.drive('bot')`, `game.teleport(0.5 * game.state.length)`, `game.photo([2.5, 0.1, 7])`.
Settings and records live in `localStorage` under `foc.v1.*`.

## Credits

Ground, rocks, plants and skies come from CC0 scans by Poly Haven and ambientCG, faces and clothes of the spectators from MakeHuman and its
community. [docs/CREDITS.txt](docs/CREDITS.txt) names everybody. The cars, makers, teams and sponsors are made up.
