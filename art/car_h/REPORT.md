# Kitami Fubuki (car H)

A two-door rally saloon of about 1997, built by scripts. It began as a copy of the Vesper's scripts (`art/car_a`); surfaces, panels, lamps, wheels, wing, livery and most of the cabin's look are new.

**Our own:** three round bowls in a slot with a round inner end and an amber outer cell, a grille slot of the same shape, a six-armed snow crystal as badge, twelve-spoke gold wheels, one-blade wing with down-curled ends on two curved feet, leaning bonnet vents with round ends, capsule-shaped tail lamps, a livery of driven snow that is dense at the tail and thins out towards the nose. White instrument faces, blue leather and a small snow rabbit on the dashboard in the cabin.

**Rebuild:** `sh rebuild.sh` (textures, Blender build, checks, copy to `assets/car/fubuki`, about a minute). It needs Blender, Python with Pillow and, for the checks, a Python with numpy in `PYTHON` (Blender's own will do). Look: `finals.sh 1` to `4` and `finals.sh shape` for the pictures, `q.sh NAME clay|zebra` for a light shape preview.

**Nodes:** body, bonnet, bootlid, bumper_F/R, door_FL/FR, wing, wheel_*, caliper_*, flap_*, mirror_L/R, lamps, lamps_glass, glass, wiper_L/R, underbody, interior, steering_wheel, hands, needle_rpm, needle_speed, crew_driver, crew_codriver. No rear doors.

**Materials (29):** cage, caliper, dash, disc, flap, glass, harness, helmet, interior, lamp_brake, lamp_drive, lamp_glass, lamp_head, lamp_indicator, lamp_reflector, lamp_reverse, lamp_tail, mesh, metal_bright, metal_dark, mirror, paint, plate, rim, suit, trim, tyre, underbody, visor.

**Works colours:** `#0b2c8c` blue, `#ffc814` yellow, `#f4f6fa` white. The game's film makes blue lighter in the sun, so the tone is darker than it looks on a screen. Gold of the wheels: `rim` in `tex/materials.json`.

**Lettering:** the game recolours lettering that is close to the paint in brightness (`car:paint` in `src/gfx/carmodel.ts`). Stickers therefore have a thin edge in a contrasting colour and the names a thin navy outline (wide outlines get white dots at their corners).

**Good to know:** the game lights the whole `lamp_glass` in front together with the head lamps; the clear cover therefore ends at a dark post before the amber cell (`CUT` in `parts.py`), or the amber would glow white at night. The dials have a fixed shading (`printed` in `build.py`), because their few rim points sit against the wall and would draw black wedges. `keep_inside` in `interior.py` pulls cabin points behind the doors back under the skin. The simpler models carry exact node names (`make_lod`).

**Numbers:** triangles per node in `out/tris.json`, checks of the shipped set in `work/check.txt`.
