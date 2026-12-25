#!/bin/sh
# rebuild.sh dripper|errand          pictures, van, simpler models, proxy, car.json, checks, report
# rebuild.sh dripper|errand ship     the same and a copy in assets/car/<van>
V=$1; cd "$(dirname "$0")" || exit 1; . ../heavy.sh; mkdir -p work/$V out/$V/tex
heavy --cores 1 --mem 1200M --est 60s --label "vans: textures $V" -- python3 common/textures.py --van $V > work/$V/textures.log 2>&1 || { echo "textures failed, see work/$V/textures.log"; exit 1; }
tools/build.sh $V || { echo "build failed, see work/$V/build.log"; exit 1; }
heavy --cores 1 --mem 900M --est 30s --label "vans: check $V" -- blender -b -t 1 --python-exit-code 1 --python tools/check.py -- --van $V > work/$V/check.log 2>&1 || { echo "check failed, see work/$V/check.log"; exit 1; }
python3 tools/report.py --van $V
[ "$2" = ship ] && tools/ship.sh $V
