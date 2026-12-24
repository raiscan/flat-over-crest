#!/bin/bash
# Copies the finished set from out/ to assets/car/bock/ (only complete files, only this folder).
cd "$(dirname "$0")/../.." || exit 1
O=art/car_g/out; A=assets/car/bock
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json tex/livery_mask.png tex/livery_decals.webp tex/materials.json tex/number.json tex/digits.png; do
  [ -s "$O/$f" ] || { echo "missing $f"; exit 1; }
done
mkdir -p "$A/tex"
put() { cp "$1" "$2.new" && mv "$2.new" "$2" || exit 1; }
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json; do put "$O/$f" "$A/$f"; done
for f in $O/tex/*; do put "$f" "$A/tex/$(basename "$f")"; done
du -sb "$A" | cut -f1
