# How the game is put together

TypeScript, bundled with bun. WebGL2 through our own thin layer; no three.js in the game. Lighting, reflections, shadows, fog and
post-processing are our own deferred renderer in `src/gfx/`. `src/contracts.ts` is the agreement between parts; if a part and the contract disagree, the contract wins.

| Folder | What |
|---|---|
| `src/contracts.ts`, `src/shared/` | types, random numbers, noise, small maths |
| `src/gfx/` | renderer, terrain, plants, car shaders, weather, post-processing |
| `src/gfx/animals/`, `art/animals/`, `assets/animals/` | animals beside the stage, only in the picture (see its NOTES.txt) |
| `src/game/` | main loop, cameras, race logic, input, replay, ghost, assets loading |
| `src/sim/` | car physics, collisions, reference driver ("bot") |
| `src/stage/` | stage generator (runs in web workers), ground sampler, pace notes |
| `src/audio/`, `assets/audio/` | engine, tyres, surroundings, co-driver, music |
| `src/net/`, `src/game/duel.ts`, `tools/home.ts` | playing together in one house (see `src/net/NOTES.txt`); `src/gfx/guest.ts` and `src/audio/other.ts` are the other one's car |
| `src/ui/`, `assets/ui/` | menus, HUD, results, options, touch controls |
| `tools/`, `test/` | build, dev server, screenshot tools, tests (`test/<part>/`) |

What each part exports:

- `src/sim/index.ts`: `createVehicle(stage: StageData, ground: Ground, car?: CarId, fit?: Fit): Vehicle`, `createBot(stage, skill, car?, fit?): { control(car: VehicleState, dt): Controls }`, `referenceTime(stage, ground, skill, car?, fit?): number`.
  A `Fit` is what the player bolts on: tyres, springs, gears, an engine from the shop (`tuningFor` in `tuning.ts`). Without one the car is as the team sends it out; the medals are driven like that, so that car must not change. "Real cars" is the same car with the engine, gearbox, weight and balance of its kind, `tuningFor(id, fit, true)`, and may be given wherever a `Fit` is; its best times and ghosts have names of their own (`kept` in `src/game/records.ts`). Its long gears end where its engine does (`long` in `tuning.ts`), up to 213 mph; medals are driven with the team's. `src/shared/fit.ts` says what a stage likes: the thumbs in the garage, kept honest by `test/sim/setup.test.ts`
- `src/sim/aero.ts`: what moves in the wind, and the one button for it (`Controls.aero`: L3 or L). The Teatime's blade, the fans of the Midge and the Gale, the Peregrine's wing and its fan. It belongs to the driving: it runs by the steps of the physics,
  `VehicleState.blade` and `fan` say how things stand, and both travel with the pose into films and ghosts and to the other player. Suction needs a smooth road and four wheels on it. The computer driver knows what presses it down (`driver.air` in `tuning.ts`)
- The three with `fan` in `CAR_SPEC` are no rally cars: "Real cars" means nothing to them, both careers do without them (`RALLY_CARS`), they cannot be bought or lent (`WON` in `src/shared/prizes.ts`), their own medals pay no coins (their times are nine tenths of the bot's best, for people trust the fans more than it does), and no time that others are measured by comes from them.
  They are prizes nobody speaks of (`secrets` in the same file): platinum on the island in any other car, platinum on every road, and the RWC. Until then the page with the cups shows three shapes in the dark. `StageRecord.fair` remembers whether platinum was won without fans; a record that does not say is from before there were any
- `src/stage/index.ts`: `generateStage(spec: StageSpec, onProgress?: (done: number, label: string) => void): Promise<StageData>` (uses workers when there is a `Worker`, plain calls otherwise, same result),
  `createGround(stage: StageData): Ground`, `STAGES: StageSpec[]` (the fixed stages), `randomStage(seedText: string, place?, length?, difficulty?): StageSpec`
- `src/audio/index.ts`: `createAudio(baseUrl: string): GameAudio`
- `src/ui/index.ts`: `createUI(root: HTMLElement, host: UIHost): GameUI` (types in `src/ui/types.ts`)

- `src/gfx/index.ts`: `createWorld(canvas): WorldView` (see `SceneFrame` and `WorldView` in the contracts)
- `src/game/index.ts`: `startGame()` puts it all together
- `src/shared/prizes.ts`: what a finish pays, which car comes with which cup, what the shop asks for. `ROW` is the garage from left to right: what everybody has, what is for sale (seen with a padlock), what comes with a cup or a circuit and what can only be won (both out of sight until then), the golden ones; in each the slowest first, by `src/shared/carpace.ts`, so a new car finds its place by itself. `src/game/purse.ts` keeps the coins, the cups and what has been bought (`localStorage`, `foc.v1.purse`).
  A cup follows from the medals in the records, so medals from before count, and a car that is finished later reaches everybody who has its cup. The host only takes settings that `Purse.allowed` leaves alone; pages may put a car or a colour on show that is not the player's yet, but nobody drives off with it

- `src/game/carmedals.ts`: medals for every car on every fixed stage (`foc.v1.carmedals`), beside those of the stages: how well somebody drove this car, against times of its own (`src/shared/carpace.ts`, written by `tools/medals.ts` together with the stages' times).
  One collection for both settings of "Real cars". Each pays a few coins once, no cup and no car depends on them, and gold on every stage lets that car wear the golden sticker
- The other way has its own stage id, times, ghost and medals. Only the usual direction counts towards cups, stickers and the progress of a journey. The extra car medals live under `foc.v1.carmedals.back` so a previous version can write its book without losing them. The tables in `src/shared/backpace.ts` and `src/shared/backdust.ts` are measured separately. See [The other way](PLACES.md#the-other-way).
- With "Real cars" on, silver on a road takes 1.12 times the gold time (`REAL_SILVER` in `src/shared/prizes.ts`), or every slow car would have it; gold and bronze stay, and a medal somebody has stays theirs
- Platinum: a hidden medal of the road, on the fixed stages and with "Real cars" on only (`PLATINUM` in `src/game/medals.ts`, written by the same tool: three quarters of the way from gold to a nearly perfect drive in the quickest real car).
  For cups, coins and careers it is gold; the record of the stage keeps the time it took (`StageRecord.platinum`), and only where that is there does any page speak of it

- `src/shared/career.ts`: the career's licences, tests, rallies and rivals, nothing but data and rules. `src/game/career.ts` keeps who has done what (`foc.v1.career`), `src/game/lesson.ts` watches a test while it is driven,
  `src/ui/career.ts` has the pages. What is possible on its roads was measured (`src/shared/pace.ts`, written by `tools/career.ts --times`): run that again whenever a road or the driving changes, because the rivals' times and the medals come from it
- `src/shared/rwc.ts`: the RWC, every road of the game in one season with one car, and gold on each. Only the rules: the order of the roads, who may enter, which cars are too slow. `src/game/rwc.ts` keeps the season (`foc.v1.rwc`, saved after every road; the store is looked at before every change, for the game may be open twice),
  `src/ui/rwc.ts` has its page. A road of the season is an ordinary run with `StartOptions.rwc` set, so times, medals and coins count as always; the season has a number, and a run that belongs to one that is over counts for nothing there
- Rallycross: `src/stage/circuit.ts` makes the laps (see "A circuit" in PLACES.md), `src/game/laps.ts` counts them and the joker, `src/game/field.ts` drives the other four, `src/ui/tracks.ts` has the circuits. A race is a heat of one lap, in which the joker is shut (`heatOf`), and a final (`StartOptions.cross`); the place is the medal.
  The four are `FoeDriver`s with a `Seat`. How quick they are follows from how quick the player was on any circuit (`formOf`), before that from the driving help (`TEMPERS`). Set it with `tools/circuit.ts`. The picture and the sound know up to four others (`SceneFrame.others`), `Vehicle.meet` as many as there are seats. Whoever is home is a ghost (`RivalFrame.ghost`: see-through, no bumps) from the line on, as long as the player still races.
- `src/shared/dust.ts`: Dust Run, eight stages in a row with one machine, a table and a trophy for each of three classes. Only the rules: who drives in which class, medal times for every machine (`dustpace.ts`, written by `tools/dust.ts`), the seven others and their bad luck, which follows from the number of the journey. `src/game/dust.ts` keeps the journey, the medals and the trophies (`foc.v1.dust`, saved after every stage), `src/ui/dust.ts` has the page behind the shield among the cups. A stage of the journey is a run with `StartOptions.dust` set, the number of the journey. The class of trucks goes by `TRUCKS`: as long as there is no truck but the prize its door stays shut, and `ordinary()`, `prizeOf()` and the tables need no change when there are some; run `bun tools/dust.ts` then.
- The drag strip: `src/shared/strip.ts` (where everything is), `src/shared/drag.ts` (medals, rivals, head starts), `src/game/strip.ts` (the race), `src/game/drag.ts` (the best runs, `foc.v1.drag`), `src/ui/strip.ts` (the pages). A race there has two clocks and two green lights, and no part in cups, coins or careers. The top fuel evening lends out four machines of its own (`DRAGSTERS`): `src/shared/topfuel.ts`, `src/sim/shed/dragsters.ts`, `src/gfx/nitro.ts` (fire) and `src/gfx/parachute.ts`. See [Drag race](DRAG-RACE.md)
- The RXWC is the RWC with circuits instead of roads: one `Season` engine, two `Championship`s in `src/shared/rwc.ts` (`foc.v1.rxwc`). There a circuit is done when its final is won. Which car may go where stands in `mayRace`: rallycross cars (`cross` in `CAR_SPEC`) on circuits, all others on roads, until gold opens the door from either side
- `src/game/foe.ts`: the computer driver of a race. It is the bot of `src/sim/driver.ts` in a car of its own, with a side of the road to keep to, a pace that suits the player and manners (`src/shared/foes.ts` says who they are).
  Everything runs in the player's own simulation: both cars push each other through `Vehicle.meet`, and the picture and the sound come from the same places as the other player's car

Rules for code: no dependencies; nothing touches the DOM or WebGL in `src/sim` or `src/stage`; no allocation in per-frame paths; same input gives the same output everywhere
(no `Math.random`, no clock in the simulation or the generator); clear names, short comments that explain why. `bunx tsc --noEmit -p .` must be clean. Tests run with `bun run test test/<part>`.

Hosting limits: the page and its files are loaded by relative URL with `fetch()`. Pictures `.jpg/.png/.webp`, sound `.mp3`, voices `.webm` (Opus, one recording per co-driver in `tools/recordings.ts`, or the original MP3 frames with `--mp3`), data `.json`, and `.txt` for what travels as text: packs of models and small files, 13 bits in two printable letters (`src/shared/letters.ts`), unpacked by a worker. No other binary files. Pictures that are always wanted together are the pages of one animated WebP, recordings stand one after the other in one MP3 and JPEGs in one JPEG (`src/shared/book.ts`): that costs neither the quarter that text adds nor a file for each.
While building, `tools/lighter.ts` makes everything lighter that can be without showing: maps of numbers become grey WebPs that the graphics card unfolds (`src/gfx/folded.ts`: use `dataTex` or `bring` for every picture that is not a colour), PNG masks become WebP. No picture is finer than somebody can see: a ground has at most as many points as the game draws it with (`pointsOf` in `src/gfx/roads.ts`: 1024, and 1536 or 2048 for the eight roads on which one sees the difference) and fewer beside the road, where no layer says `road: true`, the models of plants, stones and animals say themselves how large their pictures have to be, and a sky behind strong northern lights, of which only a blur shows, comes at 512 points all round (`tools/fineness.ts`). How well a picture is kept is found by trying: `enough` and `alike` say how much of its relief or its grain may be lost, so soft surfaces come out better than rough ones. It needs ImageMagick; without it the originals travel. Models, and all plain text of a pack as one, are packed with LZMA2 by 7-Zip or xz, whichever is there, and unpacked by `src/shared/lzma.ts`; without either they are packed with deflate, and the page gets too heavy to be hosted. The two smaller shapes of a car travel in the words of its full one: a list of the corners that stay and of the triangles between them (`tools/levels.ts` chooses, `src/gfx/levels.ts` writes and reads). `car_lod1.glb` and `car_lod2.glb` only tell the build how many triangles each part may have; while developing the game loads them as they are. Results lie in `cache/build/`, so that the next build takes a second (the first some minutes, four pictures at once, or as many as `JOBS` says); the folder may be deleted at any time. Audio needs a click first. `localStorage` in try/catch. Workers are
bundled into the page and started from a blob: URL, so write each worker as a module `src/<part>/worker.ts` with a `self.onmessage`, plus a function that does the same without a worker.

## Files and workers

Read every delivered file through `src/shared/files.ts` (`fetchBytes`, `fetchText`, `fetchJSON`, `fetchImage`, with paths relative to `assets/`, such as `audio/engine.mp3`), never with a bare `fetch`. The same calls work on the website and in the single offline file.
Start workers with `spawnWorker('stage')`: the build bundles `src/stage/worker.ts` (any `src/<part>/worker.ts`) and hands its code to the page. In bun tests it returns null, so always have the plain path too.
`bun tools/dev.ts` serves the game at http://127.0.0.1:5199 with everything bundled on request; `/part/<path>.ts` bundles and serves any single module as a page script for test pages.

## Adding something to the picture

Read these files in `src/gfx/` first; they are short: `gl.ts` (device, textures, targets, meshes), `frame.ts` (the `Frame` uniform block), `glsl.ts` (shared GLSL), `surface.ts` (`compileSurface`), `ids.ts`,
`flora.ts` (a full example of a `Drawable`), `veil.ts` (see-through things), `renderer.ts` (order of the frame).

- **Reversed depth**: 1 at the near plane, 0 at infinity, compare `GEQUAL`. The device already sets this up; never assume the usual way round.
- **Camera-relative positions**: `rel = world - uCam.xyz`; matrices hold no translation. Last frame's place of a still thing is `rel + uCamDelta.xyz` (needed for motion vectors: `prevRel`). Never put world positions through 32-bit matrix maths.
- **Solid things** are a `Drawable`: `collect(kind, index, view, ids)` pushes visible instance numbers for the main view, the four sun-shadow squares and the six sides of the live surroundings picture (`probe`); `draw(pass, index, ids)` draws them.
  Write one vertex and one surface snippet; `compileSurface` makes the three programs. Skip what is too small or too far for `shadow` squares 2 and 3 and for `probe`.
- **See-through things** are a `Veil`, drawn after lighting into the HDR picture with premultiplied alpha. `VEIL_GLSL` has scene depth, soft edges, light on specks and haze.
- Colours in shaders are linear. Surface models (`MODEL_LEAF`, `MODEL_COAT`, `MODEL_GLOW`, `MODEL_SNOW`, `MODEL_CLOTH`) are explained in `glsl.ts`.
- No `gl.*` calls that change bindings behind the device's back; use `Device`. No allocation per frame. No readbacks. Upload small buffers once per frame at most.
- No `texture()` with implicit derivatives inside non-uniform branches, no more than 16 textures per program, declare all precisions (HEAD does). See also "Shaders" in CONVENTIONS.md.
- Budget at 3840x2160 output (about 2700x1520 rendered) on a Radeon RX 9070 XT: the whole frame 7 ms. `bun tools/shot.ts --perf` prints the time of every pass.

Looking at it: `bun tools/shot.ts --out shots/<topic>/name --query "stage=glen-1" --scale 0.8 "s,d,height,yaw,pitch,fov" ...` renders views from the road without a window (the dev server has to run on port 5199; it rebuilds by itself).
Options: `--perf`, `--debug N` (1 albedo, 2 normals, 3 roughness, 4 shade, 5 openness, 6 diffuse light, 7 mirror, 8 sun shadow), `--js "code"` (runs in the page first; `bench.r` is the `Renderer`, `bench.stage` the stage), `--frames N`.
Pictures go under `shots/` (not in git).
