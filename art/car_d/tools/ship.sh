#!/bin/sh
# ship.sh [glb] [texture folder]: into the game's asset folder, each file swapped in whole. Without arguments everything from out/.
cd "$(dirname "$0")/../../.." || exit 1
D=assets/car/dorata; mkdir -p $D/tex; put() { cp "$1" "$2.new" && mv "$2.new" "$2"; }
if [ -n "$1" ]; then put "$1" $D/car.glb; for f in ${2:-art/car_d/out/tex}/*; do put $f $D/tex/$(basename $f); done; put art/car_d/work/car.json $D/car.json; exit; fi
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json; do put art/car_d/out/$f $D/$f; done
for f in art/car_d/out/tex/*; do put $f $D/tex/$(basename $f); done
