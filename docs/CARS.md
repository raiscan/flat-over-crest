# How a car gets into the game

Every car is made by scripts: Python in Blender 5.2 for the shape, Python with Pillow for the pictures. Nothing is modelled
by hand, so everything can be changed and built again. You can also make a car any other way you like; the game only looks at
the files described here.

**The aim:** at first glance a rally fan grins and knows which legend is meant. At second glance it is our own car, with its
own maker, name, badge, sponsors and livery, and at least three deliberate differences in the things makers protect (lamp
graphics, grille, badge, vents, wheel design).

Put it beside the Vesper, Tarn, Bock and Trophée in the garage. Look from the back as well as the front. Open the doors,
turn the wheels and try the lights. Check what shows through the glass. If the dealer sells one, look again in plain paint.
The race numbers should come off with the stickers. The door shuts, rivets and pressed steel should stay.

## 1. Tell the game about it

| Where | What |
|---|---|
| `src/contracts.ts` | the id at the **end** of `NORMAL` for the normal game or `DEALER_ONLY` for the grown-up career alone, and its entry in `CAR_SPEC`: maker, name, one short line, sizes, the driver's eye, exhaust pipes, rev limit, works colours. `soon: true` keeps it out of the garage until it is finished |
| `src/sim/tuning.ts` | weight, springs, engine, gears, tyres. `test/sim/cars.test.ts` drives it. `real` holds what is different with "Real cars" on (Options, Game): the engine and the gears a car of its kind had, its weight where today's is far off, how much of that lies on the front wheels (`front`), and the tyres to go with it; `real` in `CAR_SPEC` is the rev limit when that is another. `long` is how much longer its long gears end than the team's: as fast as the engine would take the real one, never more than 213 mph. `test/sim/real.test.ts` drives those. The road car for the grown-up career stands in `src/sim/road.ts` |
| `src/audio/engine-model.ts`, `horn.ts`, `mixer.ts` | the engine is a model of cylinders and pipes, the horn a tune or a chord, the mixer says how it sounds from inside |
| `src/gfx/trip.ts` | only if the dashboard has a display with seven-segment figures or a counter with drums: where they stand on the picture of the dials and in which colours, so that they count along (`test/gfx/trip.test.ts` compares both). It also paints the rev counter red from an earlier point where a real engine stops earlier, with a turned copy of the red on the picture: so draw that face with `face` in `art/cockpit/paint.py`, 384 x 384 in the upper left corner, and note under `PAINTED` where its red begins when that is not the limit |

Cars in the normal game should be about equally quick, so that everybody can win with the one they like. With "Real cars" on they are not, and need not be. After a change to any of them run `bun tools/medals.ts`: every car of the normal game has medals of its own, on every road.

The trucks (`TRUCKS` in `src/contracts.ts`, art/trucks/README.md) stand beside all that: they are in `ALL_CARS` and `HOUSE_CARS`, not in `CARS`. Medals, paces and the order of the ghosts know nothing of them, and of the careers only the adult one, which sells them, so one more of them changes nothing for anybody else. Their own ghosts go by the place in `TRUCKS`, so a new one goes to its end; in the garage they stand as `TRUCK_ROW` says. They drive on every road of the rallies and on no circuit (`mayGo` in `src/shared/rwc.ts`). One comes with their class in Dust Run (`FIRST_TRUCK` in `src/shared/prizes.ts`), and those with a line in `TRUCK_PRICE` can be bought from then on: `offers` in `src/game/purse.ts` says whether this player may. They stay in `WON` all the same, so nobody is lent one and nobody sells engines for them.

`CARS` stays in ghost order. The two championship lists are subsets of it. `PRIVATE_CARS` brings both of those lists and the dealer's own cars together. The three secret prizes with fans are in it too: in the adult career they are simply for sale, for a great deal of money, and no rival has one. So are the motorbikes, the quads and the trucks of the garage, each with a line in `src/shared/privateer/cars.ts`; nothing from the shed is. In the adult career a car may enter either kind of event when the class allows it. For sound, bodywork and checks across all three lists use `ALL_CARS`.

A private car needs its line in `src/shared/privateer/cars.ts`, its road engine and gears in `src/sim/road.ts`, and its own timed runs with `bun tools/privateer.ts --gains <id>`. The Chaperone in `art/range/` is a worked example.

## 2. The files in `assets/car/<id>/`

`car.glb` (the full model, up to about 250,000 triangles and 11 MB), `car_lod1.glb` (up to 70,000), `car_lod2.glb` (up to 14,000),
`car_proxy.glb` (one closed hull of up to 600 triangles, used in reflections and shadows), `car.json` (eye, places of the lamps
and exhausts) and `tex/`. Everything together at most 16 MB. The finished page makes both `lod` shapes out of the full one. The number of
triangles of each part in these files is about the least it gets, so a part that is missing in them stays away from afar on the page too. It gets more where it would be off by more
than half a point of a 4K screen (a wheel stays round, however many blocks its tyre has) and wherever it would show what the full shape hides: a dark lining a few millimetres
under the paint, the back of a sign, a hole in a mudguard. `tools/levels.ts` looks for that from 14 sides. The spokes of a motorbike (`metal_bright` in the wheel without the tyre) stay whole at any distance. If the shapes are something of their own (the tank's tracks are links
from near and a belt from afar), add the car to `REDRAWN` there, and they travel as they are.

**Axes:** origin on the ground at the middle of the wheelbase. In Blender the nose points to +Y and the right side is +X.

**Nodes.** Each node's origin is its real pivot. F/R = front/rear, L/R = the car's left/right:

- `body`, `bonnet`, `bootlid`, `door_FL`, `door_FR`, `door_RL`, `door_RR` (none at the back in a two-door), `bumper_F`, `bumper_R`, `wing`, `mirror_L`,
  `mirror_R`: separate because a crash can loosen them
- `glass`, `lamps`, `lamps_glass`, `underbody`, `flap_FL` … `flap_RR`
- `wobble_<anything>`: stands on a spring and swings against every push, up to 23 degrees either way (a cone on the roof, a frog on the dashboard); its origin is its foot
- a blade that comes up at 75 mph, or when the left stick or L is pressed (`spoiler` on the Teatime; `src/gfx/popup.ts` moves it, `src/sim/aero.ts` decides): lies flush in the model; `popup` in `car.json` names the node, how far it rises (metres) and how much it leans (radians), and `pops` in `CAR_SPEC` says that the car has one. What it is worth to the driving stands under `aero` in `src/sim/tuning.ts`. On a crash it hangs on with the `bootlid`
- `parcel_1`, `parcel_2` … and `turnip_1` …: what lies loose on the car (`src/gfx/cargo.ts`), its origin in the middle of its foot. Parcels come off one after the other the more the car is knocked about, turnips hop and get lost now and then. For the eye only
- the Ladybird (`dots` in `CAR_SPEC`) gets a black spot on its paint for every final that is won in it; the game finds the places by itself (`src/gfx/dots.ts`), on roof, lids, wings and tail
- a material `lamp_roof`: shines while the car is in front of all the others on a circuit
- `axle_F`, `axle_R`: a live axle. It goes up and down and tips with its two wheels; its origin is the middle of the axle
- `strapped_<anything>`: a load that works at its ropes a little; its origin is where it is tied on
- `fan`, or `fan_L` and `fan_R`: turn about an axis along the car; `turbo_L`, `turbo_R` turn with the engine; `key` only trembles. Not faster than about 25 radians a second, or the blades seem to stand still
- `canopy`, or doors that swing up: `scissor` in `car.json` names the part, its pivot, axis and angle and what it carries, and `doors` in `CAR_SPEC` says that the car has some; the garage shows them
- `wheel_FL` … `wheel_RR` (rim, tyre, disc; axle along X, spokes facing outwards), `caliper_FL` … `caliper_RR` (they steer and jump with the wheel but do not spin; a shell over a front wheel that turns with it belongs here; one that is part of the nose belongs to `bumper_F`). The four wheels have to stand one after the other in the file, before their callipers. A third axle is `wheel_ML`, `wheel_MR`, `caliper_ML`, `caliper_MR` and `axle_M`, after the four: it does what the last one does
- `interior`, `steering_wheel` and `hands` (same origin at the hub, turning about the column), `needle_rpm`, `needle_speed`, `wiper_L`, `wiper_R`, `crew_driver`, `crew_codriver`
- `seat_codriver`: a seat beside the driver that can be taken out. In rallycross the driver is alone: whatever ends in `_codriver` stays at home there (`alone` in `SceneFrame`). Where nobody fits in, leave both out and set `radio` in `CAR_SPEC`: then the corners are called from the service tent (`src/audio/radio.ts`). `test/gfx/codriver.test.ts` knows who sits where
- at most 57 nodes with something in them. The joints of the people get their own rows after the car's parts.

**The two people** share [the same cut as the riders](PEOPLE.md). Give the car a line in [the clothes list](../src/gfx/people/omit.ts).
`sixties` puts the driver in overalls and the reader in a pullover. `plain`, `bright` and `now` give them three generations of racing suit.
`day` is for ordinary clothes.

![The reader of a modern car in a quilted suit, the two in the van, the Bull's crew behind their scarves, and the Cricket's gloves from the driver's seat](crews.webp)

[The seats](../src/gfx/people/seats.ts) and [the arms](../src/gfx/arms.ts) take their measurements from the drawings below.
The packer keeps the marks, the profile of the rim, helmets, visors, notes and loose pieces. Running from source gives the same result when the car loads.
The gloves go along with the wheel for about a quarter turn and then let the rim slide. The elbows bend and the shoulders lean with the driver.

- `steering_wheel`: origin at the hub, thin along its column. A rim with a flat foot is fine.
- `hands`: both gloves on the rim with the wheel straight ahead, the right one 10 to 30 degrees above the middle, with their sleeves: about 30 cm of tube in the material `suit`,
  from the wrist towards the elbow. Bands on a sleeve are rings of their own, up to 5 cm wide. The gloves are any other material. Everything of the right hand lies at x > 0, of the left at x < 0.
- `crew_driver` and `crew_codriver` have their origins at the hips. Make the arms, gloves, thighs and boots separate pieces so they can be measured. For somebody whose arms join the body in one piece, give the position of the right shoulder relative to the hips in `ODD`, as for the Bull and the Tarn.
- The wheel within reach: shoulder to wrist at most 58 cm, also with a hand at the top of the wheel. Farther away, the shoulder is pulled forward.

Keep the same nodes at the simpler levels too. Check the picture and run the tests over the whole garage.
```sh
bun tools/arms.ts --cars <id>                 # every turn of the wheel from the seat, from the front and from the side; also --turns -90,-370 --views near,left --level 1
bun run test test/gfx/arms.test.ts test/gfx/people.test.ts
```

**Materials.** The game replaces them with its own shaders, so the names matter: `paint`, `trim`, `metal_bright`, `metal_dark`, `rim`, `tyre`, `disc`, `caliper`,
`glass`, `lamp_glass`, `mirror`, `lamp_reflector`, `lamp_head`, `lamp_drive`, `lamp_tail`, `lamp_brake`, `lamp_reverse`, `lamp_indicator`, `interior`, `dash`, `fabric`,
`suede`, `harness`, `cage`, `suit`, `helmet`, `visor`, `mesh`, `plate`, `flap`, `underbody`. The loader (`src/gfx/carmodel.ts`) takes at most 40 materials, 8 of them with textures.

**Vertex colours** (`COLOR_0`): R = baked shade, G = how readily mud collects there, B = worn edges, A = 1.

**Pictures in `tex/`:**

- `livery_mask.png`, 4096²: red, green and blue say where the three colours go that the player can choose. It has to look good in many combinations.
- `livery_decals.webp`, 4096² with alpha: badges, sponsors, stripes that keep their colour. Door plates and roof stay blank.
- **Stickers** (`src/gfx/wrap.ts`) go on the material `paint`. Give each painted panel its own part of the picture.
  The big stickers fit the bonnet, roof, rear sides and tail. Leave some smooth paint clear of vents, lamps, handles
  and steps. A big sticker can take a sponsor's place when space is tight. Start numbers always stay.
  The little stickers fit between the signs, in pairs on a car and one at a time on the bike and sidecar.
  Leave room by the front wheels for the shark's eyes and gills.
- `digits.png` and `number.json`: the game prints the start number on the plates.
- `materials.json`: base colour (linear), roughness, metalness, lacquer and textures of every material, and under `"needles"` the angles of the instruments.
  Give `rim` a `road` entry of five numbers (linear red, green, blue, roughness and metalness) for a second finish when the dealer sells the car plain.
  Set `paint.raised` to `true` when the normal map shows only the edges of the stickers. The plain car then loses those edges. Leave it out for rivets, pressed metal or rust.
- tyre, interior, dash, fabric and suit as colour, normal and roughness.

**One photograph** beside the car's own folder: `assets/ui/cars/<id>.webp`, 640 pixels wide, from the front at an angle, in the garage. The page with the cups shows it. `bun tools/carphotos.ts --cars <id>` takes it.

**Tyres.** Model the gravel tyre only: blocks, grooves no deeper than 2 cm, the mesh `tyre` in each wheel node. The game makes the other two from it. For the road
it fills the grooves (`outline` in `src/gfx/carmodel.ts`), for snow it cuts the blocks into slices and sets steel studs. The coloured ring sits 4.7 cm in from
the tread, so the side wall should be clear there.
A car that is wider behind says so with `rear` in its `CarSpec`; each axle then gets the tread in its own size. A tractor (`rear` over half a metre) has shapes instead, made while it loads: `src/gfx/farmtyres.ts`. Its sizes there belong to The Bull's wheels. The [quads](SHED.md#the-quads) use the car tread. Hit for Six has four wider tyres at the back. A solo motorbike keeps the tyres it was drawn with and gets the two other kinds from `src/gfx/biketyres.ts`, measured on its own wheels; `road` in its `FRAME` says that it was drawn on road tyres.

## 3. How to go about it

1. **Copy the workshop of the car nearest to yours** and change it: `art/car_a` is a rounded saloon, `art/car_b` a square one, `art/car_c` a big soft coupé,
   `art/car_d` a flat wedge with its engine in the middle, `art/car_r` the first of three whose whole body is one smooth formula (`art/shell/README.md`). The seven rallycross cars share a workshop on top of that, with one plain racing cabin for all: `art/rx/README.md`. Seats, crew, cage, gloves, harness, tyres, detail levels and proxy are solved there.
2. **The shape first, nothing else.** Side, front, rear, plan and three-quarter views in plain clay and with zebra stripes, compared with what you know of
   the real thing: roof height to length, glass to body, wheels to body, overhangs, how far the arches stand out. The usual failure is a toy: too tall, too soft,
   wheels too small, panels without tension.
3. Then what the camera sees: lamps with depth, wheels, wing, vents, glass edges, panel gaps. Then the livery. Then the cabin, from the driver's eyes. Then the small things.
   When the car is done, look along every edge from close by. A lining, a floor or a lamp that looks out through the paint by a few millimetres, or two parts in one plane that flicker, are put right in the finished
   model: a line for the car in `art/tuck_list.ts`, then `bun art/tuck.ts <id>`. It works on all three shapes and belongs at the end of the car's build (`art/shell/make.sh` does it by itself).

   `bun tools/torn.ts` looks for such slivers, and for panels that don't meet along their seam, on every vehicle whose shape has changed. It names the places and gives you the command that
   draws them. Mend what is torn. If the rest is meant to be like that, `bun tools/torn.ts <id> --keep` writes it into `art/torn.json`. `bun run test` asks the same, so a new tear turns it red.
   It doesn't see everything: surfaces that flicker, small things on a wheel or in the cabin, and two parts of nearly the same colour are still up to your eyes.

   ![Before and after: the Tabby's lamps, the Carry-On's nose, the seat of the Teaspoon's rider and the back corner of the Blur](pictures/bodywork.webp)

4. **Look at it in the game early.** Blender flatters:
   ```sh
   bun tools/tour.ts --out shots/<id>/a --stages glen-1,terra-2 --at 0.3 --car <id> --cam chase --size 1600x900 --scale 1    # also --cam cockpit, bonnet
   bun tools/screens.ts --out shots/<id>/g --only garage-<id>
   ```
5. Leave 6 cm of air between tyre and arch, also when the wheel is steered by 33 degrees: the car stands higher or lower with other springs, and it jumps.
6. Lettering is never cut by an arch, a gap or an edge, never mirrored, and always spelled right. The car's own name should be readable from behind for somebody who is just learning to read.
7. Leave out `soon`, and it stands in the garage. A car belongs to everybody unless `PRIZE` in `src/shared/prizes.ts` makes it the prize of a cup; then it has to be won, and the garage shows it to nobody before that. With a price and no cup (`PRICE`) it is for sale, and seen with a padlock. Its place in the row follows from `src/shared/carpace.ts`. One with `fan: true` in `CAR_SPEC` is a secret prize instead (`secrets` there): never for sale, not in the careers, and its fans or its wing stand under `aero` in `src/sim/tuning.ts`.
