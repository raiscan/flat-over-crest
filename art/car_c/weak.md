- **Crew**: the same simple capsule-limbed figures as in the Vesper (helmet, suit, harness); fine through glass and from the chase camera, weak in the close interior render.
- **Cabin**: laid out for the Vesper and squeezed into this lower car by a warp (the footwell is compressed); seats, cage, dash, gauges, switch panel, trip meter and levers are there but plain,
  and the cockpit view is dark. The cage leg at the right of the screen is now a third slimmer (29 mm tube instead of 42) but still stands in the view. The "rally switches bolted on" are a textured panel, not separate switches.
- **Surface quality**: the body's shading normals are now smoothed (7 passes over the uncut surfaces), which took the kink out of the front wing reflection and most of the fine ripple;
  the zebra render (13) still shows some wobble along the flanks and at the front corners, and the reflection dips slightly above the rear arch where the wing blister fades into the shoulder.
  It reads as polished metal, not as a perfectly surfaced show car.
- **Detail levels**: LOD1 and LOD2 are decimations of the full model with the body's normals put back from the full model. LOD1 looks like the full car at a few metres. LOD2 is right from the chase camera and beyond, but close up its lamp pod crumples, the headlamp cells go dark and three small materials drop out (28 of 31). The proxy has no wheels.
- **Paint atlas**: the mask divides the metals by projection; at the foot of each screen pillar a thin sliver of the leading metal shows where pillar and wing meet, and the C strip bridges the crease between canopy and rear deck rather than following it exactly.
- **Teardrop**: the second metal ends where the canopy itself runs out into the tail, about 0.4 m ahead of the lamp bar, with a blunt rounded end (the maker's name sits on the leading metal between the two); it is not drawn out to a point at the lamp bar because the body has no line there.
  The border line is painted only (27 mm, no relief), half on the canopy flank and half on the deck, so its seen width changes a little with the slope; the traced crease was faired, so at the two rear corners the line sits up to about 1 cm off the true crease.
  Bronze between gold and silver is a quiet line: clear close up, faint from the chase camera.
- **Two hairlines on the rear deck**: a close-up from under a metre (`work/look_f/dbg_tailtop.png`) shows a fine stepped hairline on each rear corner of the deck near the wing pylons, the same metal on both sides, so it is not the mask.
  It follows mesh edges; I have not found the cause and do not know whether it is older than this change (on silver it would not have shown). It is not visible in 03, 05 or 15.
- **Renders**: only 01, 03, 05, 10, 15 (and 03, 15 in the two other metal orders) show the present livery; 13 and 14 are from the same body. The other views were not rendered again and are kept out of `out/` (see the table at the top).
- **Doors**: the C strip runs across the door shut lines as one piece that belongs to `body`; if the game opens a door, the strip stays behind.
- **Front plate** covers the foot of the tall grille (a rally plate has to go somewhere; its face is the two `plate` triangles of `bumper_F`, the dark frame round it is `trim`).
- **Engine**: block, ribbed cam covers, two large intake pipes with bands, runners, fuel rails, heat shield; no belts, wiring or exhaust manifolds, and nothing under the car beyond flat floors, a skid plate and a diffuser plate.
- **Vertex colours** (ray-cast occlusion, mud and wear by rule) have not been seen in the game. Glass is one layer, without a tint band or heating lines.
- **Names**: Aurelle, Trophée, Maison Verrey, Orbec, Lumigny, Capelle & Fils, Tarn Gravel-X (tyre wall), Rally of the Glens and the two crew names are made up; I have not checked them against trade mark registers.
- **Size**: 3 cm longer and about 4 cm taller than briefed (the roof scoop and aerials come on top).
- **Not tested in the game**: the three-metal shading with the mask, the number boxes, the lamp positions of `car.json` and the eye point were only checked in Blender renders.
