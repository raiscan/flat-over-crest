#!/bin/sh
# One command rebuilds everything in out/:   sh art/car_c/rebuild.sh
set -e
cd "$(dirname "$0")"
blender -b -t 4 --python build.py                                   # car.glb, LODs, proxy, tris.json, car.json, work/curves.json
python3 textures.py                                                  # out/tex (reads work/curves.json written by the build)
blender -b -t 4 --python render_set.py -- --samples 128              # out/renders 01..16, default order gold / silver / bronze
for o in sbg bgs; do                                                 # the two other metal orders
  blender -b -t 4 --python render_set.py -- --samples 128 --colors $o --suffix _$o 01_front34 03_rear34 15_chase
done
