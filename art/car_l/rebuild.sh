#!/bin/sh
# rebuild.sh            pictures, horse, tractor, simpler models, proxy, car.json, checks, report   (about a minute, one core)
# rebuild.sh renders    the same and the studio pictures in out/renders (needs the pictures named in SOURCES.md, see tools/renders.sh)
# rebuild.sh ship       the same and a copy in assets/car/bull
cd "$(dirname "$0")" || exit 1; . ../heavy.sh; mkdir -p work out/tex out/renders
step() { L=$1; M=$2; F=$3; shift 3; heavy --cores 1 --mem "$M" --est 20s --label "bull: $L" -- nice "$@" > "work/$F.log" 2>&1 || { echo "$L failed, see work/$F.log"; exit 1; }; }
step pictures 700M textures python3 textures.py materials digits mask decals paint_nrm tyre bright dark interior suit plate dash
step "horse, places" 950M bake blender -b -t 1 --python-exit-code 1 --python bake_horse.py
step "horse, picture" 700M horse python3 textures.py horse
tools/build.sh || { echo "build failed, see work/build.log"; exit 1; }
tools/check.sh > /dev/null || { echo "check failed, see work/check.log"; exit 1; }
grep RESULT work/check.log
bun tools/load.ts > work/load.log || { echo "the game's loader is not content, see work/load.log"; exit 1; }
python3 tools/report.py
for a in "$@"; do case $a in
  renders) tools/renders.sh ;;
  ship) tools/ship.sh ;;
esac; done
