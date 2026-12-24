#!/bin/sh
# One command rebuilds everything in out/:   sh art/car_g/rebuild.sh        (sh art/car_g/rebuild.sh nopics  leaves the pictures out)
# Afterwards  bash art/car_g/publish.sh  copies the set to assets/car/bock/.
set -e
cd "$(dirname "$0")"
mkdir -p out/tex out/renders work
python3 textures.py                                                        # out/tex
blender -b -t 4 --python-exit-code 1 --python build.py                     # car.glb, two LODs, proxy, car.json, tris.json
blender -b -t 4 --python-exit-code 1 --python check.py                     # sizes, names, air round the tyres
[ "$1" = nopics ] || blender -b -t 4 --python-exit-code 1 --python render_set.py -- --samples 96
