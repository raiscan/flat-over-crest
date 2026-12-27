# A window of its own, without a browser drawing the picture

**This is a plan. Nothing of it is built yet.** It says what was measured, which way is proposed and why, in which steps, and what has to be true after each step before the next one begins.

## What it is for

The game in a program of its own that beats the same game in Firefox on the same computer:

- more pictures a second, evenly spaced, not tied to 60 or 144
- a quicker answer to the wheel
- shorter waiting before one can drive
- any resolution: window, borderless, full screen, and a sharpness of its own

What must not happen:

- **No second game.** Roads, driving, medals, menus, cars and sound stay one source for the page and for the program. Whatever is added to the game is in both on the same day.
- The page on the web stays as it is, and so does playing in a browser.
- Driving does not change. Physics keeps its 120 steps a second, so medals, ghosts and cups stay true.
- Nobody loses anything saved.
- Linux and Windows, both, from the first step on.

## What was measured (27 December 2026)

One road (`glen-1`, from 900 m), the Vesper, chase camera, High, ray tracing on, 3440x1440, Windows 11, Radeon RX 7900 XTX, Ryzen 9 7900X. The world, the physics, the computer driver and the camera were the game's own; menus and sound were not running. Pictures a second with the card kept busy:

| way to the card | sharpness 100 % | 70 % | 40 % | car and programs ready * |
|---|---|---|---|---|
| Firefox 162 | 93 | 158 | 257 | 12.4 s |
| Chromium, Direct3D (what everybody has on Windows) | 105 | 180 | 283 | 2.0 s |
| Chromium, Vulkan | 129 | 217 | 365 | 1.0 s |
| no browser, Vulkan | 132 | 219 | 326 | 1.0 s |
| no browser, OpenGL | 137 | 241 | 359 | 2.4 s |

\* Browsers with an empty profile, but the graphics driver may have remembered the programs from runs before, in every row. The very first start without a browser, which was certainly cold, took 4.2 s.

These were drawn without being shown. In a real window it looks different:

| window | 100 % | 70 % | 40 % | how even |
|---|---|---|---|---|
| Electron, page draws, Vulkan | 45 | 53 | 65 | even, but the engine copies every picture through main memory |
| Electron, page draws, Direct3D, no limit | 60 | 204 | 310 | gaps of up to 182 ms |
| Electron, page draws, Direct3D, no limit, two pictures under way at most | 87 | 94 | 95 | gaps of 18 ms among short ones |
| no browser | 134 | 224 | 361 | slowest 1 %: 8.1 ms where the middle is 7.5 |
| **our own window, Electron only for the page beside it** | **133** | **221** | **355** | slowest 1 %: 8.1 ms where the middle is 7.5 |

What it says:

- Our own code takes 1.5 to 2.5 ms of a picture. The card and the way to it are the rest. A rewrite in another language would gain next to nothing.
- The driver path is what counts: the same picture costs the card 9.5 ms through Direct3D and 7.7 ms through Vulkan.
- A window with a browser engine in it is not enough. It loses on the last metre, when the picture is handed to the screen.
- The picture came out complete and without a single graphics error, from the shaders as they are.
- A finished road is 80 MB, comes from the disk in 20 ms (squeezed to 52 MB: in 55 ms), and takes 9 seconds of one core to make. The game spreads that over up to 8 helpers, and does it again every time.

What is **not** known yet:

- The screens were asleep during the tests with a real window. Firefox gets a substitute clock of 60 then, so there is no fair Firefox figure for a real window from that day. On 25 December, with an older version of the game, it was 59, 100 and 140.
- The answer to the wheel was not measured. It takes a camera or a tool that sees the screen.
- One road, one car. Five cars on a circuit, the island and rain are still to be measured.
- Linux was not tried.

## Ways to build it

1. **A window around the page** (Electron or the like, the page draws). Little work, and measured: worse than Firefox when it counts. No.
2. **Everything anew** in C++ or Rust. The best that is possible, and a second game: 38,000 lines, all menus, all sound, and from then on everything twice. No.
3. **The game without any browser**, on bun, with a graphics bridge. As quick as the fourth way. But 7,300 lines of menus are web pages, and the engines, the co-driver and the music use the browser's sound. All of that would have to be made again, and again for every new page.
4. **Our own window for the picture, an engine for the page.** The game runs as it is. Only the graphics calls go another way: past the engine, straight to the card, into a window that is ours. The menus and the display while driving stay web pages. The engine paints them into a picture on the card, and the game lays that over its own as the last thing it does. **This is the proposal.** Its two uncertain parts, drawing past the engine and getting the menus as pictures on the card, have both been tried and work.

## How it works

```
 today        controller -> browser -> game -> WebGL -> browser -> Direct3D -> browser puts the page together -> screen
 the program  controller -> game -> our library -> Vulkan -> our window
                              menus: page -> picture on the card -^  (only when something on them changes)
```

- **The engine** is Electron: Chromium's JavaScript, pages, sound and workers in one package for Windows and Linux. It has nothing to do with Edge and opens no browser window. Its page may load the game's own files and nothing else, and sees one object of ours (`window.card`) instead of all of Node.
- **The library** (`native/`, C, one file per job) opens the window, takes the graphics calls, reads the controllers and lets them rumble. Window and controllers through SDL3. Graphics through ANGLE, the translator that browsers use themselves, because our shaders are known to come out right there. OpenGL straight from the driver was a little quicker and needs no ANGLE at all: the first step tries both and keeps one.
- **Calls travel in bundles.** Single calls from JavaScript are slow, and in bun they returned stale values as soon as the code was optimised. So the bridge writes a list, and the library works it off in one go, later on a thread of its own.
- **The game learns four things**, each in one place, and does in a browser exactly what it did before:

| where | today | in the program |
|---|---|---|
| `src/gfx/gl.ts`, `new Device` | asks the canvas for WebGL2 | takes our bridge, which answers to the same 95 calls |
| `src/game/index.ts`, `frame` | the browser's clock | our window says when it wants the next picture |
| `src/game/index.ts`, `resize` | size of the page | size of our window |
| `src/shared/files.ts`, `near` | the browser's own store | a folder on the disk |

- **Small things that read the canvas** need an answer too: photographs (`World.snapshot`), the car's portrait on some pages (`ui.portrait`), pictures handed to the card (`createImageBitmap`), a lost graphics card.
- **Mouse and keys** arrive at our window and are passed on to the page.

## Picture options (only in the program)

| option | choices |
|---|---|
| Window | window, whole screen without a frame, full screen; which screen |
| Resolution | every one the screen knows, and any size by dragging the window |
| Sharpness | Automatic, 40 to 100 % as now, and 125 and 150 % for those with room to spare |
| Pictures a second | like the screen, 60, 90, 120, 144, 165, 240, as many as possible |
| Wait for the screen | on, off; screens that follow the game (FreeSync, G-Sync) just work |

Menus are always drawn at the full resolution, whatever the sharpness. Automatic aims at the chosen number of pictures instead of the screen's.

By the figures above, 144 a second at 3440x1440 should be possible at 85 to 95 % sharpness. That is reckoned, not measured; menus and sound will take a little.

## Shorter waiting

- **Roads are kept** once they have been made: by their number and by a fingerprint of the generator, so that a changed generator never gets an old road. At most 2 GB, the oldest go first. Random roads are not kept.
- **Shader programs are kept** by the library. Only the first start and a new driver have to wait.
- **Pictures are kept as the card wants them** (BC7). Nothing to decode, and the photographs among them take a quarter of the room on the card, where everything together weighs 2.2 GB today. How they look is compared side by side before that goes in.

Aim: menu in 3 seconds, start line in 2, from the second time on.

## Steps

Each ends with something to try. If a step does not reach its mark, we stop and talk before the next.

1. **The picture.** The whole game in our window, menus laid over it, keyboard and controller working simply. Tried on Windows and on Linux, screen awake, against Firefox: three roads, a circuit with five cars, the island.
   *Mark: at the same sharpness at least 1.3 times Firefox's pictures, the slowest 1 % at most 1.5 times the middle, and it feels quicker to whoever drives.*
2. **Everything else.** Sound, rumble, photographs, two players, switching to another program and back, a lost graphics card, leaving.
   *Mark: `tools/monkey.ts` and `tools/screens.ts` go through the program as they do through the page.*
3. **Picture options**, as above.
   *Mark: every choice survives a restart, and a wrong one goes back by itself after ten seconds.*
4. **Shorter waiting**, as above.
   *Mark: the aim, and roads from the disk equal to freshly made ones, byte for byte.*
5. **Giving it to people.** One folder for Windows, one for Linux, made by `bun run build --native`. Saved games come over from the page through a file one can keep as a copy, too.
   *Mark: runs on a computer that has never seen any of our tools.*

Tests that belong to it from the first step: pictures of the same moment in the browser and in the program, compared dot by dot with a margin; the bridge's 95 calls checked against what `src/gfx` really uses, so that a new call in the game is noticed at once; everything there is today runs unchanged.

## What it costs

- About 160 MB more to download, 360 MB on the disk, for the engine. The limit of the hosted page does not apply here.
- Somewhat more memory than a page in a browser that is open anyway.
- **An exception to house rule 4** (no runtime dependencies): Electron, SDL3 and perhaps ANGLE. Only in `native/`. The game itself stays free of them.
- A C compiler for those who build the program. Zig brings one for both systems in a single download. Whoever only works on the game needs none of it.
- Windows warns about programs that nobody has signed. A signature costs money every year; without one, people click past the warning once.

## What could go wrong

| danger | how it shows | what then |
|---|---|---|
| Linux hands over the menus differently | step 1, on a Linux computer | the menus go through main memory; they rarely change |
| Laying menus over the picture costs too much | step 1 | hand over only the parts that changed |
| Electron no longer ships ANGLE as a file of its own | already so | OpenGL from the driver, or ANGLE built once by ourselves |
| Another make of card draws differently | step 1 on what we have, later from others | the driver path becomes an option |
| The bridge falls behind the game | the test of the 95 calls | one call is a few lines |
