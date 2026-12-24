#!/bin/sh
# half-size looks at the two reduced models, into work/ (not a deliverable)
cd "$(dirname "$0")"
for l in 1 2; do
  blender -b -t 4 --python render_set.py -- --scale 0.5 --samples 40 --glb out/car_lod$l.glb --out work/l$l 01_front34 15_chase
done
