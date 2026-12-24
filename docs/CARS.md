# How a car gets into the game

Every car is made by scripts: Python in Blender 5.2 for the shape, Python with Pillow for the pictures. Nothing is modelled
by hand, so everything can be changed and built again. You can also make a car any other way you like; the game only looks at
the files described here.

**The aim:** at first glance a rally fan grins and knows which legend is meant. At second glance it is our own car, with its
own maker, name, badge, sponsors and livery, and at least three deliberate differences in the things makers protect (lamp
graphics, grille, badge, vents, wheel design).

## 1. Tell the game about it

| Where | What |
|---|---|
| `src/contracts.ts` | the id at the **end** of `CARS`, and its entry in `CAR_SPEC`: maker, name, one short line, sizes, the driver's eye, exhaust pipes, rev limit, works colours. `soon: true` keeps it out of the garage until it is finished |
| `src/sim/tuning.ts` | weight, springs, engine, gears, tyres. `test/sim/cars.test.ts` drives it |
| `src/audio/engine-model.ts`, `horn.ts`, `mixer.ts` | the engine is a model of cylinders and pipes, the horn a tune or a chord, the mixer says how it sounds from inside |
| `assets/audio/engine-<id>.mp3` | the same engine as a recording, for browsers without a live one: `bun test/audio/render-fallback.ts` |

All cars should be about equally quick, so that everybody can win with the one they like.

## 2. The files in `assets/car/<id>/`

`car.glb` (the full model, up to about 250,000 triangles and 11 MB), `car_lod1.glb` (up to 70,000), `car_lod2.glb` (up to 14,000),
`car_proxy.glb` (one closed hull of up to 600 triangles, used in reflections and shadows), `car.json` (eye, places of the lamps
and exhausts) and `tex/`. Everything together at most 16 MB.

**Axes:** origin on the ground at the middle of the wheelbase. In Blender the nose points to +Y and the right side is +X.

**Nodes.** Each node's origin is its real pivot. F/R = front/rear, L/R = the car's left/right:

- `body`, `bonnet`, `bootlid`, `door_FL`, `door_FR`, `door_RL`, `door_RR` (none at the back in a two-door), `bumper_F`, `bumper_R`, `wing`, `mirror_L`,
  `mirror_R`: separate because a crash can loosen them
- `glass`, `lamps`, `lamps_glass`, `underbody`, `flap_FL` … `flap_RR`
- `wheel_FL` … `wheel_RR` (rim, tyre, disc; axle along X, spokes facing outwards), `caliper_FL` … `caliper_RR` (they steer but do not spin)
- `interior`, `steering_wheel` and `hands` (same origin at the hub, turning about the column), `needle_rpm`, `needle_speed`, `wiper_L`, `wiper_R`, `crew_driver`, `crew_codriver`

**Materials.** The game replaces them with its own shaders, so the names matter: `paint`, `trim`, `metal_bright`, `metal_dark`, `rim`, `tyre`, `disc`, `caliper`,
`glass`, `lamp_glass`, `mirror`, `lamp_reflector`, `lamp_head`, `lamp_drive`, `lamp_tail`, `lamp_brake`, `lamp_reverse`, `lamp_indicator`, `interior`, `dash`, `fabric`,
`suede`, `harness`, `cage`, `suit`, `helmet`, `visor`, `mesh`, `plate`, `flap`, `underbody`. The loader (`src/gfx/carmodel.ts`) takes at most 40 materials, 8 of them with textures.

**Vertex colours** (`COLOR_0`): R = baked shade, G = how readily mud collects there, B = worn edges, A = 1.

**Pictures in `tex/`:**

- `livery_mask.png`, 4096²: red, green and blue say where the three colours go that the player can choose. It has to look good in many combinations.
- `livery_decals.webp`, 4096² with alpha: badges, sponsors, stripes that keep their colour. Door plates and roof stay blank.
- **Stickers** (`src/gfx/wrap.ts`) find their own places on any car: they go wherever the material `paint` is, by where it lies on the car, so every painted panel needs its own part of the picture. The funny sets put one giant each on the bonnet, the roof, both rear sides and the tail, as large as its outline finds smooth paint for: no vent, lamp, handle or step within it. A sponsor's sign on the bonnet, the roof or the tail comes off for it, start numbers and everything on the sides stay. Flat paint in front of and behind the front wheel gives the shark its eye and its gills.
- `digits.png` and `number.json`: the game prints the start number on the plates.
- `materials.json`: base colour (linear), roughness, metalness, lacquer and textures of every material, and under `"needles"` the angles of the instruments.
- tyre, interior, dash, fabric and suit as colour, normal and roughness.

**One photograph** beside the car's own folder: `assets/ui/cars/<id>.webp`, 640 pixels wide, from the front at an angle, in the garage. The page with the cups shows it. `bun tools/carphotos.ts --cars <id>` takes it.

**Tyres.** Model the gravel tyre only: blocks, grooves no deeper than 2 cm, the mesh `tyre` in each wheel node. The game makes the other two from it. For the road
it fills the grooves (`outline` in `src/gfx/carmodel.ts`), for snow it cuts the blocks into slices and sets steel studs. The coloured ring sits 4.7 cm in from
the tread, so the side wall should be clear there.

## 3. How to go about it

1. **Copy the workshop of the car nearest to yours** and change it: `art/car_a` is a rounded saloon, `art/car_b` a square one, `art/car_c` a big soft coupé,
   `art/car_d` a flat wedge with its engine in the middle. Seats, crew, cage, gloves, harness, tyres, detail levels and proxy are solved there.
2. **The shape first, nothing else.** Side, front, rear, plan and three-quarter views in plain clay and with zebra stripes, compared with what you know of
   the real thing: roof height to length, glass to body, wheels to body, overhangs, how far the arches stand out. The usual failure is a toy: too tall, too soft,
   wheels too small, panels without tension.
3. Then what the camera sees: lamps with depth, wheels, wing, vents, glass edges, panel gaps. Then the livery. Then the cabin, from the driver's eyes. Then the small things.
4. **Look at it in the game early.** Blender flatters:
   ```sh
   bun tools/tour.ts --out shots/<id>/a --stages glen-1,terra-2 --at 0.3 --car <id> --cam chase --size 1600x900 --scale 1    # also --cam cockpit, bonnet
   bun tools/screens.ts --out shots/<id>/g --only garage-<id>
   ```
5. Leave 6 cm of air between tyre and arch, also when the wheel is steered by 33 degrees: the car stands higher or lower with other springs, and it jumps.
6. Lettering is never cut by an arch, a gap or an edge, never mirrored, and always spelled right. The car's own name should be readable from behind for somebody who is just learning to read.
7. Leave out `soon`, and it stands in the garage. A car belongs to everybody unless `PRIZE` in `src/shared/prizes.ts` makes it the prize of a cup; then it has to be won, or bought with coins.
