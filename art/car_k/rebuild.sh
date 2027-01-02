#!/bin/sh
# rebuild.sh            outlines, textures, car, simpler models, proxy, car.json, checks, report   (under a minute)
# rebuild.sh renders    the same and the picture set in out/renders (needs the pictures named in SOURCES.md, see tools/renders.sh)
# rebuild.sh ship       the same and a copy in assets/car/pip
cd "$(dirname "$0")" || exit 1; . ../heavy.sh; mkdir -p work out/tex out/renders
heavy --cores 1 --mem 700M --est 10s --label "pip: outlines" -- blender -b -t 1 --python-exit-code 1 --python lines.py > work/lines.log 2>&1 || { echo "outlines failed, see work/lines.log"; exit 1; }
heavy --cores 1 --mem 700M --est 10s --label "pip: textures" -- python3 textures.py > work/textures.log 2>&1 || { echo "textures failed, see work/textures.log"; exit 1; }
tools/build.sh || { echo "build failed, see work/build.log"; exit 1; }
heavy --cores 1 --mem 700M --est 20s --label "pip: check" -- blender -b -t 1 --python-exit-code 1 --python tools/check.py > work/check.log 2>&1 || { echo "check failed, see work/check.log"; exit 1; }
python3 tools/report.py
for a in "$@"; do case $a in
  renders) tools/renders.sh ;;
  ship) tools/ship.sh && bun ../tuck.ts pip ;;
esac; done
