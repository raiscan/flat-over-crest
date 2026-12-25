#!/bin/sh
# rebuild.sh            pictures, car, simpler models, proxy, car.json, checks, report   (about a minute)
# rebuild.sh ship       the same and a copy in assets/car/teatime
cd "$(dirname "$0")" || exit 1; . ../heavy.sh; mkdir -p work out/tex
heavy --cores 1 --mem 700M --est 10s --label "teatime: pictures" -- nice python3 textures.py > work/textures.log 2>&1 || { echo "pictures failed, see work/textures.log"; exit 1; }
tools/build.sh || { echo "build failed, see work/build.log"; exit 1; }
tools/check.sh > /dev/null || { echo "check failed, see work/check.log"; exit 1; }
grep RESULT work/check.log
bun tools/load.ts > work/load.log || { echo "the game's loader is not content, see work/load.log"; exit 1; }
python3 tools/report.py
for a in "$@"; do case $a in
  ship) tools/ship.sh ;;
esac; done
