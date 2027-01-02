#!/bin/sh
# rebuild.sh            textures, car, simpler models, proxy, car.json, report   (about a minute)
# rebuild.sh renders    the same and the picture set in out/renders (needs the pictures named in SOURCES.md in cache/car_d)
# rebuild.sh ship       the same and a copy in assets/car/dorata
cd "$(dirname "$0")" || exit 1; mkdir -p work out/tex out/renders
python3 textures.py || exit 1
tools/build.sh; grep -q "^proxy" work/build.log || { echo "build failed, see work/build.log"; exit 1; }
python3 tools/report.py
for a in "$@"; do case $a in
  renders) tools/final.sh ;;
  ship) tools/ship.sh && bun ../tuck.ts dorata ;;
esac; done
