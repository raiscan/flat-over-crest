#!/bin/sh
# tools/ship.sh [folder]: out/ into the game, each file swapped in whole
cd "$(dirname "$0")/.." || exit 1; D=${1:-../../assets/car/lama}; mkdir -p "$D/tex"; put() { cp "$1" "$2.new" && mv "$2.new" "$2"; }
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json; do put out/$f "$D/$f" || exit 1; done
for f in out/tex/*; do put "$f" "$D/tex/$(basename "$f")" || exit 1; done
