# The opening

The same table as the map, with the houses, woods and landmarks left for the clockmaker. The career goes straight to its map until the owner turns on first visits.

## At the club

Choose **Play the opening** on the map by the diary. With an active grown-up career, `?opening` takes the same way in from the address bar. It leaves the save alone. A service stop takes precedence. Press any key or pad button, click or tap to drop straight back to the map. The same goes while the table is being built.

`OPENING` in `src/game/opening.ts` is the single switch for first visits. It is off. With it on, a separate mark remembers the career's seed. Reduce Motion rules out an automatic visit and leaves the row available. Low quality and software rendering pass by the table; on Low the row says what is missing. Medium uses the simpler castings and relief, a fixed depth of field and no dust or motion blur.

The map, its settings and the WebGL context stay put. The page asks for `opening.js` on demand. Bun splits the common code out of the two entries, then the packer folds it into the game so the two scripts use the same renderer, file cache and paint programs, including on the double-click page. The only other new file is `audio/opening.mp3`. An active music bus supplies the clock and the player's mixer levels. Until a gesture unlocks sound, or with either master or music turned down to zero, the clock runs silently on page time.

The sheep arrives with the table. The other figures come one at a time in the first 46 seconds, using six of the game's cars and four animals in all. A late car takes its place in the running picture. Each takes one small step per picture, with the 4096 sheets cut into strips in browsers that would hold up the camera for a whole one. The recorder can seek anywhere and has all eighteen cars to hand. A skip stops the calls for the rest, releases the scenery, castings and dedicated programs, and discards any late reply from a shared fetch.

## Testing a visit

Run `bun tools/dev.ts --port 5307`, then `bun tools/check-opening.ts --port 5307 --out shots/visit` on the graphics card. After `bun tools/build.ts`, give the check `--url http://localhost:5307/dist/web/index.html` to play the hosted build, or a file URL for the offline page.

The check uses fresh saves in a headless browser. It counts requests and live WebGL objects and compares buffer and texture bytes on the map before and after each play. It holds up the recording during one skip. For the later visits it moves the page's audio clock to each mark, including the last second. The optional pictures show a long card and the title on four screens. The browser is muted.

## Scale

Draw in map units. X goes east, Y up and Z south. The middle of the green is at (0, .195, 0), the sea at 0. `SURVEY`, `GREEN`, `offset` and `height(land, x, z)` are the map's own. One map unit is **12 renderer metres**. Only the camera, car poses and shaders need the factor. The Pip is .292 long and .130 across. Its origin belongs on the road at the middle of the wheelbase. Keep its wheels in metres.

`new Atlas(r, 12).build(small)` gives the bare table and its guest scene, including the window, the varnish and the ring of tea. The lane along the green is .208 wide, with the top at .233 on the flat. Follow the points in `itinerary`. The strips sit .038 above the higher of the centre and the two samples .044 either side, with a fraction more at crossings to keep the paint apart. The dotted runs are ferry crossings.

## A place of your own

Use `src/gfx/opening/works/cottage.ts` and `lighthouse.ts` as patterns. Each file exports a factory making a fresh `Work`. Put it in `works/north.ts` or `works/south.ts`. A second work with the same land, such as a harbour round the lighthouse, goes beside the first. They share a bench, a cue and a draw call. Keep their piece names distinct. `works/lamp.ts` has the lamp and `works/mug.ts` the club mug. `toys.ts` seats the sheep and puts the cars in motion.

```ts
import type { Work } from '../work.ts';
import { catchAt } from '../motion.ts';
import { GOLD } from './bench.ts';

export function winch(): Work {
  let id: number;
  return {
    land: 'mainland', length: 1.5,
    build(k) {
      id = k.piece('drum', () => k.gear(-3.8, .63, .14, 18, .014, .036, GOLD));
    },
    move(t, put) {
      put(id).turn('z', Math.PI * catchAt(t, 0, 1.5), -3.8, .63, .14);
    },
    sounds: [{ at: 1.5, kind: 'click', weight: .3, piece: 'drum', pos: [-3.7, .63, .14] }],
  };
}
```

- `build(k, small)` runs once per model. Draw it where it stands when fully wound. Loose geometry belongs to piece zero and stays put. Keep the numbers returned by `piece`. Leave small fittings off on low quality. A big place has about 25,000 triangles and 60 moving pieces, a small one half as many.
- `move(t, put)` gets seconds since the cue in `score.ts`. The place is invisible before the cue. Set its starting pose at zero. After `length` the clock still runs. No clocks of your own, random draws, new arrays or incremental angles. `Movement.at` samples two times from rest for motion vectors. The main and shadow passes share the current pose.
- `put(id)` returns that piece's pose for this sample. Chain `turn(axis, radians, pivotX, pivotY, pivotZ)`, `shift(dx,dy,dz)`, `scale(factor, x,y,z)`, `follow(put(parent))` and `light(0..1)`. They act in written order. Set the parent first. Axes are `'x'`, `'y'`, `'z'` or a unit vector, right-handed. `point(x,y,z,out)` gives the result in map units. `ramp`, `ease` and `catchAt` take time, start and end in seconds. The last takes an optional fraction of overrun.
- Keep the drive in step. A gear's pitch radius is teeth × module / 2. Wheels of equal module touch at the sum of those radii. A rack advances π × module per tooth. A screw raises its nut one lead per turn.
- List sounds at local seconds with `kind` from `work.ts`, `weight` from 0 to 1, optional duration `long` and map point `pos`. For a moving sound give its piece name and the point as built. The recorder takes the first position of a movement, the camera distance in metres and screen X from −1 at the left to +1 at the right. Without a point it uses the land's centre.

## Tools on the bench

Colours are RGB numbers. Wrap one in `brass`, `steel`, `wood`, `enamel`, `felt`, `glass` or `glow`. There are four tins ready on the bench, `GOLD`, `BLUE`, `NICKEL` and `OAK`. `k.at(x,y,z,axis,angle,draw)` turns local geometry about its origin and puts that origin at the given point. It nests.

| Tool, after X, Y, Z | What it makes |
| --- | --- |
| `board(w,h,d,colour,bevel)` | Chamfered block, measured at the foot. Also the map's `box`, `rod`, `puff`, `lathe`, `vertex` and `face`. |
| `cylinder(r,h,colour,sides,endRadius)` | Turned upright, both ends shut. |
| `disc(r,depth,colour,sides)`, `ring(inner,outer,depth,colour,sides)` | Axle along Z, centre midway between faces. |
| `bolt(r,colour,turn)`, `cam(r,offset,depth,colour)` | Slot towards +Z. The cam lobe starts on +X. |
| `gear(teeth,module,depth,colour,phase)` | Axis Z. A tooth on +X when phase is zero. For B to the right of A use `mesh(teethA,teethB,angleA)` as B's total angle. |
| `rack(teeth,module,depth,colour)` | Pitch line at X, first gap at Y, runs up. Put its pinion to its left at X minus pitch radius. Turn it by lift divided by radius. |
| `screw(r,h,lead,colour)`, `chain(links,pitch,colour)` | Up Y from the foot. The screw turns about +Y. |
| `hinge(width,r,colour)` | Knuckles along X. |

`k.scissors(name,x,y,z,length,width,colour)` builds two arms and returns a function. Keep it and call it as `lift(put,height)` in `move`, with height between zero and arm length. Y is the level of the bottom pivots.

## The recorder

Run `bun tools/dev.ts --port 5307` in the checkout being photographed, and give the recorder that same port. It opens a silent, headless Chromium and never visits a save. Only the cues can be taken without a server. The film runs from the first given second up to, but excluding, the last.

```sh
bun tools/opening.ts --port 5307 --at 12.5,13,14 --out shots/green --size 960x540
bun tools/opening.ts --port 5307 --work coast --at 0,.5,1,1.5,2,2.25,3 --out shots/head
bun tools/opening.ts --port 5307 --from 12 --to 24 --film shots/green.mp4 --size 1920x1080 --fps 60 --sound opening.wav
bun tools/opening.ts --cues shots/cues.json
```

`--out` names a stem. Each JPEG has a sequence number and a second. The sheet gets the stem alone. Stills and the start of a film each get ten pictures of lead-in. A film counts frames and feeds them to ffmpeg as they finish. The optional sound file runs from the first picture, including for an excerpt.

`--work` takes a land from `score.ts` and counts seconds from its cue, including for `--from` and `--to`. One land, a fixed camera, neutral light and no cards. `--angle` and `--pitch` are degrees, measured from +Z towards +X and up from the table. `--aim x,y,z` and `--span` (picture height at the subject) take map units. Try `--work village --aim -1.42,.49,-.49 --angle 36 --pitch 18 --span 1`. `--low` builds the light model. `--title cones` changes the last plate. `--cast file.json` replaces the cards with an array of up to fourteen entries like this one.

```json
[{ "from": 12, "to": 15, "name": "A sheep", "line": "as itself", "side": "right" }]
```

For a complete cut, export `--cues`, run the [mixer](OPENING-MUSIC.md#put-it-back-together) with that file and give `--sound` its `opening.wav`. Repeat after moving the camera. The positions and distances in the mix follow the lens. The flight lasts 96 seconds, including the last four bars after the music stops.

## Recording on a shared machine

Start the local server on a free port and run the recorder through the queue. For the complete film with its final mix, use

```sh
AGENT_RUN_PRIORITY=background agent-run --priority background --cores 4 --mem 1984M --vram 1088M --est 6m --label "foc opening: film" -- bun tools/opening.ts --port 5307 --film shots/opening.mp4 --size 1920x1080 --fps 60 --sound opening.wav
```

All figures below include encoding. The visit check runs first on the hosted build and then on the offline build.

| Job | Elapsed | Peak cores | Peak memory | Peak graphics memory |
|---|---:|---:|---:|---:|
| Six stills at 1920 × 1080 | 8.6 s | 1.5 | 1.45 GiB | 949 MiB |
| 5,760 pictures at 1920 × 1080 with sound | 4 min 11 s | 3.4 | 1.64 GiB | 941 MiB |
| Both visit checks, up to 3440 × 1440 | 59 s | 5.4 | 1.86 GiB | 2.65 GiB |

For a small copy, take every second frame of the master, starting with the first. Scale to 1280 × 720 and encode H.264 in two passes at 2,200 kbit/s. Give that copy the original stereo mix at 48 kHz and encode it as AAC at 160 kbit/s. Check that both streams start at zero and last exactly 96 seconds. The last switch is at 94.5 seconds. Both copies should be silent from there to the end.
