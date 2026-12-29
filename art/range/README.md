# A saloon from a handful of sections

From the root of the game, with Bun, Python, Pillow and the fonts used by `art/cockpit/paint.py` installed, run

```
bun art/range/chaperone.ts --clay
bun art/range/chaperone.ts
bun art/rx/weigh.ts chaperone
```

The first command is for looking at the body in one colour. It writes temporary blank pictures in the car's own folder. The second makes the finished car, including its paint, from scratch. With the development server running, `bun tools/carphotos.ts --port <port> --cars chaperone` takes the picture for the shelf.

## Quads

Run `bun art/range/six.ts` for Hit for Six. Use `candles`, `bog`, `collie` or `buspass` in its place for the others. Each draws all three distances, the proxy, paint, number board and clocks. Try `bun art/range/look.ts six --views three,side,back,seat --pillion --out shots/six.jpg` for the view from the saddle and the two riders.

[quad.ts](quad.ts) puts the wheels, pegs, bars and crew on each frame. The two utility quads share [utility.ts](utility.ts). [The seat positions](../../src/shared/quads.ts) also tell the picture where to put hands and boots. See [The quads](../../docs/SHED.md#the-quads) for the rear axles.

## The drawings

* `chaperone.ts` gives the pressings and their charts. The first and last rows of neighbouring panels meet, unless there is a shut line. The lower edge of a wing is a row of points up the straight leg of the arch, round the top and back down. The flare and the inside of the wheel well use the same angles.
* `press.ts` turns a grid into one smooth piece, choosing which side the light falls on from an outward direction. Start another piece for a sharp crease. Boxes and turned parts use the same grids. Keep the rows short where a highlight turns, and well apart across a flat. Leave untextured parts without coordinates. The three drawings differ in the number of stations and in what small fittings are worth keeping.
* `fittings.ts` makes the running gear and cabin. The wheels, calipers, flaps, mirrors and wipers work about local origins. The doors and lids have their hinges measured by the game. Move the driver's eye, the driver, wheel, hands and needles from the cabin kit together. The co-driver and notes come from the Pip. The works face reads to 9,000 rpm. The game moves the red band from 8,500 down to 6,200 when the road motor is in. The existing fabric and metal pictures travel just once when they pass the build's size threshold for sharing.
* `paint.py` draws the print in the same units as the body. The sides are the two long strips across the top of the sheet. The bonnet, roof and boot run lengthways along the bottom. Leave space for the game to print its own number and to stick things round it.

The outputs are the ordinary GLBs and pictures of `docs/CARS.md`. No drawing code runs in the browser. The scale in `art/rx/` counts the shapes and unique pictures. For a final figure compare web builds with and without the new car's files. Include the shelf, index, small duplicate pictures and changes to the packs they share.

## From the driving seat

The touring and competition drawings take an optional `cabin`. See the Tent Peg for separate pods, the Bousculade for an offset dash, the Snow Bun for a speed ribbon and the Quick March for a curved screen. Drawings without it keep their old fittings.

* Work in metres with the driver's eye at `[.335, 1.075, .13]`. The seat view starts 50 mm higher. The shell raises the whole assembly to suit the car. A coupé also moves it fore and aft. Put the foot of the mirror stalk in the lining. Set `card` to the half-width and height of the inner door at the window sill. Check it beside the driver's elbow. Set `pull` for a recessed card with a slim top and a short pull in front of the elbow. Allow 10 mm behind the card for that recess. Use `post` to set the bend and foot of the right front cage tube for a narrow windscreen.
* In `board`, run the rolled edge of the shelf from left to right. Each station gives x, height and z. Place both live clocks at all three distances. Give x, y and z of the spindle, then the radius. The face leans back by 22 degrees. An electric car uses the first spindle for power in both directions. In `details`, fit the close parts such as vents, switches and the little thing that belongs to the car. A part named `wobble_…` swings from its origin.
* Measure wheel radius to the middle of the grip. Give spoke angles in degrees anticlockwise from the right, the height of a flat bottom below the boss as a fraction of the radius. Check the driver's reach when moving the hub. Give colours as six-digit sRGB hex. The rim, gloves, dash, seats and lining share one sheet of hide.
* `paint.py` sets the scales. `cabin_paint.py` keeps the rev face at the top left of `dash_col` so the road motor can move the red band. The second face starts at x 384. The maker's enamel stays at (640, 640). The two rows under the number plates take `drums` for total and trip or `bars` for stage and remaining distance. Register the car in `src/gfx/trip.ts` and match the ink of the bars to the drawing.
* The optional `gauges` list gives up to four painted instruments in order down the right edge. Use `dial` with `[768, i * 256, 256]` for each. `dots` marks the large divisions with dots. `counterInk` lets the bars differ from the clock faces. Add a wide wheel pad with `boss` and coloured hand holds with `grips`.
* The shelf below the glass stays dry. For a map or mat on it, `underGlass` provides the press and a point on the surface. Give the fraction across from −1 to 1, depth from 0 at the glass to 1 towards the driver and the height above it in metres. These points already include the lift of the shell. Use the body node here. Use `surround` for a window seal that has a dry face inside.
* Run the drawing, then `bun run test test/gfx/arms.test.ts test/gfx/carparts.test.ts test/gfx/trip.test.ts`. Check the mirror and bonnet from the seat and the hands through the glass with `bun tools/arms.ts --cars tentpeg --views seat,front,side --turns 0,90,180,370 --port <port> --out <scratch-folder>/grip`. Try a night stage with the lights on as well. Compare the two packed files and count triangles in all three shapes.

## The short competition cars

Run `bun art/range/rattlebag.ts --clay` for a grey shell and repeat without the flag for the racing colours. As for the shelf photographs, have ImageMagick on the path. The enamel uses the same cut-out and inks as the dealer. `sport.ts` fits the taller glasshouse between the wider wings. The width is measured from the centre line, the flare from the edge of the door at that height. At the belt let it die away to zero. The number panels in `sport_print.py` use the same door and roof scales as the hatch. Leave a strip of roof between the number and the mouth of the air scoop.

For a separate boot or engine cover use `coupe.ts`. On the Givre, `heel` sets the foot of the rear window and `bow` brings the middle of the glass further back. `bonnet` and `deck` give the rise across each panel. In both, `u` runs from −1 to 1 across the car and `t` from 0 to 1 towards the tail. Give the sides no rise. The two ends meet the same pressed fronts and tails as the hatches. Carry the lower edge of each window and the corners of the roof into the shadow.

Check the scattered wraps on the far shape. On the short six the front edge of the roof is so far forward that the painter took it for the bonnet. Moving the number forward left a clear patch behind it and put all seven big stickers back on the bonnet.

## A hatchback

Run the same commands with `blur` in place of `chaperone`. Start from the dimensions in `CAR_SPEC`, which give the axles and the driver's eye. In `touring.ts` a drawing gives the positions of the corners of the windows, the rising waist and the curved roof. All are measured from halfway between the axles. The end panels turn back by `inset` at the sides. The two heights in `seams` are the top edges of the bumpers. Choose a sill and allow a gap above each tyre. Plot the window edges and check the slope of the windscreen from the seat.

Draw the individual parts in `finish` as in `blur.ts`. Calling `nose` or `tail` with a fraction of the half width, a height in metres and an offset outwards keeps the lights and grille on the same curve as the rest of the car. For the enamel, use the mark in the maker's hall. The glass belongs to `glass`. The edging of the tailgate belongs to `bootlid`, so the game sees the roof hinge. The wheel sizes, driver, passenger and instruments follow the car. Pass the registration and the legend on the dash to the painter. The top of the dial needs room for the works engine.

For the print, `door(z, y)` takes side measurements and `plan(z, x)` takes the overhead ones. Use the same scales for the number panels. Check each side separately. Take a shelf photograph after the final coat and compare the packed builds. If the car changes the order of the shared books, include both the additions and the savings.

The Passé adds `back` to the drawing. At the window it is the back of the second door. At the sill the press cuts it in ahead of the wheel. Follow that edge with the handle. The Curvy has another chart for the spare cover. Keep its middle free of trim for the large stickers, and include the overhang in the shadow. To check the art tools themselves, whose folder lies outside the game's type check, run

```
bunx tsc --ignoreConfig --noEmit --target ES2024 --module ESNext --moduleResolution bundler --lib ES2024,DOM,DOM.Iterable,WebWorker --strict --allowImportingTsExtensions --skipLibCheck --types bun art/range/*.ts
```

The Treeline uses `coach.ts` for its enamel sign, turned lamps, roof rack and bumpers. For a new maker the painter asks ImageMagick to cut out the sign from the dealer's own drawing. The existing hand-painted badges keep their original colours and edges. Set `step` to raise the bottom corners of the rear glass by that fraction of the window height. Check that the rear wiper still clears them.

For a saloon like Boxroom, set `deck` to the point where the rear window meets the boot. The pillars and glass stay put when the lid opens. `vane` sets the width of each spoke, `dish` the difference in height between its ends, in metres before scaling to the tyre.

With a short rear overhang, check the view from low down behind the car. Set `floor` to shorten the belly pan. Its middle sits 50 mm behind the midpoint of the axles.

Use `narrow` on small cars with the tracks close together. It draws the floor and the axle ends from the track and tyre width and puts the mirrors at the shoulder. Leave it off for the wider cars.

For a fastback, `lip` leaves off the roof wing. Draw the lower one in `finish`. `boxArch` carries the squarer curve of the opening through the sheet steel, the flare and the dark lining together.

On five-door cars and saloons with a rear door over the wheel, choose `level`. It holds the shoulder at one height across the panel and trims the lower rows at the arch. Without it a row can turn inwards and leave a hairline gap beside the door.

## Wheels and lights

Choose `pressed` for a steel disc with slots. `spokes` then counts the webs between the slots. Use `cap` for a bright centre cap. `wheelFace` and `wheelLip` take material names and both default to `rim`. Set its colour and roughness in `paint.py`. If a works colour would look out of place in the showroom, give `rim` a second finish in `road`: linear red, green and blue, roughness, metalness. Plain paint selects it. The two finishes can be in use at the same time.

Give `pods` the centres of the extra lamps on the right. The left follows. `podScale` sizes the bowls together, `podShell` chooses their metal and `covers` puts a flat face on each. Put every bracket on `lamp_pod` too and give the dealer's line that part name. Check both the fitted lamps and the bare car at all three distances.

For built-in fog lamps, draw `lamp_drive` on the bumper and set `fog` to the centre of the right lens. Leave `pods` empty and omit the rail and the dealer's pod entry. With neither kind of extra lamp the upgrade still gives full reach from the headlamps. See the Passé for the first arrangement and the Foldaway for the second.

## Open cars

Run `bun art/range/knucklebone.ts --clay` for the grey body and again without the flag for the print. The enamel uses ImageMagick to draw the dealer’s own path. Take the shelf picture after the second pass.

In `open.ts` the axle belongs to the drawing. Pass both track widths, the size of the crew, the width of the instrument panel and a few sections for the shadow. Keep the hub, hands and two clock faces together relative to the eye. Check the driver on the road, where both seats are occupied. The garage shows empty seats. Part of each front mudguard belongs to the steering assembly, so draw it after the moving parts have their pivots. Put the extra driving lamps on their own bracket. The new car in the window must make sense without them.

The two number panels use the side charts even on a car with no doors. Their third number goes on a lid or a roof. The last strip on each side of the plan is for the detachable wings. Allow for the silencer and for the driver’s sleeve before choosing the centre of each roundel.

The pressed cover on the Half Step uses zero spokes. The red ring on the Hedge Fund borrows the brake paint. On a tourer, `sweep` turns each vane about its middle, in radians. For each of the two finishes in `paint.py` give the linear red, green and blue values, roughness and metalness. The second set belongs to the car as sold.

## Two electric tourers

The Maypole's bonnet lifts over each wheel and the little lip on its separate boot follows the trailing edge. The Sorak uses the touring shell with a step under the two tips of its rear wing. A car without a tailpipe leaves the silencer out as well. The electric panel reads power either side of zero, with green on the charging side. The number discs and stripes in `electric_paint.py` use the touring map. As with the estate, start with `bun art/range/dressrehearsal.ts --clay` and drop the flag for the final print.
