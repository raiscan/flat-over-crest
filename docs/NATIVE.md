# A window of its own, without a browser drawing the picture

**A trial, on a branch of its own. Step 1 runs on Windows and on Linux.** `native/NOTES.txt` has what is special about each.
This page says what was measured, which way was taken and why, what is done, and what has to be true after each step before the next one begins.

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

One road (`glen-1`, from 900 m), the Vesper, chase camera, High, ray tracing on, 3440x1440, Windows 11, Radeon RX 7900 XTX, Ryzen 9 7900X. First without menus and sound: the game's own world, physics, computer driver and camera. Pictures a second with the card kept busy:

| way to the card | sharpness 100 % | 70 % | 40 % |
|---|---|---|---|
| Firefox 162 | 93 | 158 | 257 |
| Chromium, Direct3D (what everybody has on Windows) | 105 | 180 | 283 |
| Chromium, Vulkan (cannot be shown in a window without a detour through memory) | 129 | 217 | 365 |
| no browser, ANGLE and Vulkan | 130 | 217 | 349 |
| **no browser, the system's OpenGL driver** | **143** | **238** | **360** |

Then the whole game in the program, menus and display and all, `--free`, sharpness 100 %:

| road | pictures a second | how even |
|---|---|---|
| Glen Corrie | 158 (3424x1353) | slowest 1 %: 7 ms where the middle is 6.2 |
| Tarrick Island, from 6 km | 133 | 8.2 where the middle is 7.5 |
| Soggy Bottom, five cars | 162 to 172 | 6.8 where the middle is 6.2 |

On Linux (KDE on Wayland, through XWayland, Radeon 9070 XT, Mesa 26.3), 3840x2160 on a screen of 60 Hz, Glen Corrie, High:

| sharpness | 100 % | 70 % | automatic |
|---|---|---|---|
| waiting for the screen | 60 | 60 | 60 |
| `--free` | 60 | 144 | 248 |

The slowest 1 % take 19 to 21 ms where the middle is 16.7, and with `--free` at 70 % 9.4 ms where it is 7.0. That is with the menus staying on the card. While they came through memory it was 51, 56 and 57, and 58, 112 and 174, and one picture in a hundred took 30 to 70 ms.

What it says:

- Our own code takes 1.5 to 2.5 ms of a picture. The card and the way to it are the rest. A rewrite in another language would gain next to nothing.
- The driver path is what counts: the same picture costs the card 9.5 ms through Direct3D and 7.7 ms through Vulkan, and the plain OpenGL driver is quicker still. It takes the game's shaders as they are.
- A window with a browser engine in it is not enough. It loses on the last metre, when the picture is handed to the screen.
- The picture came out complete and without a single graphics error, from the shaders as they are.
- A finished road is 80 MB, comes from the disk in 20 ms (squeezed to 52 MB: in 55 ms), and takes 9 seconds of one core to make. The game spreads that over up to 8 helpers, and does it again every time.

What is **not** known yet:

- How it compares with a browser on Linux, and whether a controller works there.
- A fair figure for Firefox in a real window on the same day. The screens were asleep, and then it gets a substitute clock of 60. On 25 December, with an older version of the game, it was 59, 100 and 140.
- The answer to the wheel. It takes a camera or a tool that sees the screen.
- Other makes of card. (A controller works, tried by hand on Windows.)

## Ways to build it

1. **A window around the page** (Electron or the like, the page draws). Little work, and measured: worse than Firefox when it counts. No.
2. **Everything anew** in C++ or Rust. The best that is possible, and a second game: 38,000 lines, all menus, all sound, and from then on everything twice. No.
3. **The game without any browser**, on bun, with a graphics bridge. As quick as the fourth way. But 7,300 lines of menus are web pages, and the engines, the co-driver and the music use the browser's sound. All of that would have to be made again, and again for every new page.
4. **Our own window for the picture, an engine for the page.** The game runs as it is. Only the graphics calls go another way: past the engine, straight to the card, into a window that is ours. The menus and the display while driving stay web pages. The engine paints them into a picture on the card, and the game lays that over its own as the last thing it does. **This is the proposal.** Its two uncertain parts, drawing past the engine and getting the menus as pictures on the card, have both been tried and work.

## How it works

```
 in a browser   controller -> browser -> game -> WebGL -> browser -> Direct3D -> browser puts the page together -> screen
 the program    game -> OpenGL driver -> our window
                menus: page -> picture on the card -^  (only when something on them changes)
```

- **The engine** is Electron: Chromium's JavaScript, pages, sound and workers in one package for Windows and Linux. It has nothing to do with Edge and opens no browser window. It makes the window, and paints the game's page into a picture instead of onto the screen.
- **The bridge** is koffi, a small library that calls functions of the system from JavaScript. So there is no C code of ours and no compiler to set up.
- **The game knows one file** of all this, `src/shared/card.ts`. Four places use it: where WebGL2 is opened (`gl.ts`), when the next picture is due and where the car's portrait is copied from (`game/index.ts`), and photographs (`world.ts`). In a browser it does what the browser does.
- `native/NOTES.txt` has the rest: what is where, and what was found out the hard way.

### What each part from outside costs and brings

| part | download | on the disk | pictures | what for | |
|---|---|---|---|---|---|
| Electron, without what the game does not need | 96 MB | 279 MB | none lost, none won | 7,300 lines of menus, all sound, and everything that will be added to them; the window | in |
| koffi | 0.4 MB | 1.5 MB | the way to the driver | no C code, no compiler | in |
| ANGLE | 2.7 MB | 8.6 MB | 130 instead of 142 | could help where a driver is bad | out |
| SDL3 | 1.1 MB | 2.8 MB | none | window and controllers, which Electron has | out |

The game itself is 186 MB. Without Electron another engine would have to run the code (bun: 62 MB), so leaving it out saves about 35 MB and costs all menus and sounds a second time. In memory it takes about 500 MB beside the game.

## Picture options (only in the program)

| option | choices |
|---|---|
| Screen | the whole screen, or a window of a usual size; dragging gives any other. Which screen: `--screen` so far |
| Resolution | Automatic, or 40 to 100 % of the window's dots, shown as dots (2580 x 1080); 125 and 150 % for those with room to spare are still to come |
| Pictures a second | like the screen, 60, 90, 120, 144, 165, 240, as many as possible |
| Wait for the screen | on, off; screens that follow the game (FreeSync, G-Sync) just work |

Menus are always drawn at the full resolution, whatever the sharpness. Automatic aims at the chosen number of pictures instead of the screen's.

By the figures above, 144 a second at 3440x1440 should be possible at 85 to 95 % sharpness. That is reckoned, not measured; menus and sound will take a little.

## Shorter waiting

- **Roads are kept** once they have been made: by their number and by a fingerprint of the generator, so that a changed generator never gets an old road. At most 2 GB, the oldest go first. Random roads are not kept.
- **Shader programs are kept** by the library. Only the first start and a new driver have to wait.
- **Pictures are kept as the card wants them** (BC7). Nothing to decode, and the photographs among them take a quarter of the room on the card, where everything together weighs 1.7 to 1.9 GB today. How they look is compared side by side before that goes in.

Aim: menu in 3 seconds, start line in 2, from the second time on.

## Steps

Each ends with something to try. If a step does not reach its mark, we stop and talk before the next.

1. **The picture.** The whole game in our window, menus laid over it, keyboard and controller working simply. *Runs on Windows and Linux; still open: a controller on Linux, a browser beside it with the screen awake.*
   *Mark: at the same sharpness at least 1.3 times Firefox's pictures, the slowest 1 % at most 1.5 times the middle, and it feels quicker to whoever drives.*
2. **Everything else.** Rumble, playing together, switching to another program and back, a lost graphics card, leaving; the driver's work on the shaders at the very first start moved behind the loading page (it held the picture up for 3.5 seconds once).
   *Mark: `tools/monkey.ts` and `tools/screens.ts` go through the program as they do through the page.*
3. **Picture options**, as above.
   *Mark: every choice survives a restart, and a wrong one goes back by itself after ten seconds.*
4. **Shorter waiting**, as above.
   *Mark: the aim, and roads from the disk equal to freshly made ones, byte for byte.*
5. **Giving it to people.** One folder for Windows, one for Linux, made by `bun native/pack.ts <folder>` on the system it is for. *Both run: 475 MB for Linux, and Windows takes about 80 MB more.* Saved games come over from the page through a file one can keep as a copy, too.
   *Mark: runs on a computer that has never seen any of our tools.*

`test/native/calls.test.ts` watches that the bridge knows every graphics call in `src/gfx`, so a new one is noticed at once. Everything there was before runs unchanged.

## What it costs

- About 100 MB more to download. The limit of the hosted page does not apply here.
- **An exception to house rule 4** (no runtime dependencies), which is there against bloat: Electron and koffi, only in `native/`. The game itself stays free of them, and whoever only works on the game never fetches them.
- Windows warns about programs that nobody has signed. A signature costs money every year; without one, people click past the warning once.

## What could go wrong

| danger | how it shows | what then |
|---|---|---|
| Linux: anything | when somebody tries it | `native/NOTES.txt`, "Linux" |
| Another make of card draws differently | later, from others | ANGLE as a second way, for 2.7 MB |
| The bridge falls behind the game | `test/native/calls.test.ts` | one call is two short lines |
| Electron changes how it hands over the menus | when its version is raised | they come through memory, which works too |
