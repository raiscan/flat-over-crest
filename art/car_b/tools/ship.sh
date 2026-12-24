#!/bin/sh
# The driver's place alone, without rebuilding the car: pictures, cabin, splice, check.  ship.sh base.glb [work folder] [--live]
# base.glb: a finished Tarn (its cabin is taken out). With --live the result also goes into assets/car/tarn, each file swapped in whole.
cd "$(dirname "$0")/../../.." || exit 1; set -e; . art/heavy.sh
base=$1; w=${2:-cache/car_b/cabin}; mkdir -p "$w/tex"; put() { cp "$1" "$2.new" && mv "$2.new" "$2"; }
python3 art/car_b/cabin_tex.py "$w/tex"; python3 art/car_b/tools/materials.py assets/car/tarn/tex/materials.json "$w/tex/materials.json"
heavy --cores 4 --mem 3G --est 15s --label "tarn cabin" -- blender -b --python-exit-code 1 --python art/car_b/cabin.py -- "$base" "$w/cabin.glb" > "$w/build.log" 2>&1 || { tail -20 "$w/build.log"; exit 1; }
python3 art/car_b/tools/splice.py "$base" "$w/cabin.glb" "$w/car.glb"
if [ "$3" = --live ]; then for f in "$w"/tex/*; do put "$f" assets/car/tarn/tex/$(basename "$f"); done; put "$w/car.glb" assets/car/tarn/car.glb; fi
