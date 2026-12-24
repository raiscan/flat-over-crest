#!/bin/sh
# rebuild.sh         body cut, livery, textures, car, simpler models, proxy, checks, report (about two minutes, without the graphics card)
# rebuild.sh ship    the same and a copy in assets/car/lama
cd "$(dirname "$0")" || exit 1; mkdir -p work out/tex ../../cache/car_e
blender -t 1 -b --python tools/cut.py 2>&1 | grep "cut ok" || exit 1
blender -t 1 -b --python livery_np.py 2>&1 | grep "mask ok" || exit 1
python3 textures.py || exit 1
T=6 sh tools/build.sh || { echo "build failed, see work/build.log"; exit 1; }
sh tools/checks.sh | tee work/check.txt; python3 tools/report.py
[ "$1" = ship ] && sh tools/ship.sh && du -sb ../../assets/car/lama
